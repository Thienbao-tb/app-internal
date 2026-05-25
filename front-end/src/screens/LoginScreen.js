import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Image,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { postApi } from '../utils/ApiUtils';
import { ApiUrl, API_URL } from '../constant/ApiConfig';
import { saveToken, getToken } from '../utils/UserUtil';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';
import { getFCMToken } from '../utils/fcmService';
import { useInAppUpdate, UpdateModal } from '../utils/inAppUpdate';


export default function LoginScreen({ navigation, route }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [usernameFocused, setUsernameFocused] = useState(false);
  const { updateVisible, startUpdate, dismissUpdate } = useInAppUpdate();
  const [passwordFocused, setPasswordFocused] = useState(false);

  // ✅ Kiểm tra token còn hợp lệ không (dùng fetch để POST)
  const checkTokenValidity = useCallback(async () => {
    try {
      const token = await getToken();
      if (!token) {
        return false;
      }
      const response = await fetch(`${API_URL}/check-token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });

      const resData = await response.json();

      if (response.ok && resData.status === 'success' && resData.user) {
        console.log('✅ Token is valid');
        // Lưu lại user data
        await AsyncStorage.setItem('userData', JSON.stringify(resData.user));
        
        // Cập nhật FCM Token
        try {
          await getFCMToken();
        } catch (fcmError) {
          console.warn('⚠️ FCM Token error:', fcmError);
        }

        // Chuyển hướng
        navigation.replace('MainTabs', { user: resData.user });
        return true;
      } else {
        console.log('❌ Token is invalid');
        return false;
      }
    } catch (error) {
      console.log('⚠️ Check token error:', error);
      return false;
    }
  }, [navigation]);

  const handleLogin = useCallback(async () => {
    if (!username || !password) {
      Toast.show({
        type: 'error',
        text1: 'Thiếu thông tin',
        text2: 'Vui lòng nhập tên đăng nhập và mật khẩu!',
        position: 'top',
      });
      return;
    }

    setLoading(true);

    try {
      // 1. Đăng nhập
      const formData = { username, password };
      const response = await postApi(ApiUrl.LOGIN, formData);
      const resData = typeof response === 'string' ? JSON.parse(response) : response;

      if (resData.status === 'success') {
        // Lưu token và user data
        await saveToken(resData.token);
        await AsyncStorage.setItem('userData', JSON.stringify(resData.user));

        // 2. Lấy và gửi FCM Token
        try {
          await getFCMToken();
        } catch (fcmError) {
          console.warn('⚠️ FCM Token error:', fcmError);
        }

        // 3. Chuyển hướng
        navigation.replace('MainTabs', { user: resData.user });
      } else if (resData.message && resData.message.includes('không có quyền truy cập')) {
        Toast.show({
          type: 'error',
          text1: 'Quyền truy cập',
          text2: 'Không có quyền truy cập',
          position: 'top',
          visibilityTime: 5000,
        });
      } else {
        Toast.show({
          type: 'error',
          text1: 'Đăng nhập thất bại',
          text2: resData.message || 'Sai thông tin đăng nhập',
          position: 'top',
        });
      }
    } catch (error) {
      console.log('🔥 LOGIN ERROR:', error);
      Toast.show({
        type: 'error',
        text1: 'Lỗi kết nối',
        text2: 'Không thể kết nối tới máy chủ, vui lòng thử lại!',
        position: 'top',
      });
    } finally {
      setLoading(false);
    }
  }, [username, password, navigation]);

  // ✅ Auto-login: Ưu tiên check token, nếu không có thì thử saved credentials
  useEffect(() => {
    const initializeAuth = async () => {
      let shouldShowLogin = true;
      
      try {
        // Bước 1: Kiểm tra token đã lưu
        const token = await getToken();
        if (token) {
          console.log('🔑 Found saved token, checking validity...');
          const isValid = await checkTokenValidity();
          if (isValid) {
            // Token hợp lệ, đã chuyển hướng - KHÔNG hiển thị login form
            shouldShowLogin = false;
            return;
          }
          console.log('⚠️ Token expired or invalid, showing login form');
        }
      } catch (error) {
        console.log('⚠️ Initialize auth error:', error);
      } finally {
        // Chỉ set loading = false nếu cần hiển thị form đăng nhập
        if (shouldShowLogin) {
          setLoading(false);
        }
      }
    };
    initializeAuth();
  }, [checkTokenValidity]);

  useEffect(() => {
    if (route?.params?.registeredUsername) {
      setUsername(route.params.registeredUsername);
      setPassword('');
    }

    if (route?.params?.registeredSuccess) {
      Toast.show({
        type: 'success',
        text1: 'Đăng ký thành công',
        text2: 'Bạn có thể đăng nhập bằng tài khoản vừa tạo.',
        position: 'top',
      });

      navigation.setParams({
        registeredUsername: undefined,
        registeredSuccess: undefined,
      });
    }
  }, [navigation, route?.params?.registeredSuccess, route?.params?.registeredUsername]);

  // Loading screen
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#E53935" />
        <Text style={{ marginTop: 12, color: '#555', fontSize: 15 }}>Đang đăng nhập...</Text>
      </View>
    );
  }

  // Login form
  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#C62828" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.container}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.logoCard}>
              <Image
                source={require('../../assets/logo-kimdo.jpeg')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.welcomeText}>Chào mừng trở lại</Text>
            <Text style={styles.subtitleText}>Đăng nhập để tiếp tục</Text>
            <View style={styles.decorCircle1} />
            <View style={styles.decorCircle2} />
          </View>

          {/* Form */}
          <View style={styles.formCard}>
            {/* Username */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Tên đăng nhập</Text>
              <View
                style={[
                  styles.inputWrapper,
                  usernameFocused && styles.inputWrapperFocused,
                ]}
              >
                <View style={styles.inputIconContainer}>
                  <Icon
                    name="person-outline"
                    size={22}
                    color={usernameFocused ? '#E53935' : '#999'}
                  />
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Nhập tên đăng nhập"
                  placeholderTextColor="#999"
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  onFocus={() => setUsernameFocused(true)}
                  onBlur={() => setUsernameFocused(false)}
                />
              </View>
            </View>

            {/* Password */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Mật khẩu</Text>
              <View
                style={[
                  styles.inputWrapper,
                  passwordFocused && styles.inputWrapperFocused,
                ]}
              >
                <View style={styles.inputIconContainer}>
                  <Icon
                    name="lock-closed-outline"
                    size={22}
                    color={passwordFocused ? '#E53935' : '#999'}
                  />
                </View>
                <TextInput
                  style={[styles.input, styles.passwordInput]}
                  placeholder="Nhập mật khẩu"
                  placeholderTextColor="#999"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => setPasswordFocused(false)}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(!showPassword)}
                  style={styles.eyeIcon}
                >
                  <Icon
                    name={showPassword ? 'eye-outline' : 'eye-off-outline'}
                    size={24}
                    color="#999"
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Login Button */}
            <TouchableOpacity
              style={styles.loginButton}
              onPress={() => handleLogin()}
              activeOpacity={0.8}
            >
              <Text style={styles.loginButtonText}>ĐĂNG NHẬP</Text>
              
            </TouchableOpacity>

            {/* <View style={styles.registerContainer}>
              <Text style={styles.registerText}>Chưa có tài khoản?</Text>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => navigation.navigate('Register')}
              >
                <Text style={styles.registerLink}>Đăng ký ngay</Text>
              </TouchableOpacity>
            </View> */}

            {/* Support */}
            {/* <View style={styles.supportContainer}>
              <Icon
                name="help-circle-outline"
                size={18}
                color="#666"
                style={styles.supportIcon}
              />
              <Text style={styles.supportText}>Cần hỗ trợ? </Text>
              <TouchableOpacity activeOpacity={0.7}>
                <Text style={styles.supportLink}>Liên hệ IT</Text>
              </TouchableOpacity>
            </View> */}
          </View>

          {/* Footer */}
          <Text style={styles.footer}>© 2025 Công ty TNHH Dược Kim Đô</Text>
          <Text style={styles.footerVersion}>Version 1.2.0</Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <UpdateModal
        visible={updateVisible}
        onUpdate={startUpdate}
        onDismiss={dismissUpdate}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FAFAFA' },
  scrollContent: { flexGrow: 1 },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: 60,
    paddingBottom: 50,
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
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -30,
    right: -40,
  },
  decorCircle2: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255,255,255,0.06)',
    bottom: 20,
    left: -20,
  },
  logoCard: { backgroundColor: '#fff', borderRadius: 20, padding: 16, marginBottom: 24, elevation: 8 },
  logoImage: { width: 180, height: 60 },
  welcomeText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitleText: { fontSize: 15, color: '#FFCDD2', textAlign: 'center' },
  formCard: {
    backgroundColor: '#fff',
    margin: 20,
    marginTop: -25,
    borderRadius: 28,
    padding: 28,
    elevation: 8,
  },
  inputGroup: { marginBottom: 22 },
  label: { fontSize: 14, fontWeight: '600', color: '#333', marginBottom: 10, marginLeft: 4 },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E8E8E8',
    borderRadius: 16,
    backgroundColor: '#F8F8F8',
    height: 56,
  },
  inputWrapperFocused: { borderColor: '#E53935', backgroundColor: '#FFF' },
  inputIconContainer: { width: 48, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, height: 56, fontSize: 16, color: '#333', paddingRight: 16 },
  passwordInput: { paddingRight: 56 },
  eyeIcon: { position: 'absolute', right: 0, padding: 16 },
  loginButton: {
    backgroundColor: '#E53935',
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 28,
    elevation: 6,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 1.2,
    marginRight: 8,
  },
  loginButtonIcon: { marginTop: 2 },
  registerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -8,
    marginBottom: 28,
  },
  registerText: { fontSize: 14, color: '#666', marginRight: 6 },
  registerLink: { fontSize: 14, color: '#D32F2F', fontWeight: '700' },
  footer: { textAlign: 'center', fontSize: 12, color: '#999', marginTop: 24, marginBottom: 8 },
  footerVersion: { textAlign: 'center', fontSize: 11, color: '#BBB', marginBottom: 30 },
});