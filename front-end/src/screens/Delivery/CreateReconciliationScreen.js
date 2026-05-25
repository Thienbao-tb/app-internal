import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  StatusBar,
  TextInput,
  TouchableOpacity,
  FlatList,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import CustomHeader from '../../components/CustomHeader';
import CustomModal from '../../components/CustomModal';

const { width } = Dimensions.get('window');

// MOCK DATA - Danh sách chuyến đi
const MOCK_TRIPS = [
  {
    id: 1,
    trip_code: 'TRIP001',
    driver_name: 'Nguyễn Văn A',
    vehicle_number: '29A-12345',
    date: '2024-01-15',
    status: 'completed',
    has_reconciliation: false,
  },
  {
    id: 2,
    trip_code: 'TRIP002',
    driver_name: 'Trần Văn B',
    vehicle_number: '30B-67890',
    date: '2024-01-16',
    status: 'completed',
    has_reconciliation: false,
  },
  {
    id: 3,
    trip_code: 'TRIP003',
    driver_name: 'Lê Thị C',
    vehicle_number: '51C-11111',
    date: '2024-01-17',
    status: 'completed',
    has_reconciliation: true,
  },
  {
    id: 4,
    trip_code: 'TRIP004',
    driver_name: 'Phạm Văn D',
    vehicle_number: '92D-22222',
    date: '2024-01-18',
    status: 'completed',
    has_reconciliation: false,
  },
  {
    id: 5,
    trip_code: 'TRIP005',
    driver_name: 'Hoàng Văn E',
    vehicle_number: '43E-33333',
    date: '2024-01-19',
    status: 'completed',
    has_reconciliation: false,
  },
  {
    id: 6,
    trip_code: 'TRIP006',
    driver_name: 'Vũ Văn F',
    vehicle_number: '61F-44444',
    date: '2024-01-20',
    status: 'completed',
    has_reconciliation: true,
  },
];

const ReconciliationListScreen = ({ navigation }) => {
  const [searchKey, setSearchKey] = useState('');
  const [trips, setTrips] = useState(MOCK_TRIPS);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [creatingTripId, setCreatingTripId] = useState(null);
  const [selectedTab, setSelectedTab] = useState('pending'); // 'pending' | 'created'

  // Filter trips based on search and tab
  const filteredTrips = trips.filter(trip => {
    const matchesSearch =
      trip.trip_code.toLowerCase().includes(searchKey.toLowerCase()) ||
      trip.driver_name.toLowerCase().includes(searchKey.toLowerCase()) ||
      trip.vehicle_number.toLowerCase().includes(searchKey.toLowerCase());

    const matchesTab =
      selectedTab === 'pending'
        ? !trip.has_reconciliation
        : trip.has_reconciliation;

    return matchesSearch && matchesTab;
  });

  // Get counts for tabs
  const pendingCount = trips.filter(t => !t.has_reconciliation).length;
  const createdCount = trips.filter(t => t.has_reconciliation).length;

  const handleCreateReconciliation = useCallback((trip) => {
    setSelectedTrip(trip);
    setShowCreateModal(true);
  }, []);

const confirmCreateReconciliation = useCallback(() => {
  setShowCreateModal(false);
  setCreatingTripId(selectedTrip.id);

  setTimeout(() => {
    console.log('Navigating to CreateDetailReconciliationScreen...');
    console.log('Trip ID:', selectedTrip.id);
    console.log('Trip Data:', selectedTrip);
    
    try {
      navigation.navigate('CreateDetailReconciliationScreen', { 
        tripId: selectedTrip.id,
        tripData: selectedTrip
      });
      console.log('Navigation successful!');
    } catch (error) {
      console.error('Navigation error:', error);
    }
    
    setTrips(prevTrips =>
      prevTrips.map(trip =>
        trip.id === selectedTrip.id
          ? { ...trip, has_reconciliation: true }
          : trip
      )
    );
    setCreatingTripId(null);
  }, 1500);
}, [selectedTrip, navigation]);
  const renderTripItem = useCallback(({ item }) => {
    const isCreating = creatingTripId === item.id;

    return (
      <View style={styles.tripCard}>
        {/* Header */}
        <View style={styles.tripHeader}>
          <View style={styles.tripHeaderLeft}>
            <Icon name="car-sport" size={20} color="#D32F2F" />
            <Text style={styles.tripCode}>{item.trip_code}</Text>
          </View>
          {item.has_reconciliation && (
            <View style={styles.reconciliationBadge}>
              <Icon name="checkmark-circle" size={14} color="#4CAF50" />
              <Text style={styles.reconciliationBadgeText}>Đã đối soát</Text>
            </View>
          )}
        </View>

        {/* Info */}
        <View style={styles.tripInfo}>
          <View style={styles.infoRow}>
            <Icon name="person-outline" size={16} color="#6B7280" />
            <Text style={styles.infoLabel}>Tài xế:</Text>
            <Text style={styles.infoValue}>{item.driver_name}</Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="list-outline" size={16} color="#6B7280" />
            <Text style={styles.infoLabel}>Biển số:</Text>
            <Text style={styles.infoValue}>{item.vehicle_number}</Text>
          </View>

          <View style={styles.infoRow}>
            <Icon name="calendar-outline" size={16} color="#6B7280" />
            <Text style={styles.infoLabel}>Ngày:</Text>
            <Text style={styles.infoValue}>{item.date}</Text>
          </View>
        </View>

        {/* Action Button */}
        <TouchableOpacity
          style={[
            styles.createButton,
            item.has_reconciliation && styles.createButtonDisabled,
          ]}
          onPress={() => handleCreateReconciliation(item)}
          disabled={item.has_reconciliation || isCreating}
        >
          {isCreating ? (
            <>
              <ActivityIndicator size="small" color="#FFFFFF" />
              <Text style={styles.createButtonText}>Đang tạo...</Text>
            </>
          ) : item.has_reconciliation ? (
            <>
              <Icon name="checkmark-done" size={18} color="#FFFFFF" />
              <Text style={styles.createButtonText}>Đã tạo phiếu</Text>
            </>
          ) : (
            <>
              <Icon name="document-text-outline" size={18} color="#FFFFFF" />
              <Text style={styles.createButtonText}>Tạo phiếu đối soát</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  }, [creatingTripId, handleCreateReconciliation]);

  const renderTabButton = (tabKey, label, count) => {
    const isActive = selectedTab === tabKey;
    return (
      <TouchableOpacity
        key={tabKey}
        style={[styles.filterTab, isActive && styles.filterTabActive]}
        onPress={() => setSelectedTab(tabKey)}
      >
        <Text style={[styles.filterTabText, isActive && styles.filterTabTextActive]}>
          {label}
        </Text>
        <View style={[styles.filterBadge, isActive && styles.filterBadgeActive]}>
          <Text style={[styles.filterBadgeText, isActive && styles.filterBadgeTextActive]}>
            {count}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

      <CustomHeader
        title="Phiếu đối soát"
        subtitle={`${filteredTrips.length} chuyến đi`}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <View style={styles.container}>
        {/* Search & Filter Section */}
        <View style={styles.searchFilterContainer}>
          {/* Search Bar */}
          <View style={styles.searchContainer}>
            <Icon name="search" size={20} color="#999" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Tìm kiếm mã chuyến, tài xế, biển số..."
              placeholderTextColor="#999"
              value={searchKey}
              onChangeText={setSearchKey}
            />
            {searchKey.length > 0 && (
              <TouchableOpacity onPress={() => setSearchKey('')}>
                <Icon name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>

          {/* Filter Tabs */}
          <View style={styles.filterTabsContainer}>
            {renderTabButton('pending', 'Chưa tạo phiếu', pendingCount)}
            {renderTabButton('created', 'Đã tạo phiếu', createdCount)}
          </View>
        </View>

        {/* Trip List */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#D32F2F" />
            <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
          </View>
        ) : filteredTrips.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Icon name="file-tray-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>Không có chuyến đi</Text>
            <Text style={styles.emptyText}>
              {searchKey
                ? 'Không tìm thấy chuyến đi phù hợp'
                : selectedTab === 'pending'
                  ? 'Tất cả chuyến đã được tạo phiếu đối soát'
                  : 'Chưa có chuyến đi nào được tạo phiếu'}
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredTrips}
            renderItem={renderTripItem}
            keyExtractor={item => item.id.toString()}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>

      {/* Modal Xác nhận tạo phiếu */}
      <CustomModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Xác nhận tạo phiếu"
        containerStyle={{
          width: width * 0.85,
          borderRadius: 16,
        }}
      >
        <View style={styles.confirmModalContent}>
          <Icon name="document-text" size={48} color="#D32F2F" />
          <Text style={styles.confirmModalText}>
            Bạn có chắc muốn tạo phiếu đối soát cho chuyến đi{'\n'}
            <Text style={styles.confirmModalHighlight}>{selectedTrip?.trip_code}</Text>?
          </Text>

          {selectedTrip && (
            <View style={styles.modalTripInfo}>
              <Text style={styles.modalTripInfoText}>
                Tài xế: {selectedTrip.driver_name}
              </Text>
              <Text style={styles.modalTripInfoText}>
                Biển số: {selectedTrip.vehicle_number}
              </Text>
              <Text style={styles.modalTripInfoText}>
                Ngày: {selectedTrip.date}
              </Text>
            </View>
          )}

          <View style={styles.confirmModalButtons}>
            <TouchableOpacity
              style={[styles.confirmButton, styles.cancelButton]}
              onPress={() => setShowCreateModal(false)}
            >
              <Text style={styles.cancelButtonText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.confirmButton, styles.createConfirmButton]}
              onPress={confirmCreateReconciliation}
            >
              <Text style={styles.confirmButtonText}>Tạo phiếu</Text>
            </TouchableOpacity>
          </View>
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
  searchFilterContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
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
    color: '#1F2937',
  },
  filterTabsContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 4,
  },
  filterTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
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
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  tripCard: {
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
    borderLeftColor: '#D32F2F',
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  tripHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  tripCode: {
    fontSize: 16,
    fontWeight: '700',
    color: '#D32F2F',
  },
  reconciliationBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  reconciliationBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#4CAF50',
  },
  tripInfo: {
    gap: 8,
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoLabel: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
    width: 80,
  },
  infoValue: {
    fontSize: 13,
    color: '#1F2937',
    fontWeight: '600',
    flex: 1,
  },
  createButton: {
    backgroundColor: '#D32F2F',
    borderRadius: 10,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    elevation: 1,
  },
  createButtonDisabled: {
    backgroundColor: '#9E9E9E',
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 48,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#6B7280',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
  },
  confirmModalContent: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  confirmModalText: {
    fontSize: 15,
    color: '#374151',
    lineHeight: 22,
    textAlign: 'center',
    marginVertical: 16,
  },
  confirmModalHighlight: {
    fontWeight: '700',
    color: '#D32F2F',
  },
  modalTripInfo: {
    backgroundColor: '#F9FAFB',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    width: '100%',
  },
  modalTripInfoText: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 4,
  },
  confirmModalButtons: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  confirmButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#D1D5DB',
  },
  cancelButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6B7280',
  },
  createConfirmButton: {
    backgroundColor: '#D32F2F',
  },
  confirmButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default ReconciliationListScreen;