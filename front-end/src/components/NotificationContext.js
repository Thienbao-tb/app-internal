// 📁 NotificationContext.js (Event-Driven - API as source of truth)
import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { fetchUnreadCountApi } from '../utils/notificationApi';
import { getToken } from '../utils/UserUtil';

export const NotificationContext = createContext();

// 🎯 Global event emitter cho notification changes
class NotificationEventEmitter {
  constructor() {
    this.listeners = [];
  }

  subscribe(listener) {
    this.listeners.push(listener);
    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  emit(data) {
    this.listeners.forEach(listener => listener(data));
  }

  clear() {
    this.listeners = [];
  }
}

const notificationEmitter = new NotificationEventEmitter();

// 🎯 Export để fcmService có thể gọi
export const emitNotificationChange = (data) => {
  notificationEmitter.emit(data);
};

export function NotificationProvider({ children }) {
  const [unreadCount, setUnreadCount] = useState(0);
  const unsubscribeListenerRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  // 🔥 Lấy unread count từ API
  const fetchUnreadCountFromStorage = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) {
        // Chưa đăng nhập – bỏ qua, không gọi API
        return 0;
      }
      const res = await fetchUnreadCountApi();
      const count = res?.data?.unread_count ?? 0;
      setUnreadCount(count);
      console.log('📊 Fetched unread count from API:', count);
      return count;
    } catch (error) {
      // Lỗi mạng hoặc server – giữ nguyên count hiện tại, không crash app
      const isNetworkError = !error.response && (error.code === 'ECONNABORTED' || error.message?.includes('Network') || error.message?.includes('timeout'));
      if (isNetworkError) {
        console.warn('⚠️ No network – skipping unread count fetch');
      } else {
        console.error('❌ Error fetching unread count from API:', error?.message);
      }
      return 0;
    }
  }, []);

  // 🎯 Tăng unread count
  const incrementUnreadCount = useCallback(() => {
    setUnreadCount(prev => {
      const newCount = prev + 1;
      console.log('⬆️ Unread count incremented:', prev, '→', newCount);
      return newCount;
    });
  }, []);

  // 🎯 Giảm unread count
  const decrementUnreadCount = useCallback(() => {
    setUnreadCount(prev => {
      const newCount = Math.max(0, prev - 1);
      console.log('⬇️ Unread count decremented:', prev, '→', newCount);
      return newCount;
    });
  }, []);

  // 🔄 Reset unread count
  const resetUnreadCount = useCallback(() => {
    setUnreadCount(0);
    console.log('🔄 Unread count reset to 0');
  }, []);

  // 📝 Set unread count từ giá trị ngoài
  const setUnreadCountValue = useCallback((count) => {
    setUnreadCount(count);
    console.log('📝 Unread count set to:', count);
  }, []);

  // 🎧 Setup event listener cho notification changes
  const setupNotificationListener = useCallback(() => {
    const listener = async (data) => {
      console.log('📢 Notification change event received:', data);
      
      switch (data.type) {
        case 'notification_received':
          incrementUnreadCount();
          break;
        case 'notification_read':
          decrementUnreadCount();
          break;
        case 'notification_deleted':
          if (!data.wasRead) {
            decrementUnreadCount();
          }
          break;
        case 'all_marked_read':
          setUnreadCountValue(0);
          break;
        case 'all_cleared':
          setUnreadCountValue(0);
          break;
        case 'sync_from_storage':
          // Khi app quay lại foreground, sync từ storage
          await fetchUnreadCountFromStorage();
          break;
        default:
          break;
      }
    };

    unsubscribeListenerRef.current = notificationEmitter.subscribe(listener);
    console.log('🎧 Notification listener attached');
  }, [incrementUnreadCount, decrementUnreadCount, setUnreadCountValue, fetchUnreadCountFromStorage]);

  // 🔄 Handle app state changes (foreground/background)
  const handleAppStateChange = useCallback(async (nextAppState) => {
    if (
      appStateRef.current.match(/inactive|background/) &&
      nextAppState === 'active'
    ) {
      // App vừa quay lại foreground từ background
      console.log('📱 App returned to foreground - syncing notifications');
      await fetchUnreadCountFromStorage();
    }
    appStateRef.current = nextAppState;
  }, [fetchUnreadCountFromStorage]);

  // 🎬 Setup listeners khi component mount
  React.useEffect(() => {
    // Setup event listener
    setupNotificationListener();

    // Setup app state listener
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    // Fetch initial count
    fetchUnreadCountFromStorage();

    // Cleanup
    return () => {
      if (unsubscribeListenerRef.current) {
        unsubscribeListenerRef.current();
      }
      subscription.remove();
    };
  }, [setupNotificationListener, handleAppStateChange, fetchUnreadCountFromStorage]);

  const value = {
    unreadCount,
    incrementUnreadCount,
    decrementUnreadCount,
    resetUnreadCount,
    setUnreadCountValue,
    fetchUnreadCountFromStorage,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within NotificationProvider');
  }
  return context;
}