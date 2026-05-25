// ===== PHẦN 1: IMPORTS & SETUP =====
import React, { useState, useEffect, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native'; // ✅ Hook để detect khi screen được focus
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,
  FlatList, Platform,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { formatCurrency, formatDateTime } from '../utils/Format';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_ERP, X_API_KEY } from '../constant/ApiConfig'

// ===== PHẦN 2: HELPER FUNCTIONS (Utility) =====

// ✅ Chuẩn hóa chuỗi ngày từ "2025-12-16 04:25:00" → "2025-12-16T04:25:00"
const normalizeDateString = (dateStr) => {
  if (!dateStr) return "";
  return dateStr.replace(" ", "T");
};

// ✅ Chuyển sale_status từ API thành text hiển thị tiếng Việt
const mapOrderStatusText = (saleStatus) => {
  switch (saleStatus) {
    case "new_order": return "Mới đặt hàng";
    case "pending": return "Đang xử lý";
    case "delivering": return "Đang vận chuyển";
    case "completed": return "Hoàn thành";
    case "huydonhang": return "Đơn hàng hủy";
    case "delivery_failed": return "Giao hàng thất bại";
    default: return "Không xác định";
  }
};

// ✅ Xác định loại badge (màu sắc) dựa vào trạng thái đơn hàng
const getStatusType = (saleStatus) => {
  if (saleStatus === "completed") return "success";      // Xanh lá - hoàn thành
  if (saleStatus === "huydonhang") return "fail";       // Đỏ - hủy
  if (saleStatus === "delivery_failed") return "fail";   // Đỏ - thất bại
  if (saleStatus === "delivering") return "warning";     // Vàng - đang giao
  return "info";                                         // Xanh dương - mới
};

// ✅ Chuyển payment_status thành text tiếng Việt
const mapPaymentStatusText = (paymentStatus) => {
  switch (paymentStatus) {
    case "paid": return "Đã thanh toán";
    case "partially_paid": return "Thanh toán một phần";
    case "due": return "Nợ";
    case "chuathanhtoan":
    case "pending":
    default: return "Chưa thanh toán";
  }
};

// ===== PHẦN 3: TRANSFORM API DATA =====

// ✅ QUAN TRỌNG: Chuyển đổi dữ liệu từ API thành object có thể dùng được
// Input: Object từ API có tất cả các field
// Output: Object "sạch" với field cần thiết cho RecentOrderCard + OrderDetailScreen
const transformOrderFromApi = (o) => {
  const dateIso = normalizeDateString(o.date);

  return {
    // ===== Dữ liệu dùng cho RecentOrderCard (hiển thị trên list) =====
    id: String(o.id),                           // ID duy nhất
    dateTime: dateIso,                          // Ngày giờ ISO format
    orderCode: o.reference_no,                  // Mã đơn hàng (VD: BH/0380)
    warehouse: o.warehouse_name,                // Tên kho hàng
    staffName: o.sales_name || "Chưa cập nhật", // Tên nhân viên bán hàng
    destination: o.customer,                    // Tên khách hàng
    orderStatus: mapOrderStatusText(o.sale_status), // "Hoàn thành"
    totalAmount: o.grand_total,                 // Tổng tiền (số)
    sale_status: o.sale_status,                 // "completed", "pending", etc
    payment_status: o.payment_status,           // "paid", "pending", etc
    
    // ===== Dữ liệu dùng cho OrderDetailScreen (chi tiết đơn) =====
    reference_no: o.reference_no,
    exportCode: o.phieu_xuat_api_code,
    phieu_xuat_api_code: o.phieu_xuat_api_code,
    date: o.date,                               // Ngày gốc chưa format
    delivery_status: o.delivery_status,
    delivery_status_text: o.delivery_status_text,
    customer: o.customer,
    delivery_info: o.delivery_info,
    warehouse_name: o.warehouse_name,
    warehouse_code: o.warehouse_code,
    sales_phone: o.sales_phone,
    grand_total: o.grand_total,
    paid: o.paid || 0,                          // Số tiền đã thanh toán
    invoice_status: o.invoice_status,
    items: o.items || [],                       // Danh sách sản phẩm
    product_discount: Number(o.product_discount || 0),
    order_discount: Number(o.order_discount || 0),
    total_tax: Number(o.total_tax || 0),
    customer_address: o.customer_address,
    customer_address_new: o.customer_address_new || '',
    customer_phone: o.customer_phone,
    customer_email: o.customer_email,
    warehouse_address: o.warehouse_address,
    warehouse_phone: o.warehouse_phone,
    warehouse_email: o.warehouse_email,
    
    // ===== Dữ liệu khuyến mãi & khác =====
    promotions: o.promotions || [],             // Mảng khuyến mãi
    dieu_phoi_name: o.dieu_phoi_name || '',
    coordinatorName: o.dieu_phoi_name || "Chưa cập nhật",
    hasVatInvoice: Number(o.invoice_status) === 210,
    note: o.note || o.staff_note || '',
    order_note: o.note || '',
    paymentStatus: mapPaymentStatusText(o.payment_status),
    
    // ===== Các field khác =====
    total: o.total || 0,
    product_tax: o.product_tax || 0,
    order_tax: o.order_tax || 0,
    shipping: o.shipping || 0,
    surcharge: o.surcharge || 0,
  };
};

// ===== PHẦN 4: BADGE COMPONENT =====

const StatusBadge = ({ label, type }) => {
  const statusStyleMap = {
    fail:    { badge: [styles.badge, styles.badgeFail],    text: [styles.badgeText, styles.badgeTextFail] },
    success: { badge: [styles.badge, styles.badgeSuccess], text: [styles.badgeText, styles.badgeTextSuccess] },
    warning: { badge: [styles.badge, styles.badgeWarning], text: [styles.badgeText, styles.badgeTextWarning] },
    info:    { badge: [styles.badge, styles.badgeInfo],    text: [styles.badgeText, styles.badgeTextInfo] },
  };
  const s = statusStyleMap[type] || statusStyleMap.info;
  return (
    <View style={s.badge}>
      <Text style={s.text} numberOfLines={1}>{label}</Text>
    </View>
  );
};

// ===== PHẦN 5: RECENT ORDER CARD COMPONENT =====

// ✅ Card hiển thị 1 đơn hàng gần đây
// Props:
//   - order: object đơn hàng sau transform
//   - onPress: callback khi click card
//   - isNewest: boolean - có phải đơn mới nhất không?
const RecentOrderCard = ({ order, onPress, isNewest }) => {
  const statusType = getStatusType(order.sale_status);

  return (
    <TouchableOpacity
      style={styles.orderCard}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* Đường kẻ đỏ bên trái */}
      <View style={styles.orderShineIndicator} />

      {/* Badge "NEW" góc trên phải */}
      {isNewest && (
        <View style={styles.newTagContainer}>
          <View style={styles.newTagInner}>
            <Icon name="flash" size={9} color="#fff" style={styles.newTagIcon} />
            <Text style={styles.newTagText}>NEW</Text>
          </View>
        </View>
      )}

      {/* Header: Icon + Mã đơn + Badge trạng thái */}
      <View style={styles.orderHeader}>
        <View style={styles.orderIconWrapper}>
          <Icon name="receipt" size={18} color="#D32F2F" />
        </View>
        <View style={styles.orderMainInfo}>
          <Text style={styles.orderCodeLabel}>Mã đơn hàng</Text>
          <Text style={styles.orderCode}>{order.orderCode}</Text>
        </View>
        <StatusBadge label={order.orderStatus} type={statusType} />
      </View>

      {/* Đường kẻ ngăn cách */}
      <View style={styles.orderDivider} />

      {/* Chi tiết: Kho, Xuất đến, Thời gian */}
      <View style={styles.orderDetails}>
        {/* Dòng 1: Kho */}
        <View style={styles.orderDetailRow}>
          <View style={styles.orderDetailIcon}>
            <Icon name="home-outline" size={14} color="#666" />
          </View>
          <View style={styles.orderDetailContent}>
            <Text style={styles.orderDetailLabel}>Kho</Text>
            <Text style={styles.orderDetailValue} numberOfLines={1}>
              {order.warehouse}
            </Text>
          </View>
        </View>

        {/* Dòng 2: Xuất đến */}
        <View style={styles.orderDetailRow}>
          <View style={styles.orderDetailIcon}>
            <Icon name="business-outline" size={14} color="#666" />
          </View>
          <View style={styles.orderDetailContent}>
            <Text style={styles.orderDetailLabel}>Xuất đến</Text>
            <Text style={styles.orderDetailValue} numberOfLines={1}>
              {order.destination}
            </Text>
          </View>
        </View>

        {/* Dòng 3: Thời gian */}
        <View style={styles.orderDetailRow}>
          <View style={styles.orderDetailIcon}>
            <Icon name="calendar-outline" size={14} color="#666" />
          </View>
          <View style={styles.orderDetailContent}>
            <Text style={styles.orderDetailLabel}>Thời gian</Text>
            <Text style={styles.orderDetailValue}>
              {formatDateTime(order.dateTime)}
            </Text>
          </View>
        </View>
      </View>

      {/* Footer: Tổng tiền */}
      <View style={styles.orderFooter}>
        <Text style={styles.orderFooterLabel}>Tổng tiền</Text>
        <Text style={styles.orderFooterAmount}>
          {formatCurrency(order.totalAmount)}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

// ===== PHẦN 6: MAIN COMPONENT =====

const RecentOrdersSection = ({ navigation }) => {
  // ===== STATE =====
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [userId, setUserId] = useState(null);
  const [error, setError] = useState(null);

  // ===== EFFECT 1: LẤY USER_ID TỪ STORAGE =====
  useEffect(() => {
    const getUserId = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        console.log('📱 userData từ Storage:', userData);
        
        if (userData) {
          const user = JSON.parse(userData);
          if (user?.user_id) {
            console.log('✅ Tìm thấy user_id:', user.user_id);
            setUserId(user.user_id); // Set state → trigger Effect 2
          } else {
            console.log('❌ user_id không tồn tại trong userData');
            setLoading(false);
          }
        } else {
          console.log('❌ userData không tồn tại');
          setLoading(false);
        }
      } catch (err) {
        console.log("❌ Lỗi lấy user_id:", err);
        setLoading(false);
      }
    };
    getUserId();
  }, []); // Chỉ chạy 1 lần khi mount

  // ===== FUNCTION: FETCH DỮ LIỆU TỪ API =====
  const fetchRecentOrders = useCallback(async (silent = false) => {
    if (!userId) return;

    try {
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError(null);
      
      // Gọi API lấy 1 đơn hàng mới nhất
      const url = `${API_ERP}/get/orders_by_users?user_id=${userId}&limit=1&offset=0`;
      console.log('🔍 Gọi API:', url);

      const response = await fetch(url, {
        headers: {
          'X-API-KEY': X_API_KEY,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const json = await response.json();
      console.log('📦 Response từ API:', json);

      const apiOrders = Array.isArray(json.data) ? json.data : [];
      console.log('📊 Số orders nhận được:', apiOrders.length);

      if (apiOrders.length > 0) {
        const mappedOrders = apiOrders.map(transformOrderFromApi);
        setOrders(mappedOrders);
      } else {
        setOrders([]);
      }
    } catch (err) {
      console.log("❌ Lỗi fetch recent orders:", err);
      setError(err.message);
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  // ===== EFFECT 2: FETCH KHI CÓ USER_ID + REFETCH KHI SCREEN ĐƯỢC FOCUS =====
  // useFocusEffect xử lý cả initial load lẫn quay lại từ màn hình khác
  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      // Lần đầu (orders rỗng): hiện full loading spinner
      // Lần sau (quay lại): silent refresh, không hiện spinner
      const isFirstLoad = orders.length === 0;
      fetchRecentOrders(!isFirstLoad);
    }, [userId, fetchRecentOrders])
  );

  // ===== CALLBACKS =====

  // ✅ Khi click vào 1 card đơn hàng
  const handleOrderPress = useCallback((order) => {
    if (navigation) {
      navigation.navigate('OrderDetailScreen', {
        orderData: order, // Truyền toàn bộ object đơn hàng
      });
    }
  }, [navigation]);

  // ✅ Khi click "Xem tất cả"
  const handleViewAll = useCallback(() => {
    if (navigation) {
      navigation.navigate('OrderListScreen');
    }
  }, [navigation]);

  // ===== RENDER: LOADING STATE =====
  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.titleRow}>
            <View style={styles.iconWrapper}>
              <Icon name="document-text" size={18} color="#D32F2F" />
            </View>
            <Text style={styles.title}>Đơn hàng gần đây</Text>
          </View>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color="#D32F2F" />
        </View>
      </View>
    );
  }

  // ===== RENDER: EMPTY STATE (Không có đơn) =====
  if (orders.length === 0) {
    console.log('✋ Không có orders, không render section');
    return null; // Không hiển thị component nếu không có đơn
  }

  // ===== RENDER: MAIN UI =====
  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.iconWrapper}>
            <Icon name="document-text" size={18} color="#D32F2F" />
          </View>
          <Text style={styles.title}>Đơn hàng gần đây</Text>
        </View>
        <TouchableOpacity onPress={handleViewAll}>
          <Text style={styles.viewAll}>Xem tất cả</Text>
        </TouchableOpacity>
      </View>

      {/* FlatList: Hiển thị danh sách đơn hàng */}
      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <RecentOrderCard
            order={item}
            onPress={() => handleOrderPress(item)}
            isNewest={item.id === orders[0]?.id}
          />
        )}
        scrollEnabled={false} // Không cho scroll vì nó nằm trong ScrollView của ERPScreen
        style={styles.list}
      />
    </View>
  );
};

export default RecentOrdersSection;

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    backgroundColor: '#FFFBF5',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFF3E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212121',
  },
  viewAll: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D32F2F',
  },
  list: {
    padding: 12,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
  },

  // Order Card Styles - Giống như Trip Card
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFE5E5',
    position: 'relative',
    marginBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#D32F2F',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  orderShineIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: '#D32F2F',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
  },
  newTagContainer: {
    position: 'absolute',
    top: -2,
    right: 10,
    zIndex: 10,
  },
  newTagInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#059669',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    gap: 3,
    ...Platform.select({
      ios: {
        shadowColor: '#059669',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 3,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  newTagIcon: {
    marginTop: -0.5,
  },
  newTagText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: 0.5,
  },
  orderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    paddingLeft: 16,
  },
  orderIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  orderMainInfo: {
    flex: 1,
  },
  orderCodeLabel: {
    fontSize: 10,
    color: '#999',
    marginBottom: 2,
  },
  orderCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#212121',
  },
  orderDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginHorizontal: 12,
  },
  orderDetails: {
    padding: 12,
    paddingLeft: 16,
    gap: 10,
  },
  orderDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  orderDetailIcon: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  orderDetailContent: {
    flex: 1,
  },
  orderDetailLabel: {
    fontSize: 11,
    color: '#999',
    marginBottom: 2,
  },
  orderDetailValue: {
    fontSize: 13,
    color: '#333',
    fontWeight: '600',
  },
  orderFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingLeft: 16,
    backgroundColor: '#FFFBF5',
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  orderFooterLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  orderFooterAmount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#D32F2F',
  },

  // Status Badge Styles - Cập nhật lại
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  badgeFail: {
    backgroundColor: '#FFEBEE',
  },
  badgeTextFail: {
    color: '#C62828',
  },
  badgeSuccess: {
    backgroundColor: '#E8F5E9',
  },
  badgeTextSuccess: {
    color: '#2E7D32',
  },
  badgeWarning: {
    backgroundColor: '#FFF3E0',
  },
  badgeTextWarning: {
    color: '#F57C00',
  },
  badgeInfo: {
    backgroundColor: '#E3F2FD',
  },
  badgeTextInfo: {
    color: '#1976D2',
  },
});