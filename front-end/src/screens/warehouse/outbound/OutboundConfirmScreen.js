import React, { useState,useRoute  } from 'react';
import {
  View,
  Text,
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
import { styles } from '../../warehouse/inbound/InboundConfirmScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

export default function OutboundConfirmScreen({ navigation, route }) {
  const { ticket, scannedPallets } = route.params || {};
  const [confirming, setConfirming] = useState(false);
  const [expandedProducts, setExpandedProducts] = useState([]); // 🆕 Expand/collapse products

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showUnscannedModal, setShowUnscannedModal] = useState(false); // 🆕 Modal pallet chưa quét

  // 🛡️ Kiểm tra dữ liệu đầu vào
  if (!ticket || !ticket.products) {
    return (
      <View style={styles.container}>
        <CustomHeader
          title="Xác nhận xuất kho"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.centeredView}>
          <Icon name="error-outline" size={64} color="#F44336" />
          <Text style={styles.errorText}>Không có dữ liệu phiếu xuất.</Text>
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

  // 🧮 Tính toán số lượng pallet
  const getTotalPallets = () => {
    return ticket.products.reduce((sum, p) => {
      let total = 0;
      p.batches?.forEach((b) => {
        total += (b.pallet_qrs || []).length;
      });
      return sum + total;
    }, 0);
  };

  const getScannedCount = () => scannedPallets.length;
  const getUnscannedCount = () => getTotalPallets() - getScannedCount();

  // 🆕 Lấy danh sách pallet chưa quét theo sản phẩm
  const getUnscannedByProduct = () => {
    return ticket.products
      .map((product) => {
        let unscannedPallets = [];
        
        product.batches?.forEach((batch) => {
          const pallets = batch.pallet_qrs || [];
          const unscanned = pallets.filter(
            (pallet) => !scannedPallets.includes(pallet.history_id)
          );
          unscannedPallets.push(...unscanned.map(p => ({
            ...p,
            batch: batch.batch,
          })));
        });

        return {
          ...product,
          unscannedPallets,
        };
      })
      .filter((p) => p.unscannedPallets.length > 0);
  };

  const getScannedProducts = () => {
    return ticket.products
      .map((product) => {
        let scannedPalletsForProduct = [];
        let totalQty = 0;

        product.batches?.forEach((batch) => {
          const pallets = batch.pallet_qrs || [];
          const matched = pallets.filter((pallet) =>
            scannedPallets.includes(pallet.history_id)
          );
          scannedPalletsForProduct.push(...matched);
          totalQty += matched.reduce(
            (sum, p) => sum + (Number(p.pallet_quantity) || 0),
            0
          );
        });

        return {
          ...product,
          scannedPallets: scannedPalletsForProduct,
          scannedQuantity: totalQty,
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
        `Còn ${getUnscannedCount()} pallet chưa quét. Bạn có chắc muốn xác nhận xuất kho?`,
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

  // ✅ API xác nhận xuất kho
const confirmOutbound = async () => {
  setShowConfirmModal(false);
  setConfirming(true);

  try {
    const userData = await AsyncStorage.getItem('userData');
    const user = userData ? JSON.parse(userData) : null;

    if (!user || !user.user_id) {
      throw new Error('Không tìm thấy thông tin người dùng');
    }

    const url = `${API_URL_WAREHOUSE}${ApiUrl.updateStockInStatusSO.replace('{id}', ticket.stock_out_id)}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: user.user_id,
        is_approved: 1,
        notes: 'Xác nhận xuất kho',
      }),
    });

    const json = await response.json();

    if (!json.status) {
      throw new Error(json.message || 'Cập nhật trạng thái thất bại');
    }

    // Xóa cache khi API thành công
    const cacheKey = `scanned_pallets_outbound_${ticket?.id}`;
    await AsyncStorage.removeItem(cacheKey);
    console.log('🗑️ Cache deleted');

    setConfirming(false);

    // ✅ Toast notification
    Toast.show({
      type: 'success',
      text1: 'Phiếu đã được duyệt',
      text2: `${ticket.stock_out_code} xuất kho thành công`,
      duration: 2000,
      position: 'top',
    });

    // Navigate về
    navigation.reset({
      index: 0,
      routes: [
        { name: 'MainTabs', params: { screen: 'Warehouse' } },
        { name: 'OutboundCheck', params: { refresh: true } },
      ],
    });

  } catch (error) {
    console.error('❌ Lỗi:', error);
    setConfirming(false);
    setErrorMessage(error.message || 'Không thể xác nhận xuất kho');
    setShowErrorModal(true);
  }
};

  const handleSuccessClose = () => {
  setShowSuccessModal(false);
  
  // Reset navigation stack để không thể back về màn hình quét/xác nhận
  navigation.reset({
    index: 0,
    routes: [
      {
        name: 'MainTabs',
        params: { screen: 'Warehouse' },
      },
      {
        name: 'OutboundCheck',
        params: { refresh: true },
      },
    ],
  });
};


  const progressPercent = Math.round((getScannedCount() / getTotalPallets()) * 100);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader
        title="Xác nhận xuất kho"
        subtitle={ticket.stock_out_code || 'Phiếu xuất'}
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
            const isExpanded = expandedProducts.includes(product.product_id);

            return (
              <View key={index} style={styles.productCard}>
                <TouchableOpacity
                  style={styles.productHeader}
                  onPress={() => toggleProductExpand(product.product_id)}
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
              <Text style={styles.confirmButtonText}>Xác nhận xuất kho</Text>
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
        title="Xác nhận xuất kho"
        showCloseButton={false}
      >
        <View style={styles.modalContent}>
          <Icon name="info-outline" size={64} color="#2196F3" />
          <Text style={styles.modalMessage}>
            Xác nhận xuất {getScannedCount()} pallet ra khỏi kho?
          </Text>
          {getUnscannedCount() > 0 && (
            <View style={styles.modalWarning}>
              <Icon name="warning" size={18} color="#FF9800" />
              <Text style={styles.modalWarningText}>
                {getUnscannedCount()} pallet chưa quét sẽ không được xuất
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
              onPress={confirmOutbound}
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
        title="Xuất kho thành công!"
        showCloseButton={false}
      >
        <View style={styles.modalContent}>
          <Icon name="check-circle" size={64} color="#4CAF50" />
          <Text style={styles.modalMessage}>
            Phiếu {ticket.stock_out_code} đã được xác nhận xuất kho thành công.
          </Text>
          <View style={styles.successStats}>
            <View style={styles.successStatItem}>
              <Text style={styles.successStatValue}>{getScannedCount()}</Text>
              <Text style={styles.successStatLabel}>Pallet đã xuất</Text>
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
      {confirming && (
        <View style={styles.fullScreenLoadingOverlay}>
          <View style={styles.loadingContent}>
            <ActivityIndicator size="large" color="#D32F2F" />
            <Text style={styles.loadingText}>Đang xác nhận xuất kho...</Text>
            <Text style={styles.loadingSubText}>Vui lòng chờ</Text>
          </View>
        </View>
      )}
    </View>
  );
}