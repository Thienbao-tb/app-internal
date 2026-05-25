

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../components/CustomHeader';
import { getApi, getApiDelivery } from '../../utils/ApiUtils';

const TripSummaryScreen = ({ route, navigation }) => {
  const { trip_id, fromScreen } = route.params || {};
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [tripData, setTripData] = useState(null);

  // Flag to know if this screen is opened from DeliveryOrdersListScreen
  const isFromDeliveryOrdersList =
    fromScreen === 'DeliveryOrdersListScreen';

  useEffect(() => {
    if (trip_id) {
      fetchTripDetails();
    }
  }, [trip_id]);

  const fetchTripDetails = async () => {
    try {
      setLoading(true);
      const response = await getApiDelivery(`/delivery-trips/${trip_id}`);

      const data =
        typeof response === 'string' ? JSON.parse(response) : response;
      console.log('Parsed data:', data);

      // Normalize trip object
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

      if (!trip || (!trip.stop && !trip.stops)) {
        console.error('Trip object has no stops:', trip);
        Alert.alert('Lỗi', 'Không tìm thấy thông tin chuyến đi');
        setTripData(null);
        return;
      }

      setTripData(trip);
    } catch (error) {
      console.error('Error fetching trip details:', error);
      console.error('Error message:', error.message);
      console.error('Error stack:', error.stack);
      Alert.alert('Lỗi', `Không thể kết nối đến máy chủ: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getStopStatusConfig = status => {
    switch (status) {
      case '2':
        return {
          text: 'Đã giao',
          color: '#4CAF50',
          bgColor: '#E8F5E9',
          icon: 'check-circle',
          statusKey: 'delivered',
        };
      case '3':
        return {
          text: 'Không giao được',
          color: '#F44336',
          bgColor: '#FFEBEE',
          icon: 'cancel',
          statusKey: 'failed',
        };
      case '4':
        return {
          text: 'Giao lại',
          color: '#FF9800',
          bgColor: '#FFF3E0',
          icon: 'refresh',
          statusKey: 'redeliver',
        };
      default:
        return {
          text: 'Chưa giao',
          color: '#9E9E9E',
          bgColor: '#F5F5F5',
          icon: 'pending',
          statusKey: 'pending',
        };
    }
  };

  const calculateStats = () => {
    if (!tripData || !tripData.stop) {
      return {
        total: 0,
        delivered: 0,
        failed: 0,
        redeliver: 0,
        pending: 0,
      };
    }

    const stats = {
      total: tripData.stop.length,
      delivered: 0,
      failed: 0,
      redeliver: 0,
      pending: 0,
    };

    tripData.stop.forEach(stop => {
      const statusConfig = getStopStatusConfig(stop.stop_status);
      if (statusConfig.statusKey === 'delivered') stats.delivered++;
      else if (statusConfig.statusKey === 'failed') stats.failed++;
      else if (statusConfig.statusKey === 'redeliver') stats.redeliver++;
      else stats.pending++;
    });

    return stats;
  };

  const stats = calculateStats();

  const getTripStatus = () => {
    if (stats.delivered === stats.total && stats.total > 0) {
      return {
        text: 'Giao thành công',
        color: '#4CAF50',
        icon: 'check-circle',
      };
    } else if (stats.delivered === 0) {
      return {
        text: 'Giao thất bại',
        color: '#F44336',
        icon: 'cancel',
      };
    } else {
      return {
        text: 'Giao được 1 phần',
        color: '#FF9800',
        icon: 'info',
      };
    }
  };

  const tripStatus = getTripStatus();

  const calculateTotalAmount = () => {
    if (!tripData || !tripData.stop) {
      return {
        delivered: 0,
        failed: 0,
        redeliver: 0,
      };
    }

    const totalAmount = {
      delivered: 0,
      failed: 0,
      redeliver: 0,
    };

    tripData.stop.forEach(stop => {
      const statusConfig = getStopStatusConfig(stop.stop_status);
      const amount = parseFloat(stop.order?.total_price || 0);

      if (statusConfig.statusKey === 'delivered') {
        totalAmount.delivered += amount;
      } else if (statusConfig.statusKey === 'failed') {
        totalAmount.failed += amount;
      } else if (statusConfig.statusKey === 'redeliver') {
        totalAmount.redeliver += amount;
      }
    });

    return totalAmount;
  };

  const totalAmount = calculateTotalAmount();

  const getFilteredOrders = () => {
    if (!tripData || !tripData.stop) return [];

    if (selectedFilter === 'all') {
      return tripData.stop;
    }

    return tripData.stop.filter(stop => {
      const statusConfig = getStopStatusConfig(stop.stop_status);
      return statusConfig.statusKey === selectedFilter;
    });
  };

  const filteredOrders = getFilteredOrders();

  const renderFilterButton = (label, filterValue, count) => {
    const isSelected = selectedFilter === filterValue;
    let bgColor = '#fff';
    let textColor = '#666';
    let borderColor = '#E0E0E0';

    if (isSelected) {
      if (filterValue === 'all') {
        bgColor = '#D32F2F';
        borderColor = '#D32F2F';
        textColor = '#fff';
      } else if (filterValue === 'delivered') {
        bgColor = '#4CAF50';
        borderColor = '#4CAF50';
        textColor = '#fff';
      } else if (filterValue === 'redeliver') {
        bgColor = '#FF9800';
        borderColor = '#FF9800';
        textColor = '#fff';
      } else if (filterValue === 'failed') {
        bgColor = '#F44336';
        borderColor = '#F44336';
        textColor = '#fff';
      }
    }

    return (
      <TouchableOpacity
        onPress={() => setSelectedFilter(filterValue)}
        style={[
          styles.filterButton,
          { backgroundColor: bgColor, borderColor: borderColor },
        ]}
        activeOpacity={0.8}
      >
        <Text style={[styles.filterButtonText, { color: textColor }]}>
          {label} ({count})
        </Text>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Thống kê chuyến đi"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </View>
    );
  }

  if (!tripData) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Thống kê chuyến đi"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.errorContainer}>
          <Icon name="error-outline" size={64} color="#999" />
          <Text style={styles.errorText}>
            Không tìm thấy thông tin chuyến đi
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={fetchTripDetails}
          >
            <Text style={styles.retryButtonText}>Thử lại</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

      <CustomHeader
        title="Thống kê chuyến đi"
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* <View style={styles.section}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryIcon}>
              <Icon name={tripStatus.icon} size={56} color={tripStatus.color} />
            </View>
            <Text style={styles.summaryTitle}>{tripStatus.text}</Text>
            <Text style={styles.summarySubtitle}>
              {stats.delivered}/{stats.total} đơn hàng
            </Text>

            {(stats.failed > 0 || stats.redeliver > 0) && (
              <View style={styles.warningBox}>
                <Icon name="warning" size={20} color="#FF9800" />
                <Text style={styles.warningText}>
                  Còn {stats.failed + stats.redeliver} đơn cần xử lý
                </Text>
              </View>
            )}
          </View>
        </View> */}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="local-shipping" size={22} color="#D32F2F" />
            <Text style={styles.sectionTitle}>Thông tin chuyến đi</Text>
          </View>
          <View style={styles.card}>
            <InfoRow
              icon="route"
              label="Mã chuyến"
              value={tripData.trip_code || 'N/A'}
            />
            <InfoRow
              icon="person"
              label="Tài xế"
              value={tripData.driver?.name || 'Chưa có thông tin'}
            />
            <InfoRow
              icon="people"
              label="NV giao nhận"
              value={tripData.NV_giao_nhan?.name || 'Chưa có thông tin'}
            />
            <InfoRow
              icon="directions-car"
              label="Biển số"
              value={tripData.vehicle?.bien_so || 'N/A'}
            />
          </View>
        </View>

        {/* <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="bar-chart" size={22} color="#D32F2F" />
            <Text style={styles.sectionTitle}>Thống kê</Text>
          </View>
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Icon name="check-circle" size={20} color="#4CAF50" />
                <Text style={[styles.statNumber, { color: '#4CAF50' }]}>
                  {stats.delivered}
                </Text>
              </View>
              <Text style={styles.statLabel}>Đã giao</Text>
              <Text style={styles.statAmount}>
                {totalAmount.delivered.toLocaleString('vi-VN')}đ
              </Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Icon name="refresh" size={20} color="#FF9800" />
                <Text style={[styles.statNumber, { color: '#FF9800' }]}>
                  {stats.redeliver}
                </Text>
              </View>
              <Text style={styles.statLabel}>Giao lại</Text>
              <Text style={styles.statAmount}>
                {totalAmount.redeliver.toLocaleString('vi-VN')}đ
              </Text>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Icon name="cancel" size={20} color="#F44336" />
                <Text style={[styles.statNumber, { color: '#F44336' }]}>
                  {stats.failed}
                </Text>
              </View>
              <Text style={styles.statLabel}>Thất bại</Text>
              <Text style={styles.statAmount}>
                {totalAmount.failed.toLocaleString('vi-VN')}đ
              </Text>
            </View>
          </View>
        </View> */}

        <View style={styles.section}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterContainer}
          >
            {renderFilterButton('Tất cả', 'all', stats.total)}
            {renderFilterButton('Đã giao', 'delivered', stats.delivered)}
            {renderFilterButton('Giao lại', 'redeliver', stats.redeliver)}
            {renderFilterButton('Thất bại', 'failed', stats.failed)}
          </ScrollView>
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="receipt" size={22} color="#D32F2F" />
            <Text style={styles.sectionTitle}>
              Chi tiết đơn hàng ({filteredOrders.length})
            </Text>
          </View>

          {filteredOrders.map((stop, index) => {
            const statusConfig = getStopStatusConfig(stop.stop_status);
            const order = stop.order;
            return (
              <TouchableOpacity
                key={stop.stop_code}
                style={styles.orderCard}
                activeOpacity={0.7}
                onPress={() => {
                  const mappedOrder = {
                    stopCode: stop.stop_code,
                    id: order?.tracking_number || 'N/A',
                    customer: order?.customer_name || 'N/A',
                    address: order?.delivery_address || 'N/A',
                    phone: order?.customer_phone || 'N/A',
                    cod: parseFloat(order?.total_price || 0),
                    productCount: stop.products?.length || 0,
                    note: stop.note_fail || '',
                    status: getStopStatusConfig(stop.stop_status).statusKey,
                    products: stop.products || [],
                  };

                  navigation.navigate('OrderTimelineScreen', {
                    order: mappedOrder,
                  });
                }}
              >
                <View style={styles.orderHeader}>
                  <View style={styles.orderIdContainer}>
                    <View style={styles.orderNumber}>
                      <Text style={styles.orderNumberText}>{index + 1}</Text>
                    </View>
                    <View style={styles.orderIdInfo}>
                      <Text style={styles.orderId}>
                        {order?.tracking_number || 'N/A'}
                      </Text>
                      <View
                        style={[
                          styles.statusBadge,
                          { backgroundColor: statusConfig.bgColor },
                        ]}
                      >
                        <Icon
                          name={statusConfig.icon}
                          size={12}
                          color={statusConfig.color}
                        />
                        <Text
                          style={[
                            styles.statusBadgeText,
                            { color: statusConfig.color },
                          ]}
                        >
                          {statusConfig.text}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Text style={styles.orderAmount}>
                    {parseFloat(order?.total_price || 0).toLocaleString(
                      'vi-VN',
                    )}
                    đ
                  </Text>
                </View>

                <View style={styles.customerInfo}>
                  <View style={styles.customerInfoRow}>
                    <Icon name="person" size={16} color="#999" />
                    <Text style={styles.customerName}>
                      {order?.customer_name || 'N/A'}
                    </Text>
                  </View>
                  <View style={styles.customerInfoRow}>
                    <Icon name="phone" size={16} color="#999" />
                    <Text style={styles.customerPhone}>
                      {order?.customer_phone || 'N/A'}
                    </Text>
                  </View>
                  <View style={styles.customerInfoRow}>
                    <Icon name="location-on" size={16} color="#999" />
                    <Text style={styles.customerAddress}>
                      {order?.delivery_address || 'N/A'}
                    </Text>
                  </View>
                </View>

                <View style={styles.deliveryInfo}>
                  <View style={styles.deliveryInfoRow}>
                    <View style={styles.deliveryInfoItem}>
                      <Icon name="inventory" size={14} color="#999" />
                      <Text style={styles.deliveryInfoText}>
                        {stop.products_stop?.length || 0} sản phẩm
                      </Text>
                    </View>
                    <View style={styles.deliveryInfoItem}>
                      <Icon name="person" size={14} color="#999" />
                      <Text style={styles.deliveryInfoText}>
                        Sales: {order?.sales || 'N/A'}
                      </Text>
                    </View>
                  </View>

                  {stop.products && stop.products.length > 0 && (
                    <View style={styles.productsList}>
                      {stop.products.map((product, idx) => (
                        <Text key={idx} style={styles.productItem}>
                          • {product.name} - {product.quantity} {product.unit}
                        </Text>
                      ))}
                    </View>
                  )}

                  {stop.note_fail && (
                    <Text style={styles.orderNote}>
                      Ghi chú: {stop.note_fail}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom action: only show when coming from DeliveryOrdersListScreen */}
      {isFromDeliveryOrdersList && (
        <View style={styles.bottomActions}>
          <TouchableOpacity
            onPress={() => navigation.navigate('WaitingVehiclesScreen')}
            style={styles.primaryButton}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryButtonText}>
              Xác nhận
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const InfoRow = ({ icon, label, value }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoLeft}>
      <Icon name={icon} size={16} color="#999" />
      <Text style={styles.infoLabel}>{label}:</Text>
    </View>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    marginTop: 16,
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 24,
    paddingHorizontal: 32,
    paddingVertical: 12,
    backgroundColor: '#D32F2F',
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  section: {
    marginTop: 16,
    paddingHorizontal: 16,
  },
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  summaryIcon: {
    marginBottom: 16,
  },
  summaryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  summarySubtitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
  },
  warningText: {
    fontSize: 13,
    color: '#E65100',
    fontWeight: '600',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  infoLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    fontSize: 14,
    color: '#666',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
    flex: 1,
    textAlign: 'right',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 6,
  },
  statNumber: {
    fontSize: 16,
    fontWeight: '600',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  statAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  filterContainer: {
    gap: 8,
    paddingBottom: 4,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 2,
  },
  filterButtonText: {
    fontWeight: '600',
    fontSize: 13,
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  orderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  orderIdContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  orderNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  },
  orderNumberText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  orderIdInfo: {
    flex: 1,
  },
  orderId: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  orderAmount: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#D32F2F',
  },
  customerInfo: {
    gap: 6,
    marginBottom: 12,
  },
  customerInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  customerName: {
    fontSize: 14,
    color: '#333',
    fontWeight: '600',
  },
  customerPhone: {
    fontSize: 13,
    color: '#666',
  },
  customerAddress: {
    fontSize: 13,
    color: '#666',
    flex: 1,
  },
  deliveryInfo: {
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    paddingTop: 12,
    paddingLeft: 10,
    gap: 6,
  },
  deliveryInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  deliveryInfoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  deliveryInfoText: {
    color: '#666',
    fontSize: 12,
  },
  productsList: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  productItem: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  orderNote: {
    color: '#666',
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 4,
  },
  bottomActions: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    gap: 10,
  },
  primaryButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#4CAF50',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default TripSummaryScreen;
