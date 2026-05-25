import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
  Dimensions,
  Platform,
  StatusBar,
  Image,
  ScrollView,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');
const DRAWER_WIDTH = width * 0.75;

export const DrawerContext = React.createContext();

export function DrawerProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const slideAnim = useRef(new Animated.Value(-DRAWER_WIDTH)).current;

  const openDrawer = () => {
    setIsOpen(true);
    Animated.timing(slideAnim, {
      toValue: 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const closeDrawer = () => {
    Animated.timing(slideAnim, {
      toValue: -DRAWER_WIDTH,
      duration: 300,
      useNativeDriver: false,
    }).start(() => {
      setIsOpen(false);
    });
  };

  const toggleDrawer = () => {
    if (isOpen) {
      closeDrawer();
    } else {
      openDrawer();
    }
  };

  return (
    <DrawerContext.Provider value={{ isOpen, openDrawer, closeDrawer, toggleDrawer, slideAnim }}>
      {children}
    </DrawerContext.Provider>
  );
}

export function CustomDrawer() {
  const navigation = useNavigation();
  const { isOpen, closeDrawer, slideAnim } = React.useContext(DrawerContext);
  const [groupId, setGroupId] = useState(null);

  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          setGroupId(Number(user.group_id));
        }
      } catch (error) {
        console.error('Error loading user data:', error);
      }
    };

    if (isOpen) {
      loadUserData();
    }
  }, [isOpen]);

  // Menu items cho tài xế (group_id = 18)
  const driverMenuItems = [
    {
      id: 5,
      title: 'Danh sách chuyến',
      icon: 'car-outline',
      iconColor: '#4CAF50',
      screen: 'WaitingVehiclesScreen',
    },
    {
      id: 6,
      title: 'Thống kê chuyến đã giao',
      icon: 'stats-chart-outline',
      iconColor: '#FF9800',
      screen: 'DriverStatisticScreen',
    },
  ];

  // Menu items cho kho (group_id = 8, 19, 20, 21)
  const warehouseMenuItems = [
    {
      id: 7,
      title: 'Kiểm phiếu nhập kho',
      icon: 'document-text-outline',
      iconColor: '#FF9800',
      screen: 'InboundCheck',
    },
    {
      id: 8,
      title: 'Kiểm phiếu xuất kho',
      icon: 'list-outline',
      iconColor: '#4CAF50',
      screen: 'OutboundCheck',
    },
    {
      id: 9,
      title: 'Kiểm phiếu đổi vị trí hàng hóa',
      icon: 'sync-outline',
      iconColor: '#2196F3',
      screen: 'LocationCheck',
    },
  ];

  // Tất cả menu items (nhân viên, quản lý, v.v.)
  const allMenuItems = [
    {
      id: 1,
      title: 'Tạo đơn hàng',
      icon: 'cart-outline',
      iconColor: '#10B981',
      screen: 'CreateOrderScreen',
    },
    {
      id: 2,
      title: 'Đơn nháp',
      icon: 'clipboard-outline',
      iconColor: '#F59E0B',
      screen: 'OrderDraftScreen',
    },
    {
      id: 3,
      title: 'Danh sách đơn hàng',
      icon: 'cube-outline',
      iconColor: '#3B82F6',
      screen: 'OrderListScreen',
    },
    {
      id: 4,
      title: 'Danh sách khuyến mãi',
      icon: 'pricetag-outline',
      iconColor: '#8B5CF6',
      screen: 'PromotionScreen',
    },
  ];

  // Lọc menu items dựa trên group_id
  const getMenuItems = () => {
    if (groupId === 18) {
      return driverMenuItems;
    }
    // if ([19, 20, 21].includes(groupId)) {
    //   return warehouseMenuItems;
    // }
    return allMenuItems;
  };

  const menuItems = getMenuItems();

  const handleMenuPress = (item) => {
    // Kiểm tra nếu tính năng đang phát triển
    if (item.isDeveloping) {
      Alert.alert(
        'Đang phát triển',
        'Chức năng này đang được phát triển, vui lòng quay lại sau!',
        [
          {
            text: 'Đã hiểu',
            onPress: () => console.log('User acknowledged development'),
            style: 'default',
          },
        ],
        { cancelable: false }
      );
      return;
    }

    closeDrawer();
    setTimeout(() => {
      navigation.navigate(item.screen);
    }, 300);
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <TouchableOpacity
        style={styles.backdrop}
        activeOpacity={1}
        onPress={closeDrawer}
      />

      {/* Drawer */}
      <Animated.View
        style={[
          styles.drawer,
          {
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        {/* Header với Logo - giống Header style */}
        <View style={styles.drawerHeader}>
          {/* Decorative Circles */}
          <View style={styles.decorCircle1} />
          <View style={styles.decorCircle2} />

          <View style={styles.headerContent}>
            <View style={styles.logoCard}>
              <Image
                source={require('../../assets/logo-kimdo.jpeg')}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>

            <TouchableOpacity 
              onPress={closeDrawer} 
              activeOpacity={0.7} 
              style={styles.closeButton}
            >
              <Icon name="close" size={24} color="#fff" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Menu Items */}
        <ScrollView 
          style={styles.drawerContent}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
        >
          <View style={styles.menuSection}>
            {menuItems.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.drawerMenuItem, item.isDeveloping && styles.menuItemDisabled]}
                onPress={() => handleMenuPress(item)}
                activeOpacity={0.65}
              >
                <View style={[styles.menuIconBox, { backgroundColor: `${item.iconColor}20` }]}>
                  <Icon name={item.icon} size={22} color={item.iconColor} />
                </View>
                <View style={styles.menuTextWrapper}>
                  <Text style={styles.menuItemText}>{item.title}</Text>
                  {item.isDeveloping && (
                    <Text style={styles.developingBadge}>Đang phát triển</Text>
                  )}
                </View>
                <Icon name="chevron-forward" size={18} color="#D32F2F" />
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Footer */}
        <View style={styles.drawerFooter}>
          <Text style={styles.footerText}>Version 1.2.0</Text>
        </View>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 99,
  },
  drawer: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: DRAWER_WIDTH,
    backgroundColor: '#fff',
    zIndex: 100,
    flexDirection: 'column',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 2, height: 0 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: {
        elevation: 8,
      },
    }),
  },
  drawerHeader: {
    backgroundColor: '#D32F2F',
    paddingTop: Platform.OS === 'ios' ? 50 : StatusBar.currentHeight + 10,
    paddingHorizontal: 16,
    paddingBottom: 20,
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
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  logoCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 8,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
    }),
  },
  logoImage: {
    width: 100,
    height: 28,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  drawerContent: {
    flex: 1,
  },
  menuSection: {
    paddingVertical: 16,
    paddingHorizontal: 12,
  },
  drawerMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  menuItemDisabled: {
    opacity: 0.7,
  },
  menuIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuTextWrapper: {
    flex: 1,
  },
  menuItemText: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '600',
  },
  developingBadge: {
    fontSize: 11,
    color: '#F59E0B',
    fontWeight: '600',
    marginTop: 2,
  },
  drawerFooter: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    backgroundColor: '#F8F9FA',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
    marginBottom: 4,
  },
  footerVersion: {
    fontSize: 11,
    color: '#999',
    fontWeight: '500',
  },
}); 