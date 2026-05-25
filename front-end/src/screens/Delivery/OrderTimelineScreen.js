import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
  Modal,
  Image,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import CustomHeader from '../../components/CustomHeader';
import { useRoute, useNavigation } from '@react-navigation/native';
import { getApi } from '../../utils/ApiUtils';
import { API_URL_DELIVERY_IMAGE } from '../../constant/ApiConfig';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const OrderTimelineScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { order } = route.params || {};

  const [selectedOrder, setSelectedOrder] = useState(order);
  const [timelineLoading, setTimelineLoading] = useState(true);
  const [imageModalVisible, setImageModalVisible] = useState(false);
  const [selectedImage, setSelectedImage] = useState(null);

  useEffect(() => {
    if (order && order.stopCode) {
      fetchTimelineData(order.stopCode);
    } else {
      Alert.alert('Lỗi', 'Không tìm thấy thông tin đơn hàng');
      navigation.goBack();
    }
  }, [order]);

  const fetchTimelineData = async stopCode => {
    try {
      setTimelineLoading(true);
      console.log('===== FETCH TIMELINE START =====');
      console.log('stop_code:', stopCode);

      const response = await getApi(`timeline/${stopCode}`);
      console.log('Timeline Response:', response);

      const data = JSON.parse(response);
      console.log('Timeline JSON parsed:', data);

      if (data.success && data.data) {
        setSelectedOrder({
          ...order,
          timeline: data.data.timeline || [],
          confirmation: data.data.confirmation || null,
        });
      } else {
        console.warn('Timeline API success = false');
        Alert.alert('Lỗi', 'Không thể tải timeline đơn hàng');
      }
    } catch (error) {
      console.error('Error fetching timeline:', error);
      Alert.alert('Lỗi', 'Không thể tải timeline đơn hàng');
    } finally {
      console.log('===== FETCH TIMELINE END =====');
      setTimelineLoading(false);
    }
  };

  const getStatusConfig = status => {
    switch (status) {
      case 'pending':
        return {
          bg: '#F3F4F6',
          text: '#374151',
          border: '#D1D5DB',
          icon: 'time-outline',
        };
      case 'delivering':
        return {
          bg: '#FFF7ED',
          text: '#EA580C',
          border: '#FDBA74',
          icon: 'car-outline',
        };
      case 'success':
        return {
          bg: '#F0FDF4',
          text: '#15803D',
          border: '#86EFAC',
          icon: 'checkmark-circle-outline',
        };
      case 'failed':
        return {
          bg: '#FEF2F2',
          text: '#DC2626',
          border: '#FCA5A5',
          icon: 'close-circle-outline',
        };
      case 'retry':
        return {
          bg: '#FEFCE8',
          text: '#CA8A04',
          border: '#FDE047',
          icon: 'refresh-outline',
        };
      default:
        return {
          bg: '#F3F4F6',
          text: '#374151',
          border: '#D1D5DB',
          icon: 'alert-circle-outline',
        };
    }
  };

  const getOrderStatusText = status => {
    const texts = {
      delivering: 'Đang vận chuyển',
      success: 'Giao thành công',
      failed: 'Giao thất bại',
      retry: 'Giao lại',
    };
    return texts[status] || 'Không xác định';
  };

  const getTimelineIconName = (status, desc) => {
    if (desc.includes('QR')) return 'qr-code-outline';
    if (desc.includes('POD') || desc.includes('chữ ký'))
      return 'camera-outline';
    if (desc.includes('vận chuyển')) return 'car-outline';
    if (desc.includes('hoàn tất') || desc.includes('Xác nhận'))
      return 'checkmark-circle-outline';
    return 'ellipse-outline';
  };

const handleImagePress = (imagePath) => {
  console.log("===> Original imagePath:", imagePath);

  if (imagePath) {
    const timestamp = new Date().getTime();
    const baseUrl = `${imagePath}?t=${timestamp}`;

    console.log("===> Full image URL with timestamp:", baseUrl);

    setSelectedImage(baseUrl);
    setImageModalVisible(true);
  } else {
    console.log("===> imagePath EMPTY or INVALID");
  }
};


  const DetailItem = ({ iconName, label, value }) => (
    <View style={styles.detailItem}>
      <Icon
        name={iconName}
        size={16}
        color="#DC2626"
        style={styles.detailIcon}
      />
      <View style={styles.detailContent}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue}>{value}</Text>
      </View>
    </View>
  );

  if (!selectedOrder) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
        <CustomHeader
          title="Chi tiết đơn hàng"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.emptyContainer}>
          <Icon name="alert-circle-outline" size={64} color="#DC2626" />
          <Text style={styles.emptyTitle}>Không tìm thấy dữ liệu</Text>
        </View>
      </View>
    );
  }

  const statusConfig = getStatusConfig(selectedOrder.status);
  const confirmation = selectedOrder.confirmation;

  return (
    <SafeAreaProvider style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#DC2626" />

      <CustomHeader
        title="Chi tiết đơn hàng"
        showBack={true}
        onBack={() => navigation.goBack()}
        subtitle={`Mã: ${selectedOrder.id}`}
      />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.card}>
            <DetailItem
              iconName="cube-outline"
              label="Mã đơn"
              value={selectedOrder.id}
            />
            <DetailItem
              iconName="person-outline"
              label="Khách hàng"
              value={selectedOrder.customer}
            />
            <DetailItem
              iconName="location-outline"
              label="Địa chỉ"
              value={selectedOrder.address}
            />
            <DetailItem
              iconName="call-outline"
              label="SĐT"
              value={selectedOrder.phone}
            />
            <View style={styles.codRow}>
              <Text style={styles.codTextBold}>
                Tổng số tiền: {selectedOrder.cod.toLocaleString('vi-VN')} đ
              </Text>

            </View>
            {selectedOrder.note && (
              <Text style={styles.noteTextYellow}>
                📝 {selectedOrder.note}
              </Text>
            )}
          </View>

          {selectedOrder.products && selectedOrder.products.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>
                Sản phẩm ({selectedOrder.products.length})
              </Text>
              <View style={styles.card}>
                {selectedOrder.products.map((product, index) => (
                  <View key={index} style={styles.productRow}>
                    <Icon name="cube-outline" size={16} color="#6B7280" />
                    <View style={styles.productInfo}>
                      <Text style={styles.productName}>{product.name}</Text>
                      <Text style={styles.productQuantity}>
                        SL: {product.quantity} {product.unit}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}

          <Text style={styles.sectionTitle}>Hình ảnh giao hàng</Text>

{timelineLoading ? (
  <View style={styles.card}>
    <ActivityIndicator size="large" color="#DC2626" />
    <Text style={styles.loadingText}>Đang tải...</Text>
  </View>
) : confirmation ? (
  <View style={styles.card}>
    <View style={styles.confirmationInfo}>
      {confirmation.confirmation_image_path && (
  <View style={styles.imageContainer}>
    <TouchableOpacity onPress={() => handleImagePress(confirmation.confirmation_image_path)}>
      <Image
        source={{ uri: `${confirmation.confirmation_image_path}?t=${new Date().getTime()}` }}
        style={styles.previewImage}
        resizeMode="cover"
      />
    </TouchableOpacity>
  </View>
)}
      {confirmation.status && (
        <View style={styles.resultContainer}>
          <View style={[styles.resultBadge, {
            backgroundColor: confirmation.status === 'success' ? '#F0FDF4' 
              : confirmation.status === 'failed' ? '#FEF2F2' : '#FEFCE8'
          }]}>
            <Icon
              name={confirmation.status === 'success' ? 'checkmark-circle-outline'
                : confirmation.status === 'failed' ? 'close-circle-outline' 
                : 'refresh-outline'}
              size={16}
              color={confirmation.status === 'success' ? '#15803D'
                : confirmation.status === 'failed' ? '#DC2626' : '#CA8A04'}
            />
            <Text style={[styles.resultText, {
              color: confirmation.status === 'success' ? '#15803D'
                : confirmation.status === 'failed' ? '#DC2626' : '#CA8A04'
            }]}>
              {confirmation.status === 'success' ? 'Giao thành công'
                : confirmation.status === 'failed' ? 'Giao thất bại' : 'Giao lại'}
            </Text>
          </View>
          {confirmation.failure_reason && (
            <Text style={styles.reasonText}>
              <Text style={styles.reasonLabel}>Lý do:</Text> {confirmation.failure_reason}
            </Text>
          )}
        </View>
      )}
    </View>
  </View>
) : (
  <View style={styles.card}>
    <View style={styles.emptyTimeline}>
      <Icon name="alert-circle-outline" size={64} color="#D1D5DB" />
      <Text style={styles.emptyText}>Chưa có hình ảnh giao hàng</Text>
    </View>
  </View>
)}
        </View>
      </ScrollView>

      {/* Modal hiển thị ảnh */}
      <Modal
        visible={imageModalVisible}
        transparent={true}
        animationType="fade"  
        onRequestClose={() => setImageModalVisible(false)}
      >
        <View style={styles.modalContainer}>
          <TouchableOpacity
            style={styles.modalClose}
            onPress={() => setImageModalVisible(false)}
          >
            <Icon name="close-circle" size={36} color="#FFFFFF" />
          </TouchableOpacity>
          <Image
            source={{ uri: selectedImage }}
            style={styles.modalImage}
            resizeMode="contain"
          />
        </View>
      </Modal>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 10,
  },
  detailIcon: {
    marginTop: 2,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1F2937',
    marginTop: 2,
  },
  codRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  codTextBold: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#374151',
  },
  noteTextYellow: {
    fontSize: 12,
    color: '#CA8A04',
    fontStyle: 'italic',
    marginTop: 8,
  },
  productRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  productQuantity: {
    fontSize: 12,
    color: '#6B7280',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  timelineIconContainer: {
    alignItems: 'center',
  },
  timelineIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    zIndex: 10,
  },
  timelineLine: {
    position: 'absolute',
    top: 44,
    width: 2,
    height: '100%',
    backgroundColor: '#E5E7EB',
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 16,
  },
  timelineBox: {
    backgroundColor: '#F9FAFB',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  timelineBoxHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  timelineStep: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1F2937',
    flex: 1,
  },
  timelineTime: {
    fontSize: 12,
    color: '#6B7280',
    marginLeft: 8,
  },
  confirmationInfo: {
    marginTop: 12,
    gap: 8,
  },
  imageButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  imageButtonText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
  },
  resultContainer: {
    marginTop: 8,
  },
  resultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
  },
  resultText: {
    fontSize: 14,
    fontWeight: '600',
  },
  reasonText: {
    fontSize: 12,
    color: '#4B5563',
    marginTop: 8,
  },
  reasonLabel: {
    fontWeight: '600',
  },
  emptyTimeline: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#999',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalClose: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
  },
  modalImage: {
    width: '100%',
    height: '100%',
  },
  imageContainer: {
  marginBottom: 12,
},
imageLabel: {
  fontSize: 14,
  fontWeight: '600',
  color: '#374151',
  marginBottom: 8,
},
previewImage: {
  width: '100%',
  height: 200,
  borderRadius: 12,
  backgroundColor: '#F3F4F6',
  borderWidth: 1,
  borderColor: '#E5E7EB',
},
});

export default OrderTimelineScreen;