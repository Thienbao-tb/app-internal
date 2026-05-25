import React, { useContext } from 'react';

import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import CustomHeader from '../components/CustomHeader';
import { DrawerContext } from '../components/CustomDrawer';
export default function WarehouseScreen({ navigation }) {
   const { toggleDrawer } = useContext(DrawerContext);
  const menuItems = [
    {
      id: 1,
      title: 'Kiểm phiếu nhập kho',
      icon: 'document-text-outline',
      iconColor: '#FF9800',
      screen: 'InboundCheck',
    },
    {
      id: 2,
      title: 'Kiểm phiếu xuất kho',
      icon: 'list-outline',
      iconColor: '#4CAF50',
      screen: 'OutboundCheck',
    },
    {
      id: 3,
      title: 'Kiểm phiếu đổi vị trí hàng hóa',
      icon: 'sync-outline',
      iconColor: '#2196F3',
      screen: 'LocationCheck',
    },
    // {
    //   id: 4,
    //   title: 'Kiểm phiếu chuyển hàng',
    //   icon: 'people-outline',
    //   iconColor: '#FFC107',
    //   screen: 'TransferCheck',
    // },
    // {
    //   id: 5,
    //   title: 'Kiểm kho',
    //   icon: 'document-outline',
    //   iconColor: '#03A9F4',
    //   screen: 'WarehouseCheck',
    // },
    // {
    //   id: 6,
    //   title: 'Xuất nhập tồn',
    //   icon: 'clipboard-outline',
    //   iconColor: '#009688',
    //   screen: 'InventoryReport',
    // },
  ];

  const handleMenuPress = (screen) => {
    if (navigation && screen) {
      navigation.navigate(screen);
      console.log(`Navigate to ${screen}`);
    }
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <View style={styles.container}>
        {/* Header */}
        <CustomHeader
    showLogo={true}
    showNotification={true}
    onNotificationPress={() => navigation.navigate('NotificationScreen')}
    showNavigation={true}
    onNavigationPress={toggleDrawer}
  />

        {/* Menu List */}
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.menuContainer}>
            {menuItems.map((item, index) => (
              <React.Fragment key={item.id}>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => handleMenuPress(item.screen)}
                  activeOpacity={0.7}>
                  <View style={styles.menuItemLeft}>
                    <View style={[styles.iconContainer, { backgroundColor: item.iconColor + '15' }]}>
                      <Icon 
                        name={item.icon} 
                        size={26} 
                        color={item.iconColor} 
                      />
                    </View>
                    <Text style={styles.menuItemText}>{item.title}</Text>
                  </View>
                  <Icon 
                    name="chevron-forward-outline" 
                    size={20} 
                    color="#999" 
                  />
                </TouchableOpacity>
                {index < menuItems.length - 1 && <View style={styles.divider} />}
              </React.Fragment>
            ))}
          </View>

        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  header: {
    backgroundColor: '#D32F2F',
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 24,
  },
  menuContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#fff',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  menuItemText: {
    fontSize: 16,
    color: '#333',
    fontWeight: '500',
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginLeft: 80,
  },
  infoCard: {
    backgroundColor: '#FFF3E0',
    borderRadius: 12,
    padding: 16,
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FFE0B2',
  },
  infoIconContainer: {
    marginRight: 12,
  },
  infoText: {
    fontSize: 14,
    color: '#666',
    flex: 1,
    lineHeight: 20,
  },
});