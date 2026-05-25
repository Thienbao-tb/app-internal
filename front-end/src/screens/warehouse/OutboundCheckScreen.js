import React, { useState, useEffect, useCallback, useMemo, useRoute  } from 'react';
import {
  View,
  Text,
  StatusBar,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Animated,
  LayoutAnimation,
  Platform,
  UIManager,
  TextInput,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../components/CustomHeader';
import { styles } from '../warehouse/InboundCheckScreen';
import { API_URL_WAREHOUSE, ApiUrl } from '../../constant/ApiConfig';

if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental &&
  !(global._IS_FABRIC || global.nativeFabricUIManager)
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function OutboundCheckScreen({ navigation }) {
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
  const unsubscribe = navigation.addListener('focus', () => {
    console.log('✅ OutboundCheck focus - refetch data');
    fetchAllOutboundTickets('reset');
  });

  return unsubscribe;
}, [navigation]);
  useEffect(() => {
    fetchAllOutboundTickets('reset');
  }, []);
  
  const tickets = useMemo(() => 
    activeTab === 'pending' ? pendingTickets : completedTickets,
    [activeTab, pendingTickets, completedTickets]
  );

  const mapData = (json, type) =>
    json?.status && json?.data?.data
      ? json.data.data.map((item) => ({
          id: item.id,
          code: item.code,
          warehouse: item.warehouse?.name || 'Không xác định',
          createdDate: item.created_at,
          exportDate: item.date_out,
          createdBy: item.creator?.name || 'Không xác định',
          statusCode: item.status,
          status: item.status_text || (type === 'pending' ? 'Chờ QC duyệt' : 'Đã duyệt QC'),
          note: item.destination_name || '',
          totalProducts: item.total_product_types,
          totalPallets: item.total_quantity,
          completedDate: item.status == 1 ? item.updated_at : null,
          customerName: item.export_type || '—',
          rawData: item,
        }))
      : [];

  const fetchAllOutboundTickets = async (action = 'load_more', tabToFetch = activeTab) => {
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

      const pendingUrl = `${API_URL_WAREHOUSE}${ApiUrl.PENDINGQCSO}?page=${nextPendingPage}`;
      const completedUrl = `${API_URL_WAREHOUSE}${ApiUrl.APPROVEQCSO}?page=${nextCompletedPage}`;

      if (action === 'reset') {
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

        const pendingData = mapData(pendingRes, 'pending');
        const completedData = mapData(completedRes, 'completed');

        const pendingLastPage = pendingRes?.data?.last_page || 1;
        const completedLastPage = completedRes?.data?.last_page || 1;

        setPendingTickets(pendingData);
        setCompletedTickets(completedData);
        setPendingPage(1);
        setCompletedPage(1);
        setPendingHasMore(1 < pendingLastPage);
        setCompletedHasMore(1 < completedLastPage);
      } else {
        if (tabToFetch === 'pending') {
          const pendingRes = await fetch(pendingUrl).then((r) => {
            if (!r.ok) throw new Error('Lỗi tải dữ liệu chờ xử lý');
            return r.json();
          });

          const pendingData = mapData(pendingRes, 'pending');
          const pendingLastPage = pendingRes?.data?.last_page || 1;

          setPendingTickets((prev) => [...prev, ...pendingData]);
          setPendingPage(nextPendingPage);
          setPendingHasMore(nextPendingPage < pendingLastPage);
        } else {
          const completedRes = await fetch(completedUrl).then((r) => {
            if (!r.ok) throw new Error('Lỗi tải dữ liệu đã duyệt');
            return r.json();
          });

          const completedData = mapData(completedRes, 'completed');
          const completedLastPage = completedRes?.data?.last_page || 1;

          setCompletedTickets((prev) => [...prev, ...completedData]);
          setCompletedPage(nextCompletedPage);
          setCompletedHasMore(nextCompletedPage < completedLastPage);
        }
      }

      setError(null);
    } catch (error) {
      console.error('❌ Error fetching outbound tickets:', error);
      setError(error.message || 'Không thể tải dữ liệu. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  };

  const searchTickets = async (key) => {
    if (!key.trim()) {
      fetchAllOutboundTickets('reset');
      return;
    }

    try {
      setIsSearching(true);
      setLoading(true);
      
      const pendingUrl = `${API_URL_WAREHOUSE}${ApiUrl.PENDINGQCSO}?code=${key}`;
      const completedUrl = `${API_URL_WAREHOUSE}${ApiUrl.APPROVEQCSO}?code=${key}`;

      console.log('🔍 Pending URL:', pendingUrl);
      console.log('🔍 Completed URL:', completedUrl);

      const pendingRes = await fetch(pendingUrl).then((r) => {
        console.log('✅ Pending Response Status:', r.status);
        if (!r.ok) throw new Error('Lỗi tải dữ liệu chờ xử lý');
        return r.json();
      }).then(data => {
        console.log('📦 Pending Data:', JSON.stringify(data, null, 2));
        return data;
      });

      let completedRes = { status: true, data: { data: [], last_page: 1 } };
      
      try {
        completedRes = await fetch(completedUrl).then((r) => {
          console.log('✅ Completed Response Status:', r.status);
          if (!r.ok) throw new Error('Lỗi tải dữ liệu đã duyệt');
          return r.json();
        }).then(data => {
          console.log('📦 Completed Data:', JSON.stringify(data, null, 2));
          return data;
        });
      } catch (error) {
        console.warn('⚠️ Lỗi fetch completed:', error);
      }

      const pendingData = mapData(pendingRes, 'pending');
      const completedData = mapData(completedRes, 'completed');

      console.log('✨ Mapped Pending:', pendingData);
      console.log('✨ Mapped Completed:', completedData);

      setPendingTickets(pendingData);
      setCompletedTickets(completedData);
      setPendingPage(1);
      setCompletedPage(1);
      setPendingHasMore(false);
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

  const clearSearch = () => {
    setSearchKey('');
    setIsSearching(false);
    fetchAllOutboundTickets('reset');
  };

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchAllOutboundTickets('reset');
  }, []);

const onLoadMore = useCallback(() => {
  if (!loadingMore && ((activeTab === 'pending' && pendingHasMore) || (activeTab === 'completed' && completedHasMore))) {
    fetchAllOutboundTickets('load_more', activeTab); // ✅ THÊM activeTab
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
      case '0':
        return {
          bg: '#FFF3E0',
          text: '#F57C00',
          icon: 'pending',
        };
      case '1':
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

  const handleSelectTicket = useCallback((item) => {
    console.log('📦 Navigating to detail with:', item.id, 'Status:', item.statusCode);
    navigation.navigate('OutboundDetail', {
      ticketId: item.id,
      ticket: {
        ...item.rawData,
        statusCode: item.statusCode,
      },
    });
  }, [navigation]);

  const renderTicketItem = useCallback(({ item, index }) => {
    const statusStyle = getStatusColor(item.statusCode);
    const stt = index + 1;

    return (
      <TouchableOpacity
        style={styles.ticketCard}
        onPress={() => handleSelectTicket(item)}
        activeOpacity={0.7}
      >
        <View style={styles.ticketHeader}>
          <View style={styles.sttContainer}>
            <Text style={styles.sttText}>{stt}</Text>
          </View>
          <View style={styles.ticketHeaderContent}>
            <Text style={styles.ticketLabel}>Mã phiếu xuất</Text>
            <Text style={styles.ticketCode}>{item.code}</Text>
          </View>
          <Icon name="chevron-right" size={24} color="#D32F2F" />
        </View>

        <View style={styles.divider} />

        <View style={styles.infoSection}>
          <View style={styles.infoRow}>
            <View style={styles.infoLabelRow}>
              <Icon name="person" size={16} color="#666" />
              <Text style={styles.infoLabel}>Người tạo</Text>
            </View>
            <Text style={styles.infoValue}>{item.createdBy}</Text>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoLabelRow}>
              <Icon name="event-available" size={16} color="#666" />
              <Text style={styles.infoLabel}>Ngày xuất</Text>
            </View>
            <Text style={styles.infoValue}>{item.exportDate}</Text>
          </View>

          <View style={styles.infoRow}>
  <View style={styles.infoLabelRow}>
    <Icon name="warehouse" size={16} color="#666" />
    <Text style={styles.infoLabel}>Kho xuất</Text>
  </View>
  <Text style={[styles.infoValue, { flex: 1, flexWrap: 'wrap' }]}>
    {item.warehouse}
  </Text>
</View>

          <View style={styles.infoRow}>
            <View style={styles.infoLabelRow}>
              <Icon name="event" size={16} color="#666" />
              <Text style={styles.infoLabel}>Ngày tạo phiếu</Text>
            </View>
            <Text style={styles.infoValue}>{item.createdDate}</Text>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoLabelRow}>
              <Icon name={statusStyle.icon} size={16} color="#666" />
              <Text style={styles.infoLabel}>Trạng thái</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
              <Text style={[styles.statusText, { color: statusStyle.text }]}>
                {item.status}
              </Text>
            </View>
          </View>

          {item.note ? (
            <View style={styles.infoRow}>
              <View style={styles.infoLabelRow}>
                <Icon name="notes" size={16} color="#666" />
                <Text style={styles.infoLabel}>Ghi chú</Text>
              </View>
              <Text style={styles.noteValue} numberOfLines={2}>{item.note}</Text>
            </View>
          ) : null}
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
          Đã duyệt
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
          ? 'Hiện tại không có phiếu xuất kho nào cần kiểm tra'
          : 'Chưa có phiếu xuất kho nào được duyệt QC'}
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
        onPress={() => fetchAllOutboundTickets('reset')}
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
  const handleBackPress = () => {
  // Thay vì goBack(), navigate về Warehouse tab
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
  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
  title="Kiểm phiếu xuất kho"
  subtitle={`${tickets.length} phiếu ${activeTab === 'pending' ? 'chờ xử lý' : 'đã duyệt'}`}
  showBack={true}
  onBack={handleBackPress}  // ✅ SỬA: Dùng handler mới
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
        title="Kiểm phiếu xuất kho"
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