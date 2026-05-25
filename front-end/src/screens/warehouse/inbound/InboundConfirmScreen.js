import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';

import CustomHeader from '../../../components/CustomHeader';
import CustomModal from '../../../components/CustomModal';
import { API_URL_WAREHOUSE, ApiUrl } from '../../../constant/ApiConfig';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

export default function InboundConfirmScreen({ navigation, route }) {
  const { ticket, scannedPallets } = route.params || {};
  const [confirming, setConfirming] = useState(false);
  const [expandedProducts, setExpandedProducts] = useState([]);

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showUnscannedModal, setShowUnscannedModal] = useState(false); // 🆕 Modal pallet chưa quét

  // Kiểm tra dữ liệu đầu vào
  if (!ticket || !ticket.products) {
    return (
      <View style={styles.container}>
        <CustomHeader
          title="Xác nhận nhập kho"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.centeredView}>
          <Icon name="error-outline" size={64} color="#F44336" />
          <Text style={styles.errorText}>Không có dữ liệu phiếu nhập.</Text>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.backButtonText}>Quay lại</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Tính toán số lượng pallet
  const getTotalPallets = () => {
    return ticket.products.reduce((sum, p) => {
      const pallets = Array.isArray(p.pallet_qrs)
        ? p.pallet_qrs
        : JSON.parse(p.pallet_qrs || '[]');
      return sum + pallets.length;
    }, 0);
  };

  const getScannedCount = () => scannedPallets.length;
  const getUnscannedCount = () => getTotalPallets() - getScannedCount();

  // 🆕 Lấy danh sách pallet chưa quét theo sản phẩm
  const getUnscannedByProduct = () => {
    return ticket.products
      .map((product) => {
        const pallets = Array.isArray(product.pallet_qrs)
          ? product.pallet_qrs
          : JSON.parse(product.pallet_qrs || '[]');

        const unscanned = pallets.filter(
          (pallet) => !scannedPallets.includes(pallet.history_id)
        );

        return {
          ...product,
          unscannedPallets: unscanned,
        };
      })
      .filter((p) => p.unscannedPallets.length > 0);
  };

  const getScannedProducts = () => {
    return ticket.products
      .map((product) => {
        const pallets = Array.isArray(product.pallet_qrs)
          ? product.pallet_qrs
          : JSON.parse(product.pallet_qrs || '[]');

        const scannedProductPallets = pallets.filter((pallet) =>
          scannedPallets.includes(pallet.history_id)
        );

        const totalQuantity = scannedProductPallets.reduce(
          (sum, p) => sum + (Number(p.pallet_quantity) || 0),
          0
        );

        return {
          ...product,
          scannedPallets: scannedProductPallets,
          scannedQuantity: totalQuantity,
        };
      })
      .filter((p) => p.scannedPallets.length > 0);
  };

  // 🆕 Toggle expand product
  const toggleProductExpand = (productId) => {
    setExpandedProducts((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleConfirm = () => {
    if (getUnscannedCount() > 0) {
      Alert.alert(
        'Cảnh báo',
        `Còn ${getUnscannedCount()} pallet chưa quét. Bạn có chắc muốn xác nhận nhập kho?`,
        [
          { text: 'Xem chi tiết', onPress: () => setShowUnscannedModal(true) },
          { text: 'Quét thêm', onPress: () => navigation.goBack(), style: 'cancel' },
          { text: 'Vẫn xác nhận', onPress: () => setShowConfirmModal(true) },
        ]
      );
    } else {
      setShowConfirmModal(true);
    }
  };

  const confirmInbound = async () => {
    setShowConfirmModal(false);
    setConfirming(true);

    try {
      const userData = await AsyncStorage.getItem('userData');
      const user = userData ? JSON.parse(userData) : null;

      if (!user || !user.user_id) {
        throw new Error('Không tìm thấy thông tin người dùng. Vui lòng đăng nhập lại.');
      }

      const url = `${API_URL_WAREHOUSE}${ApiUrl.updateStockInStatus.replace('{id}', ticket.stock_in_id)}`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          user_id: user.user_id,
          is_approved: 1,
          notes: 'Xác nhận nhập kho',
        }),
      });

      const json = await response.json();

      if (!json.status) {
        throw new Error(json.message || 'Cập nhật trạng thái thất bại');
      }

      // Xóa cache khi API thành công
      const cacheKey = `scanned_pallets_${ticket?.id}`;
      await AsyncStorage.removeItem(cacheKey);
      console.log('🗑️ Cache deleted');

      setConfirming(false);

      // 👇 THÊM - Toast notification
      Toast.show({
        type: 'success',
        text1: 'Phiếu đã được duyệt',
        text2: `${ticket.stock_in_code} nhập kho thành công`,
        duration: 2000,
        position: 'top',
      });

      // 👇 THÊM - Tự động quay về sau 1 giây
      // ✅ Cách mới - reset stack
navigation.reset({
    index: 0,
    routes: [
      {
        name: 'MainTabs',
        params: { screen: 'Warehouse' },
      },
      {
        name: 'InboundCheck',
        params: { refresh: true },
      },
    ],
  });

    } catch (error) {
      console.error('❌ Lỗi:', error);
      setConfirming(false);
      setErrorMessage(error.message || 'Không thể xác nhận nhập kho. Vui lòng thử lại.');
      setShowErrorModal(true);
    }
  };
  const handleSuccessClose = () => {
    setShowSuccessModal(false);

    // 👇 THÊM - Toast notification
    Toast.show({
      type: 'success',
      text1: 'Phiếu đã được duyệt',
      text2: `${ticket.stock_in_code} nhập kho thành công`,
      duration: 2000,
      position: 'top',
    });

    // 👇 THÊM setTimeout để toast có thời gian hiển thị
    setTimeout(() => {
      // 👇 SỬA - Navigation đơn giản, không dùng reset
      navigation.navigate('InboundCheck', { refresh: true });
    }, 500);
  };

  const progressPercent = Math.round((getScannedCount() / getTotalPallets()) * 100);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader
        title="Xác nhận nhập kho"
        subtitle={ticket.stock_in_code || 'Phiếu nhập'}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Tổng quan */}
        <View style={styles.section}>
          <View style={styles.summaryCard}>
            <View style={styles.summaryHeader}>
              <View style={styles.summaryIcon}>
                <Icon
                  name={getUnscannedCount() === 0 ? 'check-circle' : 'pending'}
                  size={48}
                  color={getUnscannedCount() === 0 ? '#4CAF50' : '#FF9800'}
                />
              </View>
              <View style={styles.summaryTextContainer}>
                <Text style={styles.summaryTitle}>Tổng kết quét Pallet</Text>
                <Text style={[
                  styles.summarySubtitle,
                  getUnscannedCount() === 0 && styles.summarySubtitleComplete
                ]}>
                  {getScannedCount()} / {getTotalPallets()} pallet
                </Text>
              </View>
            </View>

            {/* 🆕 Progress bar */}
            <View style={styles.progressBarContainer}>
              <View
                style={[
                  styles.progressBar,
                  { width: `${progressPercent}%` },
                  getUnscannedCount() === 0 && styles.progressBarComplete,
                ]}
              />
            </View>
            <Text style={styles.progressText}>{progressPercent}%</Text>

            {getUnscannedCount() > 0 ? (
              <TouchableOpacity
                style={styles.warningBox}
                onPress={() => setShowUnscannedModal(true)}
              >
                <Icon name="warning" size={20} color="#FF9800" />
                <Text style={styles.warningText}>
                  Còn {getUnscannedCount()} pallet chưa quét
                </Text>
                <Icon name="chevron-right" size={20} color="#FF9800" />
              </TouchableOpacity>
            ) : (
              <View style={styles.successBox}>
                <Icon name="check-circle" size={20} color="#4CAF50" />
                <Text style={styles.successText}>
                  Đã quét đầy đủ tất cả pallet
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Danh sách sản phẩm đã quét */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="inventory-2" size={22} color="#D32F2F" />
            <Text style={styles.sectionTitle}>
              Sản phẩm đã quét ({getScannedProducts().length})
            </Text>
          </View>

          {getScannedProducts().map((product, index) => {
            const isExpanded = expandedProducts.includes(product.id);

            return (
              <View key={index} style={styles.productCard}>
                <TouchableOpacity
                  style={styles.productHeader}
                  onPress={() => toggleProductExpand(product.id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.productNumber}>
                    <Text style={styles.productNumberText}>{index + 1}</Text>
                  </View>
                  <View style={styles.productInfo}>
                    <Text style={styles.productName}>{product.product_name}</Text>
                    <View style={styles.productMetaRow}>
                      <View style={styles.productBadge}>
                        <Icon name="qr-code" size={12} color="#4CAF50" />
                        <Text style={styles.productQuantity}>
                          {product.scannedQuantity} {product.unit}
                        </Text>
                      </View>
                      <View style={styles.productBadge}>
                        <Icon name="view-module" size={12} color="#4CAF50" />
                        <Text style={styles.productQuantity}>
                          {product.scannedPallets.length} pallet
                        </Text>
                      </View>
                    </View>
                  </View>
                  <Icon
                    name={isExpanded ? 'expand-less' : 'expand-more'}
                    size={24}
                    color="#666"
                  />
                </TouchableOpacity>

                {/* 🆕 Expandable pallets list */}
                {isExpanded && (
                  <View style={styles.palletsScanned}>
                    {product.scannedPallets.map((pallet) => (
                      <View key={pallet.history_id} style={styles.palletBadge}>
                        <Icon name="check-circle" size={12} color="#4CAF50" />
                        <Text style={styles.palletBadgeText}>
                          {pallet.pallet_name}
                        </Text>
                        <Text style={styles.palletBadgeQuantity}>
                          ({pallet.pallet_quantity} {product.unit})
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      {/* Bottom Buttons */}
      <View style={styles.bottomActions}>
        {getUnscannedCount() > 0 && (
          <TouchableOpacity
            style={styles.scanMoreButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="qr-code-scanner" size={20} color="#D32F2F" />
            <Text style={styles.scanMoreButtonText}>Quét thêm pallet</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[
            styles.confirmButton,
            confirming && styles.confirmButtonDisabled,
            getUnscannedCount() === 0 && styles.confirmButtonComplete,
          ]}
          onPress={handleConfirm}
          disabled={confirming}
        >
          {confirming ? (
            <>
              <ActivityIndicator size="small" color="#fff" />
              <Text style={styles.confirmButtonText}>Đang xử lý...</Text>
            </>
          ) : (
            <>
              <Icon name="check-circle" size={22} color="#fff" />
              <Text style={styles.confirmButtonText}>Xác nhận nhập kho</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* 🆕 Modal pallet chưa quét */}
      <CustomModal
        visible={showUnscannedModal}
        onClose={() => setShowUnscannedModal(false)}
        title={`Pallet chưa quét (${getUnscannedCount()})`}
      >
        <ScrollView style={{ maxHeight: 400 }}>
          {getUnscannedByProduct().map((product, idx) => (
            <View key={idx} style={styles.unscannedProductCard}>
              <Text style={styles.unscannedProductName}>{product.product_name}</Text>
              <Text style={styles.unscannedProductCode}>{product.product_code}</Text>

              <View style={styles.unscannedPalletsList}>
                {product.unscannedPallets.map((pallet) => (
                  <View key={pallet.history_id} style={styles.unscannedPalletItem}>
                    <Icon name="radio-button-unchecked" size={14} color="#FF9800" />
                    <Text style={styles.unscannedPalletName}>
                      {pallet.pallet_name}
                    </Text>
                    <Text style={styles.unscannedPalletQuantity}>
                      {pallet.pallet_quantity} {product.unit}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>

        <TouchableOpacity
          style={styles.modalScanButton}
          onPress={() => {
            setShowUnscannedModal(false);
            navigation.goBack();
          }}
        >
          <Icon name="qr-code-scanner" size={20} color="#fff" />
          <Text style={styles.modalScanButtonText}>Quét thêm</Text>
        </TouchableOpacity>
      </CustomModal>

      {/* Modal xác nhận */}
      <CustomModal
        visible={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Xác nhận nhập kho"
        showCloseButton={false}
      >
        <View style={styles.modalContent}>
          <Icon name="info-outline" size={64} color="#2196F3" />
          <Text style={styles.modalMessage}>
            Xác nhận nhập {getScannedCount()} pallet vào kho?
          </Text>
          {getUnscannedCount() > 0 && (
            <View style={styles.modalWarning}>
              <Icon name="warning" size={18} color="#FF9800" />
              <Text style={styles.modalWarningText}>
                {getUnscannedCount()} pallet chưa quét sẽ không được nhập
              </Text>
            </View>
          )}

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.modalCancelButton}
              onPress={() => setShowConfirmModal(false)}
            >
              <Text style={styles.modalCancelButtonText}>Hủy</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalConfirmButton}
              onPress={confirmInbound}
            >
              <Text style={styles.modalConfirmButtonText}>Xác nhận</Text>
            </TouchableOpacity>
          </View>
        </View>
      </CustomModal>

      {/* Modal thành công */}
      <CustomModal
        visible={showSuccessModal}
        onClose={handleSuccessClose}
        title="Nhập kho thành công!"
        showCloseButton={false}
      >
        <View style={styles.modalContent}>
          <Icon name="check-circle" size={64} color="#4CAF50" />
          <Text style={styles.modalMessage}>
            Phiếu {ticket.stock_in_code} đã được xác nhận nhập kho thành công.
          </Text>
          <View style={styles.successStats}>
            <View style={styles.successStatItem}>
              <Text style={styles.successStatValue}>{getScannedCount()}</Text>
              <Text style={styles.successStatLabel}>Pallet đã nhập</Text>
            </View>
            <View style={styles.successStatDivider} />
            <View style={styles.successStatItem}>
              <Text style={styles.successStatValue}>{getScannedProducts().length}</Text>
              <Text style={styles.successStatLabel}>Sản phẩm</Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.modalOkButton}
            onPress={handleSuccessClose}
          >
            <Icon name="arrow-back" size={20} color="#fff" />
            <Text style={styles.modalOkButtonText}>Về danh sách</Text>
          </TouchableOpacity>
        </View>
      </CustomModal>

      {/* Modal lỗi */}
      <CustomModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Lỗi"
      >
        <View style={styles.modalContent}>
          <Icon name="error-outline" size={64} color="#F44336" />
          <Text style={styles.modalMessage}>{errorMessage}</Text>
          <TouchableOpacity
            style={styles.modalErrorButton}
            onPress={() => setShowErrorModal(false)}
          >
            <Text style={styles.modalErrorButtonText}>Đóng</Text>
          </TouchableOpacity>
        </View>
      </CustomModal>
      {/* Loading Overlay */}
      {confirming && (
        <View style={styles.fullScreenLoadingOverlay}>
          <View style={styles.loadingContent}>
            <ActivityIndicator size="large" color="#D32F2F" />
            <Text style={styles.loadingText}>Đang xác nhận nhập kho...</Text>
            <Text style={styles.loadingSubText}>Vui lòng chờ</Text>
          </View>
        </View>
      )}
    </View>

  );

}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },
  centeredView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    color: '#666',
    fontWeight: '600',
  },
  backButton: {
    backgroundColor: '#D32F2F',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 16,
  },
  backButtonText: {
    color: '#fff',
    fontWeight: '600',
  },

  content: { flex: 1 },
  section: { marginTop: 16, paddingHorizontal: 16 },

  // Summary Card
  summaryCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 16,
  },
  summaryIcon: {},
  summaryTextContainer: { flex: 1 },
  summaryTitle: { fontSize: 16, fontWeight: '600', color: '#666', marginBottom: 4 },
  summarySubtitle: { fontSize: 32, fontWeight: 'bold', color: '#FF9800' },
  summarySubtitleComplete: { color: '#4CAF50' },

  // 🆕 Progress Bar
  progressBarContainer: {
    height: 8,
    backgroundColor: '#F0F0F0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#FF9800',
    borderRadius: 4,
  },
  progressBarComplete: {
    backgroundColor: '#4CAF50',
  },
  progressText: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    marginBottom: 12,
  },

  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 8,
    marginTop: 4,
    gap: 8,
  },
  warningText: { color: '#E65100', fontWeight: '600', flex: 1 },
  successBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    padding: 12,
    borderRadius: 8,
    marginTop: 4,
    gap: 8,
    justifyContent: 'center',
  },
  successText: { color: '#2E7D32', fontWeight: '600' },

  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: 'bold', color: '#333' },

  // Product Card
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  productHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  productNumber: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productNumberText: { color: '#fff', fontWeight: 'bold', fontSize: 16 },
  productInfo: { flex: 1 },
  productName: { fontWeight: 'bold', fontSize: 15, color: '#333', marginBottom: 6 },
  productMetaRow: {
    flexDirection: 'row',
    gap: 8,
  },
  productBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  productQuantity: { color: '#2E7D32', fontWeight: '600', fontSize: 11 },

  // 🆕 Expandable pallets
  palletsScanned: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#EEE',
  },
  palletBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F8F4',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
    borderWidth: 1,
    borderColor: '#81C784',
  },
  palletBadgeText: {
    fontSize: 10,
    color: '#2E7D32',
    fontFamily: 'monospace',
    fontWeight: '600',
  },
  palletBadgeQuantity: {
    fontSize: 9,
    color: '#666',
  },

  // 🆕 Unscanned Modal
  unscannedProductCard: {
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#FF9800',
  },
  unscannedProductName: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  unscannedProductCode: {
    fontSize: 11,
    color: '#666',
    fontFamily: 'monospace',
    marginBottom: 8,
  },
  unscannedPalletsList: {
    gap: 6,
  },
  unscannedPalletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 8,
    borderRadius: 8,
    gap: 8,
  },
  unscannedPalletName: {
    fontSize: 11,
    fontFamily: 'monospace',
    color: '#666',
    fontWeight: '600',
    flex: 1,
  },
  unscannedPalletQuantity: {
    fontSize: 10,
    color: '#999',
  },

  modalScanButton: {
    flexDirection: 'row',
    backgroundColor: '#D32F2F',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 8,
  },
  modalScanButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 15,
  },

  // Bottom Actions
  bottomActions: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    gap: 10,
    elevation: 4,
  },
  scanMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#D32F2F',
    padding: 14,
    borderRadius: 12,
    gap: 8,
  },
  scanMoreButtonText: { color: '#D32F2F', fontWeight: '600' },
  confirmButton: {
    backgroundColor: '#FF9800',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 14,
    borderRadius: 12,
    gap: 8,
    elevation: 3,
  },
  confirmButtonComplete: {
    backgroundColor: '#4CAF50',
  },
  confirmButtonDisabled: { backgroundColor: '#9E9E9E' },
  confirmButtonText: { color: '#fff', fontWeight: 'bold' },

  // Modal
  modalContent: { alignItems: 'center', gap: 16 },
  modalMessage: { textAlign: 'center', color: '#333', fontSize: 15, lineHeight: 22 },
  modalWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 8,
    gap: 8,
    width: '100%',
  },
  modalWarningText: {
    fontSize: 12,
    color: '#E65100',
    fontWeight: '600',
    flex: 1,
  },
  modalActions: { flexDirection: 'row', gap: 12, width: '100%', marginTop: 8 },
  modalCancelButton: {
    flex: 1,
    backgroundColor: '#F5F5F5',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalCancelButtonText: { color: '#555', fontWeight: '600' },
  modalConfirmButton: {
    flex: 1,
    backgroundColor: '#4CAF50',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalConfirmButtonText: { color: '#fff', fontWeight: '600' },

  // Success Modal
  successStats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
    padding: 16,
    width: '100%',
    gap: 16,
  },
  successStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  successStatValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#4CAF50',
  },
  successStatLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  successStatDivider: {
    width: 1,
    height: 40,
    backgroundColor: '#E0E0E0',
  },

  modalOkButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    width: '100%',
    gap: 8,
  },
  modalOkButtonText: { color: '#fff', fontWeight: '600', fontSize: 15 },
  modalErrorButton: {
    backgroundColor: '#F44336',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 12,
    width: '100%',
  },
  modalErrorButtonText: { color: '#fff', fontWeight: '600' },
  fullScreenLoadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  loadingContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 40,
    alignItems: 'center',
    gap: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#212121',
    marginTop: 8,
  },
  loadingSubText: {
    fontSize: 13,
    color: '#999',
    fontWeight: '500',
  },
});

export { styles };