import React, { useCallback, useMemo, useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  Pressable,
} from "react-native";
import Icon from "react-native-vector-icons/Ionicons";
import CustomHeader from "../../../components/CustomHeader";
import { useNavigation } from "@react-navigation/native";
import { API_URL, API_ERP, X_API_KEY } from "../../../constant/ApiConfig";
import { formatCurrency, formatDateTime } from "../../../utils/Format";
import AsyncStorage from '@react-native-async-storage/async-storage';

const normalizeDateString = (dateStr) => {
  if (!dateStr) return "";
  return dateStr.replace(" ", "T");
};

const mapOrderStatusText = (saleStatus, deliveryStatusText) => {
  // ✅ ƯU TIÊN sale_status thay vì deliveryStatusText
  switch (saleStatus) {
    case "new_order":
      return "Mới đặt hàng";
    case "pending":
      return "Đang xử lý (ĐP đã duyệt)";
    case "delivering":
      return "Đang vận chuyển";
    case "completed":
      return "Hoàn thành";
    case "delivery_failed":
      return "Giao hàng thất bại";
    case "huydonhang":
      return "Đơn hàng hủy";
    default:
      return deliveryStatusText || "Không xác định";
  }
};




const mapPaymentStatusText = (paymentStatus) => {
  switch (paymentStatus) {
    case "paid":
      return "Đã thanh toán";
    case "partially_paid":
      return "Thanh toán một phần";
    case "due":
      return "Nợ";
    case "chuathanhtoan":
    case "pending":
    default:
      return "Chưa thanh toán";
  }
};
const getPaymentStatusType = (paymentStatus) => {
  if (paymentStatus === "paid") return "payment-success";
  if (paymentStatus === "partially_paid") return "payment-warning";
  if (paymentStatus === "due") return "payment-warning"; // ← THÊM DÒNG NÀY
  return "payment"; // Chưa thanh toán - màu xanh dương
};
// ✅ SỬA HÀM transformOrderFromApi - THÊM PROMOTIONS & DỮ LIỆU DETAIL

const transformOrderFromApi = (o) => {
  const dateIso = normalizeDateString(o.date);
  const orderStatusText = mapOrderStatusText(
    o.sale_status,
    o.delivery_status_text
  );

  return {
    // Dữ liệu hiển thị trên list
    id: String(o.id),
    dateTime: dateIso,
    orderCode: o.reference_no,
    exportCode: o.phieu_xuat_api_code,
    warehouse: o.warehouse_name,
    staffName: o.sales_name || "Chưa cập nhật",
    coordinatorName: o.dieu_phoi_name || "Chưa cập nhật",
    destination: o.customer,
    orderStatus: orderStatusText,
    totalAmount: o.grand_total,
    paymentStatus: mapPaymentStatusText(o.payment_status),
    hasVatInvoice: Number(o.invoice_status) === 210,
    note: o.note || o.staff_note || '',
    order_note: o.note || '',
    
    // ✅ Dữ liệu gốc từ API cho detail screen
    reference_no: o.reference_no,
    phieu_xuat_api_code: o.phieu_xuat_api_code,
    date: o.date,
    sale_status: o.sale_status,
    delivery_status: o.delivery_status,
    delivery_status_text: o.delivery_status_text,
    customer: o.customer,
    delivery_info: o.delivery_info,
    warehouse_name: o.warehouse_name,
    warehouse_code: o.warehouse_code,
    sales_phone: o.sales_phone,
    payment_status: o.payment_status,
    grand_total: o.grand_total,
    paid: o.paid || 0,
    invoice_status: o.invoice_status,
    items: o.items || [],
    product_discount: Number(o.product_discount || 0),
    order_discount: Number(o.order_discount || 0),
    order_discount_id: o.order_discount_id || '',
    total_tax: Number(o.total_tax || 0),
    customer_address: o.customer_address,
    customer_address_new: o.customer_address_new || '',
    customer_phone: o.customer_phone,
    customer_email: o.customer_email,
    warehouse_address: o.warehouse_address,
    warehouse_phone: o.warehouse_phone,
    warehouse_email: o.warehouse_email,
    
    // ✅ THÊM: promotions array
    promotions: o.promotions || [],
    
    // ✅ THÊM: dữ liệu thanh toán
    dieu_phoi_name: o.dieu_phoi_name || '',
    
    // ✅ THÊM: các field khác có thể cần
    total: o.total || 0,
    product_tax: o.product_tax || 0,
    order_tax: o.order_tax || 0,
    shipping: o.shipping || 0,
    surcharge: o.surcharge || 0,
  };
};

const StatusBadge = ({ label, type }) => {
  let badgeStyle = styles.badge;
  let textStyle = styles.badgeText;
  if (type === "order-fail") {
    badgeStyle = [styles.badge, styles.badgeOrderFail];
    textStyle = [styles.badgeText, styles.badgeTextFail];
  } else if (type === "order-success") {
    badgeStyle = [styles.badge, styles.badgeOrderSuccess];
    textStyle = [styles.badgeText, styles.badgeTextSuccess];
  } else if (type === "order-warning") {
    badgeStyle = [styles.badge, styles.badgeOrderWarning];
    textStyle = [styles.badgeText, styles.badgeTextWarning];
  } else if (type === "order-info") {  // ← THÊM
    badgeStyle = [styles.badge, styles.badgeOrderInfo];
    textStyle = [styles.badgeText, styles.badgeTextInfo];
  } else if (type === "payment") {
    badgeStyle = [styles.badge, styles.badgePayment];
    textStyle = [styles.badgeText, styles.badgeTextPayment];
  } else if (type === "payment-success") {
    badgeStyle = [styles.badge, styles.badgePaymentSuccess];
    textStyle = [styles.badgeText, styles.badgeTextPaymentSuccess];
  } else if (type === "payment-warning") {
    badgeStyle = [styles.badge, styles.badgePaymentWarning];
    textStyle = [styles.badgeText, styles.badgeTextPaymentWarning];
  } else if (type === "vat") {
    badgeStyle = [styles.badge, styles.badgeVat];
    textStyle = [styles.badgeText, styles.badgeTextVat];
  }
  return (
    <View style={badgeStyle}>
      <Text style={textStyle}>{label}</Text>
    </View>
  );
};

const InfoRow = ({ label, value, valueStyle, iconName }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoLabelRow}>
      {iconName && (
        <Icon name={iconName} size={16} color="#666" />
      )}
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
    <Text style={[styles.infoValue, valueStyle]}>{value}</Text>
  </View>
);

// Menu Component
const OrderMenu = ({ visible, onClose, onSelectAction, order }) => {
  const menuItems = [
    { id: 'view', icon: 'eye-outline', label: 'Chi tiết đơn hàng' },
    { id: 'coordinationUpdate', icon: 'people-outline', label: 'Cập nhật điều phối' },
    { id: 'invoice', icon: 'receipt-outline', label: 'Xem thanh toán' },
    { id: 'add', icon: 'cash-outline', label: 'Thêm thanh toán' },
    { id: 'email', icon: 'mail-outline', label: 'Email bán hàng' },
    { id: 'outbound', icon: 'cube-outline', label: 'Xuất kho' },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.menuOverlay} onPress={onClose}>
        <View style={styles.menuContainer}>
          <View style={styles.menuHeader}>
            <Text style={styles.menuTitle}>Tác vụ</Text>
          </View>
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.menuItem,
                index === menuItems.length - 1 && styles.menuItemLast
              ]}
              onPress={() => {
                onSelectAction(item.id, order);
                onClose();
              }}
            >
              <Icon name={item.icon} size={22} color="#495057" style={styles.menuItemIcon} />
              <Text style={styles.menuLabel}>{item.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
};

const OrderCard = ({ order, onCardPress, index, newestOrderId  }) => {
  // Quyết định màu badge dựa trên trạng thái
  // ✅ SỬA getStatusType
  const getStatusType = (saleStatus) => {
    if (saleStatus === "completed") return "order-success";
    if (saleStatus === "delivery_failed") return "order-fail";
    if (saleStatus === "huydonhang") return "order-fail";
    if (saleStatus === "delivering") return "order-warning";
    if (saleStatus === "new_order") return "order-info"; // ← THÊM - xanh dương
    if (saleStatus === "pending") return "order-info"; // ← THÊM - xanh dương
    return "order-success";
  };

  const orderType = getStatusType(order.sale_status);
  const stt = index + 1;

  return (
    <TouchableOpacity
      style={styles.ticketCard}
      onPress={() => onCardPress(order)}
      activeOpacity={0.7}
    >
      {/* Header với STT */}
      <View style={styles.ticketHeader}>
        <View style={styles.sttContainer}>
          <Text style={styles.sttText}>{stt}</Text>
        </View>



        <View style={styles.ticketHeaderContent}>
          <Text style={styles.ticketLabel}>Mã đơn hàng</Text>
          <Text style={styles.ticketCode}>{order.orderCode}</Text>
        </View>
        {/* ✅ TAG NEW - Chỉ hiện cho đơn mới nhất thực sự */}
{order.id === newestOrderId && (
  <View style={styles.newBadge}>
    <Text style={styles.newBadgeText}>NEW</Text>
  </View>
)}
        <Icon name="chevron-forward" size={24} color="#D32F2F" />
      </View>

      <View style={styles.divider} />

      {/* Thông tin chi tiết */}
      <View style={styles.infoSection}>
        <InfoRow
          iconName="calendar-outline"
          label="Ngày tạo"
          value={formatDateTime(order.dateTime)}
        />
        <InfoRow
          iconName="briefcase-outline"
          label="Kho hàng"
          value={order.warehouse}
        />
        <InfoRow
          iconName="person-outline"
          label="Nhân viên"
          value={order.staffName}
        />
        <InfoRow
          iconName="people-outline"
          label="Điều phối"
          value={order.coordinatorName}
        />
        <InfoRow
          iconName="location-outline"
          label="Xuất đến"
          value={order.destination}
        />


        {/* Trạng thái đơn hàng */}
        <View style={styles.infoRow}>
          <View style={styles.infoLabelRow}>
            <Icon name="checkbox-outline" size={16} color="#666" />
            <Text style={styles.infoLabel}>TT Đơn hàng</Text>
          </View>
          <View style={styles.badgesWrapper}>
            <StatusBadge label={order.orderStatus} type={orderType} />
          </View>
        </View>

        {/* Trạng thái thanh toán */}
        <View style={styles.infoRow}>
          <View style={styles.infoLabelRow}>
            <Icon name="card-outline" size={16} color="#666" />
            <Text style={styles.infoLabel}>TT Thanh toán</Text>
          </View>
          <View style={styles.badgesWrapper}>
            <StatusBadge
              label={order.paymentStatus}
              type={getPaymentStatusType(order.payment_status)} // ← THÊM
            />
          </View>
        </View>

        {/* Hóa đơn GTGT */}
        {order.hasVatInvoice && (
          <View style={styles.infoRow}>
            <View style={styles.infoLabelRow}>
              <Icon name="receipt-outline" size={16} color="#666" />
              <Text style={styles.infoLabel}>HD GTGT</Text>
            </View>
            <View style={styles.badgesWrapper}>
              <StatusBadge label="Có hóa đơn" type="vat" />
            </View>
          </View>
        )}

        {/* Tổng tiền */}
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Tổng cộng</Text>
          <Text style={styles.totalAmount}>
            {formatCurrency(order.totalAmount)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

const OrderListScreen = () => {
  const navigation = useNavigation();
  const [searchText, setSearchText] = useState("");
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState(null);
  const [newestOrderId, setNewestOrderId] = useState(null);

  const handleCardPress = useCallback((order) => {


    navigation.navigate("OrderDetailScreen", {
      orderData: order  // ← Truyền cả object
    });
  }, [navigation]);
  useEffect(() => {
    const getUserId = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        const user = userData ? JSON.parse(userData) : null;
        if (user?.user_id) {
          setUserId(user.user_id);
        }
      } catch (err) {
        console.log("Lỗi lấy user_id từ AsyncStorage:", err);
      }
    };
    getUserId();
  }, []);
  const fetchOrders = useCallback(
    async (pageToLoad = 1, isRefresh = false, searchQuery = "") => {
      try {
        if (!userId) return;

        // ✅ QUAN TRỌNG: Ngăn gọi API trùng lặp
        if (loading && !isRefresh) {
          console.log("⚠️ Bỏ qua API call - đang loading");
          return;
        }

        if (isRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }
        setError("");

        let url = `${API_ERP}/get/orders_by_users?user_id=${userId}&limit=${perPage}&offset=${(pageToLoad - 1) * perPage}`;
        if (searchQuery.trim()) {
          url += `&search=${encodeURIComponent(searchQuery)}`;
        }

        console.log("🔍 Calling API:", url);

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
        const apiOrders = Array.isArray(json.data) ? json.data : [];
        const mappedOrders = apiOrders.map(transformOrderFromApi);

// ✅ CHỈ set newestOrderId khi KHÔNG search và là page 1
if (pageToLoad === 1 && mappedOrders.length > 0 && !searchQuery.trim()) {
  setNewestOrderId(mappedOrders[0].id);
}
       
        if (pageToLoad === 1) {
          setOrders(mappedOrders);
        } else {
          setOrders((prev) => [...prev, ...mappedOrders]);
        }

        setPage(pageToLoad);

        if (typeof json.pagination?.total_records === "number") {
          setTotal(json.pagination.total_records);
        }
      } catch (err) {
        console.log("fetchOrders error", err);
        setError("Không thể tải danh sách đơn hàng. Vui lòng thử lại.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [userId, perPage] // ✅ CHỈ phụ thuộc userId và perPage
  );



  useEffect(() => {
    if (userId) {
      setLoading(true);
      fetchOrders(1, false, "");
    }
  }, [userId]); // ← CHỈ phụ thuộc userId, gọi 1 lần khi có userId

  useEffect(() => {
    if (!userId) return;

    console.log("🔎 Search triggered:", searchText);

    const timer = setTimeout(() => {
      fetchOrders(1, false, searchText);
    }, 500);

    return () => clearTimeout(timer);
  }, [searchText]);

  const handleRefresh = useCallback(() => {
    console.log("🔄 Manual refresh");
    fetchOrders(1, true, searchText);
  }, [searchText, userId, perPage]);

  const handleLoadMore = useCallback(() => {
    if (loading || refreshing) {
      console.log("⚠️ Bỏ qua load more - đang loading");
      return;
    }

    // ✅ THÊM: Chặn nếu chưa có dữ liệu lần đầu
    if (orders.length === 0) {
      console.log("⚠️ Bỏ qua load more - chưa có dữ liệu");
      return;
    }

    if (total > 0 && orders.length >= total) {
      console.log("⚠️ Đã load hết");
      return;
    }
    console.log("📄 Load more page:", page + 1);
    fetchOrders(page + 1, false, searchText);
  }, [loading, refreshing, total, orders.length, page, searchText, userId, perPage]);


  return (
    <View style={styles.container}>
      <CustomHeader title="Danh sách đơn hàng" showBack={true} onBack={() => navigation.goBack()} />
      <View style={styles.searchWrapper}>
        <View style={styles.searchContainer}>
          <Icon name="search-outline" size={20} color="#6c757d" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm kiếm đơn hàng..."
            value={searchText}
            onChangeText={setSearchText}
            placeholderTextColor="#adb5bd"
          />
          {searchText ? (
            <TouchableOpacity onPress={() => setSearchText("")}>
              <Icon name="close-circle" size={20} color="#6c757d" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      {error ? (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
  <OrderCard
    order={item}
    index={index}
    onCardPress={handleCardPress}
    newestOrderId={newestOrderId}  // ← THÊM DÒNG NÀY
  />
)}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.2}
        ListEmptyComponent={
          loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#D32F2F" />
              <Text style={styles.loadingText}>Đang tải đơn hàng...</Text>
            </View>
          ) : !refreshing ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>Không có đơn hàng nào</Text>
            </View>
          ) : null
        }
        ListFooterComponent={
          loading && !refreshing && orders.length > 0 ? (
            <ActivityIndicator size="small" color="#059669" style={{ marginVertical: 16 }} />
          ) : null
        }
      />

    </View>
  );
};

export default OrderListScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  searchWrapper: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#111827",
    paddingVertical: 0,
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },

  // CARD STYLES
  ticketCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: "#F0F0F0",
  },

  // HEADER
  ticketHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  ticketHeaderContent: {
    flex: 1,
  },
  ticketLabel: {
    fontSize: 11,
    color: "#999",
    fontWeight: "500",
    marginBottom: 2,
  },
  ticketCode: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#212121",
  },
  menuButton: {
    padding: 4,
  },

  // DIVIDER
  divider: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginBottom: 12,
  },

  // INFO SECTION
  infoSection: {
    gap: 10,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  infoLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  infoLabel: {
    fontSize: 13,
    color: "#666",
    fontWeight: "500",
  },
  infoValue: {
    fontSize: 13,
    color: "#212121",
    fontWeight: "600",
    textAlign: "right",
    flex: 1,
  },

  // BADGES
  badgesWrapper: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  badgeOrderFail: {
    backgroundColor: "#fee2e2",
  },
  badgeTextFail: {
    color: "#dc2626",
  },
  badgeOrderSuccess: {
    backgroundColor: "#d1fae5",
  },
  badgeTextSuccess: {
    color: "#059669",
  },
  badgePayment: {
    backgroundColor: "#dbeafe",
  },
  badgeTextPayment: {
    color: "#2563eb",
  },
  badgeVat: {
    backgroundColor: "#fef3c7",
  },
  badgeTextVat: {
    color: "#d97706",
  },

  // TOTAL ROW
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    marginTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  totalLabel: {
    fontSize: 14,
    color: "#212121",
    fontWeight: "600",
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: "700",
    color: "#D32F2F",
  },

  // EMPTY & ERROR STATES
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 24,
  },
  errorContainer: {
    padding: 16,
    backgroundColor: "#fee2e2",
    marginHorizontal: 16,
    borderRadius: 8,
    marginTop: 8,
  },
  errorText: {
    color: "#dc2626",
    fontSize: 14,
  },

  // MENU STYLES
  menuOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  menuContainer: {
    backgroundColor: "#fff",
    borderRadius: 12,
    width: "80%",
    maxWidth: 320,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  menuHeader: {
    backgroundColor: "#f8f9fa",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e9ecef",
  },
  menuTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#212529",
    textAlign: "center",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e9ecef",
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuItemIcon: {
    marginRight: 12,
  },
  menuLabel: {
    fontSize: 15,
    color: "#212529",
    fontWeight: "500",
  },
  newBadge: {
    backgroundColor: "#059669",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 8,
  },
  newBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  sttContainer: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: "#D32F2F",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },

  sttText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#fff",
  },
  badgeOrderWarning: {
    backgroundColor: "#fef3c7",
  },
  badgeTextWarning: {
    color: "#d97706",
  },
  badgePaymentSuccess: {
    backgroundColor: "#d1fae5",
  },
  badgeTextPaymentSuccess: {
    color: "#059669",
  },
  badgePaymentWarning: {
    backgroundColor: "#fef3c7",
  },
  badgeTextPaymentWarning: {
    color: "#d97706",
  },
  badgeOrderInfo: {
    backgroundColor: "#dbeafe",
  },
  badgeTextInfo: {
    color: "#2563eb",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 60,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#666",
    fontWeight: "500",
  },
});
