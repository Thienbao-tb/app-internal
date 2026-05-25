// export default WaitingVehiclesScreen;
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  StatusBar,
  Platform,
  ActivityIndicator,
  RefreshControl,
  Alert,
  TextInput,
  ScrollView,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import AsyncStorage from '@react-native-async-storage/async-storage';

import CustomHeader from '../../components/CustomHeader';
import { getApiDelivery } from '../../utils/ApiUtils';
import { API_URL, API_URL_DELIVERY } from '../../constant/ApiConfig';

import {
  getStatusFromCode,
  getStatusStyle,
  getStatusText,
} from '../../utils/TripStatusUtils';
import CustomModal from '../../components/CustomModal'; // Điều chỉnh đường dẫn cho phù hợp
import Toast from 'react-native-toast-message';
const WaitingVehiclesScreen = () => {
  const navigation = useNavigation();

  // Dữ liệu chuyến
  const [vehicles, setVehicles] = useState([]);

  // State loading
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  // Phân trang cho Owner/Admin/Điều phối
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  // Search & filter
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all'); // 'all' | 'waiting' | 'delivering'

  // User & role
  const [currentUser, setCurrentUser] = useState(null);
  const [isDriver, setIsDriver] = useState(false);
  const [isDispatcher, setIsDispatcher] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  // Search & filter hiện với dispatcher/owner/admin
  const showSearchAndFilter = isDispatcher || isOwner || isAdmin;

  // Thêm vào phần state declarations (sau dòng 46)
const [confirmModalVisible, setConfirmModalVisible] = useState(false);
const [selectedVehicle, setSelectedVehicle] = useState(null);

  // ========== LOAD USER ==========
  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem('userData');
      if (!userData) {
        Alert.alert('Lỗi', 'Không tìm thấy thông tin người dùng');
        return;
      }

      const user = JSON.parse(userData);
      setCurrentUser(user);

      const groupId = Number(user.group_id);

      const role = {
        isDriver: groupId === 18 || groupId ==16,
        isDispatcher: groupId === 8,
        isOwner: groupId === 1,
        isAdmin: groupId === 2,
      };

      setIsDriver(role.isDriver);
      setIsDispatcher(role.isDispatcher);
      setIsOwner(role.isOwner);
      setIsAdmin(role.isAdmin);

      console.log('🎯 USER LOADED:', {
        id: user.user_id,
        name: user.name,
        groupId,
        ...role,
      });
    } catch (error) {
      console.error('Error loading user data:', error);
      Alert.alert('Lỗi', 'Không thể tải thông tin người dùng');
    }
  };

  // ========== CHỌN API THEO ROLE ==========
  const getApiByRole = () => {
    if (!currentUser) return null;

    if (isDriver) {
      // Driver: backend already filters by driver + status 8,9
      return `${API_URL_DELIVERY}/drivers/${currentUser.user_id}/trips/ongoing`;
    }

    if (isDispatcher) {
      // Dispatcher: backend filters by dispatcher id
      return `${API_URL_DELIVERY}/dispatchers/${currentUser.user_id}/trips/ongoing`;
    }

    if (isOwner || isAdmin) {
      // Owner/Admin: all ongoing trips
      return `${API_URL_DELIVERY}/owners/trips/ongoing`;
    }

    return null;
  };

  // ========== FETCH DỮ LIỆU (CÓ HỖ TRỢ LAZY LOAD) ==========
  const fetchVehicles = async (pageParam = 1, append = false) => {
    try {
      const baseUrl = getApiByRole();

      if (!baseUrl) {
        setVehicles([]);
        setLoading(false);
        setRefreshing(false);
        setLoadingMore(false);
        return;
      }

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      // Owner/Admin/Dispatcher: if backend has pagination -> add ?page=
      // Driver: no lazy load (no pageParam)
      let apiUrl = baseUrl;
      if (!isDriver && (isOwner || isAdmin || isDispatcher) && pageParam) {
        apiUrl = `${baseUrl}?page=${pageParam}`;
      }

      const response = await getApiDelivery(apiUrl, null);

      let data;
      try {
        data = JSON.parse(response);
      } catch (e) {
        console.log('⚠️ Response không phải JSON:', response);
        throw new Error('Phản hồi không hợp lệ từ server');
      }

      if (!(data.success && data.data && Array.isArray(data.data.trips))) {
        if (!append) {
          setVehicles([]);
        }
        return;
      }

      const tripList = data.data.trips;

      const transformedPage = tripList.map(trip => {
        // ALLTRIP: trip.stops
        // Driver / Dispatcher: could be trip.stop
        const stops = trip.stops || trip.stop || [];

        const totalProducts =
          stops.reduce((sum, stop) => {
            const stopQuantity =
              stop.products_stop?.reduce((pSum, product) => {
                return pSum + parseInt(product.quantity || 0, 10);
              }, 0) || 0;
            return sum + stopQuantity;
          }, 0) || 0;

        const capacity = parseInt(trip.capacity || 0, 10);
        const capacityUsed = parseInt(trip.capacity_used || 0, 10);
        const statusCode = Number(trip.status);
        const capacityPercent =
          capacity > 0 ? ((capacityUsed / capacity) * 100).toFixed(1) : '0.0';

        return {
          id: trip.vehicle?.bien_so || 'N/A',
          tripId: String(trip.trip_id),

          driver: trip.driver?.name || 'Chưa có thông tin',
          driverId: trip.driver?.id || null,
          driverPhone: trip.driver?.phone || 'N/A',

          deliveryStaff: trip.NV_giao_nhan?.name || 'Chưa có thông tin',
          deliveryPhone: trip.NV_giao_nhan?.phone || 'N/A',

          orderCount: Number(
            trip.total_stops || trip.total_stop || stops.length || 0,
          ),
          productCount: totalProducts,

          status: getStatusFromCode(statusCode),
          statusCode,

          tripCode: trip.trip_code,
          capacity,
          capacityUsed,
          capacityPercent,
          tripDate: trip.trip_date,
          qrCode: trip.qr_code_trip,
          stops,
          createdAt: trip.created_at,
          updatedAt: trip.updated_at,
        };
      });

      let filtered = transformedPage;

      // Màn này chỉ quan tâm các chuyến đang chờ/đang đi:
      // status 8 (chờ xếp hàng/giao hàng), 9 (đang vận chuyển)
      if (isOwner || isAdmin || isDispatcher || isDriver) {
        filtered = filtered.filter(
          v =>
            v.statusCode === 8 ||
            v.statusCode === 9 ||
            v.statusCode === 3 ||
            v.statusCode === 2,
        );
      }

      // Driver: double-check by current driver id
      if (isDriver && currentUser) {
        filtered = filtered.filter(
          v => String(v.driverId) === String(currentUser.user_id),
        );
      }

      setVehicles(prev => (append ? [...prev, ...filtered] : filtered));

      // Pagination
      if (data.data.pagination && (isOwner || isAdmin || isDispatcher)) {
        const { current_page, last_page } = data.data.pagination;
        setPage(current_page);
        setHasMore(current_page < last_page);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error('Error fetching vehicles:', error);
      if (!append) {
        setVehicles([]);
      }
      Alert.alert(
        'Lỗi',
        'Không thể kết nối đến server hoặc dữ liệu không hợp lệ. Vui lòng thử lại.',
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setHasMore(false);
    setPage(1);
    fetchVehicles(1, false);
  };

  // ========== EFFECTS ==========
  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    if (currentUser) {
      // Load từ trang 1
      setPage(1);
      fetchVehicles(1, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, isDriver, isDispatcher, isOwner, isAdmin]);
  useEffect(() => {
  const unsubscribe = navigation.addListener('focus', () => {
    if (currentUser) {
      console.log('🔄 WaitingVehiclesScreen focused - Refreshing data...');
      setRefreshing(true);
      fetchVehicles(1, false);
    }
  });

  return unsubscribe;
}, [navigation, currentUser]);
  // ========== FILTER + SEARCH ==========
  const filteredVehicles = useMemo(() => {
    let result = [...vehicles];

    // Filter theo trạng thái
    if (selectedFilter === 'waiting') {
      // Chờ giao hàng = 8
      result = result.filter(v => v.statusCode === 8);
    } else if (selectedFilter === 'delivering') {
      // Đang vận chuyển = 9
      result = result.filter(v => v.statusCode === 9);
    }

    // Search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      result = result.filter(v => {
        return (
          v.id.toLowerCase().includes(query) ||
          v.tripCode?.toLowerCase().includes(query) ||
          v.driver?.toLowerCase().includes(query) ||
          v.deliveryStaff?.toLowerCase().includes(query) ||
          v.driverPhone?.includes(query) ||
          v.deliveryPhone?.includes(query)
        );
      });
    }

    return result;
  }, [vehicles, searchQuery, selectedFilter]);

  const getFilterCounts = () => ({
    all: vehicles.length,
    waiting: vehicles.filter(v => v.statusCode === 8).length,
    delivering: vehicles.filter(v => v.statusCode === 9).length,
  });

  // ========== NAVIGATION HANDLER ==========
  const handleStartLoading = useCallback(
    vehicle => {
      console.log('🚗 Chuyển đến LoadingGoodsScreen');
      navigation.navigate('LoadingGoodsScreen', {
        tripId: vehicle.tripId,
        vehicle: vehicle.id,
        driver: vehicle.driver,
        tripCode: vehicle.tripCode,
        capacity: vehicle.capacity,
        capacityUsed: vehicle.capacityUsed,
      });
    },
    [navigation],
  );

const checkHasActiveTrip = useCallback(() => {
  // Kiểm tra xem có chuyến nào đang vận chuyển (status 9) không
  const activeTrip = vehicles.find(v => v.statusCode === 9);
  return activeTrip;
}, [vehicles]);

// Thay thế hàm handleStartLoadingDirect hiện tại (từ dòng 236)
const handleStartLoadingDirect = useCallback(
  async () => {
    if (!selectedVehicle) return;

    // ✅ Kiểm tra có chuyến đang chạy không
    const activeTrip = checkHasActiveTrip();
    if (activeTrip) {
      setConfirmModalVisible(false);
      setSelectedVehicle(null);
      
      Alert.alert(
        'Không thể bắt đầu chuyến',
        `Bạn đang có chuyến "${activeTrip.tripCode}" (${activeTrip.id}) đang vận chuyển.\n\nVui lòng hoàn thành chuyến hiện tại trước khi bắt đầu chuyến mới.`,
        [{ text: 'Đã hiểu', style: 'default' }]
      );
      return;
    }

    try {
      setLoading(true);
      setConfirmModalVisible(false);

      // Toast bắt đầu
      Toast.show({
        type: 'info',
        text1: 'Đang xử lý',
        text2: 'Vui lòng đợi...',
        position: 'top',
      });

      // 1️⃣ Lấy toàn bộ trip_data chi tiết
      const tripResponse = await getApiDelivery(`/delivery-trips/${selectedVehicle.tripId}`, null);
      const tripData = JSON.parse(tripResponse);

      if (!tripData.success || !tripData.data?.trips) {
        throw new Error('Không thể lấy thông tin chuyến');
      }

      const fullTripData = tripData.data.trips;
      const tripStatus = fullTripData?.status;
      const isTripStatus9 = tripStatus === 9 || tripStatus === '9';
      const isTripStatus3 = tripStatus === 3 || tripStatus === '3';
      const isTripStatus8 = tripStatus === 8 || tripStatus === '8';
      const isTripStatus2 = tripStatus === 2 || tripStatus === '2';

      console.log('[handleStartLoadingDirect] Trip Status:', tripStatus);

      // 2️⃣ POST trip/status API
      if (!isTripStatus9 && !isTripStatus3) {
        console.log('[handleStartLoadingDirect] → Calling TRIP_STATUS API');
        
        const response = await fetch(`${API_URL}/trip/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trip_data: fullTripData }),
        });

        const responseData = await response.text();
        console.log('[handleStartLoadingDirect] TRIP_STATUS response:', responseData);

        if (!response.ok) {
          throw new Error(`TRIP_STATUS failed with status ${response.status}`);
        }
      }

      // 3️⃣ Gọi Delivery API
      if (isTripStatus8 || isTripStatus2) {
        let apiEndpoint = '';
        let bodyData = {};

        if (isTripStatus8) {
          apiEndpoint = `${API_URL_DELIVERY}/await-delivery-multiple`;
          bodyData = { order_ids: [selectedVehicle.tripId], status_id_check: 9 };
        } else if (isTripStatus2) {
          apiEndpoint = `${API_URL_DELIVERY}/delivering-multiple`;
          bodyData = { order_ids: `[${selectedVehicle.tripId}]` };
        }

        const res2 = await fetch(apiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyData),
        });

        const res2Text = await res2.text();

        if (!res2.ok) {
          throw new Error(`Delivery API failed with status ${res2.status}`);
        }
      }

      // 4️⃣ Success
      Toast.show({
        type: 'success',
        text1: 'Thành công',
        text2: 'Bắt đầu chuyến đi thành công!',
        position: 'top',
        visibilityTime: 2000,
      });

      await fetchVehicles(1, false);

      navigation.navigate('DeliveryOrdersListScreen', {
        tripId: selectedVehicle.tripId,
        vehicle: selectedVehicle.id,
        driver: selectedVehicle.driver,
      });
    } catch (error) {
      console.log('[handleStartLoadingDirect] error:', error?.message || error);
      
      Toast.show({
        type: 'error',
        text1: 'Lỗi',
        text2: error?.message || 'Không thể bắt đầu chuyến đi',
        position: 'top',
        visibilityTime: 3000,
      });
    } finally {
      setLoading(false);
      setSelectedVehicle(null);
    }
  },
  [selectedVehicle, navigation, fetchVehicles],
);
// Thêm hàm này sau handleStartLoadingDirect
const handleOpenConfirmModal = useCallback((vehicle) => {
  // ✅ Kiểm tra có chuyến đang chạy không trước khi mở modal
  const activeTrip = checkHasActiveTrip();
  if (activeTrip) {
    Alert.alert(
      'Không thể bắt đầu chuyến',
      `Bạn đang có chuyến "${activeTrip.tripCode}" (${activeTrip.id}) đang vận chuyển.\n\nVui lòng hoàn thành chuyến hiện tại trước khi bắt đầu chuyến mới.`,
      [{ text: 'Đã hiểu', style: 'default' }]
    );
    return;
  }

  setSelectedVehicle(vehicle);
  setConfirmModalVisible(true);
}, [checkHasActiveTrip]);
  // ========== RENDER ITEM ==========
  const activeDriversMap = useMemo(() => {
  const map = new Map();
  vehicles.forEach(v => {
    if (v.statusCode === 9 && v.driverId) {
      map.set(v.driverId, true);
    }
  });
  return map;
}, [vehicles]);

  const renderVehicleItem = useCallback(
    ({ item, index }) => {
      const statusStyle = getStatusStyle(item.status);
      const stt = index + 1;
      const isCardDisabled = isDispatcher;
          const hasActiveTrip = activeDriversMap.has(item.driverId);
    const isButtonDisabled = hasActiveTrip && item.statusCode !== 9;

      return (
        <View
          style={styles.vehicleCard}
        >
          {/* Header: STT + Biển số + Status */}
          <View style={styles.vehicleHeader}>
            <View style={styles.sttContainer}>
              <Text style={styles.sttText}>{stt}</Text>
            </View>
            <View style={styles.vehicleInfo}>
              <Text style={styles.plateLabel}>Biển số xe</Text>
              <Text style={styles.plateNumber}>{item.id}</Text>
            </View>
            <View
              style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}
            >
              <Icon
                name={statusStyle.icon}
                size={14}
                color={statusStyle.text}
              />
              <Text style={[styles.statusText, { color: statusStyle.text }]}>
                {getStatusText(item.status)}
              </Text>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Info Section */}
          <View style={styles.infoSection}>
            {/* Mã chuyến */}
            <View style={styles.infoRow}>
              <View style={styles.infoLabelRow}>
                <Icon name="qr-code-2" size={16} color="#666" />
                <Text style={styles.infoLabel}>Mã chuyến</Text>
              </View>
              <Text style={styles.infoValue}>{item.tripCode}</Text>
            </View>

            {/* Tài xế */}
            <View style={styles.infoRow}>
              <View style={styles.infoLabelRow}>
                <Icon name="person" size={16} color="#666" />
                <Text style={styles.infoLabel}>Tài xế</Text>
              </View>
              <Text style={styles.infoValue}>{item.driver}</Text>
            </View>

            {/* NV Giao nhận */}
            <View style={styles.infoRow}>
              <View style={styles.infoLabelRow}>
                <Icon name="delivery-dining" size={16} color="#666" />
                <Text style={styles.infoLabel}>NV Giao nhận</Text>
              </View>
              <Text style={styles.infoValue}>{item.deliveryStaff}</Text>
            </View>

            {/* Số đơn hàng */}
            <View style={styles.infoRow}>
              <View style={styles.infoLabelRow}>
                <Icon name="receipt-long" size={16} color="#666" />
                <Text style={styles.infoLabel}>Số đơn hàng</Text>
              </View>
              <Text style={styles.infoValue}>{item.orderCount}</Text>
            </View>
          </View>

          {!isCardDisabled && (
  <>
    <View style={styles.divider} />
    <TouchableOpacity
      style={[
        styles.actionButton,
        isButtonDisabled && styles.actionButtonDisabled
      ]}
      disabled={isButtonDisabled}
      onPress={() => {
        if (item.statusCode === 8 || item.statusCode === 2) {
          // Nếu đang chờ → Hiện modal xác nhận
          handleOpenConfirmModal(item);
        } else {
          // Nếu đang vận chuyển (status 9) → Xem chi tiết
          navigation.navigate('DeliveryOrdersListScreen', {
            tripId: item.tripId,
            vehicle: item.id,
            driver: item.driver,
          });
        }
      }}
    >
      <Text style={[
  styles.actionText,
  isButtonDisabled && styles.actionTextDisabled
]}>
  {item.statusCode === 8 || item.statusCode === 2 
    ? (isButtonDisabled ? 'Bắt đầu chuyến đi' : 'Bắt đầu chuyến đi')
    : 'Xem chi tiết'
  }
</Text>
<Icon 
  name="arrow-forward" 
  size={18} 
  color={isButtonDisabled ? '#999' : '#fff'} 
/>
    </TouchableOpacity>
  </>
)}
        </View>
      );
    },
    [handleStartLoading, isDispatcher, activeDriversMap],
  );

  // ========== LOADING UI ==========
  if (loading && !refreshing && !loadingMore) {
    return (
      <View style={styles.container}>
        <CustomHeader
          title={
            isDriver
              ? 'Chuyến của tôi'
              : isDispatcher
                ? 'Danh sách chuyến'
                : 'Danh sách chuyến'
          }
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải danh sách chuyến...</Text>
        </View>
      </View>
    );
  }

  const counts = getFilterCounts();

  // ========== MAIN RENDER ==========
  return (
    <View style={[styles.container, { paddingBottom: 100 }]}>
      <CustomHeader
        title={
          isDriver
            ? 'Chuyến của tôi'
            : isDispatcher
              ? 'Danh sách chuyến'
              : 'Danh sách chuyến'
        }
        showBack={true}
        onBack={() => navigation.goBack()}
      />
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

      {/* Search & Filter Section - hiện với dispatcher/owner/admin */}
      {showSearchAndFilter && (
        <View style={styles.searchFilterContainer}>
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
              placeholder="Tìm theo biển số, mã chuyến, tài xế..."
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
                <Icon name="close" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>

          {/* Filter Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterTabsContainer}
            contentContainerStyle={styles.filterTabsContent}
          >
            {renderFilterTab('all', 'Tất cả', counts.all)}
            {renderFilterTab('waiting', 'Chờ giao hàng', counts.waiting)}
            {renderFilterTab(
              'delivering',
              'Đang vận chuyển',
              counts.delivering,
            )}
          </ScrollView>
        </View>
      )}

      <View style={styles.content}>
        <FlatList
          data={filteredVehicles}
          renderItem={renderVehicleItem}
          keyExtractor={item => item.tripId}
          contentContainerStyle={
            filteredVehicles.length === 0
              ? styles.emptyListContent
              : styles.listContent
          }
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={['#D32F2F']}
              tintColor="#D32F2F"
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View style={styles.emptyIconWrapper}>
                <Icon name="local-shipping" size={60} color="#D32F2F" />
              </View>
              <Text style={styles.emptyTitle}>
                {searchQuery
                  ? 'Không tìm thấy kết quả'
                  : 'Chưa có chuyến chờ xếp hàng'}
              </Text>
              <Text style={styles.emptyText}>
                {searchQuery
                  ? `Không tìm thấy chuyến nào với từ khóa "${searchQuery}"`
                  : isDriver
                    ? 'Hiện tại bạn chưa có chuyến nào được phân công'
                    : 'Chưa có chuyến phù hợp'}
              </Text>
              <Text style={styles.pullToRefreshHint}>Kéo xuống để tải lại</Text>
            </View>
          }
          initialNumToRender={6}
          windowSize={5}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          // Lazy load cho Owner/Admin/Dispatcher, không áp dụng cho tài xế
          onEndReached={() => {
            if (
              !isDriver &&
              (isOwner || isAdmin || isDispatcher) &&
              hasMore &&
              !loading &&
              !loadingMore &&
              !refreshing
            ) {
              fetchVehicles(page + 1, true);
            }
          }}
          onEndReachedThreshold={0.2}
          ListFooterComponent={
            loadingMore ? (
              <View style={{ paddingVertical: 12 }}>
                <ActivityIndicator size="small" color="#D32F2F" />
              </View>
            ) : null
          }
        />
      </View>
       <CustomModal
        visible={confirmModalVisible}
        onClose={() => {
          setConfirmModalVisible(false);
          setSelectedVehicle(null);
        }}
        title="Xác nhận bắt đầu chuyến đi"
        closeOnBackdrop={true}
      >
        <View style={styles.modalContent}>
          <Text style={styles.modalText}>
            Bạn có chắc chắn muốn bắt đầu chuyến đi này?
          </Text>
          
          

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => {
                setConfirmModalVisible(false);
                setSelectedVehicle(null);
              }}
            >
              <Text style={styles.cancelButtonText}>Hủy</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[styles.modalButton, styles.confirmButton]}
              onPress={handleStartLoadingDirect}
            >
              <Text style={styles.confirmButtonText}>Xác nhận</Text>
            </TouchableOpacity>
          </View>
        </View>
      </CustomModal>

      {/* Toast Container */}
      <Toast />
    </View>
  );
};

// ========== FILTER TAB RENDER ==========
const renderFilterTab = (key, label, count) => {
  const isSelectedGlobal = false; // placeholder, real logic inside component
  return (
    <View />
  );
};

// ========== FULL UPDATED STYLES ==========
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
  listContent: {
    padding: 16,
  },
  emptyListContent: {
    flexGrow: 1,
  },
  searchFilterContainer: {
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#212121',
    padding: 0,
  },
  clearButton: {
    padding: 4,
  },
  filterTabsContainer: {
    marginBottom: 4,
  },
  filterTabsContent: {
    paddingRight: 16,
  },
  filterTab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 8,
    borderRadius: 20,
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  filterTabActive: {
    backgroundColor: '#D32F2F',
    borderColor: '#D32F2F',
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
  },
  filterTabTextActive: {
    color: '#fff',
  },
  filterBadge: {
    backgroundColor: '#E0E0E0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 6,
    minWidth: 24,
    alignItems: 'center',
  },
  filterBadgeActive: {
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  filterBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#666',
  },
  filterBadgeTextActive: {
    color: '#fff',
  },

  // ========== VEHICLE CARD STYLES (COMPACT) ==========
  vehicleCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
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
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },

  vehicleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },

  sttContainer: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  },

  sttText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },

  vehicleInfo: {
    flex: 1,
  },

  plateLabel: {
    fontSize: 11,
    color: '#999',
    fontWeight: '500',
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
    gap: 4,
  },

  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },

  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginBottom: 12,
  },

  infoSection: {
    gap: 10,
    marginBottom: 12,
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },

  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },

  infoLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },

  infoValue: {
    fontSize: 13,
    color: '#212121',
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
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
  actionButton: {
    backgroundColor: '#D32F2F',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
  },

  actionText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  // Thêm vào StyleSheet.create (sau style pullToRefreshHint)
  modalContent: {
    paddingVertical: 8,
  },
  
  modalText: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 24,
  },
  
  vehicleInfoModal: {
    backgroundColor: '#F8F8F8',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
  },
  
  infoRowModal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#E8E8E8',
  },
  
  infoLabelModal: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  
  infoValueModal: {
    fontSize: 14,
    color: '#212121',
    fontWeight: '600',
  },
  
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  cancelButton: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  
  confirmButton: {
    backgroundColor: '#D32F2F',
  },
  
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  
  confirmButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  actionButton: {
  backgroundColor: '#D32F2F',
  paddingVertical: 12,
  paddingHorizontal: 16,
  borderRadius: 8,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 6,
  marginTop: 12,
},

// ✅ THÊM MỚI
actionButtonDisabled: {
  backgroundColor: '#E0E0E0',
  opacity: 0.7,
},

actionText: {
  fontSize: 14,
  fontWeight: '700',
  color: '#fff',
},

// ✅ THÊM MỚI
actionTextDisabled: {
  color: '#999',
},
});

export default WaitingVehiclesScreen;
