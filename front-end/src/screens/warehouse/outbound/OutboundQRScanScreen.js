import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  Alert,
  Linking,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { Camera } from 'react-native-vision-camera';
import Toast from 'react-native-toast-message';
import CustomHeader from '../../../components/CustomHeader';
import QRScannerView from '../../../components/QRScannerView';
import CustomModal from '../../../components/CustomModal';
import { API_URL, ApiUrl } from '../../../constant/ApiConfig';

export default function OutboundQRScanScreen({ navigation, route }) {
  const { ticket, onScanSuccess } = route.params;
  const [scanning, setScanning] = useState(true);
  const [currentPalletInfo, setCurrentPalletInfo] = useState(null);
  
  const [cameraPermission, setCameraPermission] = useState(null);

  // Modal states
  const [showPalletDetailModal, setShowPalletDetailModal] = useState(false);
  const [showInvalidModal, setShowInvalidModal] = useState(false);
  const [showWrongTicketModal, setShowWrongTicketModal] = useState(false);
const [showAlreadyScannedModal, setShowAlreadyScannedModal] = useState(false);
  useEffect(() => {
    checkCameraPermission();
  }, []);

  const checkCameraPermission = async () => {
    const newPermission = await Camera.requestCameraPermission();
    console.log('📷 Quyền camera sau khi yêu cầu:', newPermission);
    setCameraPermission(newPermission);
  };

  const openSettings = () => {
    Linking.openSettings();
  };

  // 📸 Khi quét QR pallet
  const handleQRScan = (data) => {
  setScanning(false);
  const qrCode = data.code?.trim();
  if (!qrCode) return;

  try {
    const parsedData = JSON.parse(qrCode);
    const qrInfo = parsedData.qr_data ? parsedData.qr_data : parsedData;

    if (!qrInfo.Code) {
      setShowInvalidModal(true);
      return;
    }

    const qrBaseCode = qrInfo.Code.replace(/-\d+$/, '').toUpperCase();
    const ticketBaseCode = (ticket?.stock_out_code || ticket?.code || '').trim().toUpperCase();

    if (qrBaseCode === ticketBaseCode) {
      // 👇 THÊM - Kiểm tra pallet đã quét từ route.params
      const { scannedPallets = [] } = route.params;
      const historyId = qrInfo.qr_id || qrInfo.history_id;
      
      if (scannedPallets.includes(historyId)) {
        console.log('⚠️ Pallet đã quét:', qrInfo.Pallet);
        setShowAlreadyScannedModal(true);
        setCurrentPalletInfo(qrInfo);
        return;
      }

      setCurrentPalletInfo(qrInfo);
      setShowPalletDetailModal(true);
    } else {
      setShowWrongTicketModal(true);
    }
  } catch (error) {
    console.log('❌ QR không hợp lệ:', error);
    setShowInvalidModal(true);
  }
};

// Thêm handler cho modal đã quét
const handleAlreadyScanned = () => {
  setShowAlreadyScannedModal(false);
  setScanning(true);
};

// ✅ Xác nhận quét pallet xuất kho (FIX theo pattern Inbound)
const handleConfirmScan = async () => {
  setShowPalletDetailModal(false);
  
  // ✅ Gọi callback TRƯỚC KHI goBack
  const { onScanSuccess } = route.params;
  if (onScanSuccess) {
    onScanSuccess({
      code: currentPalletInfo.Code,
      palletName: currentPalletInfo.Pallet,
      historyId: currentPalletInfo.qr_id || currentPalletInfo.history_id,
    });
  }

  // ✅ Toast
  Toast.show({
    type: 'success',
    text1: 'Thành công',
    text2: 'Đã quét pallet thành công!',
    duration: 2000,
    position: 'top',
  });

  // ✅ QUAN TRỌNG: Dùng setTimeout để đảm bảo callback hoàn thành trước khi goBack
  setTimeout(() => {
    navigation.goBack();
  }, 100);
};

  const handleRescan = () => {
    setShowInvalidModal(false);
    setShowPalletDetailModal(false);
    setShowWrongTicketModal(false);
    setScanning(true);
  };

  const renderCameraPermissionView = () => {
    if (cameraPermission === 'denied') {
      return (
        <View style={styles.permissionContainer}>
          <Icon name="camera-alt" size={80} color="#999" />
          <Text style={styles.permissionTitle}>Cần quyền truy cập Camera</Text>
          <Text style={styles.permissionText}>
            Bạn đã từ chối quyền camera. Vui lòng vào Cài đặt để bật quyền camera cho ứng dụng.
          </Text>
          <TouchableOpacity
            style={styles.permissionButton}
            onPress={openSettings}
          >
            <Icon name="settings" size={20} color="#fff" />
            <Text style={styles.permissionButtonText}>Mở Cài đặt</Text>
          </TouchableOpacity>
        </View>
      );
    }

    if (cameraPermission === 'restricted') {
      return (
        <View style={styles.permissionContainer}>
          <Icon name="block" size={80} color="#E53935" />
          <Text style={styles.permissionTitle}>Camera bị hạn chế</Text>
          <Text style={styles.permissionText}>
            Quyền camera bị hạn chế bởi cài đặt hệ thống.
          </Text>
        </View>
      );
    }

    return (
      <View style={styles.permissionContainer}>
        <Icon name="camera-alt" size={80} color="#999" />
        <Text style={styles.permissionTitle}>Đang yêu cầu quyền camera...</Text>
      </View>
    );
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <View style={styles.container}>
        <CustomHeader
          title="Quét QR Pallet"
          subtitle={`Phiếu: ${ticket?.stock_out_code || ticket?.code || ''}`}
          showBack={true}
          onBack={() => navigation.goBack()}
        />

        <View style={styles.cameraWrapper}>
          <View style={styles.cameraInner}>
            {cameraPermission === 'granted' || cameraPermission === 'authorized' ? (
              <QRScannerView
                onScan={scanning ? handleQRScan : undefined}
                title="Đưa mã QR pallet vào khung quét"
              />
            ) : (
              renderCameraPermissionView()
            )}
          </View>
        </View>
            <CustomModal
  visible={showAlreadyScannedModal}
  onClose={handleAlreadyScanned}
  title="Pallet đã quét rồi!"
>
  <View style={styles.centerModal}>
    <Icon name="info-outline" size={70} color="#FF9800" />
    <Text style={styles.modalText}>
      Pallet <Text style={{ fontWeight: 'bold' }}>
        {currentPalletInfo?.Pallet}
      </Text> đã được quét rồi. Vui lòng quét pallet khác.
    </Text>
    <TouchableOpacity 
      style={styles.retryButton} 
      onPress={handleAlreadyScanned}
    >
      <Icon name="qr-code-scanner" size={20} color="#D32F2F" />
      <Text style={styles.retryButtonText}>Quét tiếp</Text>
    </TouchableOpacity>
  </View>
</CustomModal>
        {/* Modal hiển thị chi tiết pallet */}
        <CustomModal
          visible={showPalletDetailModal}
          onClose={handleRescan}
          title="Thông tin Pallet"
        >
          {currentPalletInfo && (
            <ScrollView style={{ maxHeight: 500 }}>
              <View style={styles.detailBox}>
                <DetailRow label="Tên Sản phẩm" value={currentPalletInfo.ProductName} />
                <DetailRow 
                  label="Vị trí" 
                  value={`${currentPalletInfo.Zone || currentPalletInfo.ZoneCode} / ${currentPalletInfo.Row} / ${currentPalletInfo.Block} / ${currentPalletInfo.Pallet}`} 
                />
                <DetailRow
                  label="NSX"
                  value={currentPalletInfo.ProductDetailsMfg 
                    ? new Date(currentPalletInfo.ProductDetailsMfg).toLocaleDateString('vi-VN')
                    : 'N/A'}
                />
                <DetailRow
                  label="HSD"
                  value={currentPalletInfo.ProductDetailsExp 
                    ? new Date(currentPalletInfo.ProductDetailsExp).toLocaleDateString('vi-VN')
                    : 'N/A'}
                />
                <DetailRow
                  label="Số lượng"
                  value={`${currentPalletInfo.Quantity} ${currentPalletInfo.Unit || ''}`}
                />
                <DetailRow label="Sức chứa" value={currentPalletInfo.Capacity || 'N/A'} />
                <DetailRow
                  label="Ngày xuất"
                  value={currentPalletInfo.ExportDate 
                    ? new Date(currentPalletInfo.ExportDate).toLocaleDateString('vi-VN')
                    : 'N/A'}
                />

                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={handleConfirmScan}
                >
                  <Icon name="check" size={22} color="#fff" />
                  <Text style={styles.confirmText}>Xác nhận quét</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          )}
        </CustomModal>

        {/* QR không hợp lệ */}
        <CustomModal
          visible={showInvalidModal}
          onClose={handleRescan}
          title="QR không hợp lệ!"
        >
          <View style={styles.centerModal}>
            <Icon name="error-outline" size={70} color="#E53935" />
            <Text style={styles.modalText}>
              Không thể đọc dữ liệu từ mã QR này.
            </Text>
            <TouchableOpacity style={styles.retryButton} onPress={handleRescan}>
              <Icon name="qr-code-scanner" size={20} color="#D32F2F" />
              <Text style={styles.retryButtonText}>Quét lại</Text>
            </TouchableOpacity>
          </View>
        </CustomModal>

        {/* QR không thuộc phiếu */}
        <CustomModal
          visible={showWrongTicketModal}
          onClose={handleRescan}
          title="Không thuộc phiếu xuất này!"
        >
          <View style={styles.centerModal}>
            <Icon name="block" size={70} color="#F44336" />
            <Text style={styles.modalText}>
              Mã QR này thuộc phiếu khác, không phải phiếu{' '}
              <Text style={{ fontWeight: 'bold' }}>
                {ticket?.stock_out_code || ticket?.code}
              </Text>
              !
            </Text>
            <TouchableOpacity style={styles.retryButton} onPress={handleRescan}>
              <Icon name="qr-code-scanner" size={20} color="#D32F2F" />
              <Text style={styles.retryButtonText}>Quét lại</Text>
            </TouchableOpacity>
          </View>
        </CustomModal>
      </View>
    </>
  );
}

const DetailRow = ({ label, value }) => (
  <View style={styles.detailRow}>
    <Text style={styles.label}>{label}:</Text>
    <Text style={styles.value}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F5F5' },

  cameraWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  cameraInner: {
    width: '95%',
    height: '80%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#000',
  },

  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F5F5F5',
    padding: 24,
    gap: 16,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  permissionText: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  permissionButton: {
    flexDirection: 'row',
    backgroundColor: '#D32F2F',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 10,
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },

  centerModal: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  modalText: {
    fontSize: 16,
    textAlign: 'center',
    color: '#444',
    marginVertical: 12,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#D32F2F',
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 24,
    gap: 8,
  },
  retryButtonText: { color: '#D32F2F', fontWeight: '600' },
  detailBox: { gap: 12 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: '#EEE',
  },
  label: { fontWeight: '600', color: '#555', flex: 1 },
  value: { color: '#333', flex: 1.5, textAlign: 'right' },
  confirmButton: {
    flexDirection: 'row',
    backgroundColor: '#4CAF50',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    marginTop: 20,
    gap: 8,
  },
  confirmText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});