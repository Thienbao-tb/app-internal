import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  StatusBar,
  Image,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { useNotification } from './NotificationContext';

export default function CustomHeader({
  title,
  subtitle,
  showBack = false,
  onBack,
  showMenu = false,
  onMenu,
  rightIcon,
  onRightPress,
  rightComponent,
  rightButtons,
  showDecorations = true,
  variant = 'default',
  showLogo = false,
  showNotification = false,
  onNotificationPress,
  notificationCount: propNotificationCount = 0,
  showNavigation = false,
  onNavigationPress,
  navigation,
}) {
  const navigationHook = useNavigation();
  const nav = navigation || navigationHook;
  
  // 🎯 unreadCount từ Context (nguồn dữ liệu là API)
  const { unreadCount } = useNotification();

  const getHeaderHeight = () => {
    switch (variant) {
      case 'large':
        return styles.headerLarge;
      case 'small':
        return styles.headerSmall;
      default:
        return styles.headerDefault;
    }
  };

  const getTitleSize = () => {
    switch (variant) {
      case 'large':
        return styles.titleLarge;
      case 'small':
        return styles.titleSmall;
      default:
        return styles.titleDefault;
    }
  };

  const handleLogoPress = () => {
    console.log('handleLogoPress - nav:', nav);
    if (nav) {
      nav.reset({
        index: 0,
        routes: [{ name: 'MainTabs', params: { screen: 'Home' } }],
      });
    }
  };

  const handleNotificationPress = () => {
    console.log('=== handleNotificationPress ===');
    
    if (nav && typeof nav.navigate === 'function') {
      try {
        nav.navigate('NotificationScreen');
        console.log('Navigation called successfully');
      } catch (error) {
        console.error('Navigation error:', error);
        Alert.alert('Lỗi', error.message);
      }
    } else {
      Alert.alert(
        'Lỗi',
        'Không thể điều hướng - navigation không hợp lệ',
        [{ text: 'Đã hiểu' }],
        { cancelable: false }
      );
    }
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#C62828" />
      <View style={[styles.header, getHeaderHeight()]}>
        {showDecorations && (
          <>
            <View style={styles.decorCircle1} />
            <View style={styles.decorCircle2} />
          </>
        )}

        {/* Left Button */}
        <View style={styles.leftContainer}>
          {showBack && (
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onBack}
              activeOpacity={0.7}
            >
              <Icon name="arrow-back" size={24} color="#fff" />
            </TouchableOpacity>
          )}
          {showMenu && (
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onMenu}
              activeOpacity={0.7}
            >
              <Icon name="menu" size={28} color="#fff" />
            </TouchableOpacity>
          )}
          {showNavigation && (
            <TouchableOpacity
              style={styles.iconButton}
              onPress={onNavigationPress}
              activeOpacity={0.7}
            >
              <Icon name="menu" size={24} color="#fff" />
            </TouchableOpacity>
          )}
        </View>

        {/* Title & Subtitle / Logo */}
        <View style={styles.centerContainer}>
          {showLogo ? (
            <View 
              style={styles.logoCard}
              onPress={handleLogoPress}
              activeOpacity={0.8}
            >
              <Image
                source={require('../../assets/logo-kimdo.jpeg')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
          ) : (
            <>
              <Text style={[styles.title, getTitleSize()]} numberOfLines={1}>
                {title}
              </Text>
              {subtitle && (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              )}
            </>
          )}
        </View>

        {/* Right Container */}
        <View style={styles.rightContainer}>
          {rightComponent ? (
            rightComponent
          ) : rightButtons && rightButtons.length > 0 ? (
            <View style={styles.rightButtonsContainer}>
              {rightButtons.map((btn, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.iconButton,
                    btn.disabled && styles.iconButtonDisabled
                  ]}
                  onPress={btn.onPress}
                  disabled={btn.disabled}
                  activeOpacity={0.7}
                >
                  <Icon 
                    name={btn.icon} 
                    size={24} 
                    color={btn.disabled ? "#999" : "#fff"} 
                  />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <>
              {showNotification && (
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={handleNotificationPress}
                  activeOpacity={0.7}
                >
                  <Icon name="notifications-outline" size={22} color="#fff" />
                  {/* ✨ Hiển thị badge dựa vào unreadCount từ context */}
                  {unreadCount > 0 && (
                    <View style={styles.notificationBadge}>
                      <Text style={styles.notificationBadgeText}>
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              )}

              {rightIcon && onRightPress && (
                <TouchableOpacity
                  style={styles.iconButton}
                  onPress={onRightPress}
                  activeOpacity={0.7}
                >
                  <Icon name={rightIcon} size={24} color="#fff" />
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight + 10,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    position: 'relative',
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  headerDefault: {
    paddingBottom: 20,
  },
  headerLarge: {
    paddingBottom: 30,
  },
  headerSmall: {
    paddingBottom: 16,
  },
  decorCircle1: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    top: -30,
    right: -30,
  },
  decorCircle2: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    bottom: -20,
    left: -20,
  },
  leftContainer: {
    width: 50,
    alignItems: 'flex-start',
    zIndex: 10,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    zIndex: 10,
  },
  rightContainer: {
    minWidth: 50,
    alignItems: 'flex-end',
    zIndex: 10,
  },
  rightButtonsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  iconButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    opacity: 0.5,
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#FF5722',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: '#D32F2F',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.3,
        shadowRadius: 2,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  notificationBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
    textAlign: 'center',
  },
  title: {
    color: '#fff',
    fontWeight: 'bold',
    textAlign: 'center',
  },
  titleDefault: {
    fontSize: 20,
  },
  titleLarge: {
    fontSize: 24,
  },
  titleSmall: {
    fontSize: 18,
  },
  subtitle: {
    fontSize: 13,
    color: '#FFCDD2',
    marginTop: 4,
    textAlign: 'center',
  },
  logoCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 10,
    elevation: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  logoImage: {
    width: 140,
    height: 40,
  },
});