import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Platform,
  Modal,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import {
  Camera,
  useCameraDevice,
  useCodeScanner,
} from 'react-native-vision-camera';
import CustomHeader from '../../components/CustomHeader';
import CustomModal from '../../components/CustomModal';
import { getApi, postApi, getApiDelivery } from '../../utils/ApiUtils';
import { ApiUrl, API_URL, API_URL_DELIVERY } from '../../constant/ApiConfig';

const LoadingGoodsScreen = ({ route }) => {
  const navigation = useNavigation();
  const { tripId, vehicle, driver, tripCode, capacity, capacityUsed } =
    route.params;

  const [loading, setLoading] = useState(true);
  const [tripData, setTripData] = useState(null);
  const [loadedStops, setLoadedStops] = useState([]); // Lưu stop_code đã quét
  const [showScanner, setShowScanner] = useState(false);
  const [hasPermission, setHasPermission] = useState(false);
  const [isProcessingQR, setIsProcessingQR] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [modalMessage, setModalMessage] = useState('');
  const [confirmModalVisible, setConfirmModalVisible] = useState(false);
  const [allScannedBefore, setAllScannedBefore] = useState(false);
  const device = useCameraDevice('back');

  useEffect(() => {
    checkCameraPermission();
    fetchTripDetail();
  }, []);

  const checkCameraPermission = async () => {
    const status = await Camera.getCameraPermissionStatus();
    if (status === 'granted') {
      setHasPermission(true);
    } else {
      const newStatus = await Camera.requestCameraPermission();
      setHasPermission(newStatus === 'granted');
    }
  };

  // Lấy chi tiết chuyến đi
  const fetchTripDetail = async () => {
    try {
      setLoading(true);

      const response = await getApiDelivery(`/delivery-trips/${tripId}`, null);
      const data = JSON.parse(response);
      const trip = data?.data?.trips;

      if (data.success && trip) {
        setTripData(trip);

        const stops = Array.isArray(trip.stop) ? trip.stop : [];
        await checkScannedOrders(stops, trip.trip_id);
      } else {
        Alert.alert('Lỗi', 'Không thể tải thông tin chuyến xe');
        navigation.goBack();
      }
    } catch (error) {
      console.error('🔥 Error fetching trip detail:', error);
      Alert.alert('Lỗi', 'Không thể kết nối đến server');
      navigation.goBack();
    } finally {
      setLoading(false);
    }
  };

  // ✅ FIX: Lưu stop_code thay vì index
  const checkScannedOrders = async (stopsInput, tripId) => {
    try {
      const stops = Array.isArray(stopsInput) ? stopsInput : [];

      if (stops.length === 0) {
        setLoadedStops([]);
        setAllScannedBefore(false);
        return;
      }

      const response = await getApi(`/top-qr-scans/trip/${tripId}`);
      const data = JSON.parse(response);

      if (data.success && data.data) {
        // ✅ Lấy danh sách stop_code của chuyến hiện tại
        const currentTripStopCodes = stops.map(s => s.stop_code);

        // ✅ Lọc chỉ lấy stop_code đã quét VÀ thuộc chuyến hiện tại
        const scannedStopCodes = data.data
          .map(item => item.stop_code)
          .filter(code => currentTripStopCodes.includes(code));

        // ✅ Lưu vào state (chỉ stop_code hợp lệ)
        setLoadedStops(scannedStopCodes);

        // ✅ Kiểm tra xem tất cả đơn đã được quét chưa
        const allScanned =
          stops.length > 0 &&
          stops.every(stop => scannedStopCodes.includes(stop.stop_code));

        setAllScannedBefore(allScanned);

        console.log('🔍 Current trip stop_codes:', currentTripStopCodes);
        console.log('✅ Valid scanned stop_codes:', scannedStopCodes);
        console.log('📊 Progress:', scannedStopCodes.length, '/', stops.length);
        console.log('✅ All scanned?', allScanned);
      }
    } catch (error) {
      console.error('Error checking scanned orders:', error);
      setLoadedStops([]);
      setAllScannedBefore(false);
    }
  };

  // Gọi API POST thêm bảng ghi nếu QR được quét
  const scanQRCode = async (stopCode, stopId) => {
    try {
      const response = await postApi('/top-qr-scans', {
        trip_id: tripId,
        stop_code: stopCode,
        scanned_at: new Date().toISOString(),
      });

      if (typeof response === 'object') {
        return response;
      }
      const data = JSON.parse(response);
      return data;
    } catch (error) {
      throw error;
    }
  };

  const checkIfScanned = async stopCode => {
    try {
      const response = await postApi('/top-qr-scans/check', {
        trip_id: tripId,
        stop_code: stopCode,
      });

      const data = JSON.parse(response);
      return data;
    } catch (error) {
      console.error('Error checking if scanned:', error);
      throw error;
    }
  };

  const codeScanner = useCodeScanner({
    codeTypes: ['qr'],
    onCodeScanned: codes => {
      if (codes.length > 0 && !isProcessingQR) {
        const qrValue = codes[0].value;
        setIsProcessingQR(true);
        setShowScanner(false);
        handleQRScanned(qrValue);
      }
    },
  });

  const handleQRScanned = async qrValue => {
    if (!tripData?.stop) {
      setIsProcessingQR(false);
      return;
    }

    try {
      const stop = tripData.stop.find(s => s.stop_code === qrValue);

      if (!stop) {
        Alert.alert('Lỗi', 'Mã QR không hợp lệ hoặc không thuộc chuyến xe này');
        setIsProcessingQR(false);
        return;
      }

      // ✅ Kiểm tra đã quét chưa bằng stop_code
      if (loadedStops.includes(stop.stop_code)) {
        Alert.alert('Thông báo', 'Đơn hàng này đã được quét');
        setIsProcessingQR(false);
        return;
      }

      // Kiểm tra trên server
      const checkResult = await checkIfScanned(qrValue);

      if (checkResult.success && checkResult.data.is_scanned) {
        // ✅ Thêm stop_code vào danh sách đã quét
        setLoadedStops(prev => [...prev, stop.stop_code]);

        setModalMessage(
          `Đơn hàng ${
            stop.order?.tracking_number || 'N/A'
          } đã được quét trước đó`,
        );
        setModalVisible(true);
        return;
      }

      // Quét mới
      const result = await scanQRCode(qrValue, stop.id);

      if (result?.success) {
        // ✅ Thêm stop_code vào danh sách đã quét
        setLoadedStops(prev => [...prev, stop.stop_code]);

        const trackingNumber = stop.order?.tracking_number || 'N/A';
        setModalMessage(
          `Đơn hàng ${trackingNumber} đã được xác nhận thành công`,
        );
        setModalVisible(true);
      } else {
        Alert.alert(
          'Lỗi',
          result?.message || 'Không thể quét mã QR. Vui lòng thử lại.',
        );
        setIsProcessingQR(false);
      }
    } catch (error) {
      console.error('Error handling QR scan:', error);
      Alert.alert('Lỗi', 'Có lỗi xảy ra khi xử lý mã QR. Vui lòng thử lại.');
      setIsProcessingQR(false);
    }
  };

  const openScanner = async () => {
    const currentStatus = await Camera.getCameraPermissionStatus();

    if (currentStatus !== 'granted') {
      const newStatus = await Camera.requestCameraPermission();

      if (newStatus !== 'granted') {
        Alert.alert(
          'Cần cấp quyền camera',
          'Vui lòng cấp quyền camera để quét QR code',
        );
        return;
      }

      setHasPermission(true);
    }

    setShowScanner(true);
  };

  const getStatusColor = isLoaded => {
    if (isLoaded) {
      return { bg: '#E8F5E9', text: '#2E7D32', icon: 'check-circle' };
    }
    return { bg: '#F5F5F5', text: '#757575', icon: 'pending' };
  };

  const getStatusText = isLoaded => {
    return isLoaded ? 'Đã quét' : 'Chờ quét';
  };

  const handleContinue = async () => {
    console.log('[handleContinue] tripId:', tripId);

    const isTripStatus9 = tripData?.status === 9 || tripData?.status === '9';
    const isTripStatus3 = tripData?.status === 3 || tripData?.status === '3';
    const isTripStatus8 = tripData?.status === 8 || tripData?.status === '8';
    const isTripStatus2 = tripData?.status === 2 || tripData?.status === '2';

    try {
      // 1) API TRIP_STATUS
      if (!isTripStatus9 && !isTripStatus3) {
        const res1 = await fetch(`${API_URL}/trip/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trip_data: tripData }),
        });

        const res1Text = await res1.text();
        console.log('[handleContinue] TRIP_STATUS status:', res1.status);
        console.log('[handleContinue] TRIP_STATUS response:', res1Text);

        if (!res1.ok) {
          throw new Error(
            `TRIP_STATUS failed with status ${res1.status}: ${res1Text}`,
          );
        }
      } else {
        console.log(
          `[handleContinue] SKIP TRIP_STATUS (status = ${tripData?.status})`,
        );
      }

      // 2) API GIAO VẬN
      if (isTripStatus8 || isTripStatus2) {
        let apiEndpoint = '';
        let bodyData = {};

        if (isTripStatus8) {
          apiEndpoint = `${API_URL_DELIVERY}/await-delivery-multiple`;
          bodyData = {
            order_ids: [tripId],
            status_id_check: 9,
          };
          console.log(
            '[handleContinue] → Calling AWAIT-DELIVERY-MULTIPLE (status 8)',
          );
        } else if (isTripStatus2) {
          apiEndpoint = `${API_URL_DELIVERY}/delivering-multiple`;
          bodyData = {
            order_ids: `[${tripId}]`,
          };
          console.log(
            '[handleContinue] → Calling DELIVERING-MULTIPLE (status 2)',
          );
        }

        console.log(
          '[handleContinue] API Body:',
          JSON.stringify(bodyData, null, 2),
        );

        const res2 = await fetch(apiEndpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(bodyData),
        });

        const res2Text = await res2.text();
        console.log('[handleContinue] Delivery API status:', res2.status);
        console.log('[handleContinue] Delivery API response:', res2Text);

        if (!res2.ok) {
          throw new Error(
            `Delivery API failed with status ${res2.status}: ${res2Text}`,
          );
        }

        console.log('==== [handleContinue] SUCCESS ====');
      } else {
        console.log(
          `[handleContinue] SKIP DELIVERY API (status = ${tripData?.status})`,
        );
      }

      navigation.navigate('DeliveryOrdersListScreen', { tripId });
    } catch (error) {
      console.log('==== [handleContinue] ERROR ====');
      console.log('[handleContinue] error:', error?.message || error);

      Alert.alert(
        'Lỗi',
        error?.message ||
          'Có lỗi xảy ra khi cập nhật trạng thái. Vui lòng thử lại!',
      );
    }
  };

  // ✅ FIX: Kiểm tra stop_code thay vì index
  const renderOrderCard = (stop, index) => {
    const isLoaded = loadedStops.includes(stop.stop_code); // ✅ Dùng stop_code
    const statusStyle = getStatusColor(isLoaded);
    const order = stop.order;

    return (
      <TouchableOpacity
        key={index}
        style={styles.orderCard}
        onPress={() =>
          navigation.navigate('OrderLoadingDetailScreen', {
            tripId,
            stopIndex: index,
            trackingNumber: order?.tracking_number || stop.stop_code,
          })
        }
        activeOpacity={0.7}
      >
        <View style={styles.orderIdRow}>
          <View style={styles.iconWrapper}>
            <Icon name="shopping-bag" size={20} color="#D32F2F" />
          </View>
          <View style={styles.orderIdContent}>
            <Text style={styles.orderIdLabel}>Mã đơn hàng</Text>
            <Text style={styles.orderId}>
              {order?.tracking_number || 'N/A'}
            </Text>
          </View>
          <View
            style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}
          >
            <Icon name={statusStyle.icon} size={14} color={statusStyle.text} />
            <Text style={[styles.statusText, { color: statusStyle.text }]}>
              {getStatusText(isLoaded)}
            </Text>
          </View>
        </View>

        <View style={styles.divider} />

        {order && (
          <View style={styles.customerSection}>
            <View style={styles.infoRow}>
              <Icon name="person" size={16} color="#666" />
              <Text style={styles.infoLabel}>Khách hàng:</Text>
              <Text style={styles.infoValue}>{order.customer_name}</Text>
            </View>
            <View style={styles.infoRow}>
              <Icon name="location-on" size={16} color="#666" />
              <Text style={styles.infoLabel}>Địa chỉ:</Text>
              <Text style={styles.infoValue} numberOfLines={2}>
                {order.delivery_address}
              </Text>
            </View>
          </View>
        )}

        <View style={styles.productsCount}>
          <Icon name="inventory-2" size={16} color="#D32F2F" />
          <Text style={styles.productsCountText}>
            {stop.products_stop?.length || 0} mặt hàng
          </Text>
        </View>

        <View style={styles.actionIndicator}>
          <Text style={styles.actionText}>Xem chi tiết</Text>
          <Icon name="chevron-right" size={20} color="#D32F2F" />
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Xếp hàng lên xe"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải danh sách đơn hàng...</Text>
        </View>
      </View>
    );
  }

  if (!tripData) {
    return null;
  }

  const totalStops = tripData.stop.length;
  const totalLoaded = loadedStops.length;
  const progressPercentage = Math.round((totalLoaded / totalStops) * 100);
  const isAllScanned = progressPercentage === 100;

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <SafeAreaProvider style={styles.container}>
        <CustomHeader
          title="Xếp hàng lên xe"
          subtitle={`${totalStops} đơn hàng • Xe: ${vehicle}`}
          showBack={true}
          onBack={() => navigation.goBack()}
        />

        {/* ✅ Hiển thị thông báo nếu đã quét hết trước đó */}
        {allScannedBefore && (
          <View style={styles.allScannedNotice}>
            <Icon name="info" size={20} color="#2E7D32" />
            <Text style={styles.allScannedText}>
              Tất cả đơn hàng đã được quét trước đó. Bạn có thể tiếp tục ngay.
            </Text>
          </View>
        )}

        {/* Progress Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryHeader}>
            <View style={styles.summaryIconWrapper}>
              <Icon name="assessment" size={24} color="#D32F2F" />
            </View>
            <View style={styles.summaryInfo}>
              <Text style={styles.summaryTitle}>Tiến độ quét mã đơn hàng</Text>
              <Text style={styles.summarySubtitle}>
                {totalLoaded}/{totalStops} đơn hàng đã quét
              </Text>
            </View>
            <Text style={styles.summaryPercentage}>{progressPercentage}%</Text>
          </View>

          <View style={styles.summaryProgressBar}>
            <View style={styles.progressBarBg}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${progressPercentage}%`,
                    backgroundColor:
                      progressPercentage === 100 ? '#2E7D32' : '#D32F2F',
                  },
                ]}
              />
            </View>
          </View>

          <View style={styles.summaryStats}>
            <View style={styles.statItem}>
              <Icon name="check-circle" size={16} color="#2E7D32" />
              <Text style={styles.statText}>{totalLoaded} đã quét</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statItem}>
              <Icon name="pending" size={16} color="#F57C00" />
              <Text style={styles.statText}>
                {totalStops - totalLoaded} chưa quét
              </Text>
            </View>
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ✅ Chỉ hiện QR Scanner nếu chưa quét hết */}
          {!isAllScanned && (
            <TouchableOpacity
              style={styles.qrScannerButton}
              onPress={openScanner}
              activeOpacity={0.7}
              disabled={isProcessingQR}
            >
              <View style={styles.qrIconWrapper}>
                {isProcessingQR ? (
                  <ActivityIndicator size="small" color="#D32F2F" />
                ) : (
                  <Icon name="qr-code-scanner" size={32} color="#D32F2F" />
                )}
              </View>
              <View style={styles.qrTextContainer}>
                <Text style={styles.qrButtonTitle}>
                  {isProcessingQR ? 'Đang xử lý...' : 'Quét mã QR đơn hàng'}
                </Text>
                <Text style={styles.qrButtonSubtitle}>
                  {isProcessingQR
                    ? 'Vui lòng chờ'
                    : 'Nhấn để mở camera và quét mã QR'}
                </Text>
              </View>
              <Icon name="arrow-forward-ios" size={18} color="#D32F2F" />
            </TouchableOpacity>
          )}

          {/* Order Cards */}
          {tripData.stop.map((stop, index) => renderOrderCard(stop, index))}

          {/* Info Box */}
          <View style={styles.infoBox}>
            <Icon name="info" size={18} color="#F57C00" />
            <Text style={styles.infoBoxText}>
              {isAllScanned
                ? 'Tất cả đơn hàng đã được quét. Nhấn "Tiếp tục" để chuyển sang bước tiếp theo.'
                : 'Quét mã QR để xác nhận đơn hàng hoặc nhấn vào đơn để xem chi tiết'}
            </Text>
          </View>
        </ScrollView>

        {/* ✅ Chỉ hiện nút "Tiếp tục" khi đã quét hết */}
        {isAllScanned && (
          <View style={styles.bottomBar}>
            <TouchableOpacity
              style={styles.confirmBtn}
              onPress={handleContinue}
              activeOpacity={0.8}
            >
              <Icon name="arrow-forward" size={20} color="#fff" />
              <Text style={styles.confirmText}>
                {allScannedBefore ? 'Tiếp tục' : 'Hoàn tất xếp hàng'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaProvider>

      {/* QR Scanner Modal */}
      <Modal
        visible={showScanner}
        animationType="slide"
        onRequestClose={() => {
          if (!isProcessingQR) {
            setShowScanner(false);
          }
        }}
      >
        <View style={styles.scannerContainer}>
          {device && hasPermission ? (
            <>
              <Camera
                style={StyleSheet.absoluteFill}
                device={device}
                isActive={showScanner && !isProcessingQR}
                codeScanner={codeScanner}
              />

              <View style={styles.scannerOverlay}>
                <View style={styles.scannerHeader}>
                  <TouchableOpacity
                    style={styles.closeButton}
                    onPress={() => setShowScanner(false)}
                    disabled={isProcessingQR}
                  >
                    <Icon name="close" size={28} color="#fff" />
                  </TouchableOpacity>
                  <Text style={styles.scannerTitle}>
                    {isProcessingQR ? 'Đang xử lý...' : 'Quét QR Code'}
                  </Text>
                  <View style={{ width: 40 }} />
                </View>

                <View style={styles.scannerFrame}>
                  <View style={styles.scannerBox}>
                    <View style={[styles.corner, styles.cornerTopLeft]} />
                    <View style={[styles.corner, styles.cornerTopRight]} />
                    <View style={[styles.corner, styles.cornerBottomLeft]} />
                    <View style={[styles.corner, styles.cornerBottomRight]} />
                  </View>
                  <Text style={styles.scannerInstruction}>
                    {isProcessingQR
                      ? 'Vui lòng chờ...'
                      : 'Đưa mã QR vào khung hình để quét'}
                  </Text>
                </View>

                <View style={styles.scannerProgress}>
                  <Text style={styles.scannerProgressText}>
                    Đã quét: {totalLoaded}/{totalStops} đơn hàng
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.noPermissionContainer}>
              <Icon name="camera-off" size={64} color="#999" />
              <Text style={styles.noPermissionText}>
                Không có quyền truy cập camera
              </Text>
              <TouchableOpacity
                style={styles.permissionButton}
                onPress={checkCameraPermission}
              >
                <Text style={styles.permissionButtonText}>Cấp quyền</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>

      <CustomModal
        visible={modalVisible}
        title="Quét thành công"
        onClose={() => {
          setModalVisible(false);
          setIsProcessingQR(false);
        }}
      >
        <Text style={{ fontSize: 16, color: '#333' }}>{modalMessage}</Text>

        <TouchableOpacity
          onPress={() => {
            setModalVisible(false);
            setIsProcessingQR(false);
          }}
          style={{
            marginTop: 24,
            backgroundColor: '#007AFF',
            paddingVertical: 12,
            borderRadius: 12,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>
            OK
          </Text>
        </TouchableOpacity>
      </CustomModal>
    </>
  );
};

export default LoadingGoodsScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
  allScannedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 12,
    borderRadius: 12,
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#2E7D32',
  },
  allScannedText: {
    flex: 1,
    fontSize: 13,
    color: '#2E7D32',
    fontWeight: '600',
    lineHeight: 18,
  },
  summaryCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  summaryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  summaryIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  summaryInfo: {
    flex: 1,
  },
  summaryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 2,
  },
  summarySubtitle: {
    fontSize: 13,
    color: '#666',
  },
  summaryPercentage: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#D32F2F',
  },
  summaryProgressBar: {
    marginBottom: 12,
  },
  progressBarBg: {
    height: 8,
    backgroundColor: '#F0F0F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  summaryStats: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  statDivider: {
    width: 1,
    height: 14,
    backgroundColor: '#E0E0E0',
    marginHorizontal: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 100,
  },
  qrScannerButton: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F0F0F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  qrIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  qrTextContainer: {
    flex: 1,
  },
  qrButtonTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 4,
  },
  qrButtonSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  orderCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  orderIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFEBEE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  orderIdContent: {
    flex: 1,
  },
  orderIdLabel: {
    fontSize: 11,
    color: '#999',
    fontWeight: '500',
    marginBottom: 2,
  },
  orderId: {
    fontSize: 14,
    fontWeight: '700',
    color: '#212121',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginBottom: 12,
  },
  customerSection: {
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    gap: 6,
  },
  infoLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 12,
    color: '#212121',
    fontWeight: '600',
    flex: 1,
  },
  productsCount: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFEBEE',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 12,
    gap: 6,
  },
  productsCountText: {
    fontSize: 13,
    color: '#D32F2F',
    fontWeight: '600',
  },
  actionIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingTop: 12,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 4,
  },
  actionText: {
    fontSize: 12,
    color: '#D32F2F',
    fontWeight: '600',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#FFFBF0',
    padding: 12,
    borderRadius: 12,
    marginTop: 4,
    gap: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#F57C00',
  },
  infoBoxText: {
    flex: 1,
    fontSize: 12,
    color: '#666',
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
    borderTopWidth: 1,
    borderTopColor: '#E0E0E0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 8,
  },
  confirmBtn: {
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  confirmText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  scannerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  scannerOverlay: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 60 : 40,
    paddingBottom: 20,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  scannerFrame: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerBox: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderColor: '#D32F2F',
  },
  cornerTopLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 8,
  },
  cornerTopRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 8,
  },
  cornerBottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 8,
  },
  cornerBottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 8,
  },
  scannerInstruction: {
    marginTop: 30,
    fontSize: 16,
    color: '#fff',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
  scannerProgress: {
    position: 'absolute',
    bottom: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  scannerProgressText: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
  },
  noPermissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  noPermissionText: {
    fontSize: 16,
    color: '#666',
    marginTop: 20,
    marginBottom: 30,
  },
  permissionButton: {
    backgroundColor: '#D32F2F',
    paddingHorizontal: 30,
    paddingVertical: 12,
    borderRadius: 12,
  },
  permissionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});
