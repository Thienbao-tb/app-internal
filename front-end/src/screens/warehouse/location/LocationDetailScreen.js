import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../../components/CustomHeader';
import CustomModal from '../../../components/CustomModal';
import { API_URL_WAREHOUSE, ApiUrl } from '../../../constant/ApiConfig';
import { styles } from '../../warehouse/inbound/InboundDetailScreen';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Toast from 'react-native-toast-message';

// ----- Component phụ -----
const InfoRow = ({ icon, label, value, valueStyle }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoLabelContainer}>
      <Icon name={icon} size={16} color="#757575" />
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
    <Text style={[styles.infoValue, valueStyle]}>{value}</Text>
  </View>
);

// ----- Component chính -----
export default function LocationDetailScreen({ navigation, route }) {
  const { ticket } = route.params;
  const [detailData, setDetailData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scannedPallets, setScannedPallets] = useState([]);
  const [recentScans, setRecentScans] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [userGroup, setUserGroup] = useState(null);
const [showCancelModal, setShowCancelModal] = useState(false); // ✅ THÊM
const [canceling, setCanceling] = useState(false); // ✅ THÊM
  const [successAnim] = useState(new Animated.Value(0));
  const [showSuccessToast, setShowSuccessToast] = useState(false);

useEffect(() => {
    const fetchUserGroup = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const parsed = JSON.parse(userData);
          setUserGroup(parsed.group_id?.toString());
          console.log('📦 user group:', parsed.group_id);
        }
      } catch (error) {
        console.log('❌ Lỗi lấy group_id:', error);
      }
    };
    fetchUserGroup();
  }, []);

 useEffect(() => {
  const initData = async () => {
    // ✅ Load cache trước
    const hasCache = await loadScannedPalletsCache();
    
    // ✅ Fetch API
    await fetchTicketDetail();
  };
  initData();
}, []);

useEffect(() => {
  if (detailData) {
    // ✅ Chi fetch API data thôi, không xử lý scannedPallets
    // Cache đã load trước rồi, chỉ cần thêm pallet mới từ user scan
  }
}, [detailData]);
  // ✅ SAVE CACHE - Lưu trạng thái quét
const saveScannedPalletsCache = async (historyIds) => {
  try {
    const cacheKey = `scannedPallets_${ticket.id}`;
    await AsyncStorage.setItem(cacheKey, JSON.stringify(historyIds));
    console.log('✅ Cached scanned pallets:', historyIds);
  } catch (error) {
    console.log('❌ Lỗi lưu cache:', error);
  }
};
const cancelTicket = async () => {
  setShowCancelModal(false);
  setCanceling(true);

  try {
    const userData = await AsyncStorage.getItem('userData');
    const user = userData ? JSON.parse(userData) : null;

    if (!user || !user.user_id) {
      throw new Error('Không tìm thấy thông tin người dùng');
    }

    // ✅ Gọi API /move/{id}/cancel
    const url = `${API_URL_WAREHOUSE}/move/${ticket.id}/cancel`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: user.user_id,
      }),
    });

    const json = await response.json();

    if (!json.success) {
      throw new Error(json.message || 'Từ chối phiếu thất bại');
    }

    // ✅ Xóa cache
    const cacheKey = `scannedPallets_${ticket.id}`;
    await AsyncStorage.removeItem(cacheKey);
    console.log('✅ Phiếu đã được từ chối, cache cleared');

    setCanceling(false);

    // ✅ Toast notification
    Toast.show({
      type: 'success',
      text1: 'Thành công',
      text2: `${ticket.code} đã được từ chối`,
      duration: 2000,
      position: 'top',
    });

    // ✅ Navigate về LocationCheck
    navigation.reset({
      index: 0,
      routes: [
        { 
          name: 'MainTabs', 
          params: { screen: 'Warehouse' } 
        },
        { 
          name: 'LocationCheck', 
          params: { refresh: true } 
        },
      ],
    });

  } catch (error) {
    console.error('❌ Lỗi từ chối phiếu:', error);
    setCanceling(false);
    Alert.alert('Lỗi', error.message || 'Không thể từ chối phiếu');
  }
};
// ✅ LOAD CACHE - Lấy trạng thái quét từ cache
const loadScannedPalletsCache = async () => {
  try {
    const cacheKey = `scannedPallets_${ticket.id}`;
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const pallets = JSON.parse(cached);
      setScannedPallets(pallets); // ✅ GIỮ DÒNG NÀY
      console.log('✅ Loaded from cache:', pallets);
      return true;
    }
  } catch (error) {
    console.log('❌ Lỗi load cache:', error);
  }
  return false;
};
//   useEffect(() => {
//   if (route.params?.scanResult) {
//     const { palletName, historyId } = route.params.scanResult;
    
//     // ✅ Cập nhật scannedPallets
//     setScannedPallets(prev =>
//       prev.includes(historyId) ? prev : [...prev, historyId]
//     );

//     // ✅ Cập nhật recentScans
//     setRecentScans(prev => [{
//       palletName,
//       historyId,
//       timestamp: new Date(),
//     }, ...prev].slice(0, 5));

//     // ✅ Hiển thị toast
//     // showSuccessFeedback(palletName);

//     // ✅ Cập nhật detailData với pallet_check = true
//     setDetailData(prev => {
//       if (!prev) return prev;
//       const updated = { ...prev };
//       updated.products = updated.products.map(product => {
//         const newBatches = product.batches.map(batch => {
//           const newPallets = batch.pallet_qrs.map(p =>
//             p.history_id === historyId ? { ...p, pallet_check: true } : p
//           );
//           return { ...batch, pallet_qrs: newPallets };
//         });
//         return { ...product, batches: newBatches };
//       });
//       return updated;
//     });

//     // ✅ Xóa scanResult để tránh trigger lại
//     navigation.setParams({ scanResult: undefined });
//   }

//   // ✅ BỎ phần refreshData này vì không cần reload
//   // if (route.params?.refreshData) {
//   //   fetchTicketDetail();
//   //   navigation.setParams({ refreshData: undefined });
//   // }
// }, [route.params?.scanResult, navigation]);

const fetchTicketDetail = async () => {
  try {
    setLoading(true);
    
    // ✅ FETCH API THỰC
    const url = `${API_URL_WAREHOUSE}/move/${ticket.id}`;
    
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const apiData = await response.json();
    if (!apiData.success || !apiData.data) {
      throw new Error('Dữ liệu API không hợp lệ');
    }
    
    // ✅ MAP DỮ LIỆU API VÀO ĐỊNH DẠNG COMPONENT
    const data = apiData.data;
    const detailData = {
      stock_out_code: data.code,
      id: data.id,
      creator: { name: data.user?.name || 'N/A' },
      date_out: data.created_at?.split(' ')[0] || '',
      reason_export_text: 'Chuyển kho',
      warehouse: { name: ticket.warehouse },
      destination: { name: data.pallet_in?.zone || 'N/A' },
      pallet_out: data.pallet_out, // ✅ THÊM
  pallet_in: data.pallet_in,   // ✅ THÊM
      // ✅ PRODUCTS - Chuyển đổi từ API
      products: [
        {
          id: data.product?.id || 1,
          product_code: data.product?.product_detail_code || data.product?.code || '',
          product_name: data.product?.name || '',
          quantity: parseInt(data.quantity) || 0,
          unit: data.product?.unit || 'Lọ',
          
          // ✅ BATCHES - Lấy từ product API
          batches: [
            {
              batch: data.product?.batch || '',
              mfg_date: data.product?.mfg || '',
              exp_date: data.product?.exp || '',
              
              // ✅ PALLET_QRS - Lấy từ history API
              // ✅ PALLET_QRS - CHỈ lấy pallet_out (history có pallet_id === pallet_out.id)
pallet_qrs: (data.history || [])
  .filter(history => history.pallet_id == data.pallet_out?.id)
  .map(history => ({
    history_id: history.id.toString(),
    pallet_name: data.pallet_out?.name,
    pallet_quantity: parseInt(history.quantity) || 0,
    pallet_check: false, // ✅ LUÔN FALSE (cache handle)
    qr_data: {
      ProductDetailCode: data.product?.product_detail_code || ''
    }
  }))
            }
          ]
        }
      ]
    };
    
    setDetailData(detailData);
  
    
  } catch (error) {
    console.error('❌ Lỗi:', error);
    setShowErrorModal(true);
  } finally {
    setLoading(false);
  }
};

  const getTotalPallets = () => {
    if (!detailData?.products || !Array.isArray(detailData.products)) return 0;
    return detailData.products.reduce((sum, p) => {
      return (
        sum +
        (p.batches || []).reduce(
          (batchSum, b) => batchSum + (b.pallet_qrs ? b.pallet_qrs.length : 0),
          0
        )
      );
    }, 0);
  };

  const getScannedPalletsCount = () => scannedPallets.length;

  

  const handleScanPallet = () => {
  navigation.navigate('LocationQRScan', {
    ticket: detailData,
    scannedPallets,
    // ✅ Callback này sẽ được gọi TRƯỚC KHI QR Screen goBack
    onScanSuccess: (scannedData) => {
  // Update scannedPallets
  setScannedPallets(prev => {
    const updated = prev.includes(scannedData.historyId) 
      ? prev 
      : [...prev, scannedData.historyId];
    
    // ✅ SAVE CACHE
    saveScannedPalletsCache(updated);
    
    return updated;
  });

      // Update recentScans
      setRecentScans(prev => [{
        palletName: scannedData.palletName,
        historyId: scannedData.historyId,
        timestamp: new Date(),
      }, ...prev].slice(0, 5));

      // Update detailData - set pallet_check = true
      setDetailData(prev => {
        if (!prev) return prev;
        const updated = { ...prev };
        updated.products = updated.products.map(product => {
          const newBatches = product.batches.map(batch => {
            const newPallets = batch.pallet_qrs.map(p =>
              p.history_id === scannedData.historyId 
                ? { ...p, pallet_check: true } 
                : p
            );
            return { ...batch, pallet_qrs: newPallets };
          });
          return { ...product, batches: newBatches };
        });
        return updated;
      });
    }
  });
};

  const handleConfirm = () => {
    const unscannedCount = getTotalPallets() - getScannedPalletsCount();
    if (unscannedCount > 0) {
      Alert.alert(
        'Cảnh báo',
        `Còn ${unscannedCount} pallet chưa quét. Bạn có chắc muốn tiếp tục?`,
        [
          { text: 'Quét thêm', style: 'cancel' },
          { text: 'Tiếp tục', onPress: () => setShowConfirmModal(true) },
        ]
      );
    } else {
      setShowConfirmModal(true);
    }
  };

  const navigateToConfirm = () => {
  setShowConfirmModal(false);
  
 
  
  navigation.navigate('LocationConfirm', {
    ticket: detailData,
    scannedPallets,
  });
};

  const getUnscannedPallets = () => {
    const unscanned = [];
    detailData?.products?.forEach(product => {
      product.batches?.forEach(batch => {
        (batch.pallet_qrs || []).forEach(pallet => {
          if (!scannedPallets.includes(pallet.history_id)) {
            unscanned.push({
              ...pallet,
              productName: product.product_name,
              productCode: product.product_code,
              batch: batch.batch,
            });
          }
        });
      });
    });
    return unscanned;
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Chi tiết phiếu đổi vị trí"
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#D32F2F" />
          <Text style={styles.loadingText}>Đang tải chi tiết...</Text>
        </View>
      </View>
    );
  }

  const progressPercent = Math.round((getScannedPalletsCount() / getTotalPallets()) * 100);
  const isComplete = getScannedPalletsCount() === getTotalPallets();
 const isQCApproved = String(ticket?.statusCode || '') === '3';


  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader
        title="Chi tiết phiếu đổi vị trí"
        subtitle={detailData?.stock_out_code || 'Đang tải...'}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      {showSuccessToast && (
        <Animated.View
          style={[
            styles.successToast,
            {
              opacity: successAnim,
              transform: [{
                translateY: successAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-100, 0],
                }),
              }],
            },
          ]}
        >
          <Icon name="check-circle" size={24} color="#fff" />
          <Text style={styles.successToastText}>Quét pallet thành công!</Text>
        </Animated.View>
      )}

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {isQCApproved && (
          <View style={styles.approvedBanner}>
            <Icon name="verified" size={24} color="#2E7D32" />
            <Text style={styles.approvedText}>Phiếu đã được QC duyệt</Text>
          </View>
        )}

        {/* Tiến độ quét */}
        {!isQCApproved && (
  <View style={styles.progressCard}>
    <View style={styles.progressHeader}>
      <View style={styles.progressIconContainer}>
        <Icon name="qr-code-scanner" size={28} color="#D32F2F" />
      </View>
      <View style={styles.progressTextContainer}>
        <Text style={styles.progressTitle}>Tiến độ quét Pallet</Text>
        <Text style={styles.progressSubtitle}>
          {getScannedPalletsCount()} / {getTotalPallets()} pallet
        </Text>
      </View>
      <View style={[styles.progressBadge, isComplete && styles.progressBadgeComplete]}>
        <Text style={styles.progressBadgeText}>{progressPercent}%</Text>
      </View>
    </View>

    <View style={styles.progressBarContainer}>
      <View
        style={[
          styles.progressBar,
          { width: `${progressPercent}%` },
          isComplete && styles.progressBarComplete,
        ]}
      />
    </View>

    {isComplete ? (
      <View style={styles.completeIndicator}>
        <Icon name="check-circle" size={18} color="#2E7D32" />
        <Text style={styles.completeText}>
          {isQCApproved ? 'Phiếu đã được duyệt QC' : 'Đã quét đầy đủ tất cả pallet'}
        </Text>
      </View>
    ) : (
      <TouchableOpacity 
        style={styles.unscannedIndicator}
        onPress={() => setShowHistoryModal(true)}
      >
        <Icon name="info-outline" size={18} color="#F57C00" />
        <Text style={styles.unscannedText}>
          Còn {getTotalPallets() - getScannedPalletsCount()} pallet chưa quét
        </Text>
        <Icon name="chevron-right" size={18} color="#F57C00" />
      </TouchableOpacity>
    )}

    {/* {recentScans.length > 0 && !isQCApproved && (
      <View style={styles.recentScansContainer}>
        <Text style={styles.recentScansTitle}>Quét gần đây:</Text>
        {recentScans.map((scan, idx) => (
          <View key={idx} style={styles.recentScanItem}>
            <Icon name="check-circle" size={14} color="#4CAF50" />
            <Text style={styles.recentScanText}>{scan.palletName}</Text>
            <Text style={styles.recentScanTime}>
              {new Date(scan.timestamp).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </Text>
          </View>
        ))}
      </View>
    )} */}
  </View>
)}


        {/* Thông tin phiếu */}
        {/* Thông tin phiếu */}
<View style={styles.section}>
  <View style={styles.sectionHeader}>
    <Icon name="description" size={22} color="#D32F2F" />
    <Text style={styles.sectionTitle}>Thông tin phiếu</Text>
  </View>
  <View style={styles.infoCard}>
    
    
    {/* Mã di chuyển kho */}
    <InfoRow 
      icon="tag" 
      label="Mã di chuyển kho" 
      value={ticket.code} 
    />
    
    {/* Tên sản phẩm */}
    <InfoRow 
      icon="shopping-cart" 
      label="Tên sản phẩm" 
      value={ticket.productName} 
    />
    
    {/* Lô */}
    <InfoRow 
      icon="inventory" 
      label="Lô" 
      value={ticket.floor} 
    />
    
    {/* Pallet chuyển đi */}
    {/* Pallet chuyển đi */}
<InfoRow 
  icon="call-received" 
  label="Pallet chuyển đi" 
  value={detailData?.pallet_out?.location || 'N/A'} 
/>

{/* Pallet chuyển đến */}
<InfoRow 
  icon="call-made" 
  label="Pallet chuyển đến" 
  value={detailData?.pallet_in?.location || 'N/A'} 
/>
    {/* Số lượng */}
    <InfoRow 
      icon="inventory-2" 
      label="Số lượng" 
      value={`${ticket.quantity} ${ticket.unit}`} 
    />
    
    {/* ĐVT */}
    <InfoRow 
      icon="straighten" 
      label="ĐVT" 
      value={ticket.unit} 
    />
    
    
  </View>
</View> 

{/* Danh sách sản phẩm */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="inventory-2" size={22} color="#D32F2F" />
            <Text style={styles.sectionTitle}>
              Sản phẩm ({detailData.products?.length || 0})
            </Text>
          </View>

          {detailData.products?.map((product, index) => {
  return (
    <View 
      key={`product_${index}`}  // ✅ Đơn giản và chắc chắn unique
      style={styles.productCard}
    >
                {/* Header với STT */}
                <View style={styles.productHeader}>
                  <View style={styles.productBadge}>
                    <Text style={styles.productBadgeText}>{index + 1}</Text>
                  </View>
                  <View style={styles.productHeaderContent}>
                    <Text style={styles.productCode}>
                      {product.batches?.[0]?.pallet_qrs?.[0]?.qr_data?.ProductDetailCode || product.product_code}
                    </Text>
                    <Text style={styles.productName}>{product.product_name}</Text>
                  </View>
                </View>

                <View style={styles.divider} />

                {/* Thông tin chi tiết */}
                <View style={styles.productStats}>
                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="local-shipping" size={16} color="#666" />
                      <Text style={styles.statLabelText}>Lô</Text>
                    </View>
                    <Text style={styles.statValue} numberOfLines={2}>
                      {product.batches?.[0]?.batch || '-'}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="date-range" size={16} color="#666" />
                      <Text style={styles.statLabelText}>NSX</Text>
                    </View>
                    <Text style={styles.statValue}>
                      {product.batches?.[0]?.mfg_date ? new Date(product.batches[0].mfg_date).toLocaleDateString('vi-VN') : '-'}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="event-busy" size={16} color="#666" />
                      <Text style={styles.statLabelText}>HSD</Text>
                    </View>
                    <Text style={styles.statValue}>
                      {product.batches?.[0]?.exp_date ? new Date(product.batches[0].exp_date).toLocaleDateString('vi-VN') : '-'}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="inventory" size={16} color="#666" />
                      <Text style={styles.statLabelText}>Số lượng </Text>
                    </View>
                    <Text style={styles.statValue}>
                      {product.quantity} {product.unit}
                    </Text>
                  </View>

                  
                </View>

                {/* Danh sách Pallet */}
                <View style={styles.palletsSection}>
                  <View style={styles.palletsSectionHeader}>
                    <Icon name="view-module" size={18} color="#424242" />
                    <Text style={styles.palletsTitle}>Chi tiết Pallet</Text>
                  </View>

                  <View style={styles.palletsList}>
                    {product.batches?.map((batch, batchIndex) => (
  batch.pallet_qrs?.map((pallet, palletIndex) => {
    const isChecked = scannedPallets.includes(pallet.history_id); // ✅ CHỈ dùng cache

    return (
      <View
        key={`${batch.batch}_${pallet.history_id}_${palletIndex}`}  // ✅ Key unique
        style={[styles.palletItem, isChecked && styles.palletItemScanned]}
      >
                            <View style={styles.palletInfo}>
                              <Text
                                style={[styles.palletCode, isChecked && styles.palletCodeScanned]}
                              >
                                {pallet.pallet_name}
                              </Text>
                              <Text style={styles.palletQuantity}>
                                {pallet.pallet_quantity} {product.unit}
                              </Text>
                            </View>

                            {isChecked && (
                              <View style={styles.scannedBadge}>
                                <Icon name="check-circle" size={14} color="#2E7D32" />
                                <Text style={styles.scannedText}>Đã quét</Text>
                              </View>
                            )}
                          </View>
                        );
                      })
                    ))}
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Bottom actions */}
      {/* Bottom actions */}
{!isQCApproved && (
  <View style={styles.bottomActions}>
    {/* ✅ THÊM NÚT TỪ CHỐI */}
    <TouchableOpacity
      style={[styles.scanButton, { backgroundColor: '#FFEBEE' }]} // ✅ Màu đỏ
      onPress={() => setShowCancelModal(true)}
      activeOpacity={0.8}
    >
      <View style={styles.scanButtonIcon}>
        <Icon name="close" size={24} color="#D32F2F" />
      </View>
      <Text style={styles.scanButtonText}>Từ chối phiếu</Text>
    </TouchableOpacity>

    {['1', '2', '8', '19'].includes(userGroup) && (
      <TouchableOpacity
        style={styles.scanButton}
        onPress={handleScanPallet}
        activeOpacity={0.8}
      >
        <View style={styles.scanButtonIcon}>
          <Icon name="qr-code-scanner" size={24} color="#D32F2F" />
        </View>
        <Text style={styles.scanButtonText}>Quét QR Pallet</Text>
      </TouchableOpacity>
    )}

    {isComplete && (
      <TouchableOpacity
        style={[styles.confirmButton, styles.confirmButtonComplete]}
        onPress={handleConfirm}
        activeOpacity={0.8}
      >
        <Icon name="check-circle" size={24} color="#fff" />
        <Text style={styles.confirmButtonText}>Xác nhận xuất kho</Text>
      </TouchableOpacity>
    )}
  </View>
)}

      {/* Modal danh sách pallet chưa quét */}
      <CustomModal
        visible={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
        title="Pallet chưa quét"
      >
        <ScrollView style={{ maxHeight: 400 }}>
          {getUnscannedPallets().length === 0 ? (
            <View style={styles.emptyState}>
              <Icon name="check-circle" size={48} color="#4CAF50" />
              <Text style={styles.emptyStateText}>Đã quét hết tất cả pallet!</Text>
            </View>
          ) : (
            getUnscannedPallets().map((pallet, idx) => (
              <View key={idx} style={styles.unscannedItem}>
                <View style={styles.unscannedItemHeader}>
                  <Icon name="qr-code" size={16} color="#F57C00" />
                  <Text style={styles.unscannedPalletName}>{pallet.pallet_name}</Text>
                </View>
                <Text style={styles.unscannedProductName}>{pallet.productName}</Text>
                <Text style={styles.unscannedProductCode}>
                  {pallet.productCode} • Lô: {pallet.batch}
                </Text>
              </View>
            ))
          )}
        </ScrollView>
      </CustomModal>

      {/* Confirm Modal */}
      <CustomModal
        visible={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Xác nhận xuất kho"
        showCloseButton={false}
      >
        <View style={styles.modalContent}>
          <Text style={styles.modalMessage}>
            Bạn có chắc muốn chuyển sang màn hình xác nhận xuất kho không?
          </Text>

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.modalButtonSecondary}
              onPress={() => setShowConfirmModal(false)}
            >
              <Text style={styles.modalButtonTextSecondary}>Hủy</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.modalButtonPrimary}
              onPress={navigateToConfirm}
            >
              <Text style={styles.modalButtonTextPrimary}>Đồng ý</Text>
            </TouchableOpacity>
          </View>
        </View>
      </CustomModal>
          {/* Modal từ chối phiếu */}
<CustomModal
  visible={showCancelModal}
  onClose={() => setShowCancelModal(false)}
  title="Từ chối phiếu"
  showCloseButton={false}
>
  <View style={styles.modalContent}>
    <Icon name="warning" size={64} color="#F44336" />
    <Text style={styles.modalMessage}>
      Bạn có chắc muốn từ chối phiếu {ticket.code}?
    </Text>
    <Text style={[styles.modalMessage, { fontSize: 13, color: '#666', fontWeight: '400' }]}>
      Hành động này không thể hoàn tác.
    </Text>

    <View style={styles.modalActions}>
      <TouchableOpacity
        style={styles.modalButtonSecondary}
        onPress={() => setShowCancelModal(false)}
        disabled={canceling}
      >
        <Text style={styles.modalButtonTextSecondary}>Hủy bỏ</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.modalButtonPrimary, { backgroundColor: '#F44336' }]}
        onPress={cancelTicket}
        disabled={canceling}
      >
        {canceling ? (
          <ActivityIndicator size="small" color="#fff" />
        ) : (
          <Text style={styles.modalButtonTextPrimary}>Từ chối</Text>
        )}
      </TouchableOpacity>
    </View>
  </View>
</CustomModal>  
      {/* Error Modal */}
      <CustomModal
        visible={showErrorModal}
        onClose={() => setShowErrorModal(false)}
        title="Lỗi"
        closeOnBackdrop={false}
      >
        <View style={styles.errorModalContent}>
          <View style={styles.errorIconContainer}>
            <Icon name="error-outline" size={64} color="#D32F2F" />
          </View>
          <Text style={styles.errorTitle}>Không thể tải dữ liệu</Text>
          <Text style={styles.errorMessage}>
            Không thể tải chi tiết phiếu xuất. Vui lòng kiểm tra kết nối và thử lại.
          </Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => {
              setShowErrorModal(false);
              navigation.goBack();
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.errorButtonText}>Đóng</Text>
          </TouchableOpacity>
        </View>
      </CustomModal>
    </View>
  );
}