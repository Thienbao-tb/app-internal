import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  StatusBar,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CustomHeader from '../../components/CustomHeader';
import CustomModal from '../../components/CustomModal';

// MOCK DATA
const MOCK_RECONCILIATION_DATA = {
  reconciliation_code: 'RC001',
  trip_code: 'TRIP001',
  delivery_staff: 'Nguyễn Văn A',
  total_orders: 5,
  total_amount: 8500000,
  created_at: '2024-12-15 08:30:00',
  confirmed_at: null,
  status: 'pending', // pending | confirmed
  note: '',
  orders: [
    {
      id: 1,
      order_code: 'K5XK251224031',
      customer_name: 'Nguyễn Thái Hà',
      customer_phone: 'N/A',
      address: '115 Nguyễn Thị Minh Khai, P. Bến Thành ( Quận 1: CŨ )',
      status: 'success',
      amount: 1680000,
      payment_method: 'cash', // cash | bank_transfer | debt
      transfer_image: null,
    },
    {
      id: 2,
      order_code: 'K5XK251224032',
      customer_name: 'Trần Văn B',
      customer_phone: '0909123456',
      address: '234 Lê Lợi, P. Bến Nghé, Quận 1',
      status: 'success',
      amount: 2500000,
      payment_method: 'cash',
      transfer_image: null,
    },
    {
      id: 3,
      order_code: 'K5XK251224033',
      customer_name: 'Lê Thị C',
      customer_phone: '0912345678',
      address: '456 Pasteur, P. 6, Quận 3',
      status: 'success',
      amount: 3200000,
      payment_method: 'cash',
      transfer_image: null,
    },
    {
      id: 4,
      order_code: 'K5XK251224034',
      customer_name: 'Phạm Văn D',
      customer_phone: '0923456789',
      address: '789 Điện Biên Phủ, P. 1, Quận 3',
      status: 'success',
      amount: 620000,
      payment_method: 'cash',
      transfer_image: null,
    },
    {
      id: 5,
      order_code: 'K5XK251224035',
      customer_name: 'Hoàng Thị E',
      customer_phone: '0934567890',
      address: '321 Nguyễn Đình Chiểu, P. 5, Quận 3',
      status: 'success',
      amount: 500000,
      payment_method: 'cash',
      transfer_image: null,
    },
  ],
};

const PAYMENT_METHODS = [
  { key: 'cash', label: 'Tiền mặt', icon: 'cash-outline', color: '#4CAF50' },
  { key: 'bank_transfer', label: 'Chuyển khoản', icon: 'card-outline', color: '#2196F3' },
  { key: 'debt', label: 'Công nợ', icon: 'time-outline', color: '#FF9800' },
];

const CreateDetailReconciliationScreen = ({ navigation, route }) => {
  const { tripId } = route?.params || {};
  
  const [data, setData] = useState(MOCK_RECONCILIATION_DATA);
  const [orders, setOrders] = useState(MOCK_RECONCILIATION_DATA.orders);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Calculate totals
  const totals = orders.reduce(
    (acc, order) => {
      if (order.status === 'success') {
        acc[order.payment_method] += order.amount;
        acc.total += order.amount;
      }
      return acc;
    },
    { cash: 0, bank_transfer: 0, debt: 0, total: 0 }
  );

  const handleSelectPaymentMethod = useCallback((order) => {
    setSelectedOrder(order);
    setShowPaymentModal(true);
  }, []);

  const handleChangePaymentMethod = useCallback((method) => {
    if (selectedOrder) {
      setOrders(prev =>
        prev.map(order =>
          order.id === selectedOrder.id
            ? { ...order, payment_method: method }
            : order
        )
      );
    }
    setShowPaymentModal(false);
    setSelectedOrder(null);
  }, [selectedOrder]);

  const handleUploadImage = useCallback((orderId) => {
    // TODO: Implement image picker
    console.log('Upload image for order:', orderId);
    alert('Chức năng upload ảnh đang phát triển');
  }, []);

  const handleSubmit = useCallback(() => {
    setLoading(true);
    
    // TODO: Call API to create reconciliation
    setTimeout(() => {
      setLoading(false);
      alert('Tạo phiếu đối soát thành công!');
      navigation.goBack();
    }, 1500);
  }, [navigation]);

  const formatCurrency = (amount) => {
    return amount.toLocaleString('vi-VN') + ' ₫';
  };

  const formatDateTime = (dateTime) => {
    if (!dateTime) return 'Chưa xác nhận';
    return dateTime;
  };

  const getPaymentMethodInfo = (method) => {
    return PAYMENT_METHODS.find(m => m.key === method) || PAYMENT_METHODS[0];
  };

  const renderOrderItem = ({ item }) => {
    const paymentInfo = getPaymentMethodInfo(item.payment_method);
    const needsImage = item.payment_method === 'bank_transfer';

    return (
      <View style={styles.orderCard}>
        {/* Header */}
        <View style={styles.orderHeader}>
          <View style={styles.orderCodeContainer}>
            <Icon name="document-text-outline" size={16} color="#D32F2F" />
            <Text style={styles.orderCode}>{item.order_code}</Text>
          </View>
          <View style={[styles.statusBadge, styles.statusSuccess]}>
            <Icon name="checkmark-circle" size={14} color="#4CAF50" />
            <Text style={styles.statusText}>Thành công</Text>
          </View>
        </View>

        {/* Customer Info */}
        <View style={styles.customerInfo}>
          <View style={styles.infoRow}>
            <Icon name="person-outline" size={14} color="#666" />
            <Text style={styles.infoText}>{item.customer_name}</Text>
          </View>
          {item.customer_phone !== 'N/A' && (
            <View style={styles.infoRow}>
              <Icon name="call-outline" size={14} color="#666" />
              <Text style={styles.infoText}>{item.customer_phone}</Text>
            </View>
          )}
          <View style={styles.infoRow}>
            <Icon name="location-outline" size={14} color="#666" />
            <Text style={[styles.infoText, styles.addressText]} numberOfLines={2}>
              {item.address}
            </Text>
          </View>
        </View>

        {/* Amount */}
        <View style={styles.amountRow}>
          <Text style={styles.amountLabel}>Tiền thu hộ:</Text>
          <Text style={styles.amountValue}>{formatCurrency(item.amount)}</Text>
        </View>

        {/* Payment Method Selector */}
        <TouchableOpacity
          style={styles.paymentSelector}
          onPress={() => handleSelectPaymentMethod(item)}
        >
          <View style={styles.paymentSelectorLeft}>
            <Icon name={paymentInfo.icon} size={20} color={paymentInfo.color} />
            <Text style={styles.paymentSelectorText}>{paymentInfo.label}</Text>
          </View>
          <Icon name="chevron-down" size={20} color="#999" />
        </TouchableOpacity>


      </View>
    );
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      
      <CustomHeader
        title="Tạo phiếu đối soát"
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Info Section */}
        <View style={styles.infoSection}>
          <View style={styles.infoCard}>
            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Mã phiếu:</Text>
              <Text style={styles.infoItemValue}>{data.reconciliation_code}</Text>
            </View>
            
            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Mã Trip:</Text>
              <Text style={styles.infoItemValue}>{data.trip_code}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Nhân viên giao:</Text>
              <Text style={styles.infoItemValue}>{data.delivery_staff}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Tổng đơn hàng:</Text>
              <Text style={styles.infoItemValue}>{data.total_orders} đơn</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Tổng tiền:</Text>
              <Text style={[styles.infoItemValue, styles.totalAmount]}>
                {formatCurrency(data.total_amount)}
              </Text>
            </View>

            <Text style={styles.noteText}>* Chỉ tính đơn thành công</Text>

            <View style={styles.divider} />

            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Thời gian tạo:</Text>
              <Text style={styles.infoItemValue}>{formatDateTime(data.created_at)}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Thời gian xác nhận:</Text>
              <Text style={styles.infoItemValue}>{formatDateTime(data.confirmed_at)}</Text>
            </View>

            <View style={styles.infoItem}>
              <Text style={styles.infoItemLabel}>Trạng thái:</Text>
              <View style={styles.statusPending}>
                <Text style={styles.statusPendingText}>CHƯA NỘP TIỀN</Text>
              </View>
            </View>
          </View>

          {/* Note Input */}
          <View style={styles.noteSection}>
            <Text style={styles.noteSectionLabel}>Ghi chú:</Text>
            <TextInput
              style={styles.noteInput}
              placeholder="Nhập ghi chú (nếu có)..."
              placeholderTextColor="#999"
              value={note}
              onChangeText={setNote}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>
        </View>

        {/* Orders List Header */}
        <View style={styles.ordersHeader}>
          <Text style={styles.ordersHeaderTitle}>Danh sách đơn hàng</Text>
          <Text style={styles.ordersHeaderSubtitle}>Phương thức thu tiền</Text>
        </View>

        <View style={styles.instructionBox}>
          <Icon name="information-circle-outline" size={18} color="#2196F3" />
          <Text style={styles.instructionText}>
            Chọn phương thức thu tiền cho từng đơn hàng. Nếu chọn chuyển khoản, vui lòng upload hình xác nhận.
          </Text>
        </View>

        {/* Orders List */}
        <View style={styles.ordersList}>
          {orders.map((order, index) => (
            <View key={order.id}>
              {renderOrderItem({ item: order })}
            </View>
          ))}
        </View>

        {/* Summary */}
        <View style={styles.summarySection}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryLabelRow}>
              <Icon name="cash-outline" size={18} color="#4CAF50" />
              <Text style={styles.summaryLabel}>Tổng tiền mặt:</Text>
            </View>
            <Text style={[styles.summaryValue, { color: '#4CAF50' }]}>
              {formatCurrency(totals.cash)}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryLabelRow}>
              <Icon name="card-outline" size={18} color="#2196F3" />
              <Text style={styles.summaryLabel}>Tổng chuyển khoản:</Text>
            </View>
            <Text style={[styles.summaryValue, { color: '#2196F3' }]}>
              {formatCurrency(totals.bank_transfer)}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryLabelRow}>
              <Icon name="time-outline" size={18} color="#FF9800" />
              <Text style={styles.summaryLabel}>Tổng công nợ:</Text>
            </View>
            <Text style={[styles.summaryValue, { color: '#FF9800' }]}>
              {formatCurrency(totals.debt)}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.summaryRow}>
            <Text style={styles.totalLabel}>TỔNG CỘNG:</Text>
            <Text style={styles.totalValue}>{formatCurrency(totals.total)}</Text>
          </View>
        </View>

        {/* Submit Button */}
        <View style={styles.submitSection}>
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <>
                <ActivityIndicator size="small" color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Đang xử lý...</Text>
              </>
            ) : (
              <>
                <Icon name="checkmark-circle-outline" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Tạo phiếu đối soát</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Payment Method Modal */}
      <CustomModal
        visible={showPaymentModal}
        onClose={() => {
          setShowPaymentModal(false);
          setSelectedOrder(null);
        }}
        title="Chọn phương thức thu tiền"
      >
        <View style={styles.paymentModalContent}>
          {PAYMENT_METHODS.map((method) => (
            <TouchableOpacity
              key={method.key}
              style={[
                styles.paymentOption,
                selectedOrder?.payment_method === method.key && styles.paymentOptionActive,
              ]}
              onPress={() => handleChangePaymentMethod(method.key)}
            >
              <View style={styles.paymentOptionLeft}>
                <Icon name={method.icon} size={24} color={method.color} />
                <Text style={styles.paymentOptionText}>{method.label}</Text>
              </View>
              {selectedOrder?.payment_method === method.key && (
                <Icon name="checkmark-circle" size={24} color="#D32F2F" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </CustomModal>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  infoSection: {
    padding: 16,
  },
  infoCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  infoItemLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  infoItemValue: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '600',
  },
  totalAmount: {
    color: '#D32F2F',
    fontSize: 16,
  },
  noteText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: 12,
  },
  statusPending: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusPendingText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF9800',
  },
  noteSection: {
    marginTop: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  noteSectionLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '600',
    marginBottom: 8,
  },
  noteInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    color: '#212121',
    minHeight: 80,
    backgroundColor: '#FAFAFA',
  },
  ordersHeader: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E0E0E0',
  },
  ordersHeaderTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 4,
  },
  ordersHeaderSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  instructionBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#E3F2FD',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 8,
    gap: 8,
  },
  instructionText: {
    flex: 1,
    fontSize: 13,
    color: '#1976D2',
    lineHeight: 18,
  },
  ordersList: {
    padding: 16,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderCodeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orderCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#D32F2F',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  statusSuccess: {
    backgroundColor: '#E8F5E9',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4CAF50',
  },
  customerInfo: {
    gap: 6,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  infoText: {
    fontSize: 13,
    color: '#666',
    flex: 1,
  },
  addressText: {
    lineHeight: 18,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    marginBottom: 8,
  },
  amountLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  amountValue: {
    fontSize: 16,
    color: '#D32F2F',
    fontWeight: '700',
  },
  paymentSelector: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    padding: 12,
    backgroundColor: '#FAFAFA',
  },
  paymentSelectorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  paymentSelectorText: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '600',
  },
  uploadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#E3F2FD',
    borderRadius: 8,
    paddingVertical: 10,
    marginTop: 8,
  },
  uploadButtonText: {
    fontSize: 13,
    color: '#2196F3',
    fontWeight: '600',
  },
  summarySection: {
    backgroundColor: '#FFFFFF',
    margin: 16,
    marginTop: 0,
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  summaryValue: {
    fontSize: 15,
    fontWeight: '700',
  },
  totalLabel: {
    fontSize: 16,
    color: '#212121',
    fontWeight: '700',
  },
  totalValue: {
    fontSize: 18,
    color: '#D32F2F',
    fontWeight: '700',
  },
  submitSection: {
    padding: 16,
    paddingBottom: 32,
  },
  submitButton: {
    backgroundColor: '#D32F2F',
    borderRadius: 12,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 3,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
  },
  submitButtonDisabled: {
    backgroundColor: '#9E9E9E',
  },
  submitButtonText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  paymentModalContent: {
    paddingVertical: 8,
  },
  paymentOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 8,
    marginBottom: 8,
    backgroundColor: '#F5F5F5',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  paymentOptionActive: {
    backgroundColor: '#FFEBEE',
    borderColor: '#D32F2F',
  },
  paymentOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  paymentOptionText: {
    fontSize: 15,
    color: '#212121',
    fontWeight: '600',
  },
});

export default CreateDetailReconciliationScreen;