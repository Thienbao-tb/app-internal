import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  FlatList,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../components/CustomHeader';
import { getApi, getApiDelivery } from '../../utils/ApiUtils';

const OrderLoadingDetailScreen = ({ route, navigation }) => {
  const { tripId, stopIndex } = route.params;

  const [loading, setLoading] = useState(true);
  const [tripData, setTripData] = useState(null);
  const [stopData, setStopData] = useState(null);

  useEffect(() => {
    fetchTripDetail();
  }, []);

const fetchTripDetail = async () => {
  try {
    setLoading(true);
    console.log('===== FETCH ORDER LOADING DETAIL START =====');
    console.log('tripId:', tripId, 'stopIndex:', stopIndex);

    const response = await getApiDelivery(`/delivery-trips/${tripId}`);
    console.log('Raw response:', response);

    const data =
      typeof response === 'string' ? JSON.parse(response) : response;
    console.log('Parsed data:', data);

    // Chuẩn hoá trip giống DeliveryOrdersListScreen
    let trip = null;

    if (data?.success && data?.data?.trips) {
      trip = data.data.trips;
    } else if (data?.data?.trip) {
      trip = data.data.trip;
    } else if (data?.data) {
      trip = data.data;
    } else {
      trip = data;
    }

    console.log('Normalized trip object in OrderLoadingDetailScreen:', trip);

    if (!trip || !trip.stop || !Array.isArray(trip.stop)) {
      console.warn('Trip không có danh sách stop:', trip);
      Alert.alert('Lỗi', 'Không thể tải thông tin đơn hàng');
      navigation.goBack();
      return;
    }

    // Lấy stop theo index
    const stop = trip.stop[stopIndex];
    if (!stop) {
      console.warn('Không tìm thấy stop với index:', stopIndex);
      Alert.alert('Lỗi', 'Không tìm thấy thông tin điểm giao');
      navigation.goBack();
      return;
    }

    setTripData(trip);
    setStopData(stop);
  } catch (error) {
    console.error('Error fetching trip detail:', error);
    Alert.alert('Lỗi', 'Không thể kết nối đến server');
    navigation.goBack();
  } finally {
    setLoading(false);
    console.log('===== FETCH ORDER LOADING DETAIL END =====');
  }
};


  // FIXED: Sử dụng products_stop thay vì products
  const getTotalQuantity = () => {
    if (!stopData?.products_stop) return 0;
    return stopData.products_stop.reduce((sum, product) => {
      const quantity = parseInt(product.quantity) || 0;
      return sum + quantity;
    }, 0);
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Chi tiết chuyến xe"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải thông tin chuyến xe...</Text>
        </View>
      </View>
    );
  }

  if (!tripData || !stopData) {
    return null;
  }

  const order = stopData.order;
  // FIXED: Sử dụng products_stop thay vì products
  const products = stopData.products_stop || [];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader
        title="Chi tiết đơn hàng"
        subtitle={order?.tracking_number || 'N/A'}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        {/* Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.iconWrapper}>
              <Icon name="description" size={24} color="#D32F2F" />
            </View>
            <View style={styles.summaryInfo}>
              <Text style={styles.summaryTitle}>Tổng quan</Text>
              <Text style={styles.summarySubtitle}>Thông tin đơn hàng</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <View style={styles.statsRow}>
            <View style={styles.statBlock}>
              <View style={styles.statIconLabel}>
                <Icon name="category" size={16} color="#757575" />
                <Text style={styles.statLabel}>Mặt hàng</Text>
              </View>
              <Text style={styles.statValue}>{products.length}</Text>
            </View>

            <View style={styles.verticalDivider} />

            <View style={styles.statBlock}>
              <View style={styles.statIconLabel}>
                <Icon name="inventory" size={16} color="#757575" />
                <Text style={styles.statLabel}>Tổng số lượng</Text>
              </View>
              <Text style={styles.statValue}>{getTotalQuantity()}</Text>
            </View>
          </View>
        </View>

        {/* Order Information Card */}
        {order && (
          <View style={styles.orderInfoCard}>
            <View style={styles.sectionHeader}>
              <Icon name="info" size={20} color="#D32F2F" />
              <Text style={styles.sectionTitle}>Thông tin đơn hàng</Text>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="qr-code-2" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Mã đơn</Text>
                <Text style={styles.infoValue}>{order.tracking_number}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="local-shipping" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Mã chuyến</Text>
                <Text style={styles.infoValue}>{tripData.trip_code}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="person" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Điều phối viên</Text>
                <Text style={styles.infoValue}>{order.dieu_phoi}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="people" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Nhân viên sales</Text>
                <Text style={styles.infoValue}>{order.sales}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="business" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Tên khách hàng</Text>
                <Text style={styles.infoValue}>{order.customer_name}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="phone" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Số điện thoại</Text>
                <Text style={styles.infoValue}>{order.customer_phone}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="location-on" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Địa chỉ giao hàng</Text>
                <Text style={styles.infoValue}>{order.delivery_address}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Payment Information Card */}
        {order && (
          <View style={styles.orderInfoCard}>
            <View style={styles.sectionHeader}>
              <Icon name="payments" size={20} color="#D32F2F" />
              <Text style={styles.sectionTitle}>Thông tin thanh toán</Text>
            </View>

            <View style={styles.infoRow}>
              <View style={styles.infoIconContainer}>
                <Icon name="payments" size={16} color="#666" />
              </View>
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoLabel}>Tổng tiền</Text>
                <Text style={[styles.infoValue, styles.priceValue]}>
                  {parseInt(order.total_price || 0).toLocaleString('vi-VN')} đ
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Product List */}
        <View style={styles.productSection}>
          <View style={styles.sectionHeader}>
            <Icon name="list-alt" size={20} color="#D32F2F" />
            <Text style={styles.sectionTitle}>Danh sách sản phẩm</Text>
          </View>

          {products.length > 0 ? (
            <View style={styles.tableContainer}>
              {/* Table Header */}
              <View style={styles.tableHeader}>
                <Text style={styles.tableHeaderCell}>#</Text>
                <Text style={[styles.tableHeaderCell, styles.tableHeaderCellName]}>
                  Tên sản phẩm
                </Text>
                <Text style={[styles.tableHeaderCell, styles.tableHeaderCellQuantity]}>
                  Số lượng
                </Text>
              </View>

              {/* Table Body */}
              {products.map((product, index) => (
                <View key={index} style={styles.tableRow}>
                  <Text style={styles.tableCell}>{index + 1}</Text>
                  <Text style={[styles.tableCell, styles.tableCellName]}>
                    {product.name}
                  </Text>
                  <Text style={[styles.tableCell, styles.tableCellQuantity]}>
                    {product.quantity} {product.unit}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyContainer}>
              <Icon name="inventory-2" size={48} color="#CCC" />
              <Text style={styles.emptyText}>Không có sản phẩm</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
};

export default OrderLoadingDetailScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  scrollView: {
    flex: 1,
  },
  progressCard: {
    backgroundColor: '#fff',
    margin: 16,
    marginBottom: 12,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  progressIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressInfo: {
    marginLeft: 12,
    flex: 1,
  },
  progressTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 2,
  },
  progressSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  scanButton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBar: {
    height: '100%',
    borderRadius: 4,
  },
  progressStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressPercentText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#D32F2F',
  },
  progressStatusText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#666',
  },
  summaryCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 12,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  summaryInfo: {
    marginLeft: 12,
    flex: 1,
  },
  summaryTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 2,
  },
  summarySubtitle: {
    fontSize: 13,
    color: '#666',
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: 12,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statBlock: {
    flex: 1,
    alignItems: 'center',
  },
  statIconLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  statLabel: {
    fontSize: 11,
    color: '#999',
    fontWeight: '500',
  },
  statValue: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#212121',
  },
  verticalDivider: {
    width: 1,
    height: 50,
    backgroundColor: '#F0F0F0',
    marginHorizontal: 12,
  },
  orderInfoCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
    marginLeft: 8,
  },
  infoRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  infoIconContainer: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  infoTextContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  infoLabel: {
    fontSize: 11,
    color: '#999',
    marginBottom: 4,
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 13,
    color: '#212121',
    fontWeight: '600',
    lineHeight: 18,
  },
  priceValue: {
    color: '#D32F2F',
    fontSize: 15,
    fontWeight: '700',
  },
  productSection: {
    marginHorizontal: 16,
    marginBottom: 24,
  },
  tableContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E0E0E0',
    marginTop: 8,
  },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#D32F2F',
    paddingVertical: 12,
    paddingHorizontal: 12,
  },
  tableHeaderCell: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#fff',
    width: 40,
    textAlign: 'center',
  },
  tableHeaderCellName: {
    flex: 1,
    textAlign: 'left',
    marginLeft: 8,
  },
  tableHeaderCellQuantity: {
    width: 100,
    textAlign: 'center',
  },
  tableRow: {
    flexDirection: 'row',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    backgroundColor: '#fff',
  },
  tableCell: {
    fontSize: 13,
    color: '#212121',
    width: 40,
    textAlign: 'center',
  },
  tableCellName: {
    flex: 1,
    textAlign: 'left',
    marginLeft: 8,
    fontWeight: '500',
  },
  tableCellQuantity: {
    width: 100,
    textAlign: 'center',
    fontWeight: '600',
    color: '#D32F2F',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: 8,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 14,
    color: '#999',
  },
});