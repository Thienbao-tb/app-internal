import React, { useState, useEffect, useCallback, useMemo, useContext } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  StatusBar,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import CustomHeader from '../components/CustomHeader';
import { API_KM, API_URL_DELIVERY, API_URL_WAREHOUSE, ApiUrl } from '../constant/ApiConfig';
import { DrawerContext } from '../components/CustomDrawer';
import RecentOrdersSection from '../components/RecentOrdersSection';
import { getApiDelivery } from '../utils/ApiUtils';
import {
  getStatusFromCode,
  getStatusStyle,
  getStatusText,
} from '../utils/TripStatusUtils';

export default function HomeScreen({ navigation }) {
  const { toggleDrawer } = useContext(DrawerContext);

  const [groupId, setGroupId] = useState(null);
  const [userId, setUserId] = useState(null);
  const [activeTab, setActiveTab] = useState('product');
  const [promotions, setPromotions] = useState([]);
  const [recentTrips, setRecentTrips] = useState([]);
  const [recentInboundTickets, setRecentInboundTickets] = useState([]);
  const [recentOutboundTickets, setRecentOutboundTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [warehouseTicketsLoading, setWarehouseTicketsLoading] = useState(false);
  // Load user data
  useEffect(() => {
    const loadUserData = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          setGroupId(Number(user.group_id));
          setUserId(String(user?.user_id));
        }
      } catch (error) {
        console.error('Error loading user data:', error);
      }
    };

    loadUserData();
  }, []);

  // Fetch data based on groupId
  useEffect(() => {
    if (groupId === null) return;
    if (groupId === 18 && userId) {
      fetchRecentTrips();
    // } else if ([19, 20, 21].includes(groupId)) {
    //   fetchRecentWarehouseTickets();
    } else {
      fetchPromotions();
    }
  }, [groupId, userId, fetchPromotions, fetchRecentTrips, fetchRecentWarehouseTickets]);

  const fetchPromotions = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`${API_KM}/promotions?page=1&per_page=10`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });
      const result = await response.json();
      if (result.success && result.data) {
        const sorted = result.data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        setPromotions(sorted.slice(0, 10));
      }
    } catch (err) {
      console.error('Error fetching promotions:', err);
      setError(err.message || 'Không thể tải khuyến mãi');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  const fetchRecentTrips = useCallback(async () => {
    try {
      setTripsLoading(true);
      
      const url = `${API_URL_DELIVERY}/drivers/${userId}/trips/completed?page=1&per_page=5`;
      
      const res = await getApiDelivery(url);
      const json = typeof res === 'string' ? JSON.parse(res) : res;

      if (json?.success && json?.data?.trips) {
        const sorted = [...(json.data.trips || [])].sort((a, b) => {
          const dateA = new Date(a.trip_date).getTime();
          const dateB = new Date(b.trip_date).getTime();
          return dateB - dateA;
        });
        setRecentTrips(sorted.slice(0, 5));
      } else {
        setRecentTrips([]);
      }
    } catch (err) {
      console.error('Error fetching recent trips:', err);
      setRecentTrips([]);
    } finally {
      setTripsLoading(false);
      setRefreshing(false);
    }
  }, [userId]);

  const fetchRecentWarehouseTickets = useCallback(async () => {
  try {
    setWarehouseTicketsLoading(true);
    
    const inboundUrl = `${API_URL_WAREHOUSE}${ApiUrl.PENDINGQCSI}?page=1&per_page=5`;
    const outboundUrl = `${API_URL_WAREHOUSE}${ApiUrl.PENDINGQCSO}?page=1&per_page=5`;

    const [inboundRes, outboundRes] = await Promise.all([
      fetch(inboundUrl).then(r => {
        if (!r.ok) throw new Error('Lỗi tải phiếu nhập');
        return r.json();
      }),
      fetch(outboundUrl).then(r => {
        if (!r.ok) throw new Error('Lỗi tải phiếu xuất');
        return r.json();
      }),
    ]);

    const inboundTickets = inboundRes?.status && inboundRes?.data?.data 
      ? inboundRes.data.data.map((item) => ({
          id: item.id,
          code: item.code,
          type: 'inbound',
          typeLabel: 'Phiếu nhập',
          warehouse: item.warehouse?.name || 'Không xác định',
          createdDate: item.created_at,
          importDate: item.date_in,
          createdBy: item.creator?.name || 'Không xác định',
          status: 'Chờ QC duyệt',
          totalProducts: item.total_product_types,
        }))
      : [];

    const outboundTickets = outboundRes?.status && outboundRes?.data?.data
      ? outboundRes.data.data.map((item) => ({
          id: item.id,
          code: item.code,
          type: 'outbound',
          typeLabel: 'Phiếu xuất',
          warehouse: item.warehouse?.name || 'Không xác định',
          createdDate: item.created_at,
          exportDate: item.date_out,
          createdBy: item.creator?.name || 'Không xác định',
          status: 'Chờ QC duyệt',
          totalProducts: item.total_product_types,
        }))
      : [];

    // Gộp và sắp xếp theo ngày tạo
    const sortedInbound = [...inboundTickets].sort((a, b) => new Date(b.createdDate) - new Date(a.createdDate));
    const sortedOutbound = [...outboundTickets].sort((a, b) => new Date(b.createdDate) - new Date(a.createdDate));

    setRecentInboundTickets(sortedInbound);
    setRecentOutboundTickets(sortedOutbound);
  } catch (err) {
    console.error('Error fetching warehouse tickets:', err);
    setRecentInboundTickets([]);
    setRecentOutboundTickets([]);
  } finally {
    setWarehouseTicketsLoading(false);
    setRefreshing(false);
  }
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    if (groupId === 18) {
      fetchRecentTrips();
    // } else if ([19, 20, 21].includes(groupId)) {
    //   fetchRecentWarehouseTickets();
    } else {
      fetchPromotions();
    }
  }, [groupId, fetchRecentTrips, fetchRecentWarehouseTickets, fetchPromotions]);

  const filteredPromotions = useMemo(() => {
    return promotions.filter(promo => {
      if (activeTab === 'product') return promo.type.value === 'product';
      if (activeTab === 'total') return promo.type.value === 'total';
      return true;
    });
  }, [promotions, activeTab]);

  const getStatusColor = (statusValue) => {
    if (statusValue === 1) {
      return { bg: '#E8F5E9', text: '#2E7D32', label: 'Đang áp dụng' };
    }
    return { bg: '#FFEBEE', text: '#C62828', label: 'Ngừng áp dụng' };
  };

  const handlePromotionPress = (promotion) => {
    if (navigation) {
      navigation.navigate('PromotionDetail', { promotion });
    }
  };

  const handleTripPress = (trip) => {
    if (navigation) {
      navigation.navigate('TripSummaryScreen', { trip_id: trip?.trip_id });
    }
  };

  const handleTicketPress = (ticket) => {
    if (navigation) {
      if (ticket.type === 'inbound') {
        navigation.navigate('InboundDetail', { ticket });
      } else {
        navigation.navigate('OutboundDetail', { ticketId: ticket.id, ticket });
      }
    }
  };

  const renderPromotionCard = ({ item }) => {
    const statusStyle = getStatusColor(item.status.value);

    return (
      <TouchableOpacity
        style={styles.promotionCard}
        onPress={() => handlePromotionPress(item)}
        activeOpacity={0.7}
      >
        <View style={styles.promoShineIndicator} />

        <View style={styles.newTagContainer}>
          <View style={styles.newTagInner}>
            <Icon name="flash" size={9} color="#fff" style={styles.newTagIcon} />
            <Text style={styles.newTagText}>NEW</Text>
          </View>
        </View>

        <View style={styles.promoCardContent}>
          <View style={styles.promoHeaderRow}>
            <View style={styles.promoCodeBadge}>
              <Text style={styles.promoCodeText}>{item.code}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
              <View style={[styles.statusDot, { backgroundColor: statusStyle.text }]} />
              <Text style={[styles.statusText, { color: statusStyle.text }]}>
                {statusStyle.label}
              </Text>
            </View>
          </View>

          <Text style={styles.promoName} numberOfLines={2}>
            {item.name}
          </Text>

          <View style={styles.promoDateRow}>
            <Icon name="calendar-outline" size={12} color="#999" />
            <Text style={styles.promoDateText}>
              {new Date(item.date_range.start).toLocaleDateString('vi-VN')} - {new Date(item.date_range.end).toLocaleDateString('vi-VN')}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderTripCard = (trip) => {
    const statusCode = Number(trip?.status);
    const statusKey = getStatusFromCode(statusCode);
    const statusStyle = getStatusStyle(statusKey);
    const statusLabel = getStatusText(statusKey);

    return (
      <TouchableOpacity
        key={trip?.trip_id}
        style={styles.tripCard}
        activeOpacity={0.7}
        onPress={() => handleTripPress(trip)}
      >
        <View style={styles.tripCardHeader}>
          <View style={styles.tripIconWrapper}>
            <Icon name="car" size={18} color="#D32F2F" />
          </View>
          <View style={styles.tripInfo}>
            <Text style={styles.tripCodeLabel}>Mã chuyến</Text>
            <Text style={styles.tripCode} numberOfLines={1}>
              {trip?.trip_code}
            </Text>
          </View>
          <View style={[styles.tripStatusBadge, { backgroundColor: statusStyle.bg }]}>
            <Text style={[styles.tripStatusText, { color: statusStyle.text }]}>
              {statusLabel}
            </Text>
          </View>
        </View>

        <View style={styles.tripDivider} />

        <View style={styles.tripMetrics}>
          <View style={styles.tripMetricItem}>
            <Icon name="calendar-outline" size={14} color="#666" />
            <Text style={styles.tripMetricText}>
              {trip?.trip_date
                ? new Date(trip.trip_date).toLocaleDateString('vi-VN')
                : 'N/A'}
            </Text>
          </View>
          <View style={styles.tripMetricSeparator} />
          <View style={styles.tripMetricItem}>
            <Icon name="cube-outline" size={14} color="#666" />
            <Text style={styles.tripMetricText}>
              {(Array.isArray(trip?.stop) && trip.stop.length) ||
                (Array.isArray(trip?.stops) && trip.stops.length) ||
                0} đơn
            </Text>
          </View>
          <View style={styles.tripMetricSeparator} />
          <View style={styles.tripMetricItem}>
            <Icon name="car-outline" size={14} color="#666" />
            <Text style={styles.tripMetricText}>
              {trip?.vehicle?.bien_so || 'N/A'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderWarehouseTicketCard = (ticket) => {
    const isInbound = ticket.type === 'inbound';
    
    return (
      <TouchableOpacity
        key={ticket.id}
        style={styles.ticketCard}
        activeOpacity={0.7}
        onPress={() => handleTicketPress(ticket)}
      >
        <View style={styles.ticketCardHeader}>
          <View style={styles.ticketIconWrapper}>
            <Icon 
              name={isInbound ? "arrow-down" : "arrow-up"}

              size={18} 
              color="#D32F2F" 
            />
          </View>
          <View style={styles.ticketInfo}>
            <Text style={styles.ticketTypeLabel}>{ticket.typeLabel}</Text>
            <Text style={styles.ticketCode} numberOfLines={1}>
              {ticket.code}
            </Text>
          </View>
          <View style={[styles.ticketStatusBadge, { backgroundColor: '#FFF3E0' }]}>
            <Text style={[styles.ticketStatusText, { color: '#F57C00' }]}>
              {ticket.status}
            </Text>
          </View>
        </View>

        <View style={styles.ticketDivider} />

        <View style={styles.ticketMetrics}>
          <View style={styles.ticketMetricItem}>
            <Icon name="person-outline" size={14} color="#666" />
            <Text style={styles.ticketMetricText} numberOfLines={1}>
              {ticket.createdBy}
            </Text>
          </View>
          <View style={styles.ticketMetricSeparator} />
          <View style={styles.ticketMetricItem}>
            <Icon name="cube-outline" size={14} color="#666" />
            <Text style={styles.ticketMetricText}>
              {ticket.totalProducts || 0} loại
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyPromotion = () => (
    <View style={styles.emptyPromoContainer}>
      <View style={styles.emptyIconWrapper}>
        <Icon name="megaphone-outline" size={48} color="#E0E0E0" />
      </View>
      <Text style={styles.emptyPromoText}>Không có khuyến mãi</Text>
      <Text style={styles.emptyPromoSubtext}>Chưa có chương trình nào trong thời gian này</Text>
    </View>
  );

  const renderEmptyTrips = () => (
    <View style={styles.emptyPromoContainer}>
      <View style={styles.emptyIconWrapper}>
        <Icon name="car-outline" size={48} color="#E0E0E0" />
      </View>
      <Text style={styles.emptyPromoText}>Chưa có chuyến giao hàng</Text>
      <Text style={styles.emptyPromoSubtext}>Danh sách chuyến đã giao sẽ hiển thị tại đây</Text>
    </View>
  );

  const renderEmptyWarehouseTickets = () => (
    <View style={styles.emptyPromoContainer}>
      <View style={styles.emptyIconWrapper}>
        <Icon name="document-outline" size={48} color="#E0E0E0" />
      </View>
      <Text style={styles.emptyPromoText}>Không có phiếu chờ xử lý</Text>
      <Text style={styles.emptyPromoSubtext}>Hiện tại không có phiếu kiểm kho nào cần xử lý</Text>
    </View>
  );

  const renderErrorPromotion = () => (
    <View style={styles.errorPromoContainer}>
      <Icon name="alert-circle-outline" size={48} color="#D32F2F" />
      <Text style={styles.errorPromoText}>{error}</Text>
      <TouchableOpacity style={styles.retryButton} onPress={fetchPromotions}>
        <Text style={styles.retryButtonText}>Thử lại</Text>
      </TouchableOpacity>
    </View>
  );

  const renderRecentTripsSection = () => (
    <View style={styles.promosSection}>
      <View style={styles.promoSectionHeader}>
        <View style={styles.promoTitleRow}>
          <View style={styles.sparkleIconWrapper}>
            <Icon name="car" size={20} color="#D32F2F" />
          </View>
          <Text style={styles.promoSectionTitle}>Chuyến đã giao gần đây</Text>
        </View>
      </View>

      {tripsLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải...</Text>
        </View>
      ) : recentTrips.length === 0 ? (
        renderEmptyTrips()
      ) : (
        <View style={styles.tripsList}>
          {recentTrips.map(trip => renderTripCard(trip))}
        </View>
      )}

      {recentTrips.length > 0 && (
        <TouchableOpacity
          style={styles.viewAllButton}
          onPress={() => navigation.navigate('DriverStatisticScreen')}
          activeOpacity={0.7}
        >
          <Text style={styles.viewAllText}>Xem tất cả chuyến</Text>
          <Icon name="chevron-forward" size={18} color="#D32F2F" />
        </TouchableOpacity>
      )}
    </View>
  );
const renderRecentWarehouseTicketsSection = () => {
  return (
    <>
      {/* PHẦN PHIẾU NHẬP KHO */}
      <View style={styles.promosSection}>
        <View style={styles.promoSectionHeader}>
          <View style={styles.promoTitleRow}>
            <View style={styles.sparkleIconWrapper}>
              <Icon name="arrow-down-circle" size={20} color="#D32F2F" />
            </View>
            <Text style={styles.promoSectionTitle}>Phiếu nhập kho gần đây</Text>
          </View>
        </View>

        {warehouseTicketsLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#D32F2F" />
            <Text style={styles.loadingText}>Đang tải...</Text>
          </View>
        ) : recentInboundTickets.length === 0 ? (
          <View style={styles.emptyPromoContainer}>
            <View style={styles.emptyIconWrapper}>
              <Icon name="arrow-down-circle" size={48} color="#E0E0E0" />
            </View>
            <Text style={styles.emptyPromoText}>Không có phiếu nhập kho</Text>
            <Text style={styles.emptyPromoSubtext}>Hiện tại không có phiếu nhập kho nào cần xử lý</Text>
          </View>
        ) : (
          <View style={styles.ticketsList}>
            {recentInboundTickets.map(ticket => renderWarehouseTicketCard(ticket))}
          </View>
        )}

        {recentInboundTickets.length > 0 && (
          <TouchableOpacity
            style={styles.viewAllButton}
            onPress={() => navigation.navigate('InboundCheck')}
            activeOpacity={0.7}
          >
            <Text style={styles.viewAllText}>Xem tất cả phiếu nhập kho</Text>
            <Icon name="chevron-forward" size={18} color="#D32F2F" />
          </TouchableOpacity>
        )}
      </View>

      {/* PHẦN PHIẾU XUẤT KHO */}
      <View style={[styles.promosSection, { marginTop: 16 }]}>
        <View style={styles.promoSectionHeader}>
          <View style={styles.promoTitleRow}>
            <View style={styles.sparkleIconWrapper}>
              <Icon name="arrow-up-circle" size={20} color="#D32F2F" />
            </View>
            <Text style={styles.promoSectionTitle}>Phiếu xuất kho gần đây</Text>
          </View>
        </View>

        {warehouseTicketsLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#D32F2F" />
            <Text style={styles.loadingText}>Đang tải...</Text>
          </View>
        ) : recentOutboundTickets.length === 0 ? (
          <View style={styles.emptyPromoContainer}>
            <View style={styles.emptyIconWrapper}>
              <Icon name="arrow-up-circle" size={48} color="#E0E0E0" />
            </View>
            <Text style={styles.emptyPromoText}>Không có phiếu xuất kho</Text>
            <Text style={styles.emptyPromoSubtext}>Hiện tại không có phiếu xuất kho nào cần xử lý</Text>
          </View>
        ) : (
          <View style={styles.ticketsList}>
            {recentOutboundTickets.map(ticket => renderWarehouseTicketCard(ticket))}
          </View>
        )}

        {recentOutboundTickets.length > 0 && (
          <TouchableOpacity
            style={styles.viewAllButton}
            onPress={() => navigation.navigate('OutboundCheck')}
            activeOpacity={0.7}
          >
            <Text style={styles.viewAllText}>Xem tất cả phiếu xuất kho</Text>
            <Icon name="chevron-forward" size={18} color="#D32F2F" />
          </TouchableOpacity>
        )}
      </View>
    </>
  );
};

  if (groupId === null) {
    return (
      <View style={styles.container}>
        <CustomHeader showLogo={true} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
        </View>
      </View>
    );
  }

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#C62828" />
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
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#D32F2F']} />
          }
        >
          {groupId === 18 ? (
            renderRecentTripsSection()
          // ) : [19, 20, 21].includes(groupId) ? (
          //   renderRecentWarehouseTicketsSection()
          ) : (
            <>
              <RecentOrdersSection navigation={navigation} />

              <View style={styles.promosSection}>
                <View style={styles.promoSectionHeader}>
                  <View style={styles.promoTitleRow}>
                    <View style={styles.sparkleIconWrapper}>
                      <Icon name="sparkles" size={20} color="#D32F2F" />
                    </View>
                    <Text style={styles.promoSectionTitle}>Khuyến mãi mới</Text>
                  </View>
                </View>

                <View style={styles.tabsContainer}>
                  <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'product' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('product')}
                    activeOpacity={0.7}
                  >
                    <Icon
                      name="cube-outline"
                      size={16}
                      color={activeTab === 'product' ? '#fff' : '#666'}
                      style={styles.tabIcon}
                    />
                    <Text
                      style={[
                        styles.tabButtonText,
                        activeTab === 'product' && styles.tabButtonTextActive,
                      ]}
                    >
                      KM Sản phẩm
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.tabButton, activeTab === 'total' && styles.tabButtonActive]}
                    onPress={() => setActiveTab('total')}
                    activeOpacity={0.7}
                  >
                    <Icon
                      name="receipt-outline"
                      size={16}
                      color={activeTab === 'total' ? '#fff' : '#666'}
                      style={styles.tabIcon}
                    />
                    <Text
                      style={[
                        styles.tabButtonText,
                        activeTab === 'total' && styles.tabButtonTextActive,
                      ]}
                    >
                     KM Hóa đơn
                    </Text>
                  </TouchableOpacity>
                </View>

                {loading && !refreshing ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#D32F2F" />
                    <Text style={styles.loadingText}>Đang tải...</Text>
                  </View>
                ) : error ? (
                  renderErrorPromotion()
                ) : filteredPromotions.length === 0 ? (
                  renderEmptyPromotion()
                ) : (
                  <View style={styles.promotionsList}>
                    {filteredPromotions.map((promo) => (
                      <View key={promo.id}>{renderPromotionCard({ item: promo })}</View>
                    ))}
                  </View>
                )}
              </View>
            </>
          )}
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
    paddingBottom: 100,
  },
  promosSection: {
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
  promoSectionHeader: {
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
  promoTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  sparkleIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFF3E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  promoSectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212121',
  },
  tabsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
    backgroundColor: '#FAFAFA',
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  tabButtonActive: {
    backgroundColor: '#D32F2F',
    ...Platform.select({
      ios: {
        shadowColor: '#D32F2F',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  tabIcon: {
    marginTop: -1,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  tabButtonTextActive: {
    color: '#fff',
  },
  promotionsList: {
    padding: 12,
    gap: 8,
  },
  promotionCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#FFE5E5',
    position: 'relative',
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
  promoCardContent: {
    padding: 12,
    paddingLeft: 16,
  },
  promoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  promoCodeBadge: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#FFE082',
  },
  promoCodeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#E65100',
    letterSpacing: 0.3,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  promoName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 8,
    lineHeight: 18,
  },
  promoDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  promoDateText: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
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
        shadowColor: '#FF4444',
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
  promoShineIndicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: '#D32F2F',
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
  },
  loadingContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 13,
    color: '#666',
  },
  emptyPromoContainer: {
    paddingVertical: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIconWrapper: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F5F5F5',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyPromoText: {
    marginTop: 8,
    fontSize: 15,
    color: '#666',
    fontWeight: '600',
  },
  emptyPromoSubtext: {
    marginTop: 4,
    fontSize: 13,
    color: '#999',
    textAlign: 'center',
  },
  errorPromoContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorPromoText: {
    marginTop: 12,
    fontSize: 13,
    color: '#D32F2F',
    textAlign: 'center',
    marginBottom: 16,
    paddingHorizontal: 24,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: '#D32F2F',
    borderRadius: 10,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '600',
  },
  // Trip Card Styles
  tripsList: {
    padding: 12,
    gap: 10,
  },
  tripCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E8E8E8',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  tripCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  tripIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  tripInfo: {
    flex: 1,
  },
  tripCodeLabel: {
    fontSize: 10,
    color: '#999',
    marginBottom: 2,
  },
  tripCode: {
    fontSize: 14,
    fontWeight: '700',
    color: '#212121',
  },
  tripStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  tripStatusText: {
    fontSize: 10,
    fontWeight: '600',
  },
  tripDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginBottom: 10,
  },
  tripMetrics: {
    flexDirection: 'row',
    backgroundColor: '#FAFAFA',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  tripMetricItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tripMetricText: {
    fontSize: 11,
    color: '#666',
    fontWeight: '500',
  },
  tripMetricSeparator: {
    width: 1,
    height: 16,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 6,
  },
  viewAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 6,
  },
  viewAllText: {
  fontSize: 13,
  fontWeight: '600',
  color: '#D32F2F',
},
// ✅ THÊM CÁC STYLES NÀY
ticketsList: {
  padding: 12,
  gap: 10,
},
ticketCard: {
  backgroundColor: '#fff',
  borderRadius: 12,
  padding: 12,
  borderWidth: 1,
  borderColor: '#E8E8E8',
  ...Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
    },
    android: {
      elevation: 2,
    },
  }),
},
ticketCardHeader: {
  flexDirection: 'row',
  alignItems: 'center',
  marginBottom: 10,
},
ticketIconWrapper: {
  width: 36,
  height: 36,
  borderRadius: 8,
  backgroundColor: '#FFEBEE',
  alignItems: 'center',
  justifyContent: 'center',
  marginRight: 10,
},
ticketInfo: {
  flex: 1,
},
ticketTypeLabel: {
  fontSize: 10,
  color: '#999',
  marginBottom: 2,
},
ticketCode: {
  fontSize: 14,
  fontWeight: '700',
  color: '#212121',
},
ticketStatusBadge: {
  paddingHorizontal: 8,
  paddingVertical: 4,
  borderRadius: 6,
},
ticketStatusText: {
  fontSize: 10,
  fontWeight: '600',
},
ticketDivider: {
  height: 1,
  backgroundColor: '#F0F0F0',
  marginBottom: 10,
},
ticketMetrics: {
  flexDirection: 'row',
  backgroundColor: '#FAFAFA',
  paddingVertical: 8,
  paddingHorizontal: 10,
  borderRadius: 8,
  alignItems: 'center',
},
ticketMetricItem: {
  flex: 1,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 4,
},
ticketMetricText: {
  fontSize: 11,
  color: '#666',
  fontWeight: '500',
  flexShrink: 1,
},
ticketMetricSeparator: {
  width: 1,
  height: 16,
  backgroundColor: '#E0E0E0',
  marginHorizontal: 6,
},
});