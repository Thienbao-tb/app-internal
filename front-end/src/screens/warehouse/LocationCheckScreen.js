import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Animated,
  LayoutAnimation,
  Platform,
  UIManager,
  TextInput
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../components/CustomHeader';
import { API_URL_WAREHOUSE, ApiUrl } from '../../constant/ApiConfig';

// Enable LayoutAnimation for Android
if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental &&
  !(global._IS_FABRIC || global.nativeFabricUIManager)
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function LocationCheckScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [pendingTickets, setPendingTickets] = useState([]);
  const [completedTickets, setCompletedTickets] = useState([]);

  // Pagination states
  const [pendingPage, setPendingPage] = useState(1);
  const [completedPage, setCompletedPage] = useState(1);
  const [pendingHasMore, setPendingHasMore] = useState(true);
  const [completedHasMore, setCompletedHasMore] = useState(true);

  const [error, setError] = useState(null);
  const [searchKey, setSearchKey] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const tabAnimation = useState(new Animated.Value(0))[0];



  useEffect(() => {
    fetchAllTickets('reset');
  }, []);

  const tickets = useMemo(() =>
    activeTab === 'pending' ? pendingTickets : completedTickets,
    [activeTab, pendingTickets, completedTickets]
  );

 const mapApiData = (apiItem) => {
  return {
    id: apiItem.id,
    code: apiItem.code,
    warehouse: apiItem.warehouse_id,
    productName: apiItem.product?.name || 'N/A',
    floor: apiItem.product?.batch || 'N/A',
    palletFrom: apiItem.pallet_out?.location || 'N/A',
    palletTo: apiItem.pallet_in?.location || 'N/A',
    quantity: parseInt(apiItem.quantity) || 0,
    unit: 'Lọ',
    status: apiItem.status_text || 'Không xác định',
    statusCode: String(apiItem.status),
    createdBy: apiItem.user?.name || 'N/A',
    importDate: apiItem.created_at?.split(' ')[0] || 'N/A',
    createdDate: apiItem.created_at?.split(' ')[0] || 'N/A',
    note: ''
  };
};

const fetchAllTickets = async (action = 'load_more', tabToFetch = activeTab) => {
  try {
    let nextPendingPage = pendingPage;
    let nextCompletedPage = completedPage;

    if (action === 'reset') {
      nextPendingPage = 1;
      nextCompletedPage = 1;
      setLoading(true);
    } else {
      if (tabToFetch === 'pending') {
        nextPendingPage = pendingPage + 1;
      } else {
        nextCompletedPage = completedPage + 1;
      }
      setLoadingMore(true);
    }

    const pendingUrl = `${API_URL_WAREHOUSE}${ApiUrl.PENDINGLC}?page=${nextPendingPage}`;
    const completedUrl = `${API_URL_WAREHOUSE}${ApiUrl.APPROVELC}?page=${nextCompletedPage}`;

    let pendingData = [];
    let completedData = [];
    let pendingResponseData = null;
    let completedResponseData = null;

    // ✅ SỬA: Khi reset, fetch CẢ 2 TAB
    if (action === 'reset') {
      // Fetch cả 2 song song
      const [pendingRes, completedRes] = await Promise.all([
        fetch(pendingUrl).then(r => r.json()),
        fetch(completedUrl).then(r => r.json())
      ]);

      pendingResponseData = pendingRes;
      completedResponseData = completedRes;

      if (pendingResponseData.success && Array.isArray(pendingResponseData.data)) {
        pendingData = pendingResponseData.data.map(mapApiData);
      }

      if (completedResponseData.success && Array.isArray(completedResponseData.data)) {
        completedData = completedResponseData.data.map(mapApiData);
      }

      setPendingTickets(pendingData);
      setCompletedTickets(completedData);
      setPendingPage(1);
      setCompletedPage(1);

      const pendingLastPage = pendingResponseData?.pagination?.last_page || 1;
      const completedLastPage = completedResponseData?.pagination?.last_page || 1;
      
      setPendingHasMore(1 < pendingLastPage);
      setCompletedHasMore(1 < completedLastPage);

    } else {
      // Load more: chỉ fetch tab hiện tại
      if (tabToFetch === 'pending') {
        const response = await fetch(pendingUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        pendingResponseData = await response.json();
        
        if (pendingResponseData.success && Array.isArray(pendingResponseData.data)) {
          pendingData = pendingResponseData.data.map(mapApiData);
        }

        setPendingTickets(prev => [...prev, ...pendingData]);
        setPendingPage(nextPendingPage);
        
        const lastPage = pendingResponseData?.pagination?.last_page || 1;
        setPendingHasMore(nextPendingPage < lastPage);

      } else {
        const response = await fetch(completedUrl);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        completedResponseData = await response.json();
        
        if (completedResponseData.success && Array.isArray(completedResponseData.data)) {
          completedData = completedResponseData.data.map(mapApiData);
        }

        setCompletedTickets(prev => [...prev, ...completedData]);
        setCompletedPage(nextCompletedPage);
        
        const lastPage = completedResponseData?.pagination?.last_page || 1;
        setCompletedHasMore(nextCompletedPage < lastPage);
      }
    }

    setError(null);
  } catch (error) {
    console.error('❌ Error fetching tickets:', error);
    setError(error.message || 'Không thể tải dữ liệu. Vui lòng thử lại.');
  } finally {
    setLoading(false);
    setRefreshing(false);
    setLoadingMore(false);
  }
};
  const searchTickets = async (key) => {
    if (!key.trim()) {
      fetchAllTickets('reset');
      return;
    }

    try {
      setIsSearching(true);
      setLoading(true);

      // Tìm kiếm cả 2 tab
      const pendingUrl = `${API_URL_WAREHOUSE}${ApiUrl.PENDINGLC}?code=${key}`;
      const completedUrl = `${API_URL_WAREHOUSE}${ApiUrl.APPROVELC}?code=${key}`;

      const pendingRes = await fetch(pendingUrl).then((r) => {
        if (!r.ok) throw new Error('Lỗi tải dữ liệu chờ xử lý');
        return r.json();
      });

      let completedRes = { status: true, data: { data: [], last_page: 1 } };

      try {
        completedRes = await fetch(completedUrl).then((r) => {
          if (!r.ok) throw new Error('Lỗi tải dữ liệu đã duyệt');
          return r.json();
        });
      } catch (error) {
        console.warn('⚠️ Lỗi fetch completed:', error);
      }

     const pendingData = Array.isArray(pendingRes.data) 
  ? pendingRes.data.map(mapApiData) 
  : [];
const completedData = Array.isArray(completedRes.data) 
  ? completedRes.data.map(mapApiData) 
  : [];
      setPendingTickets(pendingData);
      setCompletedTickets(completedData);
      setPendingPage(1);
      setCompletedPage(1);
      setPendingHasMore(false); // Khi search không có pagination
      setCompletedHasMore(false);

      setError(null);
    } catch (error) {
      console.error('❌ Error searching tickets:', error);
      setError(error.message || 'Lỗi tìm kiếm. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setIsSearching(false);
    }
  };

  // ===== 3. THÊM FUNCTION CLEAR TÌM KIẾM
  const clearSearch = () => {
    setSearchKey('');
    setIsSearching(false);
    fetchAllTickets('reset');
  };
  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchAllTickets('reset');
  }, []);

  const onLoadMore = useCallback(() => {
    if (!loadingMore && ((activeTab === 'pending' && pendingHasMore) || (activeTab === 'completed' && completedHasMore))) {
      fetchAllTickets('load_more');
    }
  }, [loadingMore, pendingHasMore, completedHasMore, activeTab]);

  const handleTabChange = useCallback((tab) => {
    if (tab === activeTab) return;

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveTab(tab);

    Animated.spring(tabAnimation, {
      toValue: tab === 'pending' ? 0 : 1,
      useNativeDriver: true,
      tension: 65,
      friction: 10,
    }).start();
  }, [activeTab, tabAnimation]);
  const renderSearchBar = () => (
    <View style={styles.searchContainer}>
      <View style={styles.searchInputWrapper}>
        <Icon name="search" size={20} color="#999" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm theo mã phiếu..."
          placeholderTextColor="#BBB"
          value={searchKey}
          onChangeText={(text) => setSearchKey(text)}
          onSubmitEditing={() => searchTickets(searchKey)}
        />
        {searchKey ? (
          <TouchableOpacity onPress={clearSearch}>
            <Icon name="close" size={20} color="#999" />
          </TouchableOpacity>
        ) : null}
      </View>
      <TouchableOpacity
        style={styles.searchButton}
        onPress={() => searchTickets(searchKey)}
        activeOpacity={0.7}
      >
        <Icon name="arrow-forward" size={20} color="#fff" />
      </TouchableOpacity>
    </View>
  );
  const getStatusColor = useCallback((statusCode) => {
    switch (String(statusCode)) {
      case '2':
        return {
          bg: '#FFF3E0',
          text: '#F57C00',
          icon: 'pending',
        };
      case '3':
        return {
          bg: '#E3F2FD',
          text: '#1976D2',
          icon: 'qr-code-2',
        };
      case '5':
        return {
          bg: '#E8F5E9',
          text: '#2E7D32',
          icon: 'check-circle',
        };
      default:
        return {
          bg: '#F5F5F5',
          text: '#757575',
          icon: 'info',
        };
    }
  }, []);

  const handleSelectTicket = useCallback((ticket) => {
    navigation.navigate('LocationDetail', {
      ticket: ticket
    });
  }, [navigation]);
  const handleBackPress = () => {
    // Reset stack về Warehouse tab (Kho hàng)
    navigation.reset({
      index: 0,
      routes: [
        {
          name: 'MainTabs',
          params: { screen: 'Warehouse' },
        },
      ],
    });
  };
  const renderTicketItem = useCallback(({ item, index }) => {
    const statusStyle = getStatusColor(item.statusCode);
    const stt = index + 1;

    return (
      <TouchableOpacity
        style={styles.ticketCard}
        onPress={() => handleSelectTicket(item)}
        activeOpacity={0.7}
      >
        {/* Header với STT và Mã phiếu */}
        <View style={styles.ticketHeader}>
          <View style={styles.sttContainer}>
            <Text style={styles.sttText}>{stt}</Text>
          </View>
          <View style={styles.ticketHeaderContent}>
            <Text style={styles.ticketLabel}>Mã phiếu</Text>
            <Text style={styles.ticketCode}>{item.code}</Text>
          </View>
          <Icon name="chevron-right" size={24} color="#D32F2F" />
        </View>

        <View style={styles.divider} />

        {/* Thông tin chi tiết */}
        <View style={styles.infoSection}>
          {/* Tên sản phẩm */}
<View style={styles.infoRow}>
  <View style={styles.infoLabelRow}>
    <Icon name="shopping-cart" size={16} color="#666" />
    <Text style={styles.infoLabel}>Tên sản phẩm</Text>
  </View>
  <Text style={styles.infoValue}>{item.productName}</Text>
</View>

{/* Lô */}
<View style={styles.infoRow}>
  <View style={styles.infoLabelRow}>
    <Icon name="inventory" size={16} color="#666" />
    <Text style={styles.infoLabel}>Lô</Text>
  </View>
  <Text style={styles.infoValue}>{item.floor}</Text>
</View>

{/* Pallet chuyển đi */}
<View style={styles.infoRow}>
  <View style={styles.infoLabelRow}>
    <Icon name="call-received" size={16} color="#666" />
    <Text style={styles.infoLabel}>Pallet chuyển đi</Text>
  </View>
  <Text style={styles.infoValue}>{item.palletFrom}</Text>
</View>

{/* Pallet chuyển đến */}
<View style={styles.infoRow}>
  <View style={styles.infoLabelRow}>
    <Icon name="call-made" size={16} color="#666" />
    <Text style={styles.infoLabel}>Pallet chuyển đến</Text>
  </View>
  <Text style={styles.infoValue}>{item.palletTo}</Text>
</View>

{/* Số lượng */}
<View style={styles.infoRow}>
  <View style={styles.infoLabelRow}>
    <Icon name="numbers" size={16} color="#666" />
    <Text style={styles.infoLabel}>Số lượng</Text>
  </View>
  <Text style={styles.infoValue}>{item.quantity} {item.unit}</Text>
</View>
        </View>
      </TouchableOpacity>
    );
  }, [getStatusColor, handleSelectTicket]);

  const renderTabs = () => (
    <View style={styles.tabContainer}>
      <TouchableOpacity
        style={[styles.tab, activeTab === 'pending' && styles.activeTab]}
        onPress={() => handleTabChange('pending')}
        activeOpacity={0.7}
      >
        <Icon
          name="pending-actions"
          size={20}
          color={activeTab === 'pending' ? '#D32F2F' : '#999'}
        />
        <Text style={[styles.tabText, activeTab === 'pending' && styles.activeTabText]}>
          Chờ xử lý
        </Text>
        {pendingTickets.length > 0 && (
          <View style={[styles.badge, activeTab === 'pending' && styles.activeBadge]}>
            <Text style={[styles.badgeText, activeTab === 'pending' && styles.activeBadgeText]}>
              {pendingTickets.length}
            </Text>
          </View>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.tab, activeTab === 'completed' && styles.activeTab]}
        onPress={() => handleTabChange('completed')}
        activeOpacity={0.7}
      >
        <Icon
          name="check-circle"
          size={20}
          color={activeTab === 'completed' ? '#D32F2F' : '#999'}
        />
        <Text style={[styles.tabText, activeTab === 'completed' && styles.activeTabText]}>
          Đã hoàn thành
        </Text>
        {completedTickets.length > 0 && (
          <View style={[styles.badge, activeTab === 'completed' && styles.activeBadge]}>
            <Text style={[styles.badgeText, activeTab === 'completed' && styles.activeBadgeText]}>
              {completedTickets.length}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <View style={styles.emptyIconWrapper}>
        <Icon
          name={activeTab === 'pending' ? 'inbox' : 'done-all'}
          size={64}
          color="#D32F2F"
        />
      </View>
      <Text style={styles.emptyTitle}>
        {activeTab === 'pending' ? 'Không có phiếu chờ xử lý' : 'Chưa có phiếu đã duyệt'}
      </Text>
      <Text style={styles.emptyText}>
        {activeTab === 'pending'
          ? 'Hiện tại không có phiếu đổi vị trí nào cần kiểm tra'
          : 'Chưa có phiếu nhập kho nào được duyệt QC'}
      </Text>
      <TouchableOpacity
        style={styles.emptyButton}
        onPress={onRefresh}
        activeOpacity={0.7}
      >
        <Icon name="refresh" size={20} color="#D32F2F" />
        <Text style={styles.emptyButtonText}>Làm mới</Text>
      </TouchableOpacity>
    </View>
  );

  const renderErrorState = () => (
    <View style={styles.errorContainer}>
      <View style={styles.errorIconWrapper}>
        <Icon name="error-outline" size={64} color="#D32F2F" />
      </View>
      <Text style={styles.errorTitle}>Không thể tải dữ liệu</Text>
      <Text style={styles.errorText}>{error}</Text>
      <TouchableOpacity
        style={styles.retryButton}
        onPress={() => fetchAllTickets('reset')}
        activeOpacity={0.7}
      >
        <Icon name="refresh" size={20} color="#fff" />
        <Text style={styles.retryButtonText}>Thử lại</Text>
      </TouchableOpacity>
    </View>
  );

  const renderFooter = () => {
    if (!loadingMore) return null;
    return (
      <View style={{ paddingVertical: 20, alignItems: 'center' }}>
        <ActivityIndicator size="small" color="#D32F2F" />
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Kiểm phiếu đổi vị trí"
          subtitle={`${tickets.length} phiếu ${activeTab === 'pending' ? 'chờ xử lý' : 'đã duyệt'}`}
          showBack={true}
          onBack={handleBackPress}  // ✅ SỬA: Dùng handler mới thay vì navigation.navigate()
          rightIcon="refresh"
          onRightPress={onRefresh}
        />

        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader
        title="Kiểm phiếu đổi vị trí"
        subtitle={`${tickets.length} phiếu ${activeTab === 'pending' ? 'chờ xử lý' : 'đã duyệt'}`}
        showBack={true}
        onBack={() => navigation.navigate('MainTabs', { screen: 'Warehouse' })}
        rightIcon="refresh"
        onRightPress={onRefresh}
      />
      {renderSearchBar()}
      {renderTabs()}

      <View style={styles.content}>
        {error ? (
          renderErrorState()
        ) : tickets.length === 0 ? (
          renderEmptyState()
        ) : (
          <FlatList
            data={tickets}
            renderItem={renderTicketItem}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            initialNumToRender={10}
            maxToRenderPerBatch={10}
            windowSize={10}
            removeClippedSubviews={true}
            onEndReached={onLoadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={renderFooter}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#D32F2F']}
                tintColor="#D32F2F"
                title="Kéo để làm mới"
                titleColor="#999"
              />
            }
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#F5F5F5',
    gap: 8,
  },
  activeTab: {
    backgroundColor: '#FFEBEE',
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#999',
  },
  activeTabText: {
    color: '#D32F2F',
    fontWeight: '700',
  },
  badge: {
    backgroundColor: '#E0E0E0',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    minWidth: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeBadge: {
    backgroundColor: '#D32F2F',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: 'bold',
    color: '#666',
  },
  activeBadgeText: {
    color: '#fff',
  },
  listContent: {
    padding: 16,
    paddingBottom: 24,
  },
  ticketCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  ticketHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sttContainer: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sttText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
  },
  ticketHeaderContent: {
    flex: 1,
  },
  ticketLabel: {
    fontSize: 11,
    color: '#999',
    fontWeight: '500',
    marginBottom: 2,
  },
  ticketCode: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#212121',
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginBottom: 12,
  },
  infoSection: {
    gap: 10,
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
  noteValue: {
    fontSize: 13,
    color: '#212121',
    fontWeight: '500',
    textAlign: 'right',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIconWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  emptyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#FFEBEE',
    borderRadius: 12,
    gap: 8,
  },
  emptyButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D32F2F',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  errorIconWrapper: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 24,
    backgroundColor: '#D32F2F',
    borderRadius: 12,
    gap: 8,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  searchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#fff',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  searchInputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    backgroundColor: '#F5F5F5',
    borderRadius: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#212121',
    paddingVertical: 10,
  },
  searchButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: '#D32F2F',
    justifyContent: 'center',
    alignItems: 'center',
  }
});

export { styles };