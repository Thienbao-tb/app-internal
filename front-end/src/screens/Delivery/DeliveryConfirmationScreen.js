import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  StatusBar,
  ActivityIndicator,
  Image,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import SignatureScreen from 'react-native-signature-canvas';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { useNavigation } from '@react-navigation/native';
import CustomHeader from '../../components/CustomHeader';
import { getApiDelivery, postApi } from '../../utils/ApiUtils';
import CustomModal from '../../components/CustomModal';
import { PermissionsAndroid, Platform } from 'react-native';
import ImageResizer from 'react-native-image-resizer';
import { API_URL_DELIVERY } from '../../constant/ApiConfig';

const DeliveryConfirmationScreen = ({ route }) => {
  const navigation = useNavigation();
  const { tripId, stopIndex } = route.params;

  // State
  const [loading, setLoading] = useState(true);
  const [tripData, setTripData] = useState(null);
  const [stopData, setStopData] = useState(null);

  // Photo
  const [podImage, setPodImage] = useState(null);
  const [showPhotoOptions, setShowPhotoOptions] = useState(false);

  // Signature
  const [signature, setSignature] = useState(null);
  const [signatureDataUri, setSignatureDataUri] = useState(null);
  const [showSignature, setShowSignature] = useState(false);

  // Status Modal
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState('');
  const [failureReason, setFailureReason] = useState('');

  // Submitting
  const [submitting, setSubmitting] = useState(false);

  // Custom Alert Modal
  const [alertModal, setAlertModal] = useState({
    visible: false,
    title: '',
    message: '',
    buttons: [],
  });

  useEffect(() => {
    fetchStopDetail();
  }, []);

  const showAlert = (title, message, buttons = [{ text: 'OK', onPress: () => {} }]) => {
    setAlertModal({ visible: true, title, message, buttons });
  };

  const closeAlert = () => {
    setAlertModal({ visible: false, title: '', message: '', buttons: [] });
  };

  // Function nén ảnh
  const compressImage = async (imageUri) => {
    try {
      console.log('Bắt đầu nén ảnh:', imageUri);
      const response = await ImageResizer.createResizedImage(
        imageUri,
        1200,        // Chiều rộng tối đa (px)
        1200,        // Chiều cao tối đa (px)
        'JPEG',      // Định dạng
        80,          // Chất lượng (0-100)
        0,           // Rotation
        null,        // Output path
        false,       // Keep metadata
        { mode: 'contain' } // Resize mode
      );
      
      console.log('Ảnh đã nén:', {
        uri: response.uri,
        size: response.size,
        name: response.name
      });

      return {
        uri: response.uri,
        type: 'image/jpeg',
        name: response.name || `compressed_${Date.now()}.jpg`,
        size: response.size
      };
    } catch (error) {
      console.error('Lỗi khi nén ảnh:', error);
      return null;
    }
  };

  const fetchStopDetail = async () => {
    try {
      setLoading(true);
      const response = await getApiDelivery(`/delivery-trips/${tripId}`);
      const data = typeof response === 'string' ? JSON.parse(response) : response;
      console.log(response)
      let trip = null;
      if (data?.success && data?.data?.trips) {
        trip = data.data.trips;
      } else if (data?.data?.trip) {
        trip = data.data.trip;
      } else if (data?.data) {
        trip = data.data;
      } else {
        trip = data;
      }

      const stops = trip?.stop || trip?.stops || [];

      if (!trip || !Array.isArray(stops) || !stops[stopIndex]) {
        showAlert('Lỗi', 'Không tìm thấy thông tin điểm dừng', [
          {
            text: 'OK',
            onPress: () => {
              closeAlert();
              navigation.goBack();
            },
          },
        ]);
        return;
      }

      setTripData(trip);
      setStopData(stops[stopIndex]);
    } catch (error) {
      console.error('Error fetching stop detail:', error);
      showAlert('Lỗi', 'Không thể kết nối đến server', [
        {
          text: 'OK',
          onPress: () => {
            closeAlert();
            navigation.goBack();
          },
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleTakePhoto = async () => {
    const hasPermission = await requestCameraPermission();
    
    if (!hasPermission) {
      showAlert('Cần cấp quyền', 'Vui lòng cấp quyền truy cập camera trong cài đặt', [
        { text: 'OK', onPress: closeAlert }
      ]);
      return;
    }

    launchCamera(
      {
        mediaType: 'photo',
        quality: 0.8,
        saveToPhotos: false,
        cameraType: 'back',
      },
      async response => {
        console.log('Camera response:', response);
        
        if (response.didCancel) {
          console.log('User cancelled camera');
        } else if (response.errorCode) {
          console.log('Camera Error Code:', response.errorCode);
          console.log('Camera Error Message:', response.errorMessage);
          showAlert('Lỗi', `Không thể chụp ảnh: ${response.errorMessage}`, [
            { text: 'OK', onPress: closeAlert }
          ]);
        } else if (response.assets && response.assets[0]) {
          console.log('Image captured:', response.assets[0]);
          
          // Nén ảnh trước khi lưu
          const compressed = await compressImage(response.assets[0].uri);
          if (compressed) {
            setPodImage(compressed);
            console.log('Ảnh đã được nén và lưu:', compressed);
          } else {
            setPodImage(response.assets[0]);
            console.log('Không nén được, dùng ảnh gốc');
          }
        }
        setShowPhotoOptions(false);
      },
    );
  };

  const pickImage = async () => {
    launchImageLibrary(
      {
        mediaType: 'photo',
        quality: 0.8,
        selectionLimit: 1,
        includeBase64: false,
      },
      async response => {
        console.log('=== Library Response ===');
        console.log(JSON.stringify(response, null, 2));
        
        if (response.didCancel) {
          console.log('User cancelled image picker');
          return;
        }
        
        if (response.errorCode) {
          console.log('ImagePicker Error:', response.errorCode);
          showAlert('Lỗi', `Không thể chọn ảnh: ${response.errorMessage}`, [
            { text: 'OK', onPress: closeAlert }
          ]);
          return;
        }
        
        if (response.assets && response.assets.length > 0) {
          const asset = response.assets[0];
          console.log('=== Selected Asset ===');
          console.log('URI:', asset.uri);
          console.log('Type:', asset.type);
          console.log('FileName:', asset.fileName);
          
          if (!asset.uri) {
            console.error('No URI in selected image!');
            showAlert('Lỗi', 'Không thể tải ảnh đã chọn', [
              { text: 'OK', onPress: closeAlert }
            ]);
            return;
          }
          
          // Nén ảnh trước khi lưu
          const compressed = await compressImage(asset.uri);
          if (compressed) {
            setPodImage(compressed);
            console.log('Ảnh đã được nén và lưu:', compressed);
          } else {
            setPodImage(asset);
            console.log('Không nén được, dùng ảnh gốc');
          }
          console.log('Image set successfully');
        } else {
          console.log('No assets in response');
        }
        
        setShowPhotoOptions(false);
      }
    );
  };

  const handleChoosePhoto = async () => {
    pickImage();
  };

  const handleSignature = sig => {
    setSignatureDataUri(sig);
    setSignature(sig);
    setShowSignature(false);
    showAlert('Thành công', 'Đã lưu chữ ký người nhận', [{ text: 'OK', onPress: closeAlert }]);
  };

  const handleCloseSignature = () => {
    setShowSignature(false);
  };

  const requestCameraPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Quyền truy cập Camera',
            message: 'Ứng dụng cần quyền truy cập camera để chụp ảnh',
            buttonNeutral: 'Hỏi lại sau',
            buttonNegative: 'Từ chối',
            buttonPositive: 'Đồng ý',
          },
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } catch (err) {
        console.warn(err);
        return false;
      }
    }
    return true;
  };

  const handleConfirmDelivery = () => {
    setShowStatusModal(true);
  };

  const submitDeliveryStatus = async () => {
    if (!selectedStatus) {
      showAlert('Thông báo', 'Vui lòng chọn trạng thái giao hàng', [{ text: 'OK', onPress: closeAlert }]);
      return;
    }

    if ((selectedStatus === 'failed' || selectedStatus === 'retry') && !failureReason.trim()) {
      showAlert('Thông báo', 'Vui lòng nhập lý do', [{ text: 'OK', onPress: closeAlert }]);
      return;
    }

    if (selectedStatus === 'success' && !podImage) {
      showAlert('Thông báo', 'Vui lòng thêm hình ảnh giao hàng', [{ text: 'OK', onPress: closeAlert }]);
      return;
    }

    try {
      setSubmitting(true);

      let statusNumber = '';
      let statusStop = '';

      if (selectedStatus === 'success') {
        statusNumber = '2';
        statusStop = '2';
      } else if (selectedStatus === 'failed') {
        statusNumber = '3';
        statusStop = '3';
      } else if (selectedStatus === 'retry') {
        statusNumber = '4';
        statusStop = '4';
      }

      const formData = new FormData();
      const cleanStopCode = (stopData.stop_code || '').trim();

      formData.append('stop_code', cleanStopCode);
      formData.append('status', statusNumber);

      if (podImage) {
        const podFileName = podImage.fileName || podImage.name || `pod_${Date.now()}.jpg`;
        formData.append('confirmation_image', {
          uri: podImage.uri,
          type: podImage.type || 'image/jpeg',
          name: podFileName,
        });
      }

      if (signature) {
        formData.append('confirmation_signature', {
          uri: signature,
          type: 'image/png',
          name: `signature_${Date.now()}.png`,
        });
      }

      if ((selectedStatus === 'failed' || selectedStatus === 'retry') && failureReason) {
        formData.append('failure_reason', failureReason.trim());
      }

      const response = await postApi('/delivery/confirm', formData);
      const result = typeof response === 'string' ? JSON.parse(response) : response;

      if (!result.success) {
        throw new Error(result.message || 'Không thể xác nhận giao hàng');
      }

      const localForm = new FormData();
      localForm.append('status_stop', statusStop);

      if (selectedStatus === 'failed' || selectedStatus === 'retry') {
        localForm.append('reason_fail', failureReason.trim());
      } else {
        localForm.append('reason_fail', '');
      }

      if (podImage) {
        const podFileName2 = podImage.fileName || podImage.name || `pod_${Date.now()}.jpg`;
        localForm.append('pod_image', {
          uri: podImage.uri,
          type: podImage.type || 'image/jpeg',
          name: podFileName2,
        });
      }

      const stopId = stopData.stop_id;
      const url2 = `${API_URL_DELIVERY}/update-stop-status/${stopId}`;

      const uploadLocal = await fetch(url2, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
        },
        body: localForm,
      });

      const statusCode = uploadLocal.status;
      const responseText = await uploadLocal.text();

      let localResult = null;
      try {
        localResult = JSON.parse(responseText);
      } catch (e) {
        console.log('SECOND API không phải JSON hợp lệ:', e);
      }

      if (!uploadLocal.ok) {
        throw new Error(
          `Server 2 trả mã lỗi ${statusCode}: ${localResult?.message || responseText}`,
        );
      }

      if (localResult && localResult.success === false) {
        throw new Error(localResult.message || 'Server 2 báo lỗi khi cập nhật trạng thái');
      }

      setShowStatusModal(false);
      showAlert('Thành công', 'Đã cập nhật trạng thái giao hàng!', [
        {
          text: 'OK',
          onPress: () => {
            closeAlert();
            navigation.goBack();
          },
        },
      ]);
    } catch (error) {
      console.error('Submit Error:', error);
      showAlert('Lỗi', error.message || 'Không thể gửi dữ liệu. Vui lòng thử lại.', [
        { text: 'OK', onPress: closeAlert },
      ]);
    } finally {
      setSubmitting(false);
    }
  };

  const formatVND = amount => {
    const numAmount = Number(amount) || 0;
    return numAmount.toLocaleString('vi-VN', {
      style: 'currency',
      currency: 'VND'
    });
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Xác nhận giao hàng"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải thông tin đơn hàng...</Text>
        </View>
      </View>
    );
  }

  if (!stopData || !tripData) {
    return null;
  }

  const order = stopData.order;
  const products = stopData.order.orders_detail.map(item => ({
  name: item.product_name,
  quantity: item.quantity,
  unit: item.unit
}));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

      <CustomHeader
        title="Xác nhận giao hàng"
        subtitle={`Mã: ${order.tracking_number}`}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Thông tin đơn hàng */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconWrapper}>
              <Icon name="inventory-2" size={22} color="#D32F2F" />
            </View>
            <Text style={styles.cardTitle}>Thông tin đơn hàng</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <View style={styles.infoBlock}>
              <View style={styles.infoIconLabel}>
                <Icon name="tag" size={14} color="#757575" />
                <Text style={styles.infoLabel}>Mã đơn hàng</Text>
              </View>
              <Text style={styles.infoValue}>{order.tracking_number}</Text>
            </View>

            <View style={styles.verticalDivider} />

            <View style={styles.infoBlock}>
              <View style={styles.infoIconLabel}>
                <Icon name="local-shipping" size={14} color="#757575" />
                <Text style={styles.infoLabel}>Mã TRIP</Text>
              </View>
              <Text style={styles.infoValue}>{tripData.trip_code}</Text>
            </View>
          </View>

          <View style={styles.table}>
            <View style={[styles.tableRow, styles.tableHeaderRow]}>
              <Text style={[styles.th, styles.colIndex]}>#</Text>
              <Text style={[styles.th, styles.colName]}>Tên sản phẩm</Text>
              <Text style={[styles.th, styles.colQty]}>Số lượng</Text>
            </View>

            {products.map((item, index) => (
              <View key={index} style={styles.tableRow}>
                <Text style={[styles.td, styles.colIndex]}>{index + 1}</Text>
                <Text style={[styles.td, styles.colName]} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={[styles.td, styles.colQty]}>
                  {item.quantity} {item.unit}
                </Text>
              </View>
            ))}
          </View>

          <View style={styles.payRowTotal}>
            <Text style={styles.payTotalLabel}>Tổng cần thu</Text>
            <Text style={styles.payTotalValue}>{formatVND(order.total_price)}</Text>
          </View>
        </View>

        {/* POD Image */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.iconWrapper}>
              <Icon name="photo-camera" size={22} color="#D32F2F" />
            </View>
            <View style={styles.cardTitleContainer}>
              <Text style={styles.cardTitle}>Hình ảnh giao hàng</Text>
              <View style={styles.requiredBadge}>
                <Text style={styles.requiredText}>Bắt buộc</Text>
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {podImage ? (
            <View style={styles.imagePreview}>
              <Image source={{ uri: podImage.uri }} style={styles.previewImage} />
              <TouchableOpacity
                style={styles.removeImageButton}
                onPress={() => setPodImage(null)}
              >
                <Icon name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={styles.uploadBox}
              onPress={() => setShowPhotoOptions(true)}
            >
              <View style={styles.uploadIconWrapper}>
                <Icon name="add-a-photo" size={32} color="#D32F2F" />
              </View>
              <Text style={styles.uploadText}>Chụp hoặc chọn ảnh</Text>
              <Text style={styles.uploadSubtext}>Chứng minh đã giao hàng</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Footer */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
          onPress={handleConfirmDelivery}
          disabled={submitting}
        >
          {submitting ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <>
              <Icon name="check-circle" size={20} color="#fff" />
              <Text style={styles.submitButtonText}>Xác nhận giao hàng</Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Photo Options Modal */}
      <Modal visible={showPhotoOptions} transparent animationType="fade">
        <View style={styles.photoModalOverlay}>
          <View style={styles.photoModalContent}>
            <Text style={styles.photoModalTitle}>Chọn ảnh giao hàng</Text>

            <TouchableOpacity style={styles.photoOption} onPress={handleTakePhoto}>
              <Icon name="camera-alt" size={24} color="#D32F2F" />
              <Text style={styles.photoOptionText}>Chụp ảnh</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.photoOption} onPress={handleChoosePhoto}>
              <Icon name="photo-library" size={24} color="#D32F2F" />
              <Text style={styles.photoOptionText}>Chọn từ thư viện</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.photoCancelButton}
              onPress={() => setShowPhotoOptions(false)}
            >
              <Text style={styles.photoCancelText}>Hủy</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Signature Modal */}
      <Modal visible={showSignature} animationType="slide">
        <View style={styles.signatureModal}>
          <View style={styles.signatureHeader}>
            <Text style={styles.signatureTitle}>Chữ ký người nhận</Text>
            <TouchableOpacity onPress={handleCloseSignature}>
              <Icon name="close" size={24} color="#212121" />
            </TouchableOpacity>
          </View>

          <View style={styles.signatureInstructions}>
            <Icon name="info-outline" size={18} color="#1976D2" />
            <Text style={styles.signatureInstructionText}>
              Vui lòng ký vào ô bên dưới, sau đó nhấn nút "Xác nhận" để lưu chữ ký
            </Text>
          </View>

          <SignatureScreen
            onOK={handleSignature}
            onEmpty={() =>
              showAlert('Thông báo', 'Vui lòng ký trước khi xác nhận', [
                { text: 'OK', onPress: closeAlert },
              ])
            }
            descriptionText=" "
            clearText="Xóa"
            confirmText="Xác nhận"
            webStyle={`
              .m-signature-pad {
                box-shadow: none;
                border: 2px solid #E0E0E0;
                border-radius: 12px;
                margin-bottom: 16px;
              }
              .m-signature-pad--body {
                background-color: #FAFAFA;
                height: 300px;
              }
              .m-signature-pad--footer {
                display: flex;
                justify-content: space-between;
                margin-top: 16px;
                padding: 0 16px;
              }
              .m-signature-pad--footer .button {
                background-color: #D32F2F;
                color: white;
                border: none;
                padding: 0 24px;
                border-radius: 8px;
                font-size: 16px;
                font-weight: 600;
                cursor: pointer;
                min-width: 130px;
                display: flex;
                justify-content: center;
                align-items: center;
                height: 40px;
                text-align: center;
              }
              .m-signature-pad--footer .button.clear {
                background-color: #757575;
              }
              .m-signature-pad--footer .button:hover {
                opacity: 0.9;
              }
            `}
          />
        </View>
      </Modal>

      {/* Status Modal */}
      <Modal visible={showStatusModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chọn trạng thái giao hàng</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowStatusModal(false);
                  setSelectedStatus('');
                  setFailureReason('');
                }}
              >
                <Icon name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[
                styles.statusOption,
                selectedStatus === 'success' && styles.statusOptionActive,
              ]}
              onPress={() => {
                setSelectedStatus('success');
                setFailureReason('');
              }}
            >
              <View style={styles.statusOptionContent}>
                <View style={[styles.statusIconWrapper, { backgroundColor: '#E8F5E9' }]}>
                  <Icon name="check-circle" size={24} color="#2E7D32" />
                </View>
                <View style={styles.statusTextContainer}>
                  <Text style={styles.statusText}>Giao thành công</Text>
                  <Text style={styles.statusDesc}>Khách hàng đã nhận hàng</Text>
                </View>
              </View>
              {selectedStatus === 'success' ? (
                <Icon name="radio-button-checked" size={24} color="#D32F2F" />
              ) : (
                <Icon name="radio-button-unchecked" size={24} color="#ccc" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusOption,
                selectedStatus === 'failed' && styles.statusOptionActive,
              ]}
              onPress={() => setSelectedStatus('failed')}
            >
              <View style={styles.statusOptionContent}>
                <View style={[styles.statusIconWrapper, { backgroundColor: '#FFEBEE' }]}>
                  <Icon name="cancel" size={24} color="#D32F2F" />
                </View>
                <View style={styles.statusTextContainer}>
                  <Text style={styles.statusText}>Giao thất bại</Text>
                  <Text style={styles.statusDesc}>Không giao được hàng</Text>
                </View>
              </View>
              {selectedStatus === 'failed' ? (
                <Icon name="radio-button-checked" size={24} color="#D32F2F" />
              ) : (
                <Icon name="radio-button-unchecked" size={24} color="#ccc" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.statusOption,
                selectedStatus === 'retry' && styles.statusOptionActive,
              ]}
              onPress={() => setSelectedStatus('retry')}
            >
              <View style={styles.statusOptionContent}>
                <View style={[styles.statusIconWrapper, { backgroundColor: '#FFF3E0' }]}>
                  <Icon name="replay" size={24} color="#F57C00" />
                </View>
                <View style={styles.statusTextContainer}>
                  <Text style={styles.statusText}>Giao lại</Text>
                  <Text style={styles.statusDesc}>Hẹn giao lại sau</Text>
                </View>
              </View>
              {selectedStatus === 'retry' ? (
                <Icon name="radio-button-checked" size={24} color="#D32F2F" />
              ) : (
                <Icon name="radio-button-unchecked" size={24} color="#ccc" />
              )}
            </TouchableOpacity>

            {(selectedStatus === 'failed' || selectedStatus === 'retry') && (
              <View style={styles.reasonContainer}>
                <View style={styles.reasonHeader}>
                  <Icon name="error-outline" size={16} color="#D32F2F" />
                  <Text style={styles.reasonLabel}>Vui lòng nhập lý do *</Text>
                </View>
                <TextInput
                  style={styles.reasonInput}
                  placeholder="Ví dụ: Khách không có nhà, địa chỉ sai..."
                  value={failureReason}
                  onChangeText={setFailureReason}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  placeholderTextColor="#999"
                />
              </View>
            )}

            <TouchableOpacity
              style={[styles.confirmButton, submitting && styles.confirmButtonDisabled]}
              onPress={submitDeliveryStatus}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Icon name="check" size={20} color="#fff" />
                  <Text style={styles.confirmButtonText}>Xác nhận</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Custom Alert Modal */}
      <CustomModal
        visible={alertModal.visible}
        onClose={closeAlert}
        title={alertModal.title}
        showCloseButton={false}
        closeOnBackdrop={false}
      >
        <Text style={styles.alertMessage}>{alertModal.message}</Text>
        <View style={styles.alertButtonContainer}>
          {alertModal.buttons.map((button, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.alertButton,
                button.style === 'cancel' && styles.alertButtonCancel,
                button.style === 'destructive' && styles.alertButtonDestructive,
                alertModal.buttons.length === 1 && styles.alertButtonSingle,
              ]}
              onPress={() => {
                if (button.onPress) button.onPress();
              }}
            >
              <Text
                style={[
                  styles.alertButtonText,
                  button.style === 'cancel' && styles.alertButtonTextCancel,
                  button.style === 'destructive' &&
                    styles.alertButtonTextDestructive,
                ]}
              >
                {button.text}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </CustomModal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8F9FA' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: '#666', fontWeight: '500' },
  content: { flex: 1, paddingTop: 16 },
  card: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  iconWrapper: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#212121' },
  cardTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  optionalBadge: {
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  optionalText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#2E7D32',
  },
  requiredBadge: {
    backgroundColor: '#FFEBEE',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  requiredText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#D32F2F',
  },
  divider: { height: 1, backgroundColor: '#F0F0F0', marginBottom: 12 },
  infoRow: { 
    flexDirection: 'row', 
    alignItems: 'flex-start', 
    marginBottom: 12 
  },
  infoBlock: { flex: 1 },
  infoIconLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  infoLabel: { fontSize: 11, color: '#999', fontWeight: '500' },
  infoValue: { fontSize: 13, color: '#212121', fontWeight: '600' },
  verticalDivider: {
    width: 1,
    height: '100%',
    backgroundColor: '#F0F0F0',
    marginHorizontal: 12,
  },
  table: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 12,
  },
  tableHeaderRow: { backgroundColor: '#FAFAFA' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  th: { fontSize: 12, fontWeight: '700', color: '#212121' },
  td: { fontSize: 13, color: '#212121' },
  colIndex: { width: 36, textAlign: 'center' },
  colName: { flex: 1, paddingRight: 8 },
  colQty: { width: 80, textAlign: 'center', fontWeight: '700' },
  payRowTotal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  payTotalLabel: { fontSize: 15, fontWeight: '800', color: '#212121' },
  payTotalValue: { fontSize: 18, fontWeight: '900', color: '#D32F2F' },
  uploadBox: {
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
  },
  uploadIconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  uploadText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 4,
  },
  uploadSubtext: { fontSize: 12, color: '#999' },
  imagePreview: { position: 'relative', alignItems: 'center' },
  previewImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    resizeMode: 'cover',
  },
  removeImageButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(211, 47, 47, 0.9)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  signatureBox: {
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    backgroundColor: '#FAFAFA',
  },
  signatureIconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  signaturePlaceholder: { 
    fontSize: 15, 
    fontWeight: '600',
    color: '#212121', 
    marginBottom: 4 
  },
  signatureSubtext: { fontSize: 12, color: '#999' },
  signaturePreview: { alignItems: 'center' },
  signatureImage: {
    width: '100%',
    height: 150,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    resizeMode: 'contain',
    backgroundColor: '#FAFAFA',
  },
  retakeSignatureButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#D32F2F',
    backgroundColor: '#fff',
  },
  retakeText: { fontSize: 14, fontWeight: '600', color: '#D32F2F' },
  footer: {
    backgroundColor: '#fff',
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  submitButton: {
    backgroundColor: '#D32F2F',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  submitButtonDisabled: { 
    backgroundColor: '#BDBDBD',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  photoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoModalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxWidth: 300,
  },
  photoModalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 16,
    textAlign: 'center',
  },
  photoOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#F8F9FA',
    marginBottom: 10,
  },
  photoOptionText: { fontSize: 15, fontWeight: '600', color: '#212121' },
  photoCancelButton: {
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  photoCancelText: { fontSize: 15, fontWeight: '600', color: '#666' },
  signatureModal: { flex: 1, backgroundColor: '#fff' },
  signatureHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  signatureTitle: { fontSize: 18, fontWeight: '700', color: '#212121' },
  signatureInstructions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#E3F2FD',
    padding: 12,
    margin: 16,
    borderRadius: 10,
  },
  signatureInstructionText: {
    flex: 1,
    fontSize: 13,
    color: '#1976D2',
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#212121' },
  statusOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#E0E0E0',
    marginBottom: 10,
    backgroundColor: '#FAFAFA',
  },
  statusOptionActive: { borderColor: '#D32F2F', backgroundColor: '#FFEBEE' },
  statusOptionContent: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  statusIconWrapper: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statusTextContainer: { flex: 1 },
  statusText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 2,
  },
  statusDesc: { fontSize: 12, color: '#999' },
  reasonContainer: { marginTop: 12, marginBottom: 8 },
  reasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  reasonLabel: { fontSize: 13, color: '#D32F2F', fontWeight: '600' },
  reasonInput: {
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    backgroundColor: '#FAFAFA',
    color: '#212121',
  },
  confirmButton: {
    backgroundColor: '#D32F2F',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 16,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmButtonDisabled: { 
    backgroundColor: '#BDBDBD',
    shadowOpacity: 0,
    elevation: 0,
  },
  confirmButtonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  alertMessage: {
    fontSize: 15,
    color: '#424242',
    lineHeight: 22,
    marginBottom: 24,
    textAlign: 'center',
  },
  alertButtonContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  alertButton: {
    flex: 1,
    backgroundColor: '#D32F2F',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertButtonSingle: {
    flex: 1,
  },
  alertButtonCancel: {
    backgroundColor: '#F5F5F5',
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  alertButtonDestructive: {
    backgroundColor: '#D32F2F',
  },
  alertButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  alertButtonTextCancel: {
    color: '#666',
  },
  alertButtonTextDestructive: {
    color: '#fff',
  },
});

export default DeliveryConfirmationScreen;