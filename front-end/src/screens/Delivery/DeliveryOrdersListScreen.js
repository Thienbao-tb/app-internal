import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import CustomHeader from '../../components/CustomHeader';
import { getApi, getApiDelivery, postApi } from '../../utils/ApiUtils';

const DeliveryOrdersListScreen = ({ route }) => {
  const navigation = useNavigation();
  const { tripId } = route.params;

  const [loading, setLoading] = useState(true);
  const [tripData, setTripData] = useState(null);
  const [updatingTripStatus, setUpdatingTripStatus] = useState(false);

  useEffect(() => {
    fetchTripDetail();

    const unsubscribe = navigation.addListener('focus', () => {
      fetchTripDetail();
    });

    return unsubscribe;
  }, [navigation]);

  const fetchTripDetail = async () => {
    try {
      setLoading(true);

      const response = await getApiDelivery(`/delivery-trips/${tripId}`);

      const data = typeof response === 'string' ? JSON.parse(response) : response;
      console.log('Parsed trip detail:', data);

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

      console.log('Normalized trip object in DeliveryOrdersListScreen:', trip);

      if (!trip || (!trip.stop && !trip.stops)) {
        console.error('Trip object has no stops:', trip);
        Alert.alert('Lỗi', 'Không thể tải thông tin chuyến xe');
        navigation.goBack();
        return;
      }

      setTripData(trip);
    } catch (error) {
      console.error('Error fetching trip detail:', error);
      Alert.alert('Lỗi', 'Không thể kết nối đến server');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  const handleDeliveryConfirm = stopIndex => {
    const stop = tripData.stop[stopIndex];
    navigation.navigate('DeliveryConfirmationScreen', {
      tripId,
      stopIndex,
      orderData: stop.order,
      stopCode: stop.stop_code,
    });
  };

  const handleTripSummary = async () => {
    navigation.navigate('TripSummaryScreen', {
      trip_id: tripId,
      fromScreen: 'DeliveryOrdersListScreen',
    });
  };

  const getDeliveryStatus = stopStatus => {
    switch (stopStatus) {
      case '1':
        return {
          text: 'Đang vận chuyển',
          color: '#1976D2',
          bg: '#E3F2FD',
        };
      case '2':
        return {
          text: 'Đã giao thành công',
          color: '#4CAF50',
          bg: '#E8F5E9',
        };
      case '3':
        return {
          text: 'Giao thất bại',
          color: '#F44336',
          bg: '#FFEBEE',
        };
      case '4':
        return {
          text: 'Giao lại',
          color: '#FF9800',
          bg: '#FFF3E0',
        };
      default:
        return {
          text: 'Chưa xác định',
          color: '#9E9E9E',
          bg: '#F5F5F5',
        };
    }
  };

  const canConfirmDelivery = stopStatus => {
    return stopStatus === '1';
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Lộ trình giao hàng"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải lộ trình giao hàng...</Text>
        </View>
      </View>
    );
  }

  if (!tripData) {
    return null;
  }

  const totalStops = tripData.stop.length;
  const processedStops = tripData.stop.filter(stop => stop.stop_status !== '1').length;
  const completedStops = tripData.stop.filter(stop => stop.stop_status === '2').length;
  const pendingStops = tripData.stop.filter(stop => stop.stop_status === '1').length;
  const failedStops = tripData.stop.filter(stop => stop.stop_status === '3').length;
  const retryStops = tripData.stop.filter(stop => stop.stop_status === '4').length;
  const progressPercent = (processedStops / totalStops) * 100;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

      <CustomHeader
        title="Lộ trình giao hàng"
        subtitle={`${totalStops} điểm giao hàng • Xe: ${tripData.vehicle.bien_so}`}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      {/* Trip Info Card - Đơn giản */}
      <View style={styles.tripInfoCard}>
     


        <View style={styles.tripInfoRow}>
          <Text style={styles.tripInfoLabel}>Tiến độ</Text>
          <Text style={styles.tripInfoValue}>
            {processedStops}/{totalStops} ({progressPercent.toFixed(0)}%)
          </Text>
        </View>

        <View style={styles.progressBarContainer}>
          <View
            style={[
              styles.progressBar,
              {
                width: `${progressPercent}%`,
                backgroundColor: progressPercent === 100 ? '#4CAF50' : '#D32F2F',
              },
            ]}
          />
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: '#4CAF50' }]}>{completedStops}</Text>
            <Text style={styles.statLabel}>Thành công</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: '#F44336' }]}>{failedStops}</Text>
            <Text style={styles.statLabel}>Thất bại</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: '#1976D2' }]}>{pendingStops}</Text>
            <Text style={styles.statLabel}>Chờ giao</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: '#FF9800' }]}>{retryStops}</Text>
            <Text style={styles.statLabel}>Giao lại</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {tripData.stop.map((stop, index) => {
          const order = stop.order;
          const status = getDeliveryStatus(stop.stop_status);
          const canConfirm = canConfirmDelivery(stop.stop_status);
          const productsCount = stop.products_stop?.length || 0;

          return (
            <View key={index} style={styles.deliveryCard}>
              {/* Header đơn giản */}
              <View style={styles.cardHeader}>
                <View style={styles.orderNumberBadge}>
                  <Text style={styles.orderNumber}>#{index + 1}</Text>
                </View>
                <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                  <Text style={[styles.statusText, { color: status.color }]}>
                    {status.text}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              {/* Info đơn giản */}
              <View style={styles.infoSection}>
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Mã đơn</Text>
                  <Text style={styles.infoValue}>{order.tracking_number}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Khách hàng</Text>
                  <Text style={styles.infoValue}>{order.customer_name}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Số ĐT</Text>
                  <Text style={styles.infoValue}>{order.customer_phone}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Địa chỉ</Text>
                  <Text style={[styles.infoValue, styles.infoValueAddress]}>
                    {order.delivery_address}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Sản phẩm</Text>
                  <Text style={styles.infoValue}>{productsCount} mặt hàng</Text>
                </View>

                {stop.note_fail && (
                  <View style={styles.noteFailBox}>
                    <Text style={styles.noteFailLabel}>Ghi chú thất bại:</Text>
                    <Text style={styles.noteFailText}>{stop.note_fail}</Text>
                  </View>
                )}
              </View>

              {/* Action Buttons */}
              <View style={styles.actionButtons}>
                {canConfirm ? (
                  <TouchableOpacity
                    style={styles.deliverButton}
                    onPress={() => handleDeliveryConfirm(index)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.deliverButtonText}>Xác nhận giao hàng</Text>
                    <Icon name="arrow-forward" size={18} color="#fff" />
                  </TouchableOpacity>
                ) : stop.stop_status === '2' ? (
                  <View style={styles.deliveredBadge}>
                    <Icon name="check-circle" size={20} color="#4CAF50" />
                    <Text style={styles.deliveredText}>Đã giao hàng thành công</Text>
                  </View>
                ) : stop.stop_status === '3' ? (
                  <View style={[styles.deliveredBadge, { backgroundColor: '#FFEBEE', borderColor: '#FFCDD2' }]}>
                    <Icon name="cancel" size={20} color="#F44336" />
                    <Text style={[styles.deliveredText, { color: '#F44336' }]}>Giao hàng thất bại</Text>
                  </View>
                ) : stop.stop_status === '4' ? (
                  <View style={[styles.deliveredBadge, { backgroundColor: '#FFF3E0', borderColor: '#FFE0B2' }]}>
                    <Icon name="replay" size={20} color="#FF9800" />
                    <Text style={[styles.deliveredText, { color: '#FF9800' }]}>Đang chờ giao lại</Text>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}

        <View style={styles.bottomSpacing} />
      </ScrollView>

      
    </View>
  );
};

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
  tripInfoCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  tripInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  tripInfoLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  tripInfoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginVertical: 8,
  },
  progressBarContainer: {
    height: 6,
    backgroundColor: '#F0F0F0',
    borderRadius: 3,
    overflow: 'hidden',
    marginVertical: 12,
  },
  progressBar: {
    height: '100%',
    borderRadius: 3,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  deliveryCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  orderNumberBadge: {
    backgroundColor: '#D32F2F',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 6,
  },
  orderNumber: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  infoSection: {
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'flex-start',
    paddingVertical: 4,
    gap: 12,
  },
  infoLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    flex: 1,
    lineHeight: 18,  
  },
  infoValue: {
    fontSize: 13,
    color: '#212121',
    fontWeight: '600',
    flex: 2,
    textAlign: 'left',
    flexShrink: 1,
    lineHeight: 18,  
  },
  infoValueAddress: {
    textAlign: 'left',
  },
  noteFailBox: {
    backgroundColor: '#FFEBEE',
    padding: 12,
    borderRadius: 8,
    marginTop: 4,
    borderLeftWidth: 3,
    borderLeftColor: '#F44336',
  },
  noteFailLabel: {
    fontSize: 12,
    color: '#F44336',
    fontWeight: '600',
    marginBottom: 4,
  },
  noteFailText: {
    fontSize: 12,
    color: '#D32F2F',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  deliverButton: {
    flex: 1,
    backgroundColor: '#D32F2F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  deliverButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  deliveredBadge: {
    flex: 1,
    backgroundColor: '#E8F5E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#C8E6C9',
  },
  deliveredText: {
    color: '#4CAF50',
    fontSize: 14,
    fontWeight: 'bold',
  },
  bottomSpacing: {
    height: 20,
  },
  bottomBar: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  completeButton: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    gap: 8,
  },
  completeButtonDisabled: {
    backgroundColor: '#A5D6A7',
    opacity: 0.7,
  },
  completeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
});

export default DeliveryOrdersListScreen;