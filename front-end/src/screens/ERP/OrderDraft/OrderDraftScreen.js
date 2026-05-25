import React, { useCallback, useState, useEffect, useRef } from "react";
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
import { formatCurrency, formatDateTime } from "../../../utils/Format";
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_URL } from '../../../constant/ApiConfig'; 
import Toast from 'react-native-toast-message';
import { Alert } from 'react-native';
import CustomModal from '../../../components/CustomModal'; 

const transformOrderFromApi = (o) => {
  return {
    id: String(o.id),
    dateTime: o.created_at,
    orderCode: o.draft_code,
    exportCode: o.draft_code,
    warehouse: o.warehouse_name || "Chưa chọn",
    staffName: o.user_name || "Chưa cập nhật",
    coordinatorName: "Chưa cập nhật",
    destination: o.customer_name,
    orderStatus: "Nháp",
    totalAmount: 0,
    paymentStatus: "Chưa thanh toán",
    hasVatInvoice: false,
    note: o.notes || "",

    // Giữ lại các field gốc
    draft_code: o.draft_code,
    order_date: o.order_date,
    warehouse_id: o.warehouse_id,
    warehouse_name: o.warehouse_name || "Chưa chọn",
    warehouse_code: o.warehouse_code,
    customer_name: o.customer_name,
    customer_phone: o.customer_phone,
    customer_id: o.customer_id,           // ← THÊM
    customer_external_id: o.customer_external_id,  // ← THÊM
    user_name: o.user_name,
    user_phone: o.user_phone,
    discount: o.discount || 0,
    notes: o.notes || "",
    status: o.status,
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
  } else if (type === "order-info") {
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

const InfoRow = ({ label, value, valueStyle, iconName, numberOfLines }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoLabelRow}>
      {iconName && (
        <Icon name={iconName} size={16} color="#666" />
      )}
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
    <Text
      style={[styles.infoValue, valueStyle]}
      numberOfLines={numberOfLines}  // ← THÊM prop này
      ellipsizeMode="tail"            // ← THÊM để hiển thị ... ở cuối
    >
      {value}
    </Text>
  </View>
);
const OrderCard = ({ order, onCardPress, index, isSelectionMode, isSelected, onToggleSelect, setIsSelectionMode, newestOrderId }) => {
  const getStatusType = (saleStatus) => {
    if (saleStatus === "completed") return "order-success";
    if (saleStatus === "delivery_failed") return "order-fail";
    if (saleStatus === "delivering") return "order-warning";
    if (saleStatus === "draft") return "order-info";
    if (saleStatus === "pending") return "order-info";
    return "order-success";
  };

  const orderType = getStatusType(order.sale_status);
  const stt = index + 1;

  return (
    <TouchableOpacity
      style={styles.ticketCard}
      onPress={() => {
        if (isSelectionMode) {
          onToggleSelect(order.id);
        } else {
          onCardPress(order);
        }
      }}
      onLongPress={() => {
        if (!isSelectionMode) {
          setIsSelectionMode(true); // Cần pass từ parent
          onToggleSelect(order.id);
        }
      }}
      activeOpacity={0.7}
    >
      <View style={styles.ticketHeader}>
        {isSelectionMode && (
          <TouchableOpacity
            onPress={() => onToggleSelect(order.id)}
            style={styles.checkboxContainer}
          >
            <Icon
              name={isSelected ? "checkbox" : "square-outline"}
              size={24}
              color={isSelected ? "#D32F2F" : "#999"}
            />
          </TouchableOpacity>
        )}
        <View style={styles.sttContainer}>
          <Text style={styles.sttText}>{stt}</Text>
        </View>
        <View style={styles.ticketHeaderContent}>
          <Text style={styles.ticketLabel}>Mã đơn nháp</Text>
          <Text style={styles.ticketCode}>{order.draft_code}</Text>
        </View>
        {order.id === newestOrderId && (
          <View style={styles.newBadge}>
            <Text style={styles.newBadgeText}>NEW</Text>
          </View>
        )}
        <Icon name="chevron-forward" size={24} color="#D32F2F" />
      </View>

      <View style={styles.divider} />

      <View style={styles.infoSection}>
        <InfoRow
          iconName="calendar-outline"
          label="Ngày tạo"
          value={formatDateTime(order.dateTime)}  // ← Đổi
        />
        <InfoRow
          iconName="briefcase-outline"
          label="Kho hàng"
          value={order.warehouse || "Chưa chọn"}  // ← SỬA ĐÂY
        />
        <InfoRow
          iconName="person-outline"
          label="Nhân viên"
          value={order.user_name || "Chưa cập nhật"}  // ← Đổi từ sales_name
        />
        <InfoRow
          iconName="location-outline"
          label="Khách hàng"  // ← Đổi label
          value={order.customer_name || "Chưa chọn"}  // ← Đổi
        />
        {order.notes && order.notes.trim() !== '' && (
          <InfoRow
            iconName="document-text-outline"
            label="Ghi chú"
            value={order.notes}
            valueStyle={styles.noteValue}
            numberOfLines={2}
          />
        )}
        <View style={styles.infoRow}>
          <View style={styles.infoLabelRow}>
            <Icon name="checkbox-outline" size={16} color="#666" />
            <Text style={styles.infoLabel}>Trạng thái</Text>
          </View>
          <View style={styles.badgesWrapper}>
            <StatusBadge label="Nháp" type="order-info" />
          </View>
        </View>



        {/* <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Tổng cộng</Text>
          <Text style={styles.totalAmount}>
            {formatCurrency(order.grand_total)}
          </Text>
        </View> */}
      </View>
    </TouchableOpacity>
  );
};
const PER_PAGE = 10;
const OrderDraftScreen = () => {
  const navigation = useNavigation();
  const [searchText, setSearchText] = useState("");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true); // ← Đổi thành true
  const [refreshing, setRefreshing] = useState(false);
  const [currentUser, setCurrentUser] = useState(null); // ← Thêm state
  const [selectedOrders, setSelectedOrders] = useState([]); // Danh sách ID đã chọn
  const [isSelectionMode, setIsSelectionMode] = useState(false); // Chế độ chọn
  const [newestOrderId, setNewestOrderId] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const filteredOrders = orders.filter(order =>
    (order.orderCode || '').toLowerCase().includes(searchText.toLowerCase()) ||
    (order.destination || '').toLowerCase().includes(searchText.toLowerCase()) ||
    (order.staffName || '').toLowerCase().includes(searchText.toLowerCase())
  );
  const [deleteModalVisible, setDeleteModalVisible] = useState(false);
  const [isSearching, setIsSearching] = useState(false); 
  const searchTimeoutRef = useRef(null);
  // Thêm useEffect này sau các useState
  useEffect(() => {
    const loadData = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          setCurrentUser(user);

          setLoading(true);
          const draftOrders = await fetchDraftOrders(user.user_id, 1, false);
          setOrders(draftOrders);
          setPage(1); // ✅ Reset page về 1
        }
      } catch (error) {
        console.log('❌ Lỗi load data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);
  // Thêm useEffect này để refetch khi quay lại screen
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', async () => {
      if (currentUser) {
        const draftOrders = await fetchDraftOrders(currentUser.user_id, 1, false);
        setOrders(draftOrders);
        setPage(1); // ✅ Reset page về 1
      }
    });

    return unsubscribe;
  }, [navigation, currentUser]);
  // ========== CLEANUP TIMEOUT ==========
useEffect(() => {
  return () => {
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
  };
}, []);
  // ========== HÀM TÌM KIẾM TỪ API ==========
const searchDraftOrders = async (keyword, pageToLoad = 1) => {
  try {
    const offset = (pageToLoad - 1) * PER_PAGE;
    const url = `${API_URL}/draft-orders/search?user_id=${currentUser.user_id}&keyword=${encodeURIComponent(keyword)}&limit=${PER_PAGE}&offset=${offset}`;

    console.log('🔍 Searching:', keyword, 'page:', pageToLoad);

    const response = await fetch(url);
    const result = await response.json();

    console.log('🔍 Search result:', result);

    if (result.status === true && Array.isArray(result.data)) {
      const mappedOrders = result.data.map(o => transformOrderFromApi(o));

      // Set newestOrderId CHỈ khi search page 1
      if (pageToLoad === 1 && mappedOrders.length > 0) {
        setNewestOrderId(mappedOrders[0].id);
      }

      // Set total từ pagination
      if (result.pagination?.total_records !== undefined) {
        setTotal(result.pagination.total_records);
      }

      // Kiểm tra còn data để load không
      setHasMore(mappedOrders.length === PER_PAGE);

      return mappedOrders;
    }

    console.log('⚠️ Không tìm thấy kết quả');
    setHasMore(false);
    return [];

  } catch (error) {
    console.log('❌ Lỗi search:', error);
    Toast.show({
      type: 'error',
      text1: 'Lỗi',
      text2: 'Không thể tìm kiếm',
    });
    setHasMore(false);
    return [];
  }
};
// ========== XỬ LÝ KHI NGƯỜI DÙNG GÕ ==========
const handleSearchChange = useCallback((text) => {
  setSearchText(text);

  // Clear timeout cũ
  if (searchTimeoutRef.current) {
    clearTimeout(searchTimeoutRef.current);
  }

  // Nếu xóa hết text → load lại data gốc
  if (text.trim() === '') {
    setIsSearching(false);
    if (currentUser) {
      setLoading(true);
      fetchDraftOrders(currentUser.user_id, 1, false).then(draftOrders => {
        setOrders(draftOrders);
        setPage(1);
        setLoading(false);
      });
    }
    return;
  }

  // Debounce 500ms trước khi search
  searchTimeoutRef.current = setTimeout(async () => {
    if (text.trim().length >= 2 && currentUser) {
      setIsSearching(true);
      setLoading(true);
      
      const results = await searchDraftOrders(text.trim(), 1);
      setOrders(results);
      setPage(1);
      setLoading(false);
    }
  }, 500);
}, [currentUser]);
  // Thêm hàm này TRƯỚC component OrderDraftScreen
  const fetchDraftOrders = async (userId, pageToLoad = 1, isLoadMore = false) => {
    try {
      const offset = (pageToLoad - 1) * PER_PAGE;
      const url = `${API_URL}/draft-orders?user_id=${userId}&limit=${PER_PAGE}&offset=${offset}`;

      console.log('📦 Fetching page:', pageToLoad, 'offset:', offset);

      const response = await fetch(url);
      const result = await response.json();

      console.log('📦 API Response:', result);

      if (result.status === true && Array.isArray(result.data)) {
        const mappedOrders = result.data.map(o => transformOrderFromApi(o));

        // ✅ Set newestOrderId CHỈ khi load page 1 lần đầu
        if (pageToLoad === 1 && mappedOrders.length > 0 && !isLoadMore) {
          setNewestOrderId(mappedOrders[0].id);
        }

        // ✅ Set total từ pagination
        if (result.pagination?.total_records !== undefined) {
          setTotal(result.pagination.total_records);
        }

        // ✅ Kiểm tra còn data để load không
        setHasMore(mappedOrders.length === PER_PAGE);

        return mappedOrders;
      }

      console.log('⚠️ Không tìm thấy data array trong response');
      setHasMore(false);
      return [];

    } catch (error) {
      console.log('❌ Lỗi fetch draft orders:', error);
      Toast.show({
        type: 'error',
        text1: 'Lỗi',
        text2: 'Không thể tải danh sách đơn nháp',
      });
      setHasMore(false);
      return [];
    }
  };



  const handleCardPress = useCallback((order) => {
    navigation.navigate("OrderDraftDetailScreen", {
      orderData: {
        ...order,  // ← THÊM dòng này để pass toàn bộ dữ liệu
        id: order.id,
      },
    });
  }, [navigation]);

  const handleRefresh = useCallback(async () => {
  if (!currentUser) return;

  setRefreshing(true);
  setSearchText(''); // ✅ THÊM: Reset search
  setIsSearching(false); // ✅ THÊM: Tắt chế độ search
  
  try {
    const draftOrders = await fetchDraftOrders(currentUser.user_id, 1, false);
    setOrders(draftOrders);
    setPage(1);
  } catch (error) {
    console.log('❌ Lỗi refresh:', error);
  } finally {
    setRefreshing(false);
  }
}, [currentUser]);
  const handleLoadMore = useCallback(async () => {
  if (loading || refreshing || !hasMore || !currentUser) {
    console.log('⚠️ Bỏ qua load more:', { loading, refreshing, hasMore });
    return;
  }

  console.log('📄 Load more page:', page + 1);

  setLoading(true);
  try {
    const nextPage = page + 1;
    let newOrders;

    // ✅ THÊM: Nếu đang search → load more kết quả search
    if (isSearching && searchText.trim()) {
      newOrders = await searchDraftOrders(searchText.trim(), nextPage);
    } else {
      // Nếu không search → load more bình thường
      newOrders = await fetchDraftOrders(currentUser.user_id, nextPage, true);
    }

    setOrders(prev => [...prev, ...newOrders]);
    setPage(nextPage);
  } catch (error) {
    console.log('❌ Lỗi load more:', error);
  } finally {
    setLoading(false);
  }
}, [loading, refreshing, hasMore, currentUser, page, isSearching, searchText]);
  const toggleSelectOrder = useCallback((orderId) => {
    setSelectedOrders(prev =>
      prev.includes(orderId)
        ? prev.filter(id => id !== orderId)
        : [...prev, orderId]
    );
  }, []);
  const handleSelectAll = useCallback(() => {
  if (selectedOrders.length === orders.length) { // ✅ ĐỔI: filteredOrders → orders
    setSelectedOrders([]);
  } else {
    setSelectedOrders(orders.map(order => order.id)); // ✅ ĐỔI: filteredOrders → orders
  }
}, [selectedOrders.length, orders]); // ✅ ĐỔI dependency
  const handleDeleteSelected = useCallback(async () => {
    if (selectedOrders.length === 0) {
      Toast.show({
        type: 'info',
        text1: 'Thông báo',
        text2: 'Vui lòng chọn ít nhất 1 đơn nháp để xóa',
      });
      return;
    }

    setDeleteModalVisible(true);
  }, [selectedOrders, currentUser]);
  const confirmDelete = async () => {
    setDeleteModalVisible(false);

    try {
      const response = await fetch(`${API_URL}/draft-orders/delete-multiple`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify({
          draft_ids: selectedOrders
        })
      });

      const result = await response.json();

      if (response.ok && result.status === true) {
        Toast.show({
          type: 'success',
          text1: 'Thành công',
          text2: result.message || `Đã xóa ${selectedOrders.length} đơn nháp`,
        });

        if (currentUser) {
          const draftOrders = await fetchDraftOrders(currentUser.user_id);
          setOrders(draftOrders);
        }

        setSelectedOrders([]);
        setIsSelectionMode(false);
      } else {
        Toast.show({
          type: 'error',
          text1: 'Lỗi',
          text2: result.message || 'Không thể xóa đơn nháp',
        });
      }
    } catch (error) {
      console.log('❌ Lỗi xóa đơn nháp:', error);
      Toast.show({
        type: 'error',
        text1: 'Lỗi',
        text2: 'Không thể kết nối tới server',
      });
    }
  };
  return (
    <View style={styles.container}>
      <CustomHeader
        title={isSelectionMode ? `Đã chọn ${selectedOrders.length}` : "Đơn hàng nháp"}
        showBack={!isSelectionMode}
        onBack={() => {
  navigation.reset({
    index: 0,
    routes: [
      {
        name: 'MainTabs',
        state: {
          routes: [{ name: 'Home' }],
        },
      },
    ],
  });
}}
        rightButtons={
          isSelectionMode ? [
            {
              icon: 'close',
              onPress: () => {
                setIsSelectionMode(false);
                setSelectedOrders([]);
              }
            },
            {
  icon: selectedOrders.length === orders.length // ✅ ĐỔI: filteredOrders → orders
    ? 'checkbox'
    : 'checkbox-outline',
  onPress: handleSelectAll,
},
            {
              icon: 'trash',
              onPress: handleDeleteSelected,
              disabled: selectedOrders.length === 0
            }
          ] : [
            {
              icon: 'checkbox-outline',
              onPress: () => setIsSelectionMode(true)
            }
          ]
        }
      />
      <View style={styles.searchWrapper}>
  <View style={styles.searchContainer}>
    <Icon 
      name="search-outline" 
      size={20} 
      color="#6c757d" 
      style={styles.searchIcon} 
    />
    <TextInput
      style={styles.searchInput}
      placeholder="Tìm kiếm đơn nháp..."
      value={searchText}
      onChangeText={handleSearchChange}
      placeholderTextColor="#adb5bd"
    />
    {!!searchText && (  // ✅ SỬ DỤNG !! để chuyển thành boolean
      <TouchableOpacity onPress={() => handleSearchChange('')}>
        <Icon name="close-circle" size={20} color="#6c757d" />
      </TouchableOpacity>
    )}
  </View>
</View>

      <FlatList
        data={orders}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => (
          <OrderCard
            order={item}
            index={index}
            onCardPress={handleCardPress}
            isSelectionMode={isSelectionMode}
            isSelected={selectedOrders.includes(item.id)}
            onToggleSelect={toggleSelectOrder}
            setIsSelectionMode={setIsSelectionMode}
            newestOrderId={newestOrderId}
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
        <Text style={styles.loadingText}>
          {isSearching ? 'Đang tìm kiếm...' : 'Đang tải đơn hàng...'} {/* ✅ THÊM */}
        </Text>
      </View>
    ) : (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>
          {isSearching  // ✅ THÊM
            ? `Không tìm thấy kết quả cho "${searchText}"`
            : 'Không có đơn hàng nháp nào'
          }
        </Text>
      </View>
    )
  }

        ListFooterComponent={
          loading && !refreshing && orders.length > 0 ? (
            <View style={styles.footerLoading}>
              <ActivityIndicator size="small" color="#D32F2F" />
              <Text style={styles.footerLoadingText}>Đang tải thêm...</Text>
            </View>
          ) : null
        }
      />
      <CustomModal
        visible={deleteModalVisible}
        onClose={() => setDeleteModalVisible(false)}
        title="Xác nhận xóa"
      >
        <Text style={styles.modalMessage}>
          Bạn có chắc muốn xóa {selectedOrders.length} đơn nháp đã chọn?
        </Text>

        <View style={styles.modalButtons}>
          <TouchableOpacity
            style={[styles.modalButton, styles.cancelButton]}
            onPress={() => setDeleteModalVisible(false)}
          >
            <Text style={styles.cancelButtonText}>Hủy</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modalButton, styles.deleteButton]}
            onPress={confirmDelete}
          >
            <Text style={styles.deleteButtonText}>Xóa</Text>
          </TouchableOpacity>
        </View>
      </CustomModal>
    </View>
  );
};

export default OrderDraftScreen;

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
  divider: {
    height: 1,
    backgroundColor: "#F0F0F0",
    marginBottom: 12,
  },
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
  checkboxContainer: {
    paddingRight: 8,
  },
  modalMessage: {
    fontSize: 15,
    color: '#333',
    lineHeight: 22,
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F5F5F5',
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  deleteButton: {
    backgroundColor: '#D32F2F',
  },
  deleteButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  noteValue: {
    fontSize: 13,
    color: '#666',
    fontStyle: 'italic',
    fontWeight: '500',
    textAlign: 'right',
    flex: 1,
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
  footerLoading: {
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerLoadingText: {
    marginTop: 8,
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
    searchStatus: {
    fontSize: 13,
    color: '#666',
    marginTop: 8,
    paddingHorizontal: 4,
  },
});