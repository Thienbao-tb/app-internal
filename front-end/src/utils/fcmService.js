import { 
  getApp,
} from '@react-native-firebase/app';

import { 
  getMessaging,
  getToken,
  requestPermission,
  hasPermission,
  onMessage,
  setBackgroundMessageHandler,
  onNotificationOpenedApp,
  getInitialNotification,
  deleteToken,
  onTokenRefresh,
} from '@react-native-firebase/messaging';

import { Platform, PermissionsAndroid, AppRegistry } from 'react-native';
import notifee, { AndroidImportance, AndroidStyle } from '@notifee/react-native';
import { postApi } from './ApiUtils';
import { API_URL } from '../constant/ApiConfig';
import { emitNotificationChange } from '../components/NotificationContext';
import { getToken as getAuthToken } from './UserUtil';

// ✅ Tạo single instance - reuse ở mọi nơi
const app = getApp();
const messaging = getMessaging(app);

let initialNotificationHandled = false;

let unsubscribeForeground = null;
let unsubscribeBackground = null;
let unsubscribeTokenRefresh = null;
let fcmSetupInitialized = false;

// Debounce emit để tránh gọi nhiều lần liên tiếp
let emitTimeout = null;
const EMIT_DEBOUNCE_TIME = 500;

/**
 * Emit event báo có thông báo mới → NotificationContext sẽ fetch unread count từ API
 */
const emitNewNotification = () => {
  if (emitTimeout) clearTimeout(emitTimeout);
  emitTimeout = setTimeout(() => {
    try {
      emitNotificationChange({ type: 'notification_received' });
      console.log('📢 notification_received event emitted');
    } catch (e) {
      console.error('Error emitting notification event:', e);
    }
  }, EMIT_DEBOUNCE_TIME);
};

const createNotificationChannel = async () => {
  if (Platform.OS === 'android') {
    try {
      await notifee.createChannel({
        id: 'default',
        name: 'Default Channel',
        importance: AndroidImportance.HIGH,
        sound: 'default',
        vibration: true,
      });
      console.log('✅ Notification channel created');
    } catch (error) {
      console.error('❌ Error creating notification channel:', error);
    }
  }
};

const requestAndroidPermission = async () => {
  if (Platform.OS === 'android' && Platform.Version >= 33) {
    try {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
      );
      return granted === PermissionsAndroid.RESULTS.GRANTED;
    } catch (error) {
      console.error('❌ Android permission error:', error);
      return false;
    }
  }
  return true;
};

const cleanupFCMListeners = () => {
  if (unsubscribeForeground) {
    unsubscribeForeground();
    console.log('🧹 Cleaned up foreground listener');
  }
  if (unsubscribeBackground) {
    unsubscribeBackground();
    console.log('🧹 Cleaned up background listener');
  }
  if (unsubscribeTokenRefresh) {
    unsubscribeTokenRefresh();
    console.log('🧹 Cleaned up token refresh listener');
  }
  if (emitTimeout) {
    clearTimeout(emitTimeout);
  }
};

/**
 * Handler cho Headless JS (app bị kill).
 * Backend đã lưu vào DB – chỉ emit event để khi app mở lại UI refresh từ API.
 */
const backgroundMessageHandler = async (remoteMessage) => {
  console.log('🔌 Headless Background Message Handler:', remoteMessage);
  try {
    emitNewNotification();
    return Promise.resolve();
  } catch (error) {
    console.error('❌ Error in headless background message handler:', error);
    return Promise.resolve();
  }
};

// ✅ Flag để đảm bảo chỉ đăng ký 1 lần
export const registerHeadlessTask = () => {
  if (global.__HEADLESS_TASK_REGISTERED__) {
    console.log('⚠️ Headless task already registered globally, skipping');
    return;
  }

  try {
    AppRegistry.registerHeadlessTask(
      'ReactNativeFirebaseMessagingHeadlessTask',
      () => backgroundMessageHandler
    );
    global.__HEADLESS_TASK_REGISTERED__ = true;
  } catch (error) {
    console.warn('❌ Error registering headless task:', error);
  }
};

// Setup background handler (app minimized)
const setupBackgroundMessageHandler = async () => {
  try {
    setBackgroundMessageHandler(messaging, async (remoteMessage) => {
      console.log('📬 Background Message Handler (app minimized):', remoteMessage);
      try {
        // Backend đã lưu vào DB – emit để UI refresh khi vào lại foreground
        emitNewNotification();
        return Promise.resolve();
      } catch (error) {
        console.error('❌ Error in background message handler:', error);
        return Promise.resolve();
      }
    });
  } catch (error) {
    console.error('❌ Error setting up background message handler:', error);
  }
};

export const setupFCM = async () => {
  try {
    if (fcmSetupInitialized) {
      console.log('⚠️ FCM already initialized, skipping setup');
      return;
    }

    await createNotificationChannel();

    // ✅ MODULAR: Request permission
    if (Platform.OS === 'ios') {
      try {
        const authStatus = await requestPermission(messaging);
        const enabled = authStatus === 1 || authStatus === 2;

        if (!enabled) {
          console.warn('⚠️ Notification permission denied');
          return;
        }
      } catch (error) {
        console.warn('⚠️ iOS permission error:', error);
      }
    } else {
      const hasPermissionGranted = await hasPermission(messaging);
      if (!hasPermissionGranted) {
        const androidGranted = await requestAndroidPermission();
        if (!androidGranted) {
          console.warn('⚠️ Android notification permission denied');
          return;
        }
      }
    }

    // ✅ MODULAR: Get token (chỉ lấy local, KHÔNG gửi server - sẽ gửi sau khi login)
    // Tách riêng try/catch để khi offline, listeners vẫn được setup bình thường
    try {
      const token = await getToken(messaging);
      if (token) {
        console.log('📱 FCM Token (local only):', token);
        // Không gọi saveFCMTokenToServer ở đây vì user chưa đăng nhập
      }
    } catch (tokenError) {
      // Không có mạng hoặc Firebase chưa sẵn sàng – bỏ qua, onTokenRefresh sẽ retry
      console.warn('⚠️ Could not get FCM token (offline?), will retry via onTokenRefresh:', tokenError?.message);
    }

    cleanupFCMListeners();

    // Setup background handler
    await setupBackgroundMessageHandler();

    // Setup foreground handler
    unsubscribeForeground = setupForegroundMessageHandler();

    // Setup notification opened handler
    unsubscribeBackground = setupNotificationOpenedHandler();

    // ✅ Setup token refresh listener
    unsubscribeTokenRefresh = setupTokenRefreshHandler();

    fcmSetupInitialized = true;

    console.log('✅ FCM Setup Complete');
  } catch (error) {
    console.error('❌ FCM Setup Error:', error);
  }
};

// ✅ Token refresh handler
const setupTokenRefreshHandler = () => {
  return onTokenRefresh(messaging, async (token) => {
    console.log('🔄 FCM Token Refreshed:', token);
    // Chỉ lưu lên server nếu user đã đăng nhập
    const authToken = await getAuthToken();
    if (authToken) {
      await saveFCMTokenToServer(token);
    } else {
      console.log('⏭️ Token refreshed but user not logged in, skip saving to server');
    }
  });
};

/**
 * Foreground handler: hiển thị local notification + emit event refresh.
 * KHÔNG lưu vào AsyncStorage – DB là nguồn sự thật.
 */
const setupForegroundMessageHandler = () => {
  const unsubscribe = onMessage(messaging, async (remoteMessage) => {
    console.log('📬 Foreground Message:', remoteMessage);

    const { notification, data } = remoteMessage;

    if (notification) {
      // Hiển thị alert cho user
      await displayNotificationWithNotifee(notification, data);
      // Báo UI refresh unread count từ API
      emitNewNotification();
    }

    if (data) {
      console.log('📦 Data payload:', data);
      handleNotificationData(data);
    }
  });

  return unsubscribe;
};

const displayNotificationWithNotifee = async (notification, data = {}) => {
  try {
    await notifee.displayNotification({
      title: notification?.title || 'Notification',
      body: notification?.body || '',
      data: data,
      android: {
        channelId: 'default',
        importance: AndroidImportance.HIGH,
        smallIcon: 'ic_notification',
        color: '#FF6B6B',
        pressAction: {
          id: 'default',
        },
        style: {
          type: AndroidStyle.BIGTEXT,
          text: notification?.body || '',
        },
      },
      ios: {
        sound: 'default',
      },
    });
    console.log('✅ Notification displayed');
  } catch (error) {
    console.error('❌ Error displaying notification:', error);
  }
};

// Notification opened handler
const setupNotificationOpenedHandler = () => {
  const unsubscribeOpened = onNotificationOpenedApp(messaging, (remoteMessage) => {
    console.log('🔔 Notification opened from background:', remoteMessage);
    if (remoteMessage?.data) {
      handleNotificationData(remoteMessage.data);
    }
  });

  getInitialNotification(messaging)
    .then((remoteMessage) => {
      if (remoteMessage && !initialNotificationHandled) {
        initialNotificationHandled = true;
        console.log('🔔 App opened from killed state via notification:', remoteMessage);
        if (remoteMessage?.data) {
          handleNotificationData(remoteMessage.data);
        }
      }
    })
    .catch((error) => {
      console.error('❌ Error getting initial notification:', error);
    });

  return unsubscribeOpened;
};

const handleNotificationData = (data) => {
  console.log('🎯 Notification Data:', data);

  if (!data) return;

  const { order_id, reference_no, sale_status } = data;
  
  if (order_id) {
    console.log('Navigate to order:', order_id);
    // TODO: Navigation logic
  }
};

export const cleanupFCM = () => {
  try {
    cleanupFCMListeners();
    initialNotificationHandled = false;
    fcmSetupInitialized = false;
    console.log('✅ FCM Cleaned up');
  } catch (error) {
    console.error('❌ Error cleaning up FCM:', error);
  }
};

export const getFCMToken = async () => {
  try {
    const token = await getToken(messaging);

    if (token) {
      console.log('📱 FCM Token:', token);
      await saveFCMTokenToServer(token);
      return token;
    }
    
    console.warn('⚠️ No FCM token available');
    return null;
  } catch (error) {
    console.error('❌ Error getting FCM token:', error);
    return null;
  }
};

export const saveFCMTokenToServer = async (deviceToken) => {
  try {
    const payload = {
      device_token: deviceToken,
      device_type: Platform.OS,
      device_model: Platform.OS === 'ios' ? 'iPhone' : 'Android',
    };

    const response = await postApi(`${API_URL}/fcm-tokens`, payload);
    const resData = typeof response === 'string' ? JSON.parse(response) : response;

    if (resData?.success) {
      console.log('✅ FCM Token saved to server');
      return true;
    } else {
      console.warn('⚠️ Failed to save FCM token');
      return false;
    }
  } catch (error) {
    console.error('❌ Error saving FCM token:', error);
    return false;
  }
};

export const deleteFCMToken = async () => {
  try {
    const currentToken = await getToken(messaging);

    await deleteToken(messaging);
    console.log('✅ FCM Token deleted from device');

    if (currentToken) {
      await deleteFCMTokenFromServer(currentToken);
    }

    cleanupFCM();
    return true;
  } catch (error) {
    console.error('❌ Error deleting FCM token:', error);
    return false;
  }
};

const deleteFCMTokenFromServer = async (deviceToken) => {
  try {
    const payload = {
      device_token: deviceToken,
    };

    const response = await postApi(`${API_URL}/fcm-tokens/destroy`, payload);
    const resData = typeof response === 'string' ? JSON.parse(response) : response;

    if (resData?.success) {
      console.log('✅ FCM Token deleted from database');
      return true;
    } else {
      console.warn('⚠️ Failed to delete FCM token');
      return false;
    }
  } catch (error) {
    console.error('❌ Error deleting FCM token:', error);
    return false;
  }
};