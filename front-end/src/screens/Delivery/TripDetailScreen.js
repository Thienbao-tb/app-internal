// import React, { useState, useEffect } from 'react';
// import {
//   View,
//   Text,
//   ScrollView,
//   TouchableOpacity,
//   StyleSheet,
//   StatusBar,
//   ActivityIndicator,
//   Alert,
//   Modal,
//   Image,
// } from 'react-native';
// import Icon from 'react-native-vector-icons/Ionicons';
// import CustomHeader from '../../components/CustomHeader';
// import { useRoute, useNavigation } from '@react-navigation/native';
// import { getApi, getApiDelivery } from '../../utils/ApiUtils';
// import { ApiUrl, API_URL_DELIVERY_IMAGE } from '../../constant/ApiConfig';
// import { SafeAreaProvider } from 'react-native-safe-area-context';

// const TripReportScreen = () => {
//   const route = useRoute();
//   const navigation = useNavigation();

//   const { tripId, vehicle, driver, tripCode, capacity, capacityUsed, stops } =
//     route.params || {};

//   const [currentScreen, setCurrentScreen] = useState('trip-detail');
//   const [selectedTrip, setSelectedTrip] = useState(null);
//   const [selectedOrder, setSelectedOrder] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [timelineLoading, setTimelineLoading] = useState(false);
//   const [imageModalVisible, setImageModalVisible] = useState(false);
//   const [selectedImage, setSelectedImage] = useState(null);

//   useEffect(() => {
//     if (tripId) {
//       fetchTripDetails();
//     } else {
//       Alert.alert('Lỗi', 'Không tìm thấy thông tin chuyến xe');
//       navigation.goBack();
//     }
//   }, [tripId]);

//   const fetchTripDetails = async () => {
//     try {
//       setLoading(true);
//       console.log('===== FETCH TRIP DETAILS START =====');
//       console.log('tripId nhận vào:', tripId);

//       const response = await getApiDelivery(ApiUrl.ALLTRIP);
//       console.log('Response từ API:', response);

//       const data = JSON.parse(response);
//       console.log('JSON parsed:', data);

//       if (data.success && data.data && data.data.trips) {
//         console.log('Danh sách trips:', data.data.trips);

//         const trip = data.data.trips.find(
//           t => String(t.trip_id) === String(tripId),
//         );
//         console.log('Trip tìm thấy:', trip);

//         if (trip) {
//           const transformedTrip = {
//             id: tripCode,
//             tripId: trip.trip_id,
//             licensePlate: trip.vehicle?.bien_so || vehicle,
//             driver: trip.driver?.name || driver,
//             driverPhone: trip.driver?.phone || 'N/A',
//             deliveryStaff: trip.NV_giao_nhan?.name || 'Chưa có thông tin',
//             deliveryPhone: trip.NV_giao_nhan?.phone || 'N/A',
//             startTime: trip.trip_date || 'N/A',
//             endTime: trip.updated_at || null,
//             status: getStatusText(trip.status),
//             capacity: capacity || trip.capacity,
//             capacityUsed: capacityUsed || trip.capacity_used,
//             orders: transformOrders(trip.stops || []),
//           };

//           console.log('Transformed Trip:', transformedTrip);
//           setSelectedTrip(transformedTrip);
//         } else {
//           console.warn('Không tìm thấy trip với tripId:', tripId);
//           Alert.alert('Lỗi', 'Không tìm thấy thông tin chuyến xe');
//         }
//       } else {
//         console.warn('API success = false hoặc không có data.trips');
//       }
//     } catch (error) {
//       console.error('Error fetching trip details:', error);
//       Alert.alert('Lỗi', 'Không thể tải dữ liệu chuyến xe');
//     } finally {
//       console.log('===== FETCH TRIP DETAILS END =====');
//       setLoading(false);
//     }
//   };

//   const fetchTimelineData = async stopCode => {
//     try {
//       setTimelineLoading(true);
//       console.log('===== FETCH TIMELINE START =====');
//       console.log('stop_code:', stopCode);

//       const response = await getApi(`timeline/${stopCode}`);
//       console.log('Timeline Response:', response);

//       const data = JSON.parse(response);
//       console.log('Timeline JSON parsed:', data);

//       if (data.success && data.data) {
//         return data.data;
//       } else {
//         console.warn('Timeline API success = false');
//         return null;
//       }
//     } catch (error) {
//       console.error('Error fetching timeline:', error);
//       Alert.alert('Lỗi', 'Không thể tải timeline đơn hàng');
//       return null;
//     } finally {
//       console.log('===== FETCH TIMELINE END =====');
//       setTimelineLoading(false);
//     }
//   };

//   const transformOrders = stops => {
//     return stops.map(stop => {
//       const order = stop.order || {};
//       const totalQuantity =
//         stop.products_stop?.reduce((sum, product) => {
//           return sum + parseInt(product.quantity || 0);
//         }, 0) || 0;

//       return {
//         id: order.tracking_number || 'N/A',
//         orderId: order.order_id,
//         stopCode: stop.stop_code,
//         customer: order.customer_name || 'Chưa có thông tin',
//         address: order.delivery_address || 'N/A',
//         phone: order.customer_phone || 'N/A',
//         status: getOrderStatusFromStopStatus(stop.stop_status),
//         cod: parseInt(order.total_price || 0),
//         note: stop.note_fail || '',
//         products: stop.products_stop || [],
//         productCount: totalQuantity,
//         podImage: stop.pod_image_url,
//         qrCode: stop.qr_code_stop,
//         timeline: [], // Sẽ được load khi vào chi tiết
//       };
//     });
//   };

//   const formatDateTime = dateString => {
//     if (!dateString) return 'N/A';
//     try {
//       const date = new Date(dateString);
//       const year = date.getFullYear();
//       const month = String(date.getMonth() + 1).padStart(2, '0');
//       const day = String(date.getDate()).padStart(2, '0');
//       const hours = String(date.getHours()).padStart(2, '0');
//       const minutes = String(date.getMinutes()).padStart(2, '0');
//       return `${year}-${month}-${day} ${hours}:${minutes}`;
//     } catch (error) {
//       return 'N/A';
//     }
//   };

//   const getStatusText = statusCode => {
//     const code = statusCode?.toString();
//     switch (code) {
//       case '10':
//         return 'Giao hàng thất bại';
//       case '7':
//         return 'Giao hàng thành công';
//       case '9':
//         return 'Đang giao hàng';
//       case '8':
//         return 'Chờ giao hàng';
//       case '13':
//         return 'Một phần thành công';
//       default:
//         return 'Không xác định';
//     }
//   };

//   const getOrderStatusFromStopStatus = stopStatus => {
//     const status = parseInt(stopStatus);
//     switch (status) {
//       case 1:
//         return 'delivering';
//       case 2:
//         return 'success';
//       case 3:
//         return 'failed';
//       case 4:
//         return 'retry';
//       default:
//         return 'delivering';
//     }
//   };

//   const getStatusConfig = status => {
//     switch (status) {
//       case 'pending':
//         return {
//           bg: '#F3F4F6',
//           text: '#374151',
//           border: '#D1D5DB',
//           icon: 'time-outline',
//         };
//       case 'delivering':
//         return {
//           bg: '#FFF7ED',
//           text: '#EA580C',
//           border: '#FDBA74',
//           icon: 'car-outline',
//         };
//       case 'success':
//         return {
//           bg: '#F0FDF4',
//           text: '#15803D',
//           border: '#86EFAC',
//           icon: 'checkmark-circle-outline',
//         };
//       case 'failed':
//         return {
//           bg: '#FEF2F2',
//           text: '#DC2626',
//           border: '#FCA5A5',
//           icon: 'close-circle-outline',
//         };
//       case 'retry':
//         return {
//           bg: '#FEFCE8',
//           text: '#CA8A04',
//           border: '#FDE047',
//           icon: 'refresh-outline',
//         };
//       default:
//         return {
//           bg: '#F3F4F6',
//           text: '#374151',
//           border: '#D1D5DB',
//           icon: 'alert-circle-outline',
//         };
//     }
//   };

//   const getOrderStatusText = status => {
//     const texts = {
//       delivering: 'Đang vận chuyển',
//       success: 'Giao thành công',
//       failed: 'Giao thất bại',
//       retry: 'Giao lại',
//     };
//     return texts[status] || 'Không xác định';
//   };

//   const getTimelineIconName = (status, desc) => {
//     if (desc.includes('QR')) return 'qr-code-outline';
//     if (desc.includes('POD') || desc.includes('chữ ký'))
//       return 'camera-outline';
//     if (desc.includes('vận chuyển')) return 'car-outline';
//     if (desc.includes('hoàn tất') || desc.includes('Xác nhận'))
//       return 'checkmark-circle-outline';
//     return 'ellipse-outline';
//   };

//   const handleImagePress = imagePath => {
//     if (imagePath) {
//       const timestamp = new Date().getTime();
//       const baseUrl = `${API_URL_DELIVERY_IMAGE}/storage/${imagePath}?t=${timestamp}`;
//       setSelectedImage(baseUrl);
//       setImageModalVisible(true);
//     }
//   };

//   const InfoRow = ({ iconName, label, value, active }) => (
//     <View style={styles.infoRow}>
//       <Icon name={iconName} size={20} color="#DC2626" />
//       <View style={styles.infoContent}>
//         <Text
//           style={{
//             fontSize: 14,
//             color: '#4B5563',
//             fontWeight: active ? 'bold' : 'normal',
//           }}
//         >
//           {label}
//         </Text>
//         <Text
//           style={{
//             fontSize: 16,
//             color: active ? '#DC2626' : '#111827',
//             fontWeight: active ? 'bold' : 'normal',
//           }}
//         >
//           {value}
//         </Text>
//       </View>
//     </View>
//   );

//   const DetailItem = ({ iconName, label, value }) => (
//     <View style={styles.detailItem}>
//       <Icon
//         name={iconName}
//         size={16}
//         color="#DC2626"
//         style={styles.detailIcon}
//       />
//       <View style={styles.detailContent}>
//         <Text style={styles.detailLabel}>{label}</Text>
//         <Text style={styles.detailValue}>{value}</Text>
//       </View>
//     </View>
//   );

//   const TripDetailView = () => (
//     <SafeAreaProvider style={styles.container}>
//       <StatusBar barStyle="light-content" backgroundColor="#DC2626" />

//       <CustomHeader
//         title="Chi tiết chuyến xe"
//         showBack={true}
//         onBack={() => navigation.goBack()}
//         subtitle={`${selectedTrip.id}`}
//       />

//       <ScrollView
//         style={styles.scrollView}
//         showsVerticalScrollIndicator={false}
//       >
//         <View style={styles.content}>
//           <View style={styles.card}>
//             <InfoRow
//               iconName="car-outline"
//               label="Biển số xe"
//               value={selectedTrip.licensePlate}
//             />
//             <InfoRow
//               iconName="person-outline"
//               label="Tài xế"
//               value={selectedTrip.driver}
//             />
//             <InfoRow
//               iconName="call-outline"
//               label="SĐT Tài xế"
//               value={selectedTrip.driverPhone}
//             />
//             <InfoRow
//               iconName="people-outline"
//               label="NV giao nhận"
//               value={selectedTrip.deliveryStaff}
//             />
//             <InfoRow
//               iconName="call-outline"
//               label="SĐT NV giao nhận"
//               value={selectedTrip.deliveryPhone}
//             />
//             {/* <InfoRow
//               iconName="time-outline"
//               label="Giờ bắt đầu"
//               value={formatDateTime(selectedTrip.startTime)}
//             /> */}
//             <InfoRow
//               iconName="alert-circle-outline"
//               label="Trạng thái chuyến"
//               value={selectedTrip.status}
//               active={true}
//             />
//             <InfoRow
//               iconName="cube-outline"
//               label="Tải trọng"
//               value={`${selectedTrip.capacityUsed}/${selectedTrip.capacity} thùng`}
//             />
//           </View>

//           <Text style={styles.sectionTitle}>
//             Danh sách đơn hàng ({selectedTrip.orders.length})
//           </Text>

//           {selectedTrip.orders.map((order, index) => {
//             const statusConfig = getStatusConfig(order.status);
//             return (
//               <TouchableOpacity
//                 key={index}
//                 style={styles.orderCard}
//                 activeOpacity={0.7}
//                 onPress={async () => {
//                   setSelectedOrder(order);
//                   setCurrentScreen('order-timeline');

//                   // Fetch timeline data
//                   const timelineData = await fetchTimelineData(order.stopCode);
//                   if (timelineData) {
//                     setSelectedOrder({
//                       ...order,
//                       timeline: timelineData.timeline || [],
//                       confirmation: timelineData.confirmation || null,
//                     });
//                   }
//                 }}
//               >
//                 <View style={styles.orderHeader}>
//                   <Text style={styles.orderId}>{order.id}</Text>
//                   <Icon
//                     name="chevron-forward-outline"
//                     size={20}
//                     color="#9CA3AF"
//                   />
//                 </View>

//                 <View
//                   style={[
//                     styles.statusBadge,
//                     {
//                       backgroundColor: statusConfig.bg,
//                       borderColor: statusConfig.border,
//                     },
//                   ]}
//                 >
//                   <Icon
//                     name={statusConfig.icon}
//                     size={16}
//                     color={statusConfig.text}
//                   />
//                   <Text
//                     style={[styles.statusText, { color: statusConfig.text }]}
//                   >
//                     {getOrderStatusText(order.status)}
//                   </Text>
//                 </View>

//                 <View style={styles.orderDetails}>
//                   <View style={styles.orderDetailRow}>
//                     <Icon name="person-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderCustomer}>{order.customer}</Text>
//                   </View>

//                   <View style={styles.orderDetailRow}>
//                     <Icon name="location-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderAddress}>{order.address}</Text>
//                   </View>

//                   <View style={styles.orderDetailRow}>
//                     <Icon name="call-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderPhone}>{order.phone}</Text>
//                   </View>

//                   <View style={styles.orderDetailRow}>
//                     <Icon name="cube-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderCustomer}>
//                       Số thùng: {order.productCount}
//                     </Text>
//                   </View>

//                   <View style={styles.orderFooter}>
//                     <Text style={styles.codText}>
//                       Tổng tiền: {order.cod.toLocaleString('vi-VN')} đ
//                     </Text>
//                     {order.note && (
//                       <Text style={styles.noteText}>📝 {order.note}</Text>
//                     )}
//                   </View>
//                 </View>
//               </TouchableOpacity>
//             );
//           })}
//         </View>
//       </ScrollView>
//     </SafeAreaProvider>
//   );

//   const OrderTimelineView = () => {
//     const statusConfig = getStatusConfig(selectedOrder.status);
//     const confirmation = selectedOrder.confirmation;

//     return (
//       <SafeAreaProvider style={styles.container}>
//         <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
//         {/* 
//         <View style={styles.header}>
//           <TouchableOpacity
//             style={styles.backButton}
//             onPress={() => setCurrentScreen('trip-detail')}
//           >
//             <Icon name="arrow-back-outline" size={20} color="#FFFFFF" />
//             <Text style={styles.backText}>Quay lại</Text>
//           </TouchableOpacity>

//           <View style={styles.timelineHeader}>
//             <View>
//               <Text style={styles.headerTitle}>Timeline Đơn hàng</Text>
//               <Text style={styles.headerSubtitle}>Mã: {selectedOrder.id}</Text>
//             </View>
//             <View
//               style={[
//                 styles.statusBadgeHeader,
//                 {
//                   backgroundColor: statusConfig.bg,
//                   borderColor: statusConfig.border,
//                 },
//               ]}
//             >
//               <Text
//                 style={[styles.statusTextHeader, { color: statusConfig.text }]}
//               >
//                 {getOrderStatusText(selectedOrder.status)}
//               </Text>
//             </View>
//           </View>
//         </View> */}

//         <CustomHeader
//           title="Timeline Đơn hàng"
//           showBack={true}
//           onBack={() => navigation.goBack()}
//         />

//         <ScrollView
//           style={styles.scrollView}
//           showsVerticalScrollIndicator={false}
//         >
//           <View style={styles.content}>
//             <View style={styles.card}>
//               <DetailItem
//                 iconName="cube-outline"
//                 label="Mã đơn"
//                 value={selectedOrder.id}
//               />
//               <DetailItem
//                 iconName="person-outline"
//                 label="Khách hàng"
//                 value={selectedOrder.customer}
//               />
//               <DetailItem
//                 iconName="location-outline"
//                 label="Địa chỉ"
//                 value={selectedOrder.address}
//               />
//               <DetailItem
//                 iconName="call-outline"
//                 label="SĐT"
//                 value={selectedOrder.phone}
//               />
//               <View style={styles.codRow}>
//                 <Text style={styles.codTextBold}>
//                   Tổng số tiền: {selectedOrder.cod.toLocaleString('vi-VN')} đ
//                 </Text>
//                 <Text style={styles.codTextBold}>
//                   Số thùng: {selectedOrder.productCount}
//                 </Text>
//               </View>
//               {selectedOrder.note && (
//                 <Text style={styles.noteTextYellow}>
//                   📝 {selectedOrder.note}
//                 </Text>
//               )}
//             </View>

//             {selectedOrder.products.length > 0 && (
//               <>
//                 <Text style={styles.sectionTitle}>
//                   Sản phẩm ({selectedOrder.products.length})
//                 </Text>
//                 <View style={styles.card}>
//                   {selectedOrder.products.map((product, index) => (
//                     <View key={index} style={styles.productRow}>
//                       <Icon name="cube-outline" size={16} color="#6B7280" />
//                       <View style={styles.productInfo}>
//                         <Text style={styles.productName}>{product.name}</Text>
//                         <Text style={styles.productQuantity}>
//                           SL: {product.quantity} {product.unit}
//                         </Text>
//                       </View>
//                     </View>
//                   ))}
//                 </View>
//               </>
//             )}

//             <Text style={styles.sectionTitle}>Quy trình xử lý</Text>

//             {timelineLoading ? (
//               <View style={styles.card}>
//                 <ActivityIndicator size="large" color="#DC2626" />
//                 <Text style={styles.loadingText}>Đang tải timeline...</Text>
//               </View>
//             ) : (
//               <View style={styles.card}>
//                 {selectedOrder.timeline && selectedOrder.timeline.length > 0 ? (
//                   <View>
//                     {selectedOrder.timeline.map((item, index) => (
//                       <View key={item.id} style={styles.timelineItem}>
//                         <View style={styles.timelineIconContainer}>
//                           <View style={styles.timelineIconCircle}>
//                             <Icon
//                               name={getTimelineIconName(item.status, item.desc)}
//                               size={20}
//                               color="#FFFFFF"
//                             />
//                           </View>
//                           {index < selectedOrder.timeline.length - 1 && (
//                             <View style={styles.timelineLine} />
//                           )}
//                         </View>

//                         <View style={styles.timelineContent}>
//                           <View style={styles.timelineBox}>
//                             <View style={styles.timelineBoxHeader}>
//                               <Text style={styles.timelineStep}>
//                                 {item.desc}
//                               </Text>
//                               <Text style={styles.timelineTime}>
//                                 {item.happened_at}
//                               </Text>
//                             </View>

//                             {/* Hiển thị ảnh POD và chữ ký nếu là bước cuối */}
//                             {index === selectedOrder.timeline.length - 1 &&
//                               confirmation && (
//                                 <View style={styles.confirmationInfo}>
//                                   {confirmation.confirmation_image_path && (
//                                     <TouchableOpacity
//                                       style={styles.imageButton}
//                                       onPress={() =>
//                                         handleImagePress(
//                                           confirmation.confirmation_image_path,
//                                         )
//                                       }
//                                     >
//                                       <Icon
//                                         name="camera-outline"
//                                         size={16}
//                                         color="#2563EB"
//                                       />
//                                       <Text style={styles.imageButtonText}>
//                                         Xem ảnh POD
//                                       </Text>
//                                     </TouchableOpacity>
//                                   )}

//                                   {confirmation.confirmation_signature_path && (
//                                     <TouchableOpacity
//                                       style={styles.imageButton}
//                                       onPress={() =>
//                                         handleImagePress(
//                                           confirmation.confirmation_signature_path,
//                                         )
//                                       }
//                                     >
//                                       <Icon
//                                         name="pencil-outline"
//                                         size={16}
//                                         color="#15803D"
//                                       />
//                                       <Text style={styles.imageButtonText}>
//                                         Xem chữ ký
//                                       </Text>
//                                     </TouchableOpacity>
//                                   )}

//                                   {confirmation.status && (
//                                     <View style={styles.resultContainer}>
//                                       <View
//                                         style={[
//                                           styles.resultBadge,
//                                           {
//                                             backgroundColor:
//                                               confirmation.status === 'success'
//                                                 ? '#F0FDF4'
//                                                 : confirmation.status ===
//                                                   'failed'
//                                                 ? '#FEF2F2'
//                                                 : '#FEFCE8',
//                                           },
//                                         ]}
//                                       >
//                                         <Icon
//                                           name={
//                                             confirmation.status === 'success'
//                                               ? 'checkmark-circle-outline'
//                                               : confirmation.status === 'failed'
//                                               ? 'close-circle-outline'
//                                               : 'refresh-outline'
//                                           }
//                                           size={16}
//                                           color={
//                                             confirmation.status === 'success'
//                                               ? '#15803D'
//                                               : confirmation.status === 'failed'
//                                               ? '#DC2626'
//                                               : '#CA8A04'
//                                           }
//                                         />
//                                         <Text
//                                           style={[
//                                             styles.resultText,
//                                             {
//                                               color:
//                                                 confirmation.status ===
//                                                 'success'
//                                                   ? '#15803D'
//                                                   : confirmation.status ===
//                                                     'failed'
//                                                   ? '#DC2626'
//                                                   : '#CA8A04',
//                                             },
//                                           ]}
//                                         >
//                                           {confirmation.status === 'success'
//                                             ? 'Giao thành công'
//                                             : confirmation.status === 'failed'
//                                             ? 'Giao thất bại'
//                                             : 'Giao lại'}
//                                         </Text>
//                                       </View>
//                                       {confirmation.failure_reason && (
//                                         <Text style={styles.reasonText}>
//                                           <Text style={styles.reasonLabel}>
//                                             Lý do:
//                                           </Text>{' '}
//                                           {confirmation.failure_reason}
//                                         </Text>
//                                       )}
//                                     </View>
//                                   )}
//                                 </View>
//                               )}
//                           </View>
//                         </View>
//                       </View>
//                     ))}
//                   </View>
//                 ) : (
//                   <View style={styles.emptyTimeline}>
//                     <Icon
//                       name="alert-circle-outline"
//                       size={64}
//                       color="#D1D5DB"
//                     />
//                     <Text style={styles.emptyText}>
//                       Chưa có dữ liệu timeline
//                     </Text>
//                   </View>
//                 )}
//               </View>
//             )}
//           </View>
//         </ScrollView>

//         {/* Modal hiển thị ảnh */}
//         <Modal
//           visible={imageModalVisible}
//           transparent={true}
//           animationType="fade"
//           onRequestClose={() => setImageModalVisible(false)}
//         >
//           <View style={styles.modalContainer}>
//             <TouchableOpacity
//               style={styles.modalClose}
//               onPress={() => setImageModalVisible(false)}
//             >
//               <Icon name="close-circle" size={36} color="#FFFFFF" />
//             </TouchableOpacity>
//             <Image
//               source={{ uri: selectedImage }}
//               style={styles.modalImage}
//               resizeMode="contain"
//             />
//           </View>
//         </Modal>
//       </SafeAreaProvider>
//     );
//   };

//   if (loading) {
//     return (
//       <View style={styles.container}>
//         <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
//         <CustomHeader
//           title="Chi tiết chuyến xe"
//           showBack={true}
//           onBack={() => navigation.goBack()}
//         />
//         <View style={styles.loadingContainer}>
//           <ActivityIndicator size="large" color="#DC2626" />
//           <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
//         </View>
//       </View>
//     );
//   }

//   if (!selectedTrip) {
//     return (
//       <View style={styles.container}>
//         <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
//         <CustomHeader
//           title="Chi tiết chuyến xe"
//           showBack={true}
//           onBack={() => navigation.goBack()}
//         />
//         <View style={styles.emptyContainer}>
//           <Icon name="alert-circle-outline" size={64} color="#DC2626" />
//           <Text style={styles.emptyTitle}>Không tìm thấy dữ liệu</Text>
//           <Text style={styles.emptyText}>
//             Không thể tải thông tin chuyến xe
//           </Text>
//         </View>
//       </View>
//     );
//   }

//   return currentScreen === 'trip-detail' ? (
//     <TripDetailView />
//   ) : (
//     <OrderTimelineView />
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#F9FAFB',
//   },
//   loadingContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//   },
//   loadingText: {
//     marginTop: 12,
//     fontSize: 14,
//     color: '#666',
//   },
//   emptyContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     paddingHorizontal: 32,
//   },
//   emptyTitle: {
//     fontSize: 18,
//     fontWeight: '700',
//     color: '#1F2937',
//     marginTop: 16,
//     marginBottom: 8,
//   },
//   emptyText: {
//     fontSize: 14,
//     color: '#6B7280',
//     textAlign: 'center',
//   },
//   header: {
//     backgroundColor: '#DC2626',
//     paddingHorizontal: 16,
//     paddingVertical: 16,
//     elevation: 4,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.1,
//     shadowRadius: 4,
//   },
//   backButton: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 8,
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 8,
//     marginBottom: 12,
//   },
//   backText: {
//     fontSize: 16,
//     fontWeight: '500',
//     color: '#FFFFFF',
//   },
//   timelineHeader: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//   },
//   headerTitle: {
//     fontSize: 20,
//     fontWeight: 'bold',
//     color: '#FFFFFF',
//   },
//   headerSubtitle: {
//     fontSize: 14,
//     color: '#FFFFFF',
//     opacity: 0.9,
//     marginTop: 2,
//   },
//   statusBadgeHeader: {
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//     borderRadius: 8,
//     borderWidth: 2,
//   },
//   statusTextHeader: {
//     fontSize: 14,
//     fontWeight: '600',
//   },
//   scrollView: {
//     flex: 1,
//   },
//   content: {
//     padding: 16,
//   },
//   card: {
//     backgroundColor: '#FFFFFF',
//     borderRadius: 16,
//     padding: 16,
//     marginBottom: 16,
//     elevation: 2,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 1 },
//     shadowOpacity: 0.05,
//     shadowRadius: 2,
//   },
//   infoRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 12,
//     paddingVertical: 12,
//     borderBottomWidth: 1,
//     borderBottomColor: '#F3F4F6',
//   },
//   infoContent: {
//     flex: 1,
//   },
//   sectionTitle: {
//     fontSize: 18,
//     fontWeight: 'bold',
//     color: '#1F2937',
//     marginBottom: 12,
//     paddingHorizontal: 4,
//   },
//   orderCard: {
//     backgroundColor: '#FFFFFF',
//     borderRadius: 16,
//     padding: 16,
//     marginBottom: 12,
//     elevation: 2,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 1 },
//     shadowOpacity: 0.05,
//     shadowRadius: 2,
//   },
//   orderHeader: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     marginBottom: 12,
//   },
//   orderId: {
//     fontSize: 18,
//     fontWeight: 'bold',
//     color: '#2563EB',
//   },
//   statusBadge: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 6,
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//     borderRadius: 8,
//     borderWidth: 1,
//     alignSelf: 'flex-start',
//     marginBottom: 12,
//   },
//   statusText: {
//     fontSize: 14,
//     fontWeight: '500',
//   },
//   orderDetails: {
//     gap: 10,
//   },
//   orderDetailRow: {
//     flexDirection: 'row',
//     alignItems: 'flex-start',
//     gap: 8,
//   },
//   orderCustomer: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#1F2937',
//     flex: 1,
//   },
//   orderAddress: {
//     fontSize: 14,
//     color: '#4B5563',
//     flex: 1,
//   },
//   orderPhone: {
//     fontSize: 14,
//     color: '#4B5563',
//   },
//   orderFooter: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     paddingTop: 12,
//     borderTopWidth: 1,
//     borderTopColor: '#F3F4F6',
//   },
//   codText: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#374151',
//   },
//   noteText: {
//     fontSize: 12,
//     color: '#EA580C',
//     fontStyle: 'italic',
//   },
//   detailItem: {
//     flexDirection: 'row',
//     alignItems: 'flex-start',
//     gap: 8,
//     marginBottom: 10,
//   },
//   detailIcon: {
//     marginTop: 2,
//   },
//   detailContent: {
//     flex: 1,
//   },
//   detailLabel: {
//     fontSize: 12,
//     color: '#6B7280',
//   },
//   detailValue: {
//     fontSize: 14,
//     fontWeight: '500',
//     color: '#1F2937',
//     marginTop: 2,
//   },
//   codRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     paddingTop: 12,
//     borderTopWidth: 1,
//     borderTopColor: '#F3F4F6',
//   },
//   codTextBold: {
//     fontSize: 14,
//     fontWeight: 'bold',
//     color: '#374151',
//   },
//   noteTextYellow: {
//     fontSize: 12,
//     color: '#CA8A04',
//     fontStyle: 'italic',
//     marginTop: 8,
//   },
//   productRow: {
//     flexDirection: 'row',
//     alignItems: 'flex-start',
//     gap: 8,
//     paddingVertical: 8,
//     borderBottomWidth: 1,
//     borderBottomColor: '#F3F4F6',
//   },
//   productInfo: {
//     flex: 1,
//   },
//   productName: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#1F2937',
//     marginBottom: 4,
//   },
//   productQuantity: {
//     fontSize: 12,
//     color: '#6B7280',
//   },
//   timelineItem: {
//     flexDirection: 'row',
//     gap: 12,
//     marginBottom: 16,
//   },
//   timelineIconContainer: {
//     alignItems: 'center',
//   },
//   timelineIconCircle: {
//     width: 44,
//     height: 44,
//     borderRadius: 22,
//     backgroundColor: '#2563EB',
//     alignItems: 'center',
//     justifyContent: 'center',
//     elevation: 2,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 2 },
//     shadowOpacity: 0.1,
//     shadowRadius: 4,
//     zIndex: 10,
//   },
//   timelineLine: {
//     position: 'absolute',
//     top: 44,
//     width: 2,
//     height: '100%',
//     backgroundColor: '#E5E7EB',
//   },
//   timelineContent: {
//     flex: 1,
//     paddingBottom: 16,
//   },
//   timelineBox: {
//     backgroundColor: '#F9FAFB',
//     borderRadius: 12,
//     padding: 12,
//     borderWidth: 1,
//     borderColor: '#E5E7EB',
//   },
//   timelineBoxHeader: {
//     flexDirection: 'row',
//     alignItems: 'flex-start',
//     justifyContent: 'space-between',
//     marginBottom: 8,
//   },
//   timelineStep: {
//     fontSize: 14,
//     fontWeight: 'bold',
//     color: '#1F2937',
//     flex: 1,
//   },
//   timelineTime: {
//     fontSize: 12,
//     color: '#6B7280',
//     marginLeft: 8,
//   },
//   confirmationInfo: {
//     marginTop: 12,
//     gap: 8,
//   },
//   imageButton: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 8,
//     backgroundColor: '#FFFFFF',
//     paddingHorizontal: 12,
//     paddingVertical: 8,
//     borderRadius: 8,
//     borderWidth: 1,
//     borderColor: '#E5E7EB',
//   },
//   imageButtonText: {
//     fontSize: 13,
//     fontWeight: '500',
//     color: '#374151',
//   },
//   resultContainer: {
//     marginTop: 8,
//   },
//   resultBadge: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 6,
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//     borderRadius: 8,
//     alignSelf: 'flex-start',
//   },
//   resultText: {
//     fontSize: 14,
//     fontWeight: '600',
//   },
//   reasonText: {
//     fontSize: 12,
//     color: '#4B5563',
//     marginTop: 8,
//   },
//   reasonLabel: {
//     fontWeight: '600',
//   },
//   emptyTimeline: {
//     alignItems: 'center',
//     paddingVertical: 48,
//   },
//   modalContainer: {
//     flex: 1,
//     backgroundColor: '#999',
//     justifyContent: 'center',
//     alignItems: 'center',
//   },
//   modalClose: {
//     position: 'absolute',
//     top: 50,
//     right: 20,
//     zIndex: 10,
//   },
//   modalImage: {
//     width: '100%',
//     height: '100%',
//   },
// });

// export default TripReportScreen;


// import React, { useState, useEffect } from 'react';
// import {
//   View,
//   Text,
//   ScrollView,
//   TouchableOpacity,
//   StyleSheet,
//   StatusBar,
//   ActivityIndicator,
//   Alert,
// } from 'react-native';
// import Icon from 'react-native-vector-icons/Ionicons';
// import CustomHeader from '../../components/CustomHeader';
// import { useRoute, useNavigation } from '@react-navigation/native';
// import { getApiDelivery } from '../../utils/ApiUtils';
// import { ApiUrl } from '../../constant/ApiConfig';
// import { SafeAreaProvider } from 'react-native-safe-area-context';

// const TripDetailScreen = () => {
//   const route = useRoute();
//   const navigation = useNavigation();

//   const { tripId, vehicle, driver, tripCode, capacity, capacityUsed, stops } =
//     route.params || {};

//   const [selectedTrip, setSelectedTrip] = useState(null);
//   const [loading, setLoading] = useState(true);

//   useEffect(() => {
//     if (tripId) {
//       fetchTripDetails();
//     } else {
//       Alert.alert('Lỗi', 'Không tìm thấy thông tin chuyến xe');
//       navigation.goBack();
//     }
//   }, [tripId]);

//   const fetchTripDetails = async () => {
//     try {
//       setLoading(true);
//       console.log('===== FETCH TRIP DETAILS START =====');
//       console.log('tripId nhận vào:', tripId);

//       const response = await getApiDelivery(ApiUrl.ALLTRIP);
//       console.log('Response từ API:', response);

//       const data = JSON.parse(response);
//       console.log('JSON parsed:', data);

//       if (data.success && data.data && data.data.trips) {
//         console.log('Danh sách trips:', data.data.trips);

//         const trip = data.data.trips.find(
//           t => String(t.trip_id) === String(tripId),
//         );
//         console.log('Trip tìm thấy:', trip);

//         if (trip) {
//           const transformedTrip = {
//             id: tripCode,
//             tripId: trip.trip_id,
//             licensePlate: trip.vehicle?.bien_so || vehicle,
//             driver: trip.driver?.name || driver,
//             driverPhone: trip.driver?.phone || 'N/A',
//             deliveryStaff: trip.NV_giao_nhan?.name || 'Chưa có thông tin',
//             deliveryPhone: trip.NV_giao_nhan?.phone || 'N/A',
//             startTime: trip.trip_date || 'N/A',
//             endTime: trip.updated_at || null,
//             status: getStatusText(trip.status),
//             capacity: capacity || trip.capacity,
//             capacityUsed: capacityUsed || trip.capacity_used,
//             orders: transformOrders(trip.stops || []),
//           };

//           console.log('Transformed Trip:', transformedTrip);
//           setSelectedTrip(transformedTrip);
//         } else {
//           console.warn('Không tìm thấy trip với tripId:', tripId);
//           Alert.alert('Lỗi', 'Không tìm thấy thông tin chuyến xe');
//         }
//       } else {
//         console.warn('API success = false hoặc không có data.trips');
//       }
//     } catch (error) {
//       console.error('Error fetching trip details:', error);
//       Alert.alert('Lỗi', 'Không thể tải dữ liệu chuyến xe');
//     } finally {
//       console.log('===== FETCH TRIP DETAILS END =====');
//       setLoading(false);
//     }
//   };

//   const transformOrders = stops => {
//     return stops.map(stop => {
//       const order = stop.order || {};
//       const totalQuantity =
//         stop.products_stop?.reduce((sum, product) => {
//           return sum + parseInt(product.quantity || 0);
//         }, 0) || 0;

//       return {
//         id: order.tracking_number || 'N/A',
//         orderId: order.order_id,
//         stopCode: stop.stop_code,
//         customer: order.customer_name || 'Chưa có thông tin',
//         address: order.delivery_address || 'N/A',
//         phone: order.customer_phone || 'N/A',
//         status: getOrderStatusFromStopStatus(stop.stop_status),
//         cod: parseInt(order.total_price || 0),
//         note: stop.note_fail || '',
//         products: stop.products_stop || [],
//         productCount: totalQuantity,
//         podImage: stop.pod_image_url,
//         qrCode: stop.qr_code_stop,
//       };
//     });
//   };

//   const getStatusText = statusCode => {
//     const code = statusCode?.toString();
//     switch (code) {
//       case '10':
//         return 'Giao hàng thất bại';
//       case '7':
//         return 'Giao hàng thành công';
//       case '9':
//         return 'Đang giao hàng';
//       case '8':
//         return 'Chờ giao hàng';
//       case '13':
//         return 'Một phần thành công';
//       default:
//         return 'Không xác định';
//     }
//   };

//   const getOrderStatusFromStopStatus = stopStatus => {
//     const status = parseInt(stopStatus);
//     switch (status) {
//       case 1:
//         return 'delivering';
//       case 2:
//         return 'success';
//       case 3:
//         return 'failed';
//       case 4:
//         return 'retry';
//       default:
//         return 'delivering';
//     }
//   };

//   const getStatusConfig = status => {
//     switch (status) {
//       case 'pending':
//         return {
//           bg: '#F3F4F6',
//           text: '#374151',
//           border: '#D1D5DB',
//           icon: 'time-outline',
//         };
//       case 'delivering':
//         return {
//           bg: '#FFF7ED',
//           text: '#EA580C',
//           border: '#FDBA74',
//           icon: 'car-outline',
//         };
//       case 'success':
//         return {
//           bg: '#F0FDF4',
//           text: '#15803D',
//           border: '#86EFAC',
//           icon: 'checkmark-circle-outline',
//         };
//       case 'failed':
//         return {
//           bg: '#FEF2F2',
//           text: '#DC2626',
//           border: '#FCA5A5',
//           icon: 'close-circle-outline',
//         };
//       case 'retry':
//         return {
//           bg: '#FEFCE8',
//           text: '#CA8A04',
//           border: '#FDE047',
//           icon: 'refresh-outline',
//         };
//       default:
//         return {
//           bg: '#F3F4F6',
//           text: '#374151',
//           border: '#D1D5DB',
//           icon: 'alert-circle-outline',
//         };
//     }
//   };

//   const getOrderStatusText = status => {
//     const texts = {
//       delivering: 'Đang vận chuyển',
//       success: 'Giao thành công',
//       failed: 'Giao thất bại',
//       retry: 'Giao lại',
//     };
//     return texts[status] || 'Không xác định';
//   };

//   const handleOrderPress = order => {
//     navigation.navigate('OrderTimelineScreen', {
//       order: order,
//       tripId: tripId,
//     });
//   };

//   const InfoRow = ({ iconName, label, value, active }) => (
//     <View style={styles.infoRow}>
//       <Icon name={iconName} size={20} color="#DC2626" />
//       <View style={styles.infoContent}>
//         <Text
//           style={{
//             fontSize: 14,
//             color: '#4B5563',
//             fontWeight: active ? 'bold' : 'normal',
//           }}
//         >
//           {label}
//         </Text>
//         <Text
//           style={{
//             fontSize: 16,
//             color: active ? '#DC2626' : '#111827',
//             fontWeight: active ? 'bold' : 'normal',
//           }}
//         >
//           {value}
//         </Text>
//       </View>
//     </View>
//   );

//   if (loading) {
//     return (
//       <View style={styles.container}>
//         <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
//         <CustomHeader
//           title="Chi tiết chuyến xe"
//           showBack={true}
//           onBack={() => navigation.goBack()}
//         />
//         <View style={styles.loadingContainer}>
//           <ActivityIndicator size="large" color="#DC2626" />
//           <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
//         </View>
//       </View>
//     );
//   }

//   if (!selectedTrip) {
//     return (
//       <View style={styles.container}>
//         <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
//         <CustomHeader
//           title="Chi tiết chuyến xe"
//           showBack={true}
//           onBack={() => navigation.goBack()}
//         />
//         <View style={styles.emptyContainer}>
//           <Icon name="alert-circle-outline" size={64} color="#DC2626" />
//           <Text style={styles.emptyTitle}>Không tìm thấy dữ liệu</Text>
//           <Text style={styles.emptyText}>
//             Không thể tải thông tin chuyến xe
//           </Text>
//         </View>
//       </View>
//     );
//   }

//   return (
//     <SafeAreaProvider style={styles.container}>
//       <StatusBar barStyle="light-content" backgroundColor="#DC2626" />

//       <CustomHeader
//         title="Chi tiết chuyến xe"
//         showBack={true}
//         onBack={() => navigation.goBack()}
//         subtitle={`Mã: ${selectedTrip.id}`}
//       />

//       <ScrollView
//         style={styles.scrollView}
//         showsVerticalScrollIndicator={false}
//       >
//         <View style={styles.content}>
//           <View style={styles.card}>
//             <InfoRow
//               iconName="car-outline"
//               label="Biển số xe"
//               value={selectedTrip.licensePlate}
//             />
//             <InfoRow
//               iconName="person-outline"
//               label="Tài xế"
//               value={selectedTrip.driver}
//             />
//             <InfoRow
//               iconName="call-outline"
//               label="SĐT Tài xế"
//               value={selectedTrip.driverPhone}
//             />
//             <InfoRow
//               iconName="people-outline"
//               label="NV giao nhận"
//               value={selectedTrip.deliveryStaff}
//             />
//             <InfoRow
//               iconName="call-outline"
//               label="SĐT NV giao nhận"
//               value={selectedTrip.deliveryPhone}
//             />
//             <InfoRow
//               iconName="alert-circle-outline"
//               label="Trạng thái chuyến"
//               value={selectedTrip.status}
//               active={true}
//             />
//             <InfoRow
//               iconName="cube-outline"
//               label="Tải trọng"
//               value={`${selectedTrip.capacityUsed}/${selectedTrip.capacity} thùng`}
//             />
//           </View>

//           <Text style={styles.sectionTitle}>
//             Danh sách đơn hàng ({selectedTrip.orders.length})
//           </Text>

//           {selectedTrip.orders.map((order, index) => {
//             const statusConfig = getStatusConfig(order.status);
//             return (
//               <TouchableOpacity
//                 key={index}
//                 style={styles.orderCard}
//                 activeOpacity={0.7}
//                 onPress={() => handleOrderPress(order)}
//               >
//                 <View style={styles.orderHeader}>
//                   <Text style={styles.orderId}>{order.id}</Text>
//                   <Icon
//                     name="chevron-forward-outline"
//                     size={20}
//                     color="#9CA3AF"
//                   />
//                 </View>

//                 <View
//                   style={[
//                     styles.statusBadge,
//                     {
//                       backgroundColor: statusConfig.bg,
//                       borderColor: statusConfig.border,
//                     },
//                   ]}
//                 >
//                   <Icon
//                     name={statusConfig.icon}
//                     size={16}
//                     color={statusConfig.text}
//                   />
//                   <Text
//                     style={[styles.statusText, { color: statusConfig.text }]}
//                   >
//                     {getOrderStatusText(order.status)}
//                   </Text>
//                 </View>

//                 <View style={styles.orderDetails}>
//                   <View style={styles.orderDetailRow}>
//                     <Icon name="person-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderCustomer}>{order.customer}</Text>
//                   </View>

//                   <View style={styles.orderDetailRow}>
//                     <Icon name="location-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderAddress}>{order.address}</Text>
//                   </View>

//                   <View style={styles.orderDetailRow}>
//                     <Icon name="call-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderPhone}>{order.phone}</Text>
//                   </View>

//                   <View style={styles.orderDetailRow}>
//                     <Icon name="cube-outline" size={16} color="#6B7280" />
//                     <Text style={styles.orderCustomer}>
//                       Số thùng: {order.productCount}
//                     </Text>
//                   </View>

//                   <View style={styles.orderFooter}>
//                     <Text style={styles.codText}>
//                       Tổng tiền: {order.cod.toLocaleString('vi-VN')} đ
//                     </Text>
//                     {order.note && (
//                       <Text style={styles.noteText}>📝 {order.note}</Text>
//                     )}
//                   </View>
//                 </View>
//               </TouchableOpacity>
//             );
//           })}
//         </View>
//       </ScrollView>
//     </SafeAreaProvider>
//   );
// };

// const styles = StyleSheet.create({
//   container: {
//     flex: 1,
//     backgroundColor: '#F9FAFB',
//   },
//   loadingContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//   },
//   loadingText: {
//     marginTop: 12,
//     fontSize: 14,
//     color: '#666',
//   },
//   emptyContainer: {
//     flex: 1,
//     justifyContent: 'center',
//     alignItems: 'center',
//     paddingHorizontal: 32,
//   },
//   emptyTitle: {
//     fontSize: 18,
//     fontWeight: '700',
//     color: '#1F2937',
//     marginTop: 16,
//     marginBottom: 8,
//   },
//   emptyText: {
//     fontSize: 14,
//     color: '#6B7280',
//     textAlign: 'center',
//   },
//   scrollView: {
//     flex: 1,
//   },
//   content: {
//     padding: 16,
//   },
//   card: {
//     backgroundColor: '#FFFFFF',
//     borderRadius: 16,
//     padding: 16,
//     marginBottom: 16,
//     elevation: 2,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 1 },
//     shadowOpacity: 0.05,
//     shadowRadius: 2,
//   },
//   infoRow: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 12,
//     paddingVertical: 12,
//     borderBottomWidth: 1,
//     borderBottomColor: '#F3F4F6',
//   },
//   infoContent: {
//     flex: 1,
//   },
//   sectionTitle: {
//     fontSize: 18,
//     fontWeight: 'bold',
//     color: '#1F2937',
//     marginBottom: 12,
//     paddingHorizontal: 4,
//   },
//   orderCard: {
//     backgroundColor: '#FFFFFF',
//     borderRadius: 16,
//     padding: 16,
//     marginBottom: 12,
//     elevation: 2,
//     shadowColor: '#000',
//     shadowOffset: { width: 0, height: 1 },
//     shadowOpacity: 0.05,
//     shadowRadius: 2,
//   },
//   orderHeader: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     marginBottom: 12,
//   },
//   orderId: {
//     fontSize: 18,
//     fontWeight: 'bold',
//     color: '#2563EB',
//   },
//   statusBadge: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     gap: 6,
//     paddingHorizontal: 12,
//     paddingVertical: 6,
//     borderRadius: 8,
//     borderWidth: 1,
//     alignSelf: 'flex-start',
//     marginBottom: 12,
//   },
//   statusText: {
//     fontSize: 14,
//     fontWeight: '500',
//   },
//   orderDetails: {
//     gap: 10,
//   },
//   orderDetailRow: {
//     flexDirection: 'row',
//     alignItems: 'flex-start',
//     gap: 8,
//   },
//   orderCustomer: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#1F2937',
//     flex: 1,
//   },
//   orderAddress: {
//     fontSize: 14,
//     color: '#4B5563',
//     flex: 1,
//   },
//   orderPhone: {
//     fontSize: 14,
//     color: '#4B5563',
//   },
//   orderFooter: {
//     flexDirection: 'row',
//     alignItems: 'center',
//     justifyContent: 'space-between',
//     paddingTop: 12,
//     borderTopWidth: 1,
//     borderTopColor: '#F3F4F6',
//   },
//   codText: {
//     fontSize: 14,
//     fontWeight: '600',
//     color: '#374151',
//   },
//   noteText: {
//     fontSize: 12,
//     color: '#EA580C',
//     fontStyle: 'italic',
//   },
// });

// export default TripDetailScreen;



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
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import CustomHeader from '../../components/CustomHeader';
import { useRoute, useNavigation } from '@react-navigation/native';
import { getApiDelivery } from '../../utils/ApiUtils';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const TripDetailScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();

  const { tripId, vehicle, driver, tripCode, capacity, capacityUsed, stops } =
    route.params || {};

  const [selectedTrip, setSelectedTrip] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (tripId) {
      fetchTripDetails();
    } else {
      Alert.alert('Lỗi', 'Không tìm thấy thông tin chuyến xe');
      navigation.goBack();
    }
  }, [tripId]);

  const fetchTripDetails = async () => {
    try {
      setLoading(true);
      console.log('===== FETCH TRIP DETAILS START (DETAIL API) =====');
      console.log('tripId nhận vào:', tripId);

      // ✅ Dùng API chi tiết chuyến giao hàng
      const response = await getApiDelivery(`/delivery-trips/${tripId}`);
      console.log('Response từ API detail:', response);

      const data =
        typeof response === 'string' ? JSON.parse(response) : response;
      console.log('JSON parsed:', data);

      // ✅ Chuẩn hoá object trip giống bên DeliveryOrdersListScreen
      let trip = null;

      if (data?.success && data?.data?.trips) {
        // TH: backend trả { success, data: { trips: {...} } }
        trip = data.data.trips;
      } else if (data?.data?.trip) {
        // TH: backend trả { success, data: { trip: {...} } }
        trip = data.data.trip;
      } else if (data?.data) {
        // TH: backend trả { success, data: {...} }
        trip = data.data;
      } else {
        // fallback: response chính là trip
        trip = data;
      }

      console.log('Normalized trip object in TripDetailScreen:', trip);

      if (!trip || (!trip.stop && !trip.stops && !stops)) {
        console.warn('Trip không có danh sách stops:', trip);
        Alert.alert('Lỗi', 'Không thể tải thông tin chuyến xe');
        navigation.goBack();
        return;
      }

      // ✅ Ưu tiên stops từ API, fallback về stops truyền từ route
      const stopsArray = trip.stop || trip.stops || stops || [];
      console.log('Số lượng stops dùng để hiển thị:', stopsArray.length);

      const transformedTrip = {
        id: tripCode || trip.trip_code, // ưu tiên tripCode từ params, fallback trip.trip_code
        tripId: trip.trip_id,
        licensePlate: trip.vehicle?.bien_so || vehicle,
        driver: trip.driver?.name || driver,
        driverPhone: trip.driver?.phone || 'N/A',
        deliveryStaff: trip.NV_giao_nhan?.name || 'Chưa có thông tin',
        deliveryPhone: trip.NV_giao_nhan?.phone || 'N/A',
        startTime: trip.trip_date || 'N/A',
        endTime: trip.updated_at || null,
        status: getStatusText(trip.status),
        capacity: capacity || trip.capacity,
        capacityUsed: capacityUsed || trip.capacity_used,
        orders: transformOrders(stopsArray), // 🔁 dùng stopsArray
      };

      console.log('Transformed Trip:', transformedTrip);
      setSelectedTrip(transformedTrip);
    } catch (error) {
      console.error('Error fetching trip details:', error);
      Alert.alert('Lỗi', 'Không thể tải dữ liệu chuyến xe');
    } finally {
      console.log('===== FETCH TRIP DETAILS END =====');
      setLoading(false);
    }
  };

  const transformOrders = stops => {
    return (stops || []).map(stop => {
      const order = stop.order || {};
      const totalQuantity =
        stop.products_stop?.reduce((sum, product) => {
          return sum + parseInt(product.quantity || 0, 10);
        }, 0) || 0;

      return {
        id: order.tracking_number || 'N/A',
        orderId: order.order_id,
        stopCode: stop.stop_code,
        customer: order.customer_name || 'Chưa có thông tin',
        address: order.delivery_address || 'N/A',
        phone: order.customer_phone || 'N/A',
        status: getOrderStatusFromStopStatus(stop.stop_status),
        cod: parseInt(order.total_price || 0, 10),
        note: stop.note_fail || '',
        products: stop.products_stop || [],
        productCount: totalQuantity,
        podImage: stop.pod_image_url,
        qrCode: stop.qr_code_stop,
      };
    });
  };

  const getStatusText = statusCode => {
    const code = statusCode?.toString();
    switch (code) {
      case '10':
        return 'Giao hàng thất bại';
      case '7':
        return 'Giao hàng thành công';
      case '9':
        return 'Đang giao hàng';
      case '8':
        return 'Chờ giao hàng';
      case '13':
        return 'Một phần thành công';
      default:
        return 'Không xác định';
    }
  };

  const getOrderStatusFromStopStatus = stopStatus => {
    const status = parseInt(stopStatus, 10);
    switch (status) {
      case 1:
        return 'delivering';
      case 2:
        return 'success';
      case 3:
        return 'failed';
      case 4:
        return 'retry';
      default:
        return 'delivering';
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

  const handleOrderPress = order => {
    navigation.navigate('OrderTimelineScreen', {
      order: order,
      tripId: tripId,
    });
  };

  const InfoRow = ({ iconName, label, value, active }) => (
    <View style={styles.infoRow}>
      <Icon name={iconName} size={20} color="#DC2626" />
      <View style={styles.infoContent}>
        <Text
          style={{
            fontSize: 14,
            color: '#4B5563',
            fontWeight: active ? 'bold' : 'normal',
          }}
        >
          {label}
        </Text>
        <Text
          style={{
            fontSize: 16,
            color: active ? '#DC2626' : '#111827',
            fontWeight: active ? 'bold' : 'normal',
          }}
        >
          {value}
        </Text>
      </View>
    </View>
  );

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
        <CustomHeader
          title="Chi tiết chuyến xe"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#DC2626" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </View>
    );
  }

  if (!selectedTrip) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#DC2626" />
        <CustomHeader
          title="Chi tiết chuyến xe"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.emptyContainer}>
          <Icon name="alert-circle-outline" size={64} color="#DC2626" />
          <Text style={styles.emptyTitle}>Không tìm thấy dữ liệu</Text>
          <Text style={styles.emptyText}>
            Không thể tải thông tin chuyến xe
          </Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaProvider style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#DC2626" />

      <CustomHeader
        title="Chi tiết chuyến xe"
        showBack={true}
        onBack={() => navigation.goBack()}
        subtitle={`Mã: ${selectedTrip.id}`}
      />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View style={styles.card}>
            <InfoRow
              iconName="car-outline"
              label="Biển số xe"
              value={selectedTrip.licensePlate}
            />
            <InfoRow
              iconName="person-outline"
              label="Tài xế"
              value={selectedTrip.driver}
            />
            <InfoRow
              iconName="call-outline"
              label="SĐT Tài xế"
              value={selectedTrip.driverPhone}
            />
            <InfoRow
              iconName="people-outline"
              label="NV giao nhận"
              value={selectedTrip.deliveryStaff}
            />
            <InfoRow
              iconName="call-outline"
              label="SĐT NV giao nhận"
              value={selectedTrip.deliveryPhone}
            />
            <InfoRow
              iconName="alert-circle-outline"
              label="Trạng thái chuyến"
              value={selectedTrip.status}
              active={true}
            />
            <InfoRow
              iconName="cube-outline"
              label="Tải trọng"
              value={`${selectedTrip.capacityUsed}/${selectedTrip.capacity} thùng`}
            />
          </View>

          <Text style={styles.sectionTitle}>
            Danh sách đơn hàng ({selectedTrip.orders.length})
          </Text>

          {selectedTrip.orders.map((order, index) => {
            const statusConfig = getStatusConfig(order.status);
            return (
              <TouchableOpacity
                key={index}
                style={styles.orderCard}
                activeOpacity={0.7}
                onPress={() => handleOrderPress(order)}
              >
                <View style={styles.orderHeader}>
                  <Text style={styles.orderId}>{order.id}</Text>
                  <Icon
                    name="chevron-forward-outline"
                    size={20}
                    color="#9CA3AF"
                  />
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: statusConfig.bg,
                      borderColor: statusConfig.border,
                    },
                  ]}
                >
                  <Icon
                    name={statusConfig.icon}
                    size={16}
                    color={statusConfig.text}
                  />
                  <Text
                    style={[styles.statusText, { color: statusConfig.text }]}
                  >
                    {getOrderStatusText(order.status)}
                  </Text>
                </View>

                <View style={styles.orderDetails}>
                  <View style={styles.orderDetailRow}>
                    <Icon name="person-outline" size={16} color="#6B7280" />
                    <Text style={styles.orderCustomer}>{order.customer}</Text>
                  </View>

                  <View style={styles.orderDetailRow}>
                    <Icon name="location-outline" size={16} color="#6B7280" />
                    <Text style={styles.orderAddress}>{order.address}</Text>
                  </View>

                  <View style={styles.orderDetailRow}>
                    <Icon name="call-outline" size={16} color="#6B7280" />
                    <Text style={styles.orderPhone}>{order.phone}</Text>
                  </View>

                  <View style={styles.orderDetailRow}>
                    <Icon name="cube-outline" size={16} color="#6B7280" />
                    <Text style={styles.orderCustomer}>
                      Số thùng: {order.productCount}
                    </Text>
                  </View>

                  <View style={styles.orderFooter}>
                    <Text style={styles.codText}>
                      Tổng tiền: {order.cod.toLocaleString('vi-VN')} đ
                    </Text>
                    {order.note && (
                      <Text style={styles.noteText}>📝 {order.note}</Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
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
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  infoContent: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1F2937',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  orderHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  orderId: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#2563EB',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  statusText: {
    fontSize: 14,
    fontWeight: '500',
  },
  orderDetails: {
    gap: 10,
  },
  orderDetailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  orderCustomer: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
  },
  orderAddress: {
    fontSize: 14,
    color: '#4B5563',
    flex: 1,
  },
  orderPhone: {
    fontSize: 14,
    color: '#4B5563',
  },
  orderFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
  },
  codText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  noteText: {
    fontSize: 12,
    color: '#EA580C',
    fontStyle: 'italic',
  },
});

export default TripDetailScreen;
