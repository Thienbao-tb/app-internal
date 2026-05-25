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
  LayoutAnimation,
  Platform,
  UIManager,
  TextInput,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../components/CustomHeader';
import { DrawerContext } from '../../components/CustomDrawer'; // ✅ Import DrawerContext
import { API_KM } from '../../constant/ApiConfig';

// Enable LayoutAnimation for Android
if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental &&
  !(global._IS_FABRIC || global.nativeFabricUIManager)
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function PromotionScreen({ navigation }) {
  const { toggleDrawer } = React.useContext(DrawerContext); // ✅ Lấy toggleDrawer từ context
  
  // const [activeTab, setActiveTab] = useState('active');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const [activePromotions, setActivePromotions] = useState([]);
  const [inactivePromotions, setInactivePromotions] = useState([]);

  // Pagination
  const [activePage, setActivePage] = useState(1);
  const [inactivePage, setInactivePage] = useState(1);
  const [activeHasMore, setActiveHasMore] = useState(true);
  const [inactiveHasMore, setInactiveHasMore] = useState(true);

  const [error, setError] = useState(null);
  const [searchKey, setSearchKey] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    fetchAllPromotions('reset');
  }, []);

  // const promotions = useMemo(
  //   () => (activeTab === 'active' ? activePromotions : inactivePromotions),
  //   [activeTab, activePromotions, inactivePromotions]
  // );
  const promotions = [...activePromotions, ...inactivePromotions];


  // Thêm BASE_URL
  


  const fetchAllPromotions = async (action = 'load_more') => {
    try {
      let nextActivePage = activePage;

      if (action === 'reset') {
        nextActivePage = 1;
        setLoading(true);
      } else {
        setLoadingMore(true);
        nextActivePage = activePage + 1;
      }

      // GỌI API THẬT
      const response = await fetch(
        `${API_KM}/promotions?page=${nextActivePage}&per_page=10`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      const result = await response.json();

      if (result.success && result.data) {
        // ✅ MAP dữ liệu từ API để đảm bảo có structure đúng
        const newPromos = result.data.map(promo => ({
          id: promo.id,
          name: promo.name,
          code: promo.code,
          type: promo.type || { label: 'N/A' },
          status: promo.status || { label: 'Không hoạt động' },
          date_range: promo.date_range || {
            start: 'N/A',
            end: 'N/A'
          },
          // ✅ Lấy thêm details (items và levels) từ API
          details: {
            items: promo.items || promo.details?.items || [],
            levels: promo.levels || promo.details?.levels || []
          },
          // Các field khác nếu cần
          ...promo
        }));

        if (action === 'reset') {
          // Reset: set data mới
          setActivePromotions(newPromos);
          setActivePage(1);
        } else {
          // Load more: THÊM data mới vào cuối data cũ
          setActivePromotions(prevPromos => [...prevPromos, ...newPromos]);
          setActivePage(nextActivePage);
        }

        // Kiểm tra còn page nữa không
        const hasMore = result.pagination.page < result.pagination.total_pages;
        setActiveHasMore(hasMore);
      }

      setError(null);
    } catch (error) {
      console.error('❌ Error fetching promotions:', error);
      setError(error.message || 'Không thể tải dữ liệu. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  const searchPromotions = async (key) => {
    if (!key.trim()) {
      fetchAllPromotions('reset');
      return;
    }

    try {
      setIsSearching(true);
      setLoading(true);

      // GỌI API TÌM KIẾM
      const response = await fetch(
        `${API_KM}/promotions?page=1&per_page=10&search=${encodeURIComponent(key)}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      const result = await response.json();

      if (result.success && result.data) {
        setActivePromotions(result.data);
        setActivePage(1);
        const hasMore = result.pagination.page < result.pagination.total_pages;
        setActiveHasMore(hasMore);
      }

      setError(null);
    } catch (error) {
      console.error('❌ Error searching promotions:', error);
      setError(error.message || 'Lỗi tìm kiếm. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setIsSearching(false);
    }
  };

  const clearSearch = () => {
    setSearchKey('');
    setIsSearching(false);
    fetchAllPromotions('reset');
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchAllPromotions('reset');
  }, []);

  const onLoadMore = useCallback(() => {
    if (!loadingMore && activeHasMore) {
      fetchAllPromotions('load_more');
    }
  }, [loadingMore, activeHasMore]);



  const renderSearchBar = () => (
    <View style={styles.searchContainer}>
      <View style={styles.searchInputWrapper}>
        <Icon name="search" size={20} color="#999" />
        <TextInput
          style={styles.searchInput}
          placeholder="Tìm theo tên hoặc mã khuyến mãi..."
          placeholderTextColor="#BBB"
          value={searchKey}
          onChangeText={(text) => setSearchKey(text)}
          onSubmitEditing={() => searchPromotions(searchKey)}
        />
        {searchKey ? (
          <TouchableOpacity onPress={clearSearch}>
            <Icon name="close" size={20} color="#999" />
          </TouchableOpacity>
        ) : null}
      </View>
      <TouchableOpacity
        style={styles.searchButton}
        onPress={() => searchPromotions(searchKey)}
        activeOpacity={0.7}
      >
        <Icon name="arrow-forward" size={20} color="#fff" />
      </TouchableOpacity>
    </View>
  );
const getStatusColor = useCallback((statusValue) => {
  // ✅ Check theo value: 1 = Đang áp dụng, 0 = Ngừng áp dụng
  if (statusValue === 1) {
    return {
      bg: '#E8F5E9',
      text: '#2E7D32',
      icon: 'check-circle',
      displayText: 'Đang áp dụng',
    };
  }
  // ❌ "Ngừng áp dụng" - màu đỏ
  return {
    bg: '#FFEBEE',
    text: '#C62828',
    icon: 'cancel',
    displayText: 'Ngừng áp dụng',
  };
}, []);

  const handleSelectPromotion = useCallback((promotion) => {
    // Navigate to promotion detail screen
    navigation.navigate('PromotionDetail', { promotion });
  }, [navigation]);
  const renderDetailRow = (icon, label, value) => (
    <View style={styles.infoRow}>
      <View style={styles.infoLabelRow}>
        <Icon name={icon} size={16} color="#666" />
        <Text style={styles.infoLabel}>{label}</Text>
      </View>
      <Text style={styles.infoValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
  const renderPromotionItem = useCallback(
  ({ item, index }) => {
    // MAP DATA TỪ API
    const statusStyle = getStatusColor(item.status.value); // ✅ Truyền value thay vì label
    const stt = index + 1;

    return (
      <TouchableOpacity
        style={styles.promotionCard}
        onPress={() => handleSelectPromotion(item)}
        activeOpacity={0.7}
      >
        {/* Header */}
        <View style={styles.cardHeader}>
          <View style={styles.sttContainer}>
            <Text style={styles.sttText}>{stt}</Text>
          </View>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle} numberOfLines={2}>
              {item.name}
            </Text>
          </View>
          <Icon name="chevron-right" size={24} color="#D32F2F" />
        </View>

        <View style={styles.divider} />

        {/* Content */}
        <View style={styles.infoSection}>
          {renderDetailRow('qr-code-2', 'Mã CTK', item.code)}
          {renderDetailRow('category', 'Loại', item.type.label)}
          {renderDetailRow('event', 'Bắt đầu', item.date_range.start)}
          {renderDetailRow('event-busy', 'Kết thúc', item.date_range.end)}

          {/* ✅ Hiển thị trạng thái */}
          <View style={styles.infoRow}>
            <View style={styles.infoLabelRow}>
              <Icon name="info-outline" size={16} color="#666" />
              <Text style={styles.infoLabel}>Trạng thái</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
              <Text style={[styles.statusText, { color: statusStyle.text }]}>
                {statusStyle.displayText}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  },
  [getStatusColor, handleSelectPromotion] // ✅ Thêm getStatusColor vào dependencies
);


  const renderEmptyState = () => (
    <>
      Không có khuyến mãi đang áp dụng
      ...
      Hiện tại không có chương trình khuyến mãi nào đang hoạt động
    </>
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
        onPress={() => fetchAllPromotions('reset')}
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

  if (loading && !refreshing) {
  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader 
        title="Danh sách khuyến mãi"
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

  return (
  <View style={styles.container}>
    <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

    <CustomHeader 
      title="Danh sách khuyến mãi"
      showBack={true}
      onBack={() => navigation.goBack()}
    />

      {/* Search */}
      {renderSearchBar()}

      {/* Tabs */}

      {/* Content */}
      <View style={styles.content}>
        {error ? (
          renderErrorState()
        ) : promotions.length === 0 ? (
          renderEmptyState()
        ) : (
          <FlatList
            data={promotions}
            renderItem={renderPromotionItem}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            onEndReached={onLoadMore}
            onEndReachedThreshold={0.5}
            ListFooterComponent={renderFooter}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={['#D32F2F']}
                tintColor="#D32F2F"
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
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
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
  promotionCard: {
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
  cardHeader: {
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
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 14,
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
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
});