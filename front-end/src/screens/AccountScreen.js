import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  Image,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteFCMToken } from '../utils/fcmService'; 

// ✅ Default user - fallback cuối cùng
const DEFAULT_USER = {
  first_name: '',
  last_name: '',
  email: 'Chưa đặt email',
  company: 'Công ty TNHH Dược Kim Đô',
  avatar: null,
};

const GROUP_LABELS = {
  1: 'Owner',
  2: 'Administrator',
  3: 'Customer',
  4: 'Supplier',
  5: 'Nhân Viên Sales',
  6: 'Quản Lý Khu Vực',
  7: 'Quản Lý Chi Nhánh',
  8: 'Nhóm Điều Phối',
  16: 'Nhân Viên Giao Hàng',
  17: 'Thủ Quỹ',
  18: 'Tài Xế Giao Hàng',
  19: 'Thủ Kho',
  20: 'Nhân Viên Nhập Kho',
  21: 'Nhân Viên Xuất Kho',
  22: 'Kế Toán Kho',
  23: 'Kế Toán Văn Phòng',
  24: 'Thống Kê Số Liệu',
  25: 'Kiểm Soát Chất Lượng (GDP)',
  26: 'Kế Toán Trưởng',
  27: 'Nhân Viên Thầu',
};

export default function AccountScreen({ navigation, route }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  
  const isMountedRef = useRef(true);
  const cachedUserRef = useRef(null);
  const loadTimeoutRef = useRef(null);

  useEffect(() => {
    console.log('🔄 AccountScreen mounted');
    isMountedRef.current = true;

    // ✅ Lần đầu: try load user
    initializeUser();

    // ✅ Focus listener - chỉ dùng cache, KHÔNG load lại
    const unsubscribe = navigation.addListener('focus', () => {
      console.log('👀 Screen focused - using cache');
      if (isMountedRef.current && cachedUserRef.current) {
        setUser(cachedUserRef.current);
        setIsLoading(false);
      }
    });

    return () => {
      console.log('🧹 Cleanup');
      isMountedRef.current = false;
      if (unsubscribe) unsubscribe();
      // ✅ Clear timeout nếu còn
      if (loadTimeoutRef.current) {
        clearTimeout(loadTimeoutRef.current);
      }
    };
  }, [navigation]); // ✅ Chỉ dependency navigation, không có route

  useEffect(() => {
    if (user) {
      console.log('👤 AccountScreen user info:', JSON.stringify(user, null, 2));
    }
  }, [user]);

  const initializeUser = async () => {
    console.log('📥 Initializing user...');
    setIsLoading(true);

    // ✅ Ưu tiên 1: Route params (từ lúc login)
    if (route?.params?.user) {
      console.log('✅ Priority 1: Got user from route params');
      cachedUserRef.current = route.params.user;
      setUser(route.params.user);
      setIsLoading(false);
      return;
    }

    // ✅ Ưu tiên 2: AsyncStorage (với timeout chắc chắn)
    try {
      const userData = await Promise.race([
        AsyncStorage.getItem('userData'),
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error('AsyncStorage timeout')),
            3000 // ✅ Tăng thành 3 giây, không nên < 2s
          )
        ),
      ]);

      if (!isMountedRef.current) return;

      if (userData) {
        try {
          const parsedData = JSON.parse(userData);
          cachedUserRef.current = parsedData;
          setUser(parsedData);
          console.log('✅ Priority 2: Loaded from AsyncStorage');
          setIsLoading(false);
          return;
        } catch (parseErr) {
          console.warn('⚠️ JSON parse error:', parseErr);
        }
      }
    } catch (storageErr) {
      console.warn('⚠️ AsyncStorage error:', storageErr.message);
    }

    // ✅ Ưu tiên 3: Cache đã lưu từ trước
    if (isMountedRef.current && cachedUserRef.current) {
      console.log('✅ Priority 3: Using cached user');
      setUser(cachedUserRef.current);
      setIsLoading(false);
      return;
    }

    // ✅ Ưu tiên 4: Default user (fallback cuối cùng)
    if (isMountedRef.current) {
      console.log('✅ Priority 4: Using default user');
      cachedUserRef.current = DEFAULT_USER;
      setUser(DEFAULT_USER);
      setIsLoading(false);
    }
  };

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      // ✅ Delete FCM token
      try {
        await deleteFCMToken();
        console.log('✅ FCM token deleted');
      } catch (fcmErr) {
        console.warn('⚠️ FCM delete error:', fcmErr);
      }

      // ✅ Clear all storage (bao gồm token và username)
      await Promise.all([
        AsyncStorage.removeItem('userData'),
        AsyncStorage.removeItem('auth_token'), // ✅ Xóa token chính xác
        AsyncStorage.removeItem('savedUsername'), // ✅ Xóa username đã lưu
        // Xóa các key cũ nếu có
        AsyncStorage.removeItem('token'),
        AsyncStorage.removeItem('rememberedUser'),
      ]);

      cachedUserRef.current = null;
      console.log('🧹 All cache cleared');

      // ✅ Navigate to Login - bắt buộc phải replace
      if (isMountedRef.current) {
        navigation.replace('Login');
      }
    } catch (err) {
      console.error('❌ Logout error:', err);
      Alert.alert('Lỗi', 'Không thể đăng xuất. Vui lòng thử lại.');
    } finally {
      setIsLoggingOut(false);
    }
  };

  // ✅ Loading state
  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#E53935" />
        <Text style={styles.loadingText}>Đang tải thông tin...</Text>
      </View>
    );
  }

  // ✅ Không nên bao giờ vào state này nữa, nhưng keep để safe
  if (!user) {
    return (
      <View style={styles.loadingContainer}>
        <Icon name="alert-circle-outline" size={60} color="#E53935" />
        <Text style={styles.errorText}>Không thể tải thông tin người dùng</Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => initializeUser()}>
          <Text style={styles.retryText}>Thử lại</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim();
  const department = user.company || 'Công ty TNHH Dược Kim Đô';
  const groupLabel = GROUP_LABELS[Number(user.group_id)] || `Không xác định (${user.group_id || ''})`;

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#C62828" />
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.decorCircle1} />
          <View style={styles.decorCircle2} />

          <Text style={styles.headerTitle}>Tài khoản</Text>

          <View style={styles.profileCard}>
            <View style={styles.avatarContainer}>
              {user.avatar ? (
                <Image source={{ uri: user.avatar }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Icon name="person" size={40} color="#fff" />
                </View>
              )}
              <TouchableOpacity style={styles.editAvatarButton}>
                <Icon name="camera" size={16} color="#fff" />
              </TouchableOpacity>
            </View>

            <Text style={styles.userName}>{fullName || 'Không có tên'}</Text>
            {/* <Text style={styles.userEmail}>{user.email || 'Chưa có email'}</Text> */}
            <Text style={styles.userEmail}>{groupLabel}</Text>

            <View style={styles.userInfoRow}>
              <View style={styles.userInfoItem}>
                <Icon name="briefcase-outline" size={16} color="#666" />
                <Text style={styles.userInfoText}>{department}</Text>
              </View>
            </View>
          </View>
        </View>

        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          <TouchableOpacity
            style={styles.logoutButton}
            onPress={handleLogout}
            disabled={isLoggingOut}
            activeOpacity={0.8}>
            {isLoggingOut ? (
              <>
                <ActivityIndicator size={22} color="#E53935" />
                <Text style={styles.logoutText}>ĐANG ĐĂNG XUẤT...</Text>
              </>
            ) : (
              <>
                <Icon name="log-out-outline" size={22} color="#E53935" />
                <Text style={styles.logoutText}>ĐĂNG XUẤT</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAFAFA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 20,
    paddingHorizontal: 30,
    paddingVertical: 12,
    backgroundColor: '#E53935',
    borderRadius: 8,
  },
  retryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: 60,
    paddingBottom: 30,
    paddingHorizontal: 25,
    borderBottomLeftRadius: 35,
    borderBottomRightRadius: 35,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  decorCircle1: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    top: -30,
    right: -40,
  },
  decorCircle2: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    bottom: 20,
    left: -20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 24,
  },
  profileCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatar: {
    width: 90,
    height: 90,
    borderRadius: 45,
  },
  avatarPlaceholder: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#E53935',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editAvatarButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#E53935',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: '#fff',
  },
  userName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
    textAlign: 'center',
  },
  userEmail: {
    fontSize: 14,
    color: '#666',
    marginBottom: 16,
  },
  userInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    width: '100%',
    justifyContent: 'center',
  },
  userInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userInfoText: {
    fontSize: 13,
    color: '#666',
    marginLeft: 6,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingTop: 24,
  },
  logoutButton: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#E53935',
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#E53935',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  logoutText: {
    color: '#E53935',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    marginLeft: 8,
  },
});