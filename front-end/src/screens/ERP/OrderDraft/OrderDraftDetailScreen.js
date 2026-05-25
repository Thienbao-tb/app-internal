import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import CustomHeader from '../../../components/CustomHeader';
import { useRoute, useNavigation } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { formatCurrency, formatDateTime } from '../../../utils/Format';
import { API_URL, API_ERP, X_API_KEY } from '../../../constant/ApiConfig'; // ← THÊM DÒNG NÀY
import AsyncStorage from '@react-native-async-storage/async-storage';
import CustomModal from '../../../components/CustomModal'; // Thêm dòng này
import Toast from 'react-native-toast-message'; // Thêm dòng này
const mapOrderStatusText = (saleStatus, deliveryStatusText) => {
  switch (saleStatus) {
    case 'new_order':
      return 'Mới đặt hàng';
    case 'pending':
      return 'Đang xử lý';
    case 'delivering':
      return 'Đang vận chuyển';
    case 'completed':
      return 'Hoàn thành';
    case 'delivery_failed':
      return 'Giao hàng thất bại';
    case 'draft':
      return 'Nháp';
    default:
      return deliveryStatusText || 'Không xác định';
  }
};

const mapPaymentStatusText = paymentStatus => {
  switch (paymentStatus) {
    case 'paid':
      return 'Đã thanh toán';
    case 'partially_paid':
      return 'Thanh toán một phần';
    case 'due':
      return 'Nợ';
    default:
      return 'Chưa thanh toán';
  }
};

const getOrderStatusType = saleStatus => {
  if (saleStatus === 'completed') return 'order-success';
  if (saleStatus === 'delivery_failed') return 'order-fail';
  if (saleStatus === 'delivering') return 'order-warning';
  if (saleStatus === 'draft') return 'order-info';
  return 'order-info';
};

const getPaymentStatusType = paymentStatus => {
  if (paymentStatus === 'paid') return 'payment-success';
  if (paymentStatus === 'partially_paid') return 'payment-warning';
  if (paymentStatus === 'due') return 'payment-warning';
  return 'payment';
};

const StatusBadge = ({ label, type }) => {
  const badgeStyles = {
    'order-fail': { bg: '#FEE2E2', text: '#DC2626' },
    'order-success': { bg: '#D1FAE5', text: '#059669' },
    'order-warning': { bg: '#FEF3C7', text: '#D97706' },
    'order-info': { bg: '#DBEAFE', text: '#2563EB' },
    'payment-success': { bg: '#D1FAE5', text: '#059669' },
    'payment-warning': { bg: '#FEF3C7', text: '#D97706' },
    payment: { bg: '#DBEAFE', text: '#2563EB' },
  };

  const style = badgeStyles[type] || badgeStyles['order-info'];

  return (
    <View style={[styles.badge, { backgroundColor: style.bg }]}>
      <Text style={[styles.badgeText, { color: style.text }]}>{label}</Text>
    </View>
  );
};

const transformOrderFromListToDetail = draftData => {
  // ← SỬA: Xử lý data từ draft API
  const products = (draftData.items || []).map((item, index) => ({
    id: item.id,
    code: item.product_code,
    name: item.product_name,
    unit: item.unit_name || 'Cái',
    price: Number(item.unit_price || 0),
    total_quantity: Number(item.quantity || 0),
    paid_quantity: Number(item.quantity || 0),
    gift_quantity: 0,
    total_discount: 0,
    total_tax: 0,
    total_subtotal: Number(item.unit_price || 0) * Number(item.quantity || 0),
    items: [item],
    promotions: [],
  }));

  const subtotal = products.reduce((sum, p) => sum + p.total_subtotal, 0);

  return {
    id: draftData.id,
    orderCode: draftData.draft_code || '',
    exportCode: draftData.draft_code || '',
    orderDate: formatDateTime(draftData.created_at),
    status: 'Nháp',
    statusType: 'order-info',
    paymentStatus: 'Chưa thanh toán',
    paymentStatusType: 'payment',
    customer: draftData.customer_name || '',
    customer_id: draftData.customer_id || '', // ← THÊM DÒNG NÀY
    sales_user_id: draftData.sales_user_id || draftData.user_id,
    sales_phone: draftData.customer_phone || '',
    email: draftData.user_email || 'N/A',
    warehouse_name: draftData.warehouse_name || 'Chưa chọn',
    warehouse_code: draftData.warehouse_code || '',
    warehouse_id: draftData.warehouse_id || '',
    customerExternalId: draftData.customer_external_id || '',
    is_from_subcontractors: draftData.is_from_subcontractors ?? 0,
    order_type: draftData.order_type || 'don_thuong',
    products,
    product_discount: Number(draftData.discount || 0),
    total_tax: 0,
    note: draftData.notes || '',
    uniquePromotions: [],
    summary: {
      subtotal: subtotal,
      paid: 0,
      debt: subtotal,
      total: subtotal,
    },
  };
};

const OrderDraftDetailScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { orderData } = route.params || {};
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [orderDetail, setOrderDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [approveLoading, setApproveLoading] = useState(false);
  const fetchDraftDetail = async draftId => {
    try {
      const response = await fetch(`${API_URL}/draft-orders/${draftId}`);
      const result = await response.json();

      console.log('📦 Draft Detail API:', result);

      if (result.status === true && result.data) {
        return result.data;
      }
      return null;
    } catch (error) {
      console.log('❌ Lỗi fetch draft detail:', error);
      return null;
    }
  };

  useEffect(() => {
    // ← SỬA USEEFFECT NÀY
    const loadDetail = async () => {
      if (orderData && orderData.id) {
        try {
          setLoading(true);

          // Gọi API lấy chi tiết
          const draftDetail = await fetchDraftDetail(orderData.id);

          if (draftDetail) {
            const transformed = transformOrderFromListToDetail(draftDetail);
            setOrderDetail(transformed);
          } else {
            Alert.alert('Lỗi', 'Không thể tải thông tin đơn hàng');
            navigation.goBack();
          }
        } catch (error) {
          console.error('Error loading draft detail:', error);
          Alert.alert('Lỗi', 'Không thể xử lý dữ liệu đơn hàng');
          navigation.goBack();
        } finally {
          setLoading(false);
        }
      } else {
        Alert.alert('Lỗi', 'Không tìm thấy thông tin đơn hàng');
        navigation.goBack();
      }
    };

    loadDetail();
  }, [orderData, navigation]);

  const handleEditOrder = () => {
    console.log('🔍 OrderDetail for edit:', orderDetail);

    navigation.navigate('CreateOrderScreen', {
      draftData: {
        id: orderDetail.id,
        customerId: orderDetail.customer_id,
        customer: orderDetail.customer,
        customerExternalId: orderDetail.customerExternalId,

        // ✅ FIXED: Lấy product_id từ items[0] thay vì dùng p.id
        products: orderDetail.products.map((p, index) => {
          // ✅ Debug log
          console.log(`📦 Mapping product ${index}:`, {
            draft_item_id: p.id,
            product_id: p.items[0]?.product_id, // ← Product ID thật
            code: p.code,
          });

          return {
            id: p.id, // ← draft_item_id (để UI tracking)
            product_id: p.items[0]?.product_id, // ✅ ĐÚNG: Product ID thật từ items
            code: p.code,
            name: p.name,
            price: p.price,
            quantity: p.paid_quantity,
            discount: p.items[0]?.discount_percent ?? 0,
            unit: p.unit,
            han_muc_con: p.items[0]?.han_muc_con ?? null,
            // Thầu fields - khôi phục để mutual exclusivity & payload đúng
            from_contract_id: p.items[0]?.goi_thau_id ?? null,
            phan_bo_id: p.items[0]?.phan_bo_id ?? null,
            goi_thau_id: p.items[0]?.goi_thau_id ?? null,
            so_hop_dong: p.items[0]?.so_hop_dong ?? null,
          };
        }),

        notes: orderDetail.note,
        discount: orderDetail.product_discount,
        selectedWarehouseId: orderDetail.warehouse_id,
        order_type: orderDetail.order_type,
        is_from_subcontractors: orderDetail.is_from_subcontractors,
        // Khôi phục selectedContract từ item đầu tiên (nếu là đơn thầu)
        selectedContract: orderDetail.is_from_subcontractors
          ? {
              goi_thau_id: orderDetail.products[0]?.items[0]?.goi_thau_id ?? null,
              so_hop_dong: orderDetail.products[0]?.items[0]?.so_hop_dong ?? null,
              loai_thau: null, // không lưu trong DB, HĐNT label sẽ không hiện khi edit
            }
          : null,
      },
      isEditMode: true,
    });
  };

  const handleApproveOrder = () => {
    setShowApproveModal(true);
  };

  const confirmApproveOrder = async () => {
    setShowApproveModal(false);
    setApproveLoading(true);

    try {
      const orderPayload = {
        warehouse_id: orderDetail.warehouse_id,
        customer_id: orderDetail.customer_id,
        sales_user_id: orderDetail.sales_user_id,
        note: orderDetail.note || '',
        is_from_subcontractors: orderDetail.is_from_subcontractors ?? 0,
        products: orderDetail.products.map(p => ({
          product_id: p.items[0]?.product_id,
          quantity: parseInt(p.paid_quantity) || 0,
          unit_price: parseFloat(p.price) || 0,
          phan_bo_id: p.items[0]?.phan_bo_id ?? null,
          goi_thau_id: p.items[0]?.goi_thau_id ?? null,
          so_hop_dong: p.items[0]?.so_hop_dong ?? null,
        })),
      };

      console.log(
        '📦 Gửi payload duyệt đơn:',
        JSON.stringify(orderPayload, null, 2),
      );

      const response = await fetch(`${API_ERP}/post/orders`, {
        method: 'POST',
        headers: {
          'X-API-KEY': X_API_KEY,
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderPayload),
      });

      console.log('✅ Response status:', response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ HTTP Error:', response.status, errorText);
        throw new Error(`Server trả về lỗi ${response.status}`);
      }

      const responseText = await response.text();
      console.log('📝 Response text:', responseText);

      if (!responseText || responseText.trim() === '') {
        throw new Error('Server không trả về dữ liệu');
      }

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        console.error('❌ JSON Parse Error:', parseError);
        throw new Error('Server trả về dữ liệu không hợp lệ');
      }

      console.log('✅ Parsed result:', JSON.stringify(result, null, 2));

      if (result.status === true) {
        // ✅ Hiện toast thành công
        Toast.show({
          type: 'success',
          text1: 'Thành công',
          text2: `Đơn hàng ${
            result.data?.reference_no || 'mới'
          } đã được duyệt thành công`,
          position: 'top',
          visibilityTime: 3000,
        });

        // ✅ Điều hướng về OrderListScreen sau 1 giây
        // ✅ Reset stack để không quay lại DetailScreen
        navigation.reset({
          index: 1,
          routes: [
            {
              name: 'MainTabs',
              params: { screen: 'Home' },
            },
            {
              name: 'OrderListScreen',
              params: { refresh: true, timestamp: Date.now() },
            },
          ],
        });
      } else {
        throw new Error(
          result.message || result.error || 'Không thể duyệt đơn hàng',
        );
      }
    } catch (error) {
      console.error('❌ Lỗi duyệt đơn:', error);

      // ✅ Hiện toast lỗi thay vì Alert
      Toast.show({
        type: 'error',
        text1: 'Lỗi',
        text2: error.message || 'Có lỗi xảy ra khi duyệt đơn hàng',
        position: 'top',
        visibilityTime: 4000,
      });
    } finally {
      setApproveLoading(false);
    }
  };

  const InfoSection = ({ title, children }) => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionContent}>{children}</View>
    </View>
  );

  const InfoRow = ({ label, value, icon }) => (
    <View style={styles.infoRowInline}>
      {icon && (
        <Icon name={icon} size={16} color="#6B7280" style={styles.infoIcon} />
      )}
      <Text style={styles.infoLabelInline}>{label}:</Text>
      <Text style={styles.infoValueInline}>{value || 'N/A'}</Text>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CustomHeader
          title="Chi tiết đơn hàng nháp"
          onBack={() => navigation.navigate('OrderDraftScreen')}
          showBack={true}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#DC2626" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!orderDetail) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CustomHeader
          title="Chi tiết đơn hàng nháp"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Không tìm thấy dữ liệu</Text>
          <Text style={styles.emptyText}>Không thể tải thông tin đơn hàng</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CustomHeader
        title="Chi tiết đơn hàng nháp"
        showBack={true}
        onBack={() => navigation.goBack()}
        subtitle={`${orderDetail.orderCode}`}
      />
      <ScrollView style={styles.scrollView}>
        <View style={styles.content}>
          {/* Thông tin đơn hàng */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin đơn hàng</Text>
            <View style={styles.headerCard}>
              <View style={styles.headerInfo}>
                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>Hóa đơn:</Text>
                  <Text style={styles.headerValue}>
                    {orderDetail.orderCode}
                  </Text>
                </View>

                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>Ngày tạo:</Text>
                  <Text style={styles.headerValue}>
                    {orderDetail.orderDate}
                  </Text>
                </View>
                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>TT đơn hàng:</Text>
                  <StatusBadge
                    label={orderDetail.status}
                    type={orderDetail.statusType}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* Thông tin khách hàng */}
          <InfoSection title="Thông tin khách hàng & Kho">
            <InfoRow label="Tên KH" value={orderDetail.customer} />
            <InfoRow label="Tên Kho" value={orderDetail.warehouse_name} />
          </InfoSection>

          {/* Ghi chú */}
          {orderDetail.note && (
            <View style={styles.noteCard}>
              <View style={styles.noteHeader}>
                <Icon name="document-text-outline" size={16} color="#6B7280" />
                <Text style={styles.noteTitle}>Ghi chú</Text>
              </View>
              <Text style={styles.noteContent}>{orderDetail.note}</Text>
            </View>
          )}

          {/* Danh sách sản phẩm */}
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>
              Sản phẩm ({orderDetail.products.length})
            </Text>
            {orderDetail.products.map((product, index) => (
              <View key={product.id} style={styles.productCard}>
                <View style={styles.productHeader}>
                  <View style={styles.productInfo}>
                    <Text style={styles.productCode}>
                      #{index + 1} {product.code}
                    </Text>
                    <Text style={styles.productName} numberOfLines={1}>
                      {product.name}
                    </Text>
                  </View>
                  <Text style={styles.productPrice}>
                    {formatCurrency(product.total_subtotal)}
                  </Text>
                </View>

                <View style={styles.productDetails}>
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Số Lượng</Text>
                    <Text style={styles.detailValue}>
                      {product.paid_quantity}
                    </Text>
                  </View>
                  {product.gift_quantity > 0 && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>Tặng</Text>
                      <Text style={styles.detailValue}>
                        {product.gift_quantity}
                      </Text>
                    </View>
                  )}
                  <View style={styles.detailItem}>
                    <Text style={styles.detailLabel}>Đơn Giá</Text>
                    <Text style={styles.detailValue}>
                      {formatCurrency(product.price)}
                    </Text>
                  </View>
                  {product.total_tax > 0 && (
                    <View style={styles.detailItem}>
                      <Text style={styles.detailLabel}>VAT</Text>
                      <Text style={styles.detailValue}>
                        {formatCurrency(product.total_tax)}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            ))}
          </View>

          {/* Khuyến mãi theo lô */}
          {orderDetail.uniquePromotions.length > 0 && (
            <View style={styles.promotionCard}>
              <Text style={styles.promotionTitle}>
                Khuyến mãi theo lô (
                {orderDetail.uniquePromotions[0]?.code || ''})
              </Text>
              {orderDetail.uniquePromotions.map((promo, idx) => (
                <View key={idx}>
                  <View style={styles.promotionHeaderRow}>
                    <Icon name="pricetag-sharp" size={14} color="#F59E0B" />
                    <Text style={styles.promotionPercent}>
                      ({promo.percent}%)
                    </Text>
                    <Text style={styles.promotionEquals}>=</Text>
                    <Text style={styles.promotionAmount}>
                      {formatCurrency(promo.amount)}
                    </Text>
                  </View>

                  {promo.items
                    .filter(item => item.gift_qty > 0)
                    .map((item, itemIdx) => (
                      <View key={itemIdx} style={styles.promotionItemRow}>
                        <Text style={styles.promotionItemIcon}>🎁</Text>
                        <Text style={styles.promotionItemText}>
                          {item.name} × {item.gift_qty}
                        </Text>
                      </View>
                    ))}
                </View>
              ))}
            </View>
          )}

          {/* Tổng kết thanh toán */}
          <View style={styles.summaryCard}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Tổng cộng:</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(orderDetail.summary.subtotal)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Đã thanh toán:</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(orderDetail.summary.paid)}
              </Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Dư nợ:</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(orderDetail.summary.debt)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabelTotal}>Tổng nợ:</Text>
              <Text style={styles.summaryValueTotal}>
                {formatCurrency(orderDetail.summary.total)}
              </Text>
            </View>
          </View>

          {/* Action Buttons */}
          <View style={styles.buttonGroup}>
            <TouchableOpacity
              style={[styles.button, styles.editButton]}
              onPress={handleEditOrder}
            >
              <Icon
                name="pencil-outline"
                size={18}
                color="#2563EB"
                style={{ marginRight: 8 }}
              />
              <Text style={[styles.buttonText, styles.editButtonText]}>
                Chỉnh sửa
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.button,
                styles.approveButton,
                approveLoading && styles.approveButtonDisabled,
              ]}
              onPress={handleApproveOrder}
              disabled={approveLoading}
            >
              {approveLoading ? (
                <>
                  <ActivityIndicator
                    size="small"
                    color="#FFFFFF"
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.buttonText}>Đang xử lý...</Text>
                </>
              ) : (
                <>
                  <Icon
                    name="checkmark-circle-outline"
                    size={18}
                    color="#FFFFFF"
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.buttonText}>Duyệt đơn</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          <View style={{ height: 16 }} />
        </View>
      </ScrollView>
      <CustomModal
        visible={showApproveModal}
        onClose={() => setShowApproveModal(false)}
        title="Duyệt đơn hàng"
        closeOnBackdrop={true}
      >
        <Text style={styles.modalText}>
          Bạn có chắc chắn muốn duyệt đơn này?{'\n\n'}
          Sau khi duyệt, đơn hàng sẽ được chuyển lên hệ thống
        </Text>

        <View style={styles.modalButtons}>
          <TouchableOpacity
            style={[styles.modalButton, styles.cancelButton]}
            onPress={() => setShowApproveModal(false)}
          >
            <Text style={styles.cancelButtonText}>Hủy</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modalButton, styles.confirmButton]}
            onPress={confirmApproveOrder}
          >
            <Text style={styles.confirmButtonText}>Duyệt</Text>
          </TouchableOpacity>
        </View>
      </CustomModal>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  scrollView: { flex: 1 },
  content: { padding: 16 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: '#666' },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: { fontSize: 14, color: '#6B7280', textAlign: 'center' },

  // Section
  section: { marginBottom: 16 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 10,
  },
  sectionContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },

  // Header Card
  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  headerInfo: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'center',
  },
  headerLabel: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
    width: 120,
  },
  headerValue: {
    fontSize: 13,
    color: '#1F2937',
    fontWeight: '600',
    flex: 1,
  },

  // Info Row
  infoRowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  infoIcon: { marginRight: 8 },
  infoLabelInline: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
    width: 90,
  },
  infoValueInline: {
    fontSize: 13,
    color: '#1F2937',
    flex: 1,
    fontWeight: '600',
  },

  // Section Container
  sectionContainer: { marginBottom: 12 },

  // Product Card
  productCard: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#DC2626',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  productInfo: { flex: 1 },
  productCode: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  productName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 2,
  },
  productPrice: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
  productDetails: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  detailItem: {
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: '#F9FAFB',
    borderRadius: 6,
  },
  detailLabel: { fontSize: 10, color: '#9CA3AF', fontWeight: '500' },
  detailValue: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 1,
  },

  // Discount Summary
  discountSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  discountSummaryTitle: {
    fontSize: 13,
    color: '#1F2937',
    fontWeight: '600',
  },

  // Promotion Card
  promotionCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  promotionTitle: {
    fontSize: 13,
    color: '#92400E',
    fontWeight: '700',
    marginBottom: 10,
  },
  promotionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  promotionPercent: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '700',
  },
  promotionEquals: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  promotionAmount: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '700',
  },
  promotionItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
    marginLeft: 8,
  },
  promotionItemIcon: { fontSize: 14 },
  promotionItemText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '500',
  },

  // Summary Card
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  summaryLabel: { fontSize: 13, color: '#6B7280' },
  summaryValue: { fontSize: 13, color: '#1F2937', fontWeight: '500' },
  summaryDivider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 10 },
  summaryLabelTotal: { fontSize: 15, color: '#1F2937', fontWeight: '700' },
  summaryValueTotal: { fontSize: 16, color: '#DC2626', fontWeight: '700' },

  // Badge
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 12, fontWeight: '600' },

  // Note Card
  noteCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  noteContent: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 20,
  },

  // Button Group
  buttonGroup: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  button: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  editButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: '#2563EB',
  },
  editButtonText: {
    color: '#2563EB',
  },
  approveButton: {
    backgroundColor: '#059669',
  },
  approveButtonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  // Modal styles - THÊM PHẦN NÀY
  modalText: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 24,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
  },
  confirmButton: {
    backgroundColor: '#059669',
  },
  confirmButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default OrderDraftDetailScreen;
