import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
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
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function InboundDetailScreen({ navigation, route }) {
  const { ticket } = route.params;
  const [detailData, setDetailData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scannedPallets, setScannedPallets] = useState([]);
  const [recentScans, setRecentScans] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [userGroup, setUserGroup] = useState(null);
  const [successAnim] = useState(new Animated.Value(0));
  const [showSuccessToast, setShowSuccessToast] = useState(false);

  useEffect(() => {
    const fetchUserGroup = async () => {
      try {
        const userData = await AsyncStorage.getItem('userData');
        if (userData) {
          const parsed = JSON.parse(userData);
          const groupId = parsed.group_id?.toString();
          setUserGroup(groupId);
          console.log('✅ User group:', groupId);
        }
      } catch (e) {
        console.log('Lỗi lấy group_id:', e);
      }
    };
    fetchUserGroup();
  }, []);
  useEffect(() => {
  // Lấy cache khi màn hình mount
  loadScannedPalletsFromCache();
}, [ticket?.id]);
  useEffect(() => {
    fetchTicketDetail();
  }, []);
  useEffect(() => {
  const unsubscribe = navigation.addListener('focus', () => {
    console.log('✅ InboundDetail focus - load cache');
    loadScannedPalletsFromCache();
  });

  return unsubscribe;
}, [navigation, ticket?.id]);
  useEffect(() => {
    if (detailData && detailData.status === 'Đã duyệt QC') {
      const allPalletCodes = [];
      detailData.products.forEach(product => {
        (Array.isArray(product.pallet_qrs)
          ? product.pallet_qrs
          : JSON.parse(product.pallet_qrs || '[]')
        ).forEach(pallet => {
          allPalletCodes.push(pallet.pallet_name);
        });
      });
      setScannedPallets(allPalletCodes);
    }
  }, [detailData]);
  useEffect(() => {
  // Lấy cache khi màn hình mount
  loadScannedPalletsFromCache();
}, [ticket?.id]);
  // useEffect(() => {
  //   if (route.params?.scannedData) {
  //     const { code, palletName, historyId } = route.params.scannedData;
      
  //     console.log('✅ Nhận được data từ QR scan:', { code, palletName, historyId });
      
  //     setScannedPallets((prev) =>
  //       prev.includes(historyId) ? prev : [...prev, historyId]
  //     );

  //     setRecentScans(prev => [{
  //       palletName,
  //       historyId,
  //       timestamp: new Date(),
  //     }, ...prev].slice(0, 5));

  //     showSuccessFeedback(palletName);

  //     setDetailData((prev) => {
  //       if (!prev) return prev;
  //       const updated = { ...prev };
  //       updated.products = updated.products.map((product) => {
  //         const pallets = Array.isArray(product.pallet_qrs)
  //           ? [...product.pallet_qrs]
  //           : JSON.parse(product.pallet_qrs || '[]');

  //         const newPallets = pallets.map((p) =>
  //           p.history_id === historyId ? { ...p, pallet_check: true } : p
  //         );
  //         return { ...product, pallet_qrs: newPallets };
  //       });
  //       return updated;
  //     });
      
  //     navigation.setParams({ scannedData: undefined });
  //   }
  // }, [route.params?.scannedData, navigation]);
const loadScannedPalletsFromCache = async () => {
  try {
    const cacheKey = `scanned_pallets_${ticket?.id}`;
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const data = JSON.parse(cached);
      setScannedPallets(data.scannedPallets);
      setDetailData(data.detailData);
      console.log('✅ Load cache thành công:', data.scannedPallets.length, 'pallets');
    } else {
      console.log('⚠️ Không có cache, sẽ fetch API');
    }
  } catch (e) {
    console.log('Lỗi load cache:', e);
  }
};

const saveScannedPalletsToCache = async (pallets, detail) => {
  try {
    const cacheKey = `scanned_pallets_${ticket?.id}`;
    await AsyncStorage.setItem(cacheKey, JSON.stringify({
      scannedPallets: pallets,
      detailData: detail,
      timestamp: new Date().toISOString(),
    }));
    console.log('💾 Cache saved');
  } catch (e) {
    console.log('Lỗi save cache:', e);
  }
};

const fetchTicketDetail = async () => {
  try {
    setLoading(true);
    
    // 👇 THÊM - Kiểm tra cache trước
    const cacheKey = `scanned_pallets_${ticket?.id}`;
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      console.log('✅ Có cache - load từ cache, bỏ qua API');
      const data = JSON.parse(cached);
      setScannedPallets(data.scannedPallets);
      setDetailData(data.detailData);
      setLoading(false);
      return; // ✅ Return ở đây, không fetch API
    }

    // Nếu không có cache mới fetch API
    const statusCode = String(ticket?.statusCode || '');
    const isApprovedStatus = statusCode === '5';
    
    const endpoint = isApprovedStatus 
      ? ApiUrl.DETAILAPPROVEQCSI 
      : ApiUrl.DETAILSI;
    
    const url = `${API_URL_WAREHOUSE}${endpoint.replace('{id}', ticket.id)}`;
    
    console.log('🔗 Không có cache - fetch API từ:', url);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }
    
    const json = await response.json();

    if (!json.status || !json.data) {
      throw new Error('Không có dữ liệu hợp lệ từ API');
    }

    setDetailData(json.data);

    const checkedPallets = [];
    json.data.products.forEach(product => {
      const pallets = Array.isArray(product.pallet_qrs)
        ? product.pallet_qrs
        : JSON.parse(product.pallet_qrs || '[]');
      
      pallets.forEach(pallet => {
        if (pallet.pallet_check === true || pallet.pallet_check === 1) {
          checkedPallets.push(pallet.history_id);
        }
      });
    });
    setScannedPallets(checkedPallets);
    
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
      const pallets = Array.isArray(p.pallet_qrs)
        ? p.pallet_qrs
        : JSON.parse(p.pallet_qrs || '[]');
      return sum + pallets.length;
    }, 0);
  };

  const getScannedPalletsCount = () => scannedPallets.length;

  const showSuccessFeedback = (palletName) => {
    setShowSuccessToast(true);
    Animated.sequence([
      Animated.timing(successAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.delay(2000),
      Animated.timing(successAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setShowSuccessToast(false));
  };

  const handleScanPallet = () => {
  navigation.navigate('InboundQRScan', {
    ticket: detailData,
    onScanSuccess: (scannedData) => {
      setScannedPallets(prev => [...prev, scannedData.historyId]);
      setRecentScans(prev => [{
        palletName: scannedData.palletName,
        historyId: scannedData.historyId,
        timestamp: new Date(),
      }, ...prev].slice(0, 5));
      showSuccessFeedback(scannedData.palletName);
      
      setDetailData(prev => {
        const updated = { ...prev };
        updated.products = updated.products.map(product => {
          const pallets = Array.isArray(product.pallet_qrs)
            ? [...product.pallet_qrs]
            : JSON.parse(product.pallet_qrs || '[]');
          
          const newPallets = pallets.map(p =>
            p.history_id === scannedData.historyId 
              ? { ...p, pallet_check: true } 
              : p
          );
          return { ...product, pallet_qrs: newPallets };
        });
        
        // 👇 THÊM - Save cache sau khi update
        saveScannedPalletsToCache(
          [...scannedPallets, scannedData.historyId],
          updated
        );
        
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

  const formatDate = (dateString) => {
    if (!dateString) return 'Không có dữ liệu';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('vi-VN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      });
    } catch (e) {
      return dateString;
    }
  };

  const navigateToConfirm = () => {
    setShowConfirmModal(false);
    navigation.navigate('InboundConfirm', {
      ticket: detailData,
      scannedPallets,
    });
  };

  const getUnscannedPallets = () => {
    const unscanned = [];
    detailData?.products?.forEach(product => {
      const pallets = Array.isArray(product.pallet_qrs)
        ? product.pallet_qrs
        : JSON.parse(product.pallet_qrs || '[]');
      
      pallets.forEach(pallet => {
        if (!pallet.pallet_check && !scannedPallets.includes(pallet.history_id)) {
          unscanned.push({
            ...pallet,
            productName: product.product_name,
            productCode: product.product_code,
          });
        }
      });
    });
    return unscanned;
  };

  // Tính toán số lượng đã chuyển và còn lại cho từng sản phẩm
  const getProductStats = (product) => {
    const pallets = Array.isArray(product.pallet_qrs)
      ? product.pallet_qrs
      : JSON.parse(product.pallet_qrs || '[]');
    
    const totalTransferred = pallets.reduce((sum, pallet) => {
      return sum + (parseFloat(pallet.pallet_quantity) || 0);
    }, 0);
    
    const remaining = (parseFloat(product.quantity) || 0) - totalTransferred;
    
    return {
      totalTransferred,
      remaining,
    };
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
        <CustomHeader
          title="Chi tiết phiếu nhập"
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
  const isApproved = String(ticket?.statusCode || '') === '5';


  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader
        title="Chi tiết phiếu nhập"
        subtitle={detailData?.stock_in_code || 'Đang tải...'}
        showBack={true}
        onBack={() => navigation.goBack()}
      />

     

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {isApproved && (
          <View style={styles.approvedBanner}>
            <Icon name="verified" size={24} color="#2E7D32" />
            <Text style={styles.approvedText}>Phiếu đã được QC duyệt</Text>
          </View>
        )}

        {/* Tiến độ quét Pallet */}
        {!isApproved && (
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
              <Text style={styles.completeText}>Đã quét đầy đủ tất cả pallet</Text>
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

          
        </View>
        )}
        {/* Thông tin phiếu */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="description" size={22} color="#D32F2F" />
            <Text style={styles.sectionTitle}>Thông tin phiếu</Text>
          </View>
          <View style={styles.infoCard}>
            <InfoRow icon="tag" label="Mã phiếu" value={detailData.stock_in_code} />
            <InfoRow icon="person" label="Người tạo" value={detailData.creator?.name || 'Không xác định'} />
            <InfoRow icon="calendar-today" label="Ngày tạo" value={detailData.created_at} />
            <InfoRow icon="event" label="Ngày nhập" value={formatDate(detailData.date_in)} />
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
  const stats = getProductStats(product);
  const pallets = Array.isArray(product.pallet_qrs)
    ? product.pallet_qrs
    : JSON.parse(product.pallet_qrs || '[]');
  const productDetailCode = pallets[0]?.qr_data?.ProductDetailCode || product.batch || 'N/A';
  
  return (
    <View key={product.id || `${product.product_id}_${index}`} style={styles.productCard}>
      {/* Header với STT */}
      <View style={styles.productHeader}>
        <View style={styles.productBadge}>
          <Text style={styles.productBadgeText}>{index + 1}</Text>
        </View>
        <View style={styles.productHeaderContent}>
          <Text style={styles.productCode}>{productDetailCode}</Text>
          <Text style={styles.productName}>{product.product_name}</Text>
        </View>
      </View>

                <View style={styles.divider} />

                {/* Thông tin số lượng */}
                <View style={styles.productStats}>
                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="inventory" size={16} color="#666" />
                      <Text style={styles.statLabelText}>Số lượng nhập</Text>
                    </View>
                    <Text style={styles.statValue}>
                      {product.quantity} {product.unit}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="check-circle" size={16} color="#666" />
                      <Text style={styles.statLabelText}>Số lượng đã chuyển</Text>
                    </View>
                    <Text style={[styles.statValue, styles.statValueSuccess]}>
                      {stats.totalTransferred} {product.unit}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="pending" size={16} color="#666" />
                      <Text style={styles.statLabelText}>Số lượng còn lại</Text>
                    </View>
                    <Text style={[styles.statValue, styles.statValueWarning]}>
                      {stats.remaining} {product.unit}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="scale" size={16} color="#666" />
                      <Text style={styles.statLabelText}>Đơn vị tính</Text>
                    </View>
                    <Text style={styles.statValue}>{product.unit}</Text>
                  </View>
                </View>

                {/* Danh sách pallet */}
                <View style={styles.palletsSection}>
                  <View style={styles.palletsSectionHeader}>
                    <Icon name="view-module" size={18} color="#424242" />
                    <Text style={styles.palletsTitle}>Pallet</Text>
                  </View>

                  <View style={styles.palletsList}>
                    {(Array.isArray(product.pallet_qrs)
                      ? product.pallet_qrs
                      : JSON.parse(product.pallet_qrs || '[]')
                    ).map((pallet) => {
                      const isChecked = pallet.pallet_check || scannedPallets.includes(pallet.history_id);

                      return (
                        <View
                          key={pallet.history_id}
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
                    })}
                  </View>
                </View>
              </View>
            );
          })}
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>

      {/* Bottom Actions */}
      {!isApproved && (
      <View style={styles.bottomActions}>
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
            <Text style={styles.confirmButtonText}>Xác nhận nhập kho</Text>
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
                <Text style={styles.unscannedProductCode}>{pallet.productCode}</Text>
              </View>
            ))
          )}
        </ScrollView>
      </CustomModal>

      {/* Modal xác nhận */}
      <CustomModal
        visible={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Xác nhận nhập kho"
        showCloseButton={false}
      >
        <View style={styles.modalContent}>
          <Text style={styles.modalMessage}>
            Bạn có chắc muốn chuyển sang màn hình xác nhận nhập kho không?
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
            Không thể tải chi tiết phiếu nhập. Vui lòng kiểm tra kết nối và thử lại.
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

// Components nhỏ
const InfoRow = ({ icon, label, value, valueStyle }) => (
  <View style={styles.infoRow}>
    <View style={styles.infoLabelContainer}>
      <Icon name={icon} size={16} color="#757575" />
      <Text style={styles.infoLabel}>{label}</Text>
    </View>
    <Text style={[styles.infoValue, valueStyle]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  content: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  loadingText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },

  // Success Toast
  successToast: {
    position: 'absolute',
    top: 80,
    left: 16,
    right: 16,
    backgroundColor: '#4CAF50',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    zIndex: 1000,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  successToastText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    flex: 1,
  },

  // Approved Banner
  approvedBanner: {
    backgroundColor: '#E8F5E9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#81C784',
  },
  approvedText: {
    color: '#2E7D32',
    fontWeight: '600',
    fontSize: 14,
  },

  // Progress Card
  progressCard: {
    backgroundColor: '#fff',
    marginHorizontal: 16,
    marginTop: 16,
    marginBottom: 8,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  progressIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressTextContainer: {
    flex: 1,
  },
  progressTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 2,
  },
  progressSubtitle: {
    fontSize: 13,
    color: '#666',
  },
  progressBadge: {
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  progressBadgeComplete: {
    backgroundColor: '#E8F5E9',
  },
  progressBadgeText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F57C00',
  },
  progressBarContainer: {
    height: 8,
    backgroundColor: '#F0F0F0',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    backgroundColor: '#D32F2F',
    borderRadius: 4,
  },
  progressBarComplete: {
    backgroundColor: '#66BB6A',
  },
  completeIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 6,
  },
  completeText: {
    fontSize: 12,
    color: '#2E7D32',
    fontWeight: '600',
  },
  unscannedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 6,
    backgroundColor: '#FFF3E0',
    padding: 8,
    borderRadius: 8,
  },
  unscannedText: {
    fontSize: 12,
    color: '#F57C00',
    fontWeight: '600',
    flex: 1,
  },
  recentScansContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
  },
  recentScansTitle: {
    fontSize: 12,
    color: '#666',
    fontWeight: '600',
    marginBottom: 8,
  },
  recentScanItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    gap: 8,
  },
  recentScanText: {
    fontSize: 11,
    color: '#2E7D32',
    fontFamily: 'monospace',
    fontWeight: '600',
    flex: 1,
  },
  recentScanTime: {
    fontSize: 10,
    color: '#999',
  },

  // Unscanned Modal
  emptyState: {
    alignItems: 'center',
    padding: 32,
    gap: 12,
  },
  emptyStateText: {
    fontSize: 14,
    color: '#4CAF50',
    fontWeight: '600',
  },
  unscannedItem: {
    backgroundColor: '#FFF3E0',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#F57C00',
  },
  unscannedItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  unscannedPalletName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#F57C00',
    fontFamily: 'monospace',
  },
  unscannedProductName: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  unscannedProductCode: {
    fontSize: 11,
    color: '#999',
    fontFamily: 'monospace',
    marginTop: 2,
  },

  // Section
  section: {
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#212121',
  },

  // Info Card
  infoCard: {
    backgroundColor: '#fff',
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
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  infoLabelContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  infoLabel: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  infoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#212121',
    textAlign: 'right',
  },

  // Product Card
  productCard: {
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
  productHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 12,
  },
  productBadge: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  productBadgeText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#D32F2F',
  },
  productHeaderContent: {
    flex: 1,
  },
  productCode: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'monospace',
    fontWeight: '600',
    marginBottom: 4,
  },
  productName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#212121',
    lineHeight: 20,
  },

  divider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginBottom: 12,
  },

  // Product Stats
  productStats: {
    gap: 10,
    marginBottom: 16,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#FAFAFA',
    borderRadius: 8,
  },
  statLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  statLabelText: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
  },
  statValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#212121',
  },
  statValueSuccess: {
    color: '#212121',
  },
  statValueWarning: {
    color: '#212121',
  },

  // Pallets Section
  palletsSection: {
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    paddingTop: 16,
  },
  palletsSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  palletsTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#212121',
  },
  palletsList: {
    gap: 8,
  },
  palletItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#FAFAFA',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    gap: 12,
  },
  palletItemScanned: {
    backgroundColor: '#F1F8F4',
    borderColor: '#81C784',
  },
  palletInfo: {
    flex: 1,
  },
  palletCode: {
    fontSize: 12,
    color: '#666',
    fontFamily: 'monospace',
    fontWeight: '600',
    marginBottom: 2,
  },
  palletCodeScanned: {
    color: '#2E7D32',
    fontWeight: '600',
  },
  palletQuantity: {
    fontSize: 11,
    color: '#999',
    fontWeight: '500',
  },
  scannedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 4,
  },
  scannedText: {
    fontSize: 11,
    color: '#2E7D32',
    fontWeight: '600',
  },

  // Bottom Actions
  bottomActions: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#F0F0F0',
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  scanButton: {
    backgroundColor: '#fff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#D32F2F',
    gap: 8,
  },
  scanButtonIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scanButtonText: {
    color: '#D32F2F',
    fontSize: 15,
    fontWeight: '600',
  },
  confirmButton: {
    backgroundColor: '#D32F2F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#D32F2F',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  confirmButtonComplete: {
    backgroundColor: '#66BB6A',
    shadowColor: '#2E7D32',
  },
  confirmButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },

  // Error Modal
  errorModalContent: {
    alignItems: 'center',
    gap: 16,
  },
  errorIconContainer: {
    marginBottom: 8,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#212121',
  },
  errorMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  errorButton: {
    backgroundColor: '#D32F2F',
    paddingVertical: 14,
    paddingHorizontal: 32,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginTop: 8,
  },
  errorButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },

  // Confirm Modal
  modalContent: {
    alignItems: 'center',
    gap: 20,
  },
  modalMessage: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginTop: 4,
  },
  modalButtonSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
    backgroundColor: '#fff',
    borderWidth: 2,
    borderColor: '#D32F2F',
  },
  modalButtonPrimary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
    backgroundColor: '#66BB6A',
    shadowColor: '#2E7D32',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  modalButtonTextSecondary: {
    fontSize: 15,
    fontWeight: '600',
    color: '#D32F2F',
  },
  modalButtonTextPrimary: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },


});

export { styles };