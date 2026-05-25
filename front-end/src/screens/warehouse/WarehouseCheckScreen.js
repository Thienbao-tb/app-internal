import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  StatusBar, 
  ScrollView, 
  TouchableOpacity, 
  Platform,
  TextInput,
  Alert
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import CustomHeader from '../../components/CustomHeader';
import CustomModal from '../../components/CustomModal';

export default function WarehouseCheckListScreen({ navigation }) {
  const [checks, setChecks] = useState([
    { 
      id: 'A001', 
      title: 'Phiếu kiểm kho A001', 
      date: 'thứ hai, 3 tháng 11 năm 2025 23:55', 
      status: 'checking', 
      statusText: 'Đang kiểm' 
    },
    { 
      id: 'A002', 
      title: 'Phiếu kiểm kho A002', 
      date: 'thứ hai, 3 tháng 11 năm 2025 23:55', 
      status: 'pending', 
      statusText: 'Chờ kiểm' 
    },
    { 
      id: 'A003', 
      title: 'Phiếu kiểm kho A003', 
      date: 'thứ hai, 3 tháng 11 năm 2025 23:55', 
      status: 'completed', 
      statusText: 'Đã kiểm' 
    },
  ]);

  // State cho Modal 1: Tạo phiếu
  const [createModalVisible, setCreateModalVisible] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
  });

  // State cho Modal 2: Chi tiết phiếu
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedCheck, setSelectedCheck] = useState(null);

  const getStatusColor = (status) => {
    switch (status) {
      case 'checking': 
        return { bg: '#FFF3E0', text: '#F57C00', icon: 'time-outline' };
      case 'pending': 
        return { bg: '#E3F2FD', text: '#1976D2', icon: 'hourglass-outline' };
      case 'completed': 
        return { bg: '#E8F5E9', text: '#388E3C', icon: 'checkmark-circle-outline' };
      default: 
        return { bg: '#F5F5F5', text: '#999', icon: 'help-circle-outline' };
    }
  };

  // Hàm cho Modal 1: Tạo phiếu
  const handleOpenCreateModal = () => {
    setCreateModalVisible(true);
  };

  const handleCloseCreateModal = () => {
    setCreateModalVisible(false);
    setFormData({ title: '', description: '' });
  };

  const handleCreateCheck = () => {
    if (!formData.title.trim()) {
      Alert.alert('Thông báo', 'Vui lòng nhập tên phiếu kiểm kho');
      return;
    }

    const newCheck = {
      id: `A${String(checks.length + 1).padStart(3, '0')}`,
      title: formData.title,
      date: new Date().toLocaleString('vi-VN', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      status: 'pending',
      statusText: 'Chờ kiểm',
    };

    setChecks([newCheck, ...checks]);
    handleCloseCreateModal();
    Alert.alert('Thành công', 'Tạo phiếu kiểm kho thành công!');
  };

  // Hàm cho Modal 2: Chi tiết phiếu
  const handleOpenDetailModal = (check) => {
    setSelectedCheck(check);
    setDetailModalVisible(true);
  };

  const handleCloseDetailModal = () => {
    setDetailModalVisible(false);
    setSelectedCheck(null);
  };

  const handleScanQR = () => {
    handleCloseDetailModal();
    // Navigate to QR Scanner screen
    Alert.alert('Quét QR', 'Chuyển đến màn hình quét QR code');
    // navigation.navigate('QRScanner', { checkId: selectedCheck?.id });
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <View style={styles.container}>
        <CustomHeader
          title="Danh sách chờ kiểm kho"
          showBack={true}
          onBack={() => navigation.goBack()}
          rightIcon="add"
          onRightPress={handleOpenCreateModal}
        />

        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.listContainer}>
            {checks.map((check, index) => {
              const colors = getStatusColor(check.status);
              return (
                <TouchableOpacity 
                  key={check.id} 
                  style={styles.checkCard}
                  activeOpacity={0.7}
                  onPress={() => handleOpenDetailModal(check)}
                >
                  <View style={styles.cardContent}>
                    <View style={[styles.statusIndicator, { backgroundColor: colors.text }]} />
                    
                    <View style={styles.cardLeft}>
                      <View style={styles.titleRow}>
                        <Text style={styles.checkTitle}>{check.title}</Text>
                        <Icon name="chevron-forward" size={20} color="#999" />
                      </View>
                      <View style={styles.dateRow}>
                        <Icon name="calendar-outline" size={14} color="#999" />
                        <Text style={styles.checkDate}>{check.date}</Text>
                      </View>
                    </View>
                  </View>
                  
                  <View style={styles.cardFooter}>
                    <View style={[
                      styles.statusBadge,
                      { backgroundColor: colors.bg }
                    ]}>
                      <Icon name={colors.icon} size={16} color={colors.text} />
                      <Text style={[
                        styles.statusText,
                        { color: colors.text }
                      ]}>
                        {check.statusText}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>

        {/* MODAL 1: Tạo Phiếu Kiểm Kho */}
        <CustomModal
          visible={createModalVisible}
          onClose={handleCloseCreateModal}
          title="Tạo phiếu kiểm kho"
          showCloseButton={true}
          closeOnBackdrop={false}
        >
          <View style={styles.modalContent}>
            <View style={styles.formGroup}>
              <Text style={styles.label}>
                Tên phiếu kiểm kho <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Nhập tên phiếu kiểm kho"
                placeholderTextColor="#999"
                value={formData.title}
                onChangeText={(text) => setFormData({ ...formData, title: text })}
              />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.label}>Mô tả (tùy chọn)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                placeholder="Nhập mô tả về phiếu kiểm kho"
                placeholderTextColor="#999"
                value={formData.description}
                onChangeText={(text) => setFormData({ ...formData, description: text })}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonSecondary]}
                onPress={handleCloseCreateModal}
              >
                <Text style={styles.modalButtonTextSecondary}>Hủy</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[styles.modalButton, styles.modalButtonPrimary]}
                onPress={handleCreateCheck}
              >
                <Icon name="add-circle-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
                <Text style={styles.modalButtonTextPrimary}>Tạo phiếu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </CustomModal>

        {/* MODAL 2: Chi Tiết Phiếu Kiểm Kho */}
        <CustomModal
          visible={detailModalVisible}
          onClose={handleCloseDetailModal}
          title="Chi tiết phiếu kiểm kho"
          showCloseButton={true}
          closeOnBackdrop={true}
        >
          {selectedCheck && (
            <View style={styles.modalContent}>
              <View style={styles.detailRow}>
                <View style={styles.detailIconContainer}>
                  <Icon name="document-text-outline" size={20} color="#D32F2F" />
                </View>
                <View style={styles.detailInfo}>
                  <Text style={styles.detailLabel}>Mã phiếu</Text>
                  <Text style={styles.detailValue}>{selectedCheck.id}</Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={styles.detailIconContainer}>
                  <Icon name="pricetag-outline" size={20} color="#D32F2F" />
                </View>
                <View style={styles.detailInfo}>
                  <Text style={styles.detailLabel}>Tên phiếu</Text>
                  <Text style={styles.detailValue}>{selectedCheck.title}</Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={styles.detailIconContainer}>
                  <Icon name="calendar-outline" size={20} color="#D32F2F" />
                </View>
                <View style={styles.detailInfo}>
                  <Text style={styles.detailLabel}>Ngày tạo</Text>
                  <Text style={styles.detailValue}>{selectedCheck.date}</Text>
                </View>
              </View>

              <View style={styles.detailRow}>
                <View style={styles.detailIconContainer}>
                  <Icon name="information-circle-outline" size={20} color="#D32F2F" />
                </View>
                <View style={styles.detailInfo}>
                  <Text style={styles.detailLabel}>Trạng thái</Text>
                  <View style={[
                    styles.inlineStatusBadge,
                    { backgroundColor: getStatusColor(selectedCheck.status).bg }
                  ]}>
                    <Icon 
                      name={getStatusColor(selectedCheck.status).icon} 
                      size={14} 
                      color={getStatusColor(selectedCheck.status).text} 
                    />
                    <Text style={[
                      styles.inlineStatusText,
                      { color: getStatusColor(selectedCheck.status).text }
                    ]}>
                      {selectedCheck.statusText}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Nút Quét QR */}
              <TouchableOpacity 
                style={styles.scanQRButton}
                onPress={handleScanQR}
                activeOpacity={0.8}
              >
                <Icon name="qr-code-outline" size={24} color="#fff" />
                <Text style={styles.scanQRButtonText}>Quét QR Code</Text>
              </TouchableOpacity>
            </View>
          )}
        </CustomModal>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F7FA',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  listContainer: {
    padding: 16,
  },
  checkCard: {
    backgroundColor: '#fff',
    marginBottom: 12,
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
  cardContent: {
    flexDirection: 'row',
    padding: 16,
    paddingBottom: 12,
  },
  statusIndicator: {
    width: 4,
    borderRadius: 2,
    marginRight: 12,
    alignSelf: 'stretch',
  },
  cardLeft: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  checkTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  checkDate: {
    fontSize: 13,
    color: '#999',
    lineHeight: 18,
  },
  cardFooter: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    paddingTop: 4,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  // Modal styles
  modalContent: {
    gap: 16,
  },
  // Form styles (Modal 1)
  formGroup: {
    gap: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  required: {
    color: '#D32F2F',
  },
  input: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#333',
    backgroundColor: '#FAFAFA',
  },
  textArea: {
    height: 100,
    paddingTop: 12,
  },
  // Detail styles (Modal 2)
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 8,
  },
  detailIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  detailInfo: {
    flex: 1,
    gap: 4,
  },
  detailLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 15,
    color: '#333',
    fontWeight: '600',
  },
  inlineStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
    marginTop: 2,
  },
  inlineStatusText: {
    fontSize: 13,
    fontWeight: '600',
  },
  // Button styles
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  modalButtonSecondary: {
    backgroundColor: '#F5F5F5',
  },
  modalButtonPrimary: {
    backgroundColor: '#D32F2F',
  },
  modalButtonTextSecondary: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  modalButtonTextPrimary: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  // Scan QR Button (Modal 2)
  scanQRButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D32F2F',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 10,
    marginTop: 8,
    ...Platform.select({
      ios: {
        shadowColor: '#D32F2F',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  scanQRButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});