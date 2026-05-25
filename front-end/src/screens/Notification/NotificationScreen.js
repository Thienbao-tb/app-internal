import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Alert,
  Animated,
  Modal,
  Platform,
  ScrollView,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import Toast from 'react-native-toast-message';
import { useFocusEffect } from '@react-navigation/native';
import CustomHeader from '../../components/CustomHeader';
import { useNotification } from '../../components/NotificationContext';
import {
  fetchNotificationsApi,
  markNotificationAsReadApi,
  markAllNotificationsAsReadApi,
  deleteNotificationApi,
  deleteReadNotificationsApi,
} from '../../utils/notificationApi';

// Map trạng thái thành icon, màu và nhãn
// Dữ liệu từ API: các trường sale_status / payment_status nằm trong notification.data
const getNotificationStyle = (notification) => {
  const notification_type = notification.notification_type;
  const sale_status = notification.data?.sale_status ?? notification.sale_status;
  const payment_status = notification.data?.payment_status ?? notification.payment_status;

  if (notification_type === 'order_status') {
    const statusMap = {
      new_order: { color: '#10B981', icon: 'cart', label: 'Mới đặt hàng', bgLight: '#D1FAE5' },
      pending: { color: '#F59E0B', icon: 'hourglass', label: 'Đang xử lý', bgLight: '#FEF3C7' },
      delivering: { color: '#3B82F6', icon: 'rocket', label: 'Đang vận chuyển', bgLight: '#DBEAFE' },
      completed: { color: '#10B981', icon: 'checkmark-circle', label: 'Hoàn thành', bgLight: '#D1FAE5' },
      delivery_failed: { color: '#EF4444', icon: 'close-circle', label: 'Giao hàng thất bại', bgLight: '#FEE2E2' },
    };
    return statusMap[sale_status] || { color: '#3B82F6', icon: 'receipt', label: 'Cập nhật đơn hàng', bgLight: '#DBEAFE' };
  }

  if (notification_type === 'payment_status') {
    const paymentMap = {
      paid: { color: '#10B981', icon: 'cash', label: 'Đã thanh toán', bgLight: '#D1FAE5' },
      partially_paid: { color: '#F59E0B', icon: 'wallet', label: 'Thanh toán một phần', bgLight: '#FEF3C7' },
      due: { color: '#EF4444', icon: 'alert-circle', label: 'Nợ', bgLight: '#FEE2E2' },
      chuathanhtoan: { color: '#6B7280', icon: 'close-circle', label: 'Chưa thanh toán', bgLight: '#F3F4F6' },
      pending: { color: '#6B7280', icon: 'close-circle', label: 'Chưa thanh toán', bgLight: '#F3F4F6' },
    };
    return paymentMap[payment_status] || { color: '#6B7280', icon: 'cash', label: 'Cập nhật thanh toán', bgLight: '#F3F4F6' };
  }

  if (notification_type === 'new_delivery') {
    return { color: '#10B981', icon: 'car', label: 'Chuyến giao mới', bgLight: '#D1FAE5' };
  }

  if (notification_type === 'delivery_cancelled') {
    return { color: '#EF4444', icon: 'close-circle', label: 'Chuyến hàng hủy', bgLight: '#FEE2E2' };
  }

  return { color: '#3B82F6', icon: 'notifications', label: 'Thông báo', bgLight: '#DBEAFE' };
};

// ============ NOTIFICATION ITEM CARD ============

function NotificationItem({ item, onMoreOptions }) {
  const statusInfo = getNotificationStyle(item);
  const isUnread = !item.read_at;

  const bodyText =
    item.body ||
    item.data?.body ||
    item.message ||
    item.data?.message ||
    `Mã: ${item.data?.reference_no || item.data?.delivery_code || item.reference_no || 'N/A'}`;

  return (
    <View style={[styles.notificationCard, isUnread && { borderLeftColor: statusInfo.color, backgroundColor: statusInfo.bgLight + '20' }]}>
      {/* Unread stripe is handled via borderLeft in style */}

      {/* Icon */}
      <View style={[styles.cardIconWrap, { backgroundColor: statusInfo.bgLight }]}>
        <Icon name={statusInfo.icon} size={26} color={statusInfo.color} />
      </View>

      {/* Content */}
      <View style={styles.cardContent}>
        <View style={styles.cardTopRow}>
          <Text style={[styles.cardTitle, isUnread && styles.cardTitleUnread]} numberOfLines={1}>
            {statusInfo.label}
          </Text>
          <TouchableOpacity
            onPress={() => onMoreOptions(item)}
            hitSlop={{ top: 8, bottom: 8, left: 10, right: 8 }}
            style={styles.moreBtn}
          >
            <Icon name="ellipsis-vertical" size={18} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        <Text style={styles.cardBody} numberOfLines={2}>{bodyText}</Text>

        <Text style={styles.cardTime}>{formatTime(item.created_at)}</Text>
      </View>

      {/* Unread dot */}
      {isUnread && <View style={styles.unreadDot} />}
    </View>
  );
}

// ============ SCREEN COMPONENT ============

export default function NotificationScreen({ navigation }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const settingsAnim = useRef(new Animated.Value(0)).current;
  const [selectedItem, setSelectedItem] = useState(null);
  const [itemMenuVisible, setItemMenuVisible] = useState(false);
  const itemMenuAnim = useRef(new Animated.Value(0)).current;
  const { decrementUnreadCount, fetchUnreadCountFromStorage } = useNotification();

  // Tính từ danh sách hiện tại – chỉ để hiển thị badge action bar
  const unreadCount = notifications.filter(n => !n.read_at).length;

  // ─── Settings modal ────────────────────────────────────────────────────────

  const openSettings = useCallback(() => {
    setSettingsVisible(true);
    Animated.spring(settingsAnim, {
      toValue: 1,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  }, [settingsAnim]);

  const closeSettings = useCallback(() => {
    Animated.timing(settingsAnim, {
      toValue: 0,
      duration: 220,
      useNativeDriver: true,
    }).start(() => setSettingsVisible(false));
  }, [settingsAnim]);

  // ─── Per-item options modal ────────────────────────────────────────────────

  const openItemMenu = useCallback((item) => {
    setSelectedItem(item);
    setItemMenuVisible(true);
    itemMenuAnim.setValue(0);
    Animated.spring(itemMenuAnim, {
      toValue: 1,
      useNativeDriver: true,
      bounciness: 4,
    }).start();
  }, [itemMenuAnim]);

  const closeItemMenu = useCallback(() => {
    Animated.timing(itemMenuAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setItemMenuVisible(false);
      setSelectedItem(null);
    });
  }, [itemMenuAnim]);

  // ─── Fetch từ API ────────────────────────────────────────────────────────────

  const fetchNotifications = useCallback(async (page = 1) => {
    try {
      if (page === 1) setLoading(true);
      const res = await fetchNotificationsApi(page, 20);
      if (!res?.success) throw new Error('API error');

      const items = res.data ?? [];
      const meta = res.meta ?? {};

      if (page === 1) {
        setNotifications(items);
      } else {
        setNotifications(prev => [...prev, ...items]);
      }

      setCurrentPage(meta.current_page ?? page);
      setLastPage(meta.last_page ?? 1);

      const unread = items.filter(n => !n.read_at).length;
      if (page === 1) {
        // Lấy chính xác từ API
        await fetchUnreadCountFromStorage();
      }

      console.log('✅ Notifications loaded from API, page', page, '- total items:', items.length);
    } catch (error) {
      console.error('🔥 FETCH NOTIFICATIONS ERROR:', error);
      Toast.show({
        type: 'error',
        text1: 'Lỗi kết nối',
        text2: 'Không thể tải thông báo',
        position: 'top',
      });
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [fetchUnreadCountFromStorage]);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications(1);
    }, [fetchNotifications])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await fetchNotifications(1);
    } catch (error) {
      console.error('Error refreshing:', error);
    } finally {
      setRefreshing(false);
    }
  }, [fetchNotifications]);

  const onLoadMore = useCallback(async () => {
    if (loadingMore || currentPage >= lastPage) return;
    setLoadingMore(true);
    await fetchNotifications(currentPage + 1);
  }, [loadingMore, currentPage, lastPage, fetchNotifications]);

  // ─── Actions ─────────────────────────────────────────────────────────────────

  const markAsRead = useCallback(async (notificationId) => {
    try {
      console.log('📝 markAsRead called with id:', notificationId, typeof notificationId);
      await markNotificationAsReadApi(notificationId);
      setNotifications(prev =>
        prev.map(n => n.id === notificationId ? { ...n, is_read: true, read_at: new Date().toISOString() } : n)
      );
      decrementUnreadCount();
    } catch (error) {
      console.error('❌ Mark as read error:', error);
    }
  }, [decrementUnreadCount]);

  const markAllAsRead = useCallback(async () => {
    try {
      await markAllNotificationsAsReadApi();
      const now = new Date().toISOString();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true, read_at: now })));
      await fetchUnreadCountFromStorage(); // sync context
      Toast.show({
        type: 'success',
        text1: 'Đã đánh dấu tất cả đã đọc',
        position: 'top',
        duration: 1500,
      });
    } catch (error) {
      console.error('❌ Mark all as read error:', error);
      Toast.show({ type: 'error', text1: 'Không thể đánh dấu đã đọc', position: 'top' });
    }
  }, [fetchUnreadCountFromStorage]);

  const deleteNotification = useCallback(async (notificationId) => {
    try {
      const notifToDelete = notifications.find(n => n.id === notificationId);
      await deleteNotificationApi(notificationId);
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
      if (notifToDelete && !notifToDelete.read_at) {
        decrementUnreadCount();
      }
    } catch (error) {
      console.error('❌ Delete notification error:', error);
    }
  }, [notifications, decrementUnreadCount]);

  const deleteReadNotifications = useCallback(() => {
    Alert.alert(
      'Xóa thông báo đã đọc',
      'Xóa tất cả thông báo đã đọc?',
      [
        { text: 'Huỷ' },
        {
          text: 'Xóa',
          onPress: async () => {
            try {
              await deleteReadNotificationsApi();
              setNotifications(prev => prev.filter(n => !n.read_at));
              Toast.show({
                type: 'success',
                text1: 'Đã xóa thông báo đã đọc',
                position: 'top',
                duration: 1500,
              });
            } catch (error) {
              console.error('❌ Delete read error:', error);
              Toast.show({ type: 'error', text1: 'Không thể xóa', position: 'top' });
            }
          },
          style: 'destructive',
        },
      ]
    );
  }, []);

  const renderNotificationItem = ({ item }) => (
    <NotificationItem
      item={item}
      onMoreOptions={openItemMenu}
    />
  );

  if (loading && notifications.length === 0) {
    return (
      <>
        <StatusBar barStyle="light-content" backgroundColor="#C62828" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#E53935" />
          <Text style={styles.loadingText}>Đang tải thông báo...</Text>
        </View>
      </>
    );
  }

  // Wrapper render cho modal – dùng chung ở mọi return
  const renderSettingsModal = () => {
    const translateY = settingsAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [300, 0],
    });
    const backdropOpacity = settingsAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 0.5],
    });

    return (
      <Modal
        visible={settingsVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeSettings}
      >
        {/* Backdrop */}
        <Animated.View
          style={[styles.modalBackdrop, { opacity: backdropOpacity }]}
        >
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={closeSettings} />
        </Animated.View>

        {/* Bottom sheet */}
        <Animated.View style={[styles.bottomSheet, { transform: [{ translateY }] }]}>
          {/* Handle */}
          <View style={styles.bottomSheetHandle} />

          {/* Header */}
          <View style={styles.bottomSheetHeader}>
            <Text style={styles.bottomSheetTitle}>Cài đặt</Text>
            <TouchableOpacity onPress={closeSettings} style={styles.bottomSheetClose}>
              <Icon name="close" size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {/* Actions */}
          <TouchableOpacity
            style={styles.bottomSheetItem}
            activeOpacity={0.7}
            onPress={() => { closeSettings(); setTimeout(markAllAsRead, 250); }}
          >
            <View style={[styles.bottomSheetItemIcon, { backgroundColor: '#D1FAE5' }]}>
              <Icon name="checkmark-done" size={20} color="#10B981" />
            </View>
            <Text style={styles.bottomSheetItemText}>Đánh dấu tất cả đã đọc</Text>
          </TouchableOpacity>

          <View style={styles.bottomSheetDivider} />

          <TouchableOpacity
            style={styles.bottomSheetItem}
            activeOpacity={0.7}
            onPress={() => { closeSettings(); setTimeout(deleteReadNotifications, 250); }}
          >
            <View style={[styles.bottomSheetItemIcon, { backgroundColor: '#FEE2E2' }]}>
              <Icon name="trash" size={20} color="#EF4444" />
            </View>
            <Text style={[styles.bottomSheetItemText, { color: '#EF4444' }]}>Xóa tất cả đã đọc</Text>
          </TouchableOpacity>

          <View style={{ height: Platform.OS === 'ios' ? 34 : 16 }} />
        </Animated.View>
      </Modal>
    );
  };

  // Per-item options modal
  const renderItemMenuModal = () => {
    const translateY = itemMenuAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [220, 0],
    });
    const backdropOpacity = itemMenuAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [0, 0.45],
    });
    const canMarkRead = selectedItem && !selectedItem.read_at;

    return (
      <Modal
        visible={itemMenuVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={closeItemMenu}
      >
        <Animated.View style={[styles.modalBackdrop, { opacity: backdropOpacity }]}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={closeItemMenu} />
        </Animated.View>

        <Animated.View style={[styles.bottomSheet, { transform: [{ translateY }] }]}>
          <View style={styles.bottomSheetHandle} />
          <View style={styles.bottomSheetHeader}>
            <Text style={styles.bottomSheetTitle}>Tùy chọn</Text>
            <TouchableOpacity onPress={closeItemMenu} style={styles.bottomSheetClose}>
              <Icon name="close" size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {canMarkRead && (
            <>
              <TouchableOpacity
                style={styles.bottomSheetItem}
                activeOpacity={0.7}
                onPress={() => { closeItemMenu(); setTimeout(() => markAsRead(selectedItem.id), 220); }}
              >
                <View style={[styles.bottomSheetItemIcon, { backgroundColor: '#D1FAE5' }]}>
                  <Icon name="checkmark" size={20} color="#10B981" />
                </View>
                <Text style={styles.bottomSheetItemText}>Đánh dấu đã đọc</Text>
              </TouchableOpacity>
              <View style={styles.bottomSheetDivider} />
            </>
          )}

          <TouchableOpacity
            style={styles.bottomSheetItem}
            activeOpacity={0.7}
            onPress={() => { closeItemMenu(); setTimeout(() => deleteNotification(selectedItem.id), 220); }}
          >
            <View style={[styles.bottomSheetItemIcon, { backgroundColor: '#FEE2E2' }]}>
              <Icon name="trash" size={20} color="#EF4444" />
            </View>
            <Text style={[styles.bottomSheetItemText, { color: '#EF4444' }]}>Xóa thông báo</Text>
          </TouchableOpacity>

          <View style={{ height: Platform.OS === 'ios' ? 34 : 16 }} />
        </Animated.View>
      </Modal>
    );
  };

  if (notifications.length === 0) {
    return (
      <>
        <StatusBar barStyle="light-content" backgroundColor="#C62828" />
        <View style={styles.container}>
          <CustomHeader
            title="Thông báo"
            showBack={true}
            onBack={() => navigation.goBack()}
            rightIcon="settings-outline"
            onRightPress={openSettings}
          />
          {renderSettingsModal()}
          {renderItemMenuModal()}
          
          <ScrollView
            contentContainerStyle={styles.emptyContainer}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#E53935']}
                progressBackgroundColor="#FFFFFF"
              />
            }
          >
            <View style={styles.emptyIconCircle}>
              <Icon name="notifications-off-outline" size={64} color="#D1D5DB" />
            </View>
            <Text style={styles.emptyTitle}>Chưa có thông báo</Text>
            <Text style={styles.emptyText}>
              Các thông báo của bạn sẽ hiển thị tại đây
            </Text>
          </ScrollView>
        </View>
      </>
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#C62828" />
      <View style={styles.container}>
        <CustomHeader
          title="Thông báo"
          showBack={true}
          onBack={() => navigation.goBack()}
          rightIcon="settings-outline"
          onRightPress={openSettings}
        />

        {unreadCount > 0 && (
          <View style={styles.actionBar}>
            <View style={styles.unreadCountBadge}>
              <Text style={styles.unreadCountText}>{unreadCount} chưa đọc</Text>
            </View>
          </View>
        )}

        {renderSettingsModal()}
        {renderItemMenuModal()}

        <FlatList
          data={notifications}
          renderItem={renderNotificationItem}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.listContent}
          scrollEnabled={true}
          showsVerticalScrollIndicator={false}
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.3}
          ListFooterComponent={
            loadingMore ? (
              <ActivityIndicator size="small" color="#E53935" style={{ marginVertical: 12 }} />
            ) : null
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#E53935']}
              progressBackgroundColor="#FFFFFF"
              tintColor="#E53935"
            />
          }
        />
      </View>
    </>
  );
}

function formatTime(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  if (diffHours < 24) return `${diffHours} giờ trước`;
  if (diffDays < 7) return `${diffDays} ngày trước`;
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  loadingText: {
    marginTop: 16,
    color: '#6B7280',
    fontSize: 15,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 32,
    minHeight: 400,
  },
  emptyIconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 22,
  },

  actionBar: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    flexDirection: 'row',
    alignItems: 'center',
  },
  unreadCountBadge: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FEE2E2',
  },
  unreadCountText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '600',
  },

  // ─── Settings Bottom Sheet ─────────────────────────────────────────────────
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  bottomSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: { elevation: 16 },
    }),
  },
  bottomSheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginBottom: 16,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  bottomSheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
  },
  bottomSheetClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheetDivider: {
    height: 1,
    backgroundColor: '#F3F4F6',
    marginVertical: 4,
  },
  bottomSheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 14,
  },
  bottomSheetItemIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomSheetItemText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
  },

  listContent: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 20,
  },

  // ─── Notification Card ──────────────────────────────────────────────────────
  notificationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    position: 'relative',
  },
  cardIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  cardContent: {
    flex: 1,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#374151',
    flex: 1,
    marginRight: 4,
  },
  cardTitleUnread: {
    color: '#111827',
  },
  moreBtn: {
    padding: 2,
  },
  cardBody: {
    fontSize: 13,
    color: '#6B7280',
    lineHeight: 19,
    marginBottom: 6,
  },
  cardTime: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
  },
  unreadDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: '#F59E0B',
    position: 'absolute',
    top: 10,
    right: 10,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
});
