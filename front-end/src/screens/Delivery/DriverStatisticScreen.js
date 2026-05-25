
import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApiDelivery } from '../../utils/ApiUtils';
import CustomHeader from '../../components/CustomHeader';
import { API_URL_DELIVERY} from '../../constant/ApiConfig';
import {
  getStatusFromCode,
  getStatusStyle,
  getStatusText,
} from '../../utils/TripStatusUtils';

export default function TripsStatisticsScreen({ navigation }) {
  const [trips, setTrips] = useState([]);
  const [filteredTrips, setFilteredTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // user info
  const [userRole, setUserRole] = useState(null); // 'driver' | 'dispatcher' | 'admin' | 'owner' | 'unknown'
  const [userId, setUserId] = useState(null); // string

  // Filter states
  const [selectedTab, setSelectedTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const statusTabs = [
    { id: 'all', label: 'Tất cả', icon: 'apps' },
    {
      id: 'success',
      label: 'Thành công',
      icon: 'check-circle',
      statuses: [7, 11],
    },
    { id: 'partial', label: 'Một phần', icon: 'warning', statuses: [13] },
    { id: 'failed', label: 'Thất bại', icon: 'cancel', statuses: [10] },
  ];

  // =======================
  // 1. Đọc user + xác định role
  // =======================
  const loadUserInfo = useCallback(
    async () => {
      try {
        const userDataStr = await AsyncStorage.getItem('userData');
        if (!userDataStr) {
          Alert.alert(
            'Lỗi xác thực',
            'Không tìm thấy thông tin đăng nhập. Vui lòng đăng nhập lại.',
            [{ text: 'OK', onPress: () => navigation.replace('Login') }],
          );
          setUserRole('unknown');
          setUserId(null);
          setTrips([]);
          setFilteredTrips([]);
          setLoading(false);
          return;
        }

        const userData = JSON.parse(userDataStr);
        const uid = String(userData?.user?.user_id || userData?.user_id);
        const groupName =
          userData?.user?.group?.name || userData?.group?.name || '';
        const groupId = userData?.user?.group_id || userData?.group_id;

        let roleName = 'unknown';
        if (groupId === 1) {
          roleName = 'owner';
        } else if (groupId === 2) {
          roleName = 'admin';
        } else if (groupId === 8) {
          roleName = 'dispatcher';
        } else if (groupId === 16 || groupId === 18) {
          roleName = 'driver';
        }

        setUserId(uid);
        setUserRole(roleName);
      } catch (error) {
        console.error('Lỗi đọc userData:', error);
        Alert.alert('Lỗi', 'Không thể đọc thông tin người dùng.');
        setUserRole('unknown');
        setUserId(null);
      }
    },
    [navigation],
  );

  // =======================
  // 2. Chọn endpoint theo role
  // =======================
  const buildBaseUrlByRole = useCallback((roleName, uid) => {
    // roleName: 'driver' | 'dispatcher' | 'admin' | 'owner' | 'unknown'
    // uid: userId lấy từ AsyncStorage

    if (!roleName) {
      return `${API_URL_DELIVERY}/owners/trips/completed`;
    }

    switch (roleName) {
      case 'driver': {
        if (!uid) {
          return `${API_URL_DELIVERY}/owners/trips/completed`;
        }
        // /drivers/{driver_id}/trips/completed
        return `${API_URL_DELIVERY}/drivers/${uid}/trips/completed`;
      }

      case 'dispatcher': {
        if (!uid) {
          return `${API_URL_DELIVERY}/owners/trips/completed`;
        }
        // /dispatchers/{dispatcher_id}/trips/completed
        return `${API_URL_DELIVERY}/dispatchers/${uid}/trips/completed`;
      }

      case 'owner': {
        // /owners/trips/completed
        return `${API_URL_DELIVERY}/owners/trips/completed`;
      }

      case 'admin': {
        // Cho admin dùng chung endpoint với owner (xem tất cả chuyến đã giao)
        return `${API_URL_DELIVERY}/owners/trips/completed`;
      }

      default: {
        return `${API_URL_DELIVERY}/owners/trips/completed`;
      }
    }
  }, []);

  // =======================
  // 3. Fetch trips theo role
  // =======================
  const fetchTrips = useCallback(
    async (isRefresh = false) => {
      try {
        if (!userRole || !userId) {
          // chưa có user info → chờ loadUserInfo xong
          return;
        }

        if (!isRefresh) setLoading(true);

        const baseUrl = buildBaseUrlByRole(userRole, userId);

        let page = 1;
        let lastPage = 1;
        let allTrips = [];

        do {
          const separator = baseUrl.includes('?') ? '&' : '?';
          const urlWithPage = `${baseUrl}${separator}page=${page}`;

          const res = await getApiDelivery(urlWithPage);
          const json = typeof res === 'string' ? JSON.parse(res) : res;

          if (!json?.success || !json?.data?.trips) {
            break;
          }

          allTrips = allTrips.concat(json.data.trips || []);

          const pagination = json.data.pagination;
          lastPage = pagination?.last_page || 1;
          page += 1;
        } while (page <= lastPage);

        if (!allTrips.length) {
          setTrips([]);
          setFilteredTrips([]);
          return;
        }

        // Không lọc lại theo status hay role nữa, dùng nguyên dữ liệu backend trả về
        // Sắp xếp từ mới → cũ theo trip_date
        const sortedTrips = [...allTrips].sort((a, b) => {
          const dateA = new Date(a.trip_date).getTime();
          const dateB = new Date(b.trip_date).getTime();
          return dateB - dateA;
        });

        setTrips(sortedTrips);
        setFilteredTrips(sortedTrips);
      } catch (error) {
        console.error('Lỗi khi tải danh sách chuyến:', error);
        setTrips([]);
        setFilteredTrips([]);
        if (!isRefresh) {
          Alert.alert(
            'Lỗi',
            'Không thể tải danh sách chuyến. Vui lòng thử lại.',
          );
        }
      } finally {
        if (isRefresh) setRefreshing(false);
        setLoading(false);
      }
    },
    [userRole, userId, buildBaseUrlByRole],
  );

  // Lần đầu: đọc user info
  useEffect(() => {
    loadUserInfo();
  }, [loadUserInfo]);

  // Khi đã có userRole + userId thì mới fetch trips
  useEffect(() => {
    if (userRole && userId) {
      fetchTrips(false);
    }
  }, [userRole, userId, fetchTrips]);

  // Filter theo tab + search
  useEffect(() => {
    applyFilters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTab, searchQuery, trips]);

  const applyFilters = () => {
    let result = [...trips];

    // Filter by tab
    if (selectedTab !== 'all') {
      const tab = statusTabs.find(t => t.id === selectedTab);
      if (tab && tab.statuses) {
        result = result.filter(trip =>
          tab.statuses.includes(Number(trip?.status)),
        );
      }
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter(
        trip =>
          (trip?.trip_code && trip.trip_code.toLowerCase().includes(query)) ||
          (trip?.vehicle?.bien_so &&
            trip.vehicle.bien_so.toLowerCase().includes(query)) ||
          (trip?.driver?.name &&
            trip.driver.name.toLowerCase().includes(query)) ||
          (trip?.driver?.phone && trip.driver.phone.includes(query)),
      );
    }

    setFilteredTrips(result);
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchTrips(true);
  }, [fetchTrips]);

  const getTabCount = tabId => {
    if (tabId === 'all') return trips.length;
    const tab = statusTabs.find(t => t.id === tabId);
    if (!tab || !tab.statuses) return 0;
    return trips.filter(trip => tab.statuses.includes(Number(trip?.status)))
      .length;
  };

  const renderTripCard = trip => {
    const statusCode = Number(trip?.status);
    const statusKey = getStatusFromCode(statusCode);
    const statusStyle = getStatusStyle(statusKey);
    const statusLabel = getStatusText(statusKey);

    return (
      <TouchableOpacity
        key={trip?.trip_id}
        style={styles.vehicleCard}
        activeOpacity={0.7}
        onPress={() =>
          navigation.navigate('TripSummaryScreen', { trip_id: trip?.trip_id })
        }
      >
        {/* Header */}
        <View style={styles.vehicleHeader}>
          <View style={styles.vehicleTitleRow}>
            <View style={styles.iconWrapper}>
              <Icon name="local-shipping" size={24} color="#D32F2F" />
            </View>
            <View style={styles.vehicleInfo}>
              <Text style={styles.plateLabel}>Mã chuyến</Text>
              <Text style={styles.plateNumber} numberOfLines={1}>
                {trip?.trip_code}
              </Text>
            </View>
          </View>
          <View
            style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}
          >
            <Icon name={statusStyle.icon} size={14} color={statusStyle.text} />
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {statusLabel}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Trip Date */}
        <View style={styles.tripContainer}>
          <Icon name="event" size={18} color="#666" />
          <Text style={styles.tripText}>
            Ngày:{' '}
            <Text style={{ fontWeight: '700' }}>
              {trip?.trip_date
                ? new Date(trip.trip_date).toLocaleDateString('vi-VN', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                  }) +
                  ' ' +
                  new Date(trip.trip_date).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  })
                : 'N/A'}
            </Text>
          </Text>
        </View>

        {/* Stats Section */}
        <View style={styles.statsSection}>
          <View style={styles.statBlock}>
            <View style={styles.statIconLabel}>
              <Icon name="receipt-long" size={14} color="#757575" />
              <Text style={styles.statLabel}>Số đơn hàng</Text>
            </View>

            <Text style={styles.statValue}>
              {(Array.isArray(trip?.stop) && trip.stop.length) ||
                (Array.isArray(trip?.stops) && trip.stops.length) ||
                0}
            </Text>
          </View>
          <View style={styles.verticalDivider} />
          <View style={styles.statBlock}>
            <View style={styles.statIconLabel}>
              <Icon name="directions-car" size={14} color="#757575" />
              <Text style={styles.statLabel}>Phương tiện</Text>
            </View>
            <Text style={styles.statValue} numberOfLines={1}>
              {trip?.vehicle?.bien_so || 'N/A'}
            </Text>
          </View>
        </View>

        {/* Driver Info (optional: đang comment sẵn) */}
        {/* {(userRole === 'dispatcher' ||
          userRole === 'admin' ||
          userRole === 'owner') && (
          <View style={styles.personnelSection}>
            <View style={styles.personnelCard}>
              <View style={styles.personnelHeader}>
                <View
                  style={[styles.personnelIcon, { backgroundColor: '#E3F2FD' }]}
                >
                  <Icon name="person" size={14} color="#1976D2" />
                </View>
                <Text style={styles.personnelTitle}>Tài xế</Text>
              </View>
              <Text style={styles.personnelName}>
                {trip?.driver?.name || 'Chưa có thông tin'}
              </Text>
              {trip?.driver?.phone && (
                <View style={styles.phoneRow}>
                  <Icon name="phone" size={12} color="#666" />
                  <Text style={styles.phoneText}>{trip.driver.phone}</Text>
                </View>
              )}
            </View>
          </View>
        )} */}

        {/* Action Indicator */}
        <View style={styles.actionIndicator}>
          <Text style={styles.actionText}>Xem chi tiết</Text>
          <Icon name="arrow-forward" size={18} color="#D32F2F" />
        </View>
      </TouchableOpacity>
    );
  };

  const getHeaderTitle = () => {
    return 'DS chuyến đã giao';
  };

  if (loading && !refreshing) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.container} edges={['bottom']}>
          <CustomHeader
            title={getHeaderTitle()}
            showBack={true}
            onBack={() => navigation.goBack()}
          />
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#D32F2F" />
            <Text style={styles.loadingText}>Đang tải danh sách chuyến...</Text>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <CustomHeader
          title={getHeaderTitle()}
          showBack={true}
          onBack={() => navigation.goBack()}
        />

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Icon
            name="search"
            size={20}
            color="#999"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm mã chuyến, biển số, tài xế..."
            placeholderTextColor="#999"
            value={searchQuery}
            onChangeText={setSearchQuery}
            returnKeyType="search"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery('')}
              style={styles.clearButton}
            >
              <Icon name="close" size={18} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        {/* Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabsContainer}
          contentContainerStyle={styles.tabsContent}
        >
          {statusTabs.map(tab => {
            const count = getTabCount(tab.id);
            const isActive = selectedTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                style={[styles.tab, isActive && styles.tabActive]}
                onPress={() => setSelectedTab(tab.id)}
                activeOpacity={0.7}
              >
                <Icon
                  name={tab.icon}
                  size={16}
                  color={isActive ? '#D32F2F' : '#757575'}
                />
                <Text
                  style={[styles.tabLabel, isActive && styles.tabLabelActive]}
                >
                  {tab.label}
                </Text>
                <View
                  style={[styles.tabBadge, isActive && styles.tabBadgeActive]}
                >
                  <Text
                    style={[
                      styles.tabBadgeText,
                      isActive && styles.tabBadgeTextActive,
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Results Count */}
        <View style={styles.resultsHeader}>
          <Text style={styles.resultsText}>{filteredTrips.length} chuyến</Text>
          {searchQuery.trim() && (
            <Text style={styles.searchResultText}>
              Kết quả cho "{searchQuery}"
            </Text>
          )}
        </View>

        <ScrollView
          style={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#D32F2F']}
              tintColor="#D32F2F"
            />
          }
        >
          {filteredTrips.length === 0 ? (
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrapper}>
                <Icon name="search-off" size={60} color="#D32F2F" />
              </View>
              <Text style={styles.emptyTitle}>
                {searchQuery.trim()
                  ? 'Không tìm thấy kết quả'
                  : 'Chưa có chuyến giao hàng'}
              </Text>
              <Text style={styles.emptyText}>
                {searchQuery.trim()
                  ? 'Thử tìm kiếm với từ khóa khác'
                  : 'Danh sách chuyến đã giao sẽ hiển thị tại đây'}
              </Text>
              <Text style={styles.pullToRefreshHint}>Kéo xuống để tải lại</Text>
            </View>
          ) : (
            <View style={styles.listWrap}>
              {filteredTrips.map(renderTripCard)}
            </View>
          )}
          <View style={{ height: 20 }} />
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  content: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  listWrap: {
    padding: 16,
  },

  // Search Bar
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 44,
    fontSize: 14,
    color: '#212121',
  },
  clearButton: {
    padding: 4,
  },

  // Tabs
  tabsContainer: {
    maxHeight: 52,
    marginBottom: 8,
  },
  tabsContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    gap: 6,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  tabActive: {
    backgroundColor: '#FFEBEE',
    borderColor: '#D32F2F',
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#757575',
  },
  tabLabelActive: {
    color: '#D32F2F',
    fontWeight: '600',
  },
  tabBadge: {
    backgroundColor: '#F5F5F5',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 22,
    alignItems: 'center',
  },
  tabBadgeActive: {
    backgroundColor: '#D32F2F',
  },
  tabBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#757575',
  },
  tabBadgeTextActive: {
    color: '#fff',
  },

  // Results Header
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  resultsText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#757575',
  },
  searchResultText: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },

  // Vehicle Card (Trip Card)
  vehicleCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  vehicleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  vehicleTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 8,
  },
  iconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  vehicleInfo: {
    flex: 1,
  },
  plateLabel: {
    fontSize: 11,
    color: '#999',
    marginBottom: 2,
  },
  plateNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#212121',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 4,
  },
  divider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginBottom: 12,
  },
  tripContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  tripText: {
    fontSize: 13,
    color: '#424242',
    fontWeight: '500',
    marginLeft: 6,
    flex: 1,
  },
  statsSection: {
    flexDirection: 'row',
    backgroundColor: '#FAFAFA',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  statBlock: {
    flex: 1,
  },
  statIconLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  statLabel: {
    fontSize: 11,
    color: '#757575',
    marginLeft: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212121',
  },
  verticalDivider: {
    width: 1,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 12,
  },
  personnelSection: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  personnelCard: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    minHeight: 80,
  },
  personnelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  personnelIcon: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
  },
  personnelTitle: {
    fontSize: 10,
    color: '#999',
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  personnelName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 6,
    lineHeight: 18,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  phoneText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
    fontWeight: '500',
  },
  actionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  actionText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D32F2F',
    marginRight: 6,
  },

  // Empty State
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 60,
  },
  emptyIconWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#757575',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 12,
  },
  pullToRefreshHint: {
    fontSize: 12,
    color: '#999',
    fontStyle: 'italic',
  },
});
