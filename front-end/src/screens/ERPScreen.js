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

const menuItems = [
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
    iconColor: '#FF9800',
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

export default function ERPScreen({ navigation }) {
  const { toggleDrawer } = useContext(DrawerContext);

  const handleMenuPress = screen => {
    if (navigation && screen) {
      navigation.navigate(screen);
    }
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <View style={styles.container}>
        <CustomHeader
          showLogo={true}
          showNotification={true}
          onNotificationPress={() => navigation.navigate('NotificationScreen')}
          showNavigation={true}
          onNavigationPress={toggleDrawer}
        />

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.menuContainer}>
            {menuItems.map((item, index) => (
              <React.Fragment key={item.id}>
                <TouchableOpacity
                  style={styles.menuItem}
                  onPress={() => handleMenuPress(item.screen)}
                  activeOpacity={0.7}
                >
                  <View style={styles.menuItemLeft}>
                    <View
                      style={[
                        styles.iconContainer,
                        { backgroundColor: item.iconColor + '15' },
                      ]}
                    >
                      <Icon name={item.icon} size={26} color={item.iconColor} />
                    </View>
                    <Text style={styles.menuItemText}>{item.title}</Text>
                  </View>
                  <Icon name="chevron-forward-outline" size={20} color="#999" />
                </TouchableOpacity>

                {index < menuItems.length - 1 && (
                  <View style={styles.divider} />
                )}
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
});
