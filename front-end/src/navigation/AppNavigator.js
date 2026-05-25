import React, { useEffect, useState, useRef } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { View, Text, StyleSheet, Platform, Animated } from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DrawerProvider, CustomDrawer } from '../components/CustomDrawer';

// Screens
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import HomeScreen from '../screens/HomeScreen';

import DeliveryScreen from '../screens/DeliveryScreen';

import WarehouseScreen from '../screens/WarehouseScreen';
import AccountScreen from '../screens/AccountScreen';
import InboundCheckScreen from '../screens/warehouse/InboundCheckScreen';
import OutboundCheckScreen from '../screens/warehouse/OutboundCheckScreen';
import LocationCheckScreen from '../screens/warehouse/LocationCheckScreen';
import TransferCheckScreen from '../screens/warehouse/TransferCheckScreen';
import WarehouseCheckScreen from '../screens/warehouse/WarehouseCheckScreen';
import InventoryReportScreen from '../screens/warehouse/InventoryReportScreen';

// Delivery
import WaitingVehiclesScreen from '../screens/Delivery/WaitingVehiclesScreen';
import LoadingGoodsScreen from '../screens/Delivery/LoadingGoodsScreen';
import DeliveryOrdersListScreen from '../screens/Delivery/DeliveryOrdersListScreen';
import DeliveryConfirmationScreen from '../screens/Delivery/DeliveryConfirmationScreen';
import OrderLoadingDetailScreen from '../screens/Delivery/OrderLoadingDetailScreen';
import TripSummaryScreen from '../screens/Delivery/TripSummaryScreen';
import TripDetailScreen from '../screens/Delivery/TripDetailScreen';
import DriverStatisticScreen from '../screens/Delivery/DriverStatisticScreen';
import OrderTimelineScreen from '../screens/Delivery/OrderTimelineScreen';

// Inbound
import InboundDetailScreen from '../screens/warehouse/inbound/InboundDetailScreen';
import InboundQRScanScreen from '../screens/warehouse/inbound/InboundQRScanScreen';
import InboundConfirmScreen from '../screens/warehouse/inbound/InboundConfirmScreen';

// Outbound
import OutboundDetailScreen from '../screens/warehouse/outbound/OutboundDetailScreen';
import OutboundQRScanScreen from '../screens/warehouse/outbound/OutboundQRScanScreen';
import OutboundConfirmScreen from '../screens/warehouse/outbound/OutboundConfirmScreen';

// Location
import LocationDetailScreen from '../screens/warehouse/location/LocationDetailScreen';
import LocationQRScanScreen from '../screens/warehouse/location/LocationQRScanScreen';
import LocationConfirmScreen from '../screens/warehouse/location/LocationConfirmScreen';

// ERP
import ERPScreen from '../screens/ERPScreen';
import CreateOrderScreen from '../screens/ERP/Order/CreateOrderScreen';
import OrderListScreen from '../screens/ERP/Order/OrderListScreen';
import OrderDetailScreen from '../screens/ERP/Order/OrderDetailScreen';
import UpdateCoordinatorScreen from '../screens/ERP/Order/UpdateCoordinatorScreen';
import AddPaymentScreen from '../screens/ERP/Order/AddPaymentScreen';
import PromotionScreen from '../screens/Promotion/PromotionScreen';
import OrderDraftScreen from '../screens/ERP/OrderDraft/OrderDraftScreen'
import OrderDraftDetailScreen from '../screens/ERP/OrderDraft/OrderDraftDetailScreen'
import PromotionDetailScreen from '../screens/Promotion/PromotionDetailScreen';

import  CreateReconciliationScreen from '../screens/Delivery/CreateReconciliationScreen'
import  CreateDetailReconciliationScreen from '../screens/Delivery/CreateDetailReconciliationScreen'
import NotificationScreen from '../screens/Notification/NotificationScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const CustomTabBarIcon = ({ focused, iconName, label }) => {
  const scaleValue = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleValue, {
        toValue: focused ? 1.08 : 1,
        useNativeDriver: true,
        friction: 8,
      }),
      Animated.timing(opacity, {
        toValue: focused ? 1 : 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [focused]);

  return (
    <View style={styles.tabItemContainer}>
      <Animated.View
        style={[styles.iconWrapper, { transform: [{ scale: scaleValue }] }]}
      >
        <Animated.View style={[styles.iconBackground, { opacity }]} />
        <Icon
          name={focused ? iconName.replace('-outline', '') : iconName}
          size={24}
          color={focused ? '#FF6B6B' : '#95A5A6'}
        />
      </Animated.View>
      <Text style={[styles.tabLabel, focused && styles.tabLabelActive]}>
        {label}
      </Text>
    </View>
  );
};

// ==========================
// BOTTOM TABS WITH PERMISSIONS
// ==========================
function MainTabs() {
  const [groupId, setGroupId] = useState(null);

  useEffect(() => {
    const fetchUser = async () => {
      const userData = await AsyncStorage.getItem('userData');
      if (userData) {
        const user = JSON.parse(userData);
        setGroupId(Number(user.group_id));
        console.log('group_id:', user.group_id);
      }
    };
    fetchUser();
  }, []);

  if (groupId === null) return null;

  const khoAccess       = [1, 2, 8,  19, 20, 21];
  const khuyenmaiAccess = [1, 2, 5, 8];

  
  const giaovanAccess   = [1, 2, 16, 18];
  const erpAccess       = [1, 2, 5, 6, 8,17,7,19,20,21,22,23,24,25,26,27];
  const homeAccess      = [1, 2, 18, 5, 6, 8,17,7,19,20,21,22,23,24,25,26,27];
  
  

// 1	Owner 
// 2	Administrator
// 3	Customer
// 4	Supplier
// 5	Nhân Viên Sales
// 6	Quản Lý Khu Vực
// 18	Tài Xế Giao Hàng
// 8	Nhóm Điều Phối 
// 17	Thủ Quỹ
// 7	Quản Lý Chi Nhánh
// 16	Nhân Viên Giao Hàng
// 19	Thủ Kho
// 20	Nhân Viên Nhập Kho
// 21	Nhân Viên Xuất Kho
// 22	Kế Toán Kho
// 23	Kế Toán Văn Phòng
// 24	Thống Kê Số Liệu
// 25	Kiểm Soát Chất Lượng (GDP)
// 26	Kế Toán Trưởng
// 27	Nhân Viên Thầu


  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: styles.tabBar,
        tabBarHideOnKeyboard: true,
      }}
    >
      {/* Trang Home, Nhân viên Sales và Tài xế có quyền truy cập */}
      {homeAccess.includes(groupId) && (
        <Tab.Screen
          name="Home"
          component={HomeScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <CustomTabBarIcon
                focused={focused}
                iconName="home"
                label="Trang chủ"
              />
            ),
          }}
        />
      )}

      {erpAccess.includes(groupId) && (
        <Tab.Screen
          name="ERP"
          component={ERPScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <CustomTabBarIcon
                focused={focused}
                iconName="cube-outline"
                label="Đơn hàng"
              />
            ),
          }}
        />
      )} 

      
      {/* Kho hàng */}
       {/* {khoAccess.includes(groupId) && (
        <Tab.Screen
          name="Warehouse"
          component={WarehouseScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <CustomTabBarIcon
                focused={focused}
                iconName="cube-outline"
                label="Kho hàng"
              />
            ),
          }}
        />
      )}  */}





      {/* Giao hàng: Tài xế có quyền truy cập */}
     {giaovanAccess.includes(groupId) && (
        <Tab.Screen
          name="Delivery"
          component={DeliveryScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <CustomTabBarIcon
                focused={focused}
                iconName="car-outline"
                label="Giao hàng"
              />
            ),
          }}
        />
      )} 

      {/* Tài khoản */}
      <Tab.Screen
        name="Account"
        component={AccountScreen}
        options={{
          tabBarIcon: ({ focused }) => (
            <CustomTabBarIcon
              focused={focused}
              iconName="person-circle-outline"
              label="Tài khoản"
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

// ==========================
// STACK NAVIGATOR WITH DRAWER OVERLAY
// ==========================
function RootNavigator() {
  return (
    <>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="HomeScreen" component={HomeScreen} />

        {/* Delivery */}
        <Stack.Screen name="LoadingGoodsScreen" component={LoadingGoodsScreen} />
        <Stack.Screen name="DeliveryOrdersListScreen" component={DeliveryOrdersListScreen} />
        <Stack.Screen name="DeliveryConfirmationScreen" component={DeliveryConfirmationScreen} />
        <Stack.Screen name="OrderLoadingDetailScreen" component={OrderLoadingDetailScreen} />
        <Stack.Screen name="TripSummaryScreen" component={TripSummaryScreen} />
        <Stack.Screen name="TripDetailScreen" component={TripDetailScreen} />
        <Stack.Screen name="OrderTimelineScreen" component={OrderTimelineScreen} />
        <Stack.Screen name="WaitingVehiclesScreen" component={WaitingVehiclesScreen} />
        <Stack.Screen name="DriverStatisticScreen" component={DriverStatisticScreen} />
        <Stack.Screen name="CreateReconciliationScreen" component={CreateReconciliationScreen} />
        <Stack.Screen name="CreateDetailReconciliationScreen" component={CreateDetailReconciliationScreen} />

        {/* Warehouse */}
        <Stack.Screen name="InboundCheck" component={InboundCheckScreen} />
        <Stack.Screen name="OutboundCheck" component={OutboundCheckScreen} />
        <Stack.Screen name="LocationCheck" component={LocationCheckScreen} />
        <Stack.Screen name="TransferCheck" component={TransferCheckScreen} />
        <Stack.Screen name="WarehouseCheck" component={WarehouseCheckScreen} />
        <Stack.Screen name="InventoryReport" component={InventoryReportScreen} />

        {/* Inbound */}
        <Stack.Screen name="InboundDetail" component={InboundDetailScreen} />
        <Stack.Screen name="InboundQRScan" component={InboundQRScanScreen} />
        <Stack.Screen name="InboundConfirm" component={InboundConfirmScreen} />

        {/* Outbound */}
        <Stack.Screen name="OutboundDetail" component={OutboundDetailScreen} />
        <Stack.Screen name="OutboundQRScan" component={OutboundQRScanScreen} />
        <Stack.Screen name="OutboundConfirm" component={OutboundConfirmScreen} />

        {/* Location */}
        <Stack.Screen name="LocationDetail" component={LocationDetailScreen} />
        <Stack.Screen name="LocationQRScan" component={LocationQRScanScreen} />
        <Stack.Screen name="LocationConfirm" component={LocationConfirmScreen} />

        {/* ERP */}
        <Stack.Screen name="CreateOrderScreen" component={CreateOrderScreen} />
        <Stack.Screen name="OrderListScreen" component={OrderListScreen} />
        <Stack.Screen name="OrderDetailScreen" component={OrderDetailScreen} />
        <Stack.Screen name="UpdateCoordinatorScreen" component={UpdateCoordinatorScreen} />
        <Stack.Screen name="AddPaymentScreen" component={AddPaymentScreen} />
        <Stack.Screen name="OrderDraftScreen" component={OrderDraftScreen} />
        <Stack.Screen name="OrderDraftDetailScreen" component={OrderDraftDetailScreen} />

        <Stack.Screen name="PromotionDetail" component={PromotionDetailScreen} />
        <Stack.Screen name="PromotionScreen" component={PromotionScreen} />

        <Stack.Screen name="NotificationScreen" component={NotificationScreen} />

      </Stack.Navigator>
      
      {/* CustomDrawer INSIDE NavigationContainer context */}
      <CustomDrawer />
    </>
  );
}

// ==========================
// MAIN NAVIGATOR
// ==========================
export default function AppNavigator() {
  return (
    <DrawerProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </DrawerProvider>
  );
}

// ==========================
// STYLE
// ==========================
const styles = StyleSheet.create({
  tabBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: Platform.OS === 'ios' ? 88 : 88,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 0,
    paddingBottom: Platform.OS === 'ios' ? 28 : 10,
    paddingTop: 12,
    paddingHorizontal: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.08,
        shadowRadius: 16,
      },
      android: {
        elevation: 16,
      },
    }),
  },
  tabItemContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    paddingVertical: 4,
    minWidth: 65,
  },
  iconWrapper: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  iconBackground: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFE8E8',
  },
  tabLabel: {
    fontSize: 12,
    color: '#95A5A6',
    fontWeight: '500',
    marginTop: 1,
    textAlign: 'center',
    maxWidth: 65,
  },
  tabLabelActive: {
    color: '#FF6B6B',
    fontWeight: '600',
  },
});