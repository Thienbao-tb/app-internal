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
export default function OutboundDetailScreen({ navigation, route }) {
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
  // Thêm ngay sau các useState hiện có
  const CACHE_KEY = `scanned_pallets_outbound_${ticket.id}`;

  // Load cache khi component mount
  useEffect(() => {
    loadCachedScans();
  }, [ticket?.id]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      console.log('✅ OutboundDetail focus - load cache');
      loadCachedScans();
    });
    return unsubscribe;
  }, [navigation, ticket?.id]);

  const loadCachedScans = async () => {
    try {
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        const data = JSON.parse(cached);
        setScannedPallets(data.scannedPallets || []);
        setRecentScans(data.recentScans || []);
        setDetailData(data.detailData || null);
        console.log('✅ Load cache thành công:', data.scannedPallets.length, 'pallets');
      }
    } catch (error) {
      console.log('❌ Lỗi load cache:', error);
    }
  };

  const saveCacheScans = async (newScannedPallets, newRecentScans, newDetailData) => {
    try {
      const cacheData = {
        scannedPallets: newScannedPallets,
        recentScans: newRecentScans,
        detailData: newDetailData,
        timestamp: new Date().toISOString(),
      };
      await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cacheData));
      console.log('💾 Đã lưu cache');
    } catch (error) {
      console.log('❌ Lỗi lưu cache:', error);
    }
  };

  const clearCacheScans = async () => {
    try {
      await AsyncStorage.removeItem(CACHE_KEY);
      console.log('🗑️ Đã xóa cache');
    } catch (error) {
      console.log('❌ Lỗi xóa cache:', error);
    }
  };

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
    fetchTicketDetail();
  }, []);

  useEffect(() => {
    if (detailData && String(ticket?.statusCode || '') === '1') {
      const allPalletCodes = [];
      detailData.products.forEach(product => {
        product.batches?.forEach(batch => {
          (batch.pallet_qrs || []).forEach(pallet => {
            allPalletCodes.push(pallet.history_id);
          });
        });
      });
      setScannedPallets(allPalletCodes);
    }
  }, [detailData, ticket?.statusCode]);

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

      // 👇 THÊM - Kiểm tra cache trước
      const cached = await AsyncStorage.getItem(CACHE_KEY);
      if (cached) {
        console.log('✅ Có cache - load từ cache, bỏ qua API');
        const data = JSON.parse(cached);
        setScannedPallets(data.scannedPallets || []);
        setRecentScans(data.recentScans || []);
        setDetailData(data.detailData);
        setLoading(false);
        return; // ✅ Return để không fetch API
      }

      // Nếu không có cache mới fetch API
      const statusCode = String(ticket?.statusCode || '');
      const isApprovedStatus = statusCode === '1';

      const endpoint = isApprovedStatus
        ? ApiUrl.DETAILAPPROVEQCSO
        : ApiUrl.DETAILSO;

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

      console.log('✅ Dữ liệu phiếu xuất:', JSON.stringify(json.data, null, 2));
      setDetailData(json.data);

      // Parse pallet_check từ API
      const checkedPallets = [];
      json.data.products.forEach(product => {
        product.batches?.forEach(batch => {
          (batch.pallet_qrs || []).forEach(pallet => {
            if (pallet.pallet_check === true || pallet.pallet_check === 1) {
              checkedPallets.push(pallet.history_id);
            }
          });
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
    navigation.navigate('OutboundQRScan', {
      ticket: detailData,
      scannedPallets,
      onScanSuccess: (scannedData) => {
        // Update scannedPallets
        const newScannedPallets = scannedPallets.includes(scannedData.historyId)
          ? scannedPallets
          : [...scannedPallets, scannedData.historyId];

        setScannedPallets(newScannedPallets);

        // Update recentScans
        const newRecentScans = [{
          palletName: scannedData.palletName,
          historyId: scannedData.historyId,
          timestamp: new Date(),
        }, ...recentScans].slice(0, 5);

        setRecentScans(newRecentScans);

        // Update detailData - set pallet_check = true
        setDetailData(prev => {
          if (!prev) return prev;
          const updated = { ...prev };
          updated.products = updated.products.map(product => {
            const newBatches = product.batches.map(batch => {
              const newPallets = batch.pallet_qrs.map(p =>
                p.history_id === scannedData.historyId
                  ? p
                  : p

              );
              return { ...batch, pallet_qrs: newPallets };
            });
            return { ...product, batches: newBatches };
          });

          // 👇 THÊM - Lưu cache ngay sau khi update
          saveCacheScans(newScannedPallets, newRecentScans, updated);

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

  const navigateToConfirm = async () => {
    setShowConfirmModal(false);

    // ✅ XÓA CACHE KHI CONFIRM
    await clearCacheScans();

    navigation.navigate('OutboundConfirm', {
      ticket: detailData,
      scannedPallets,
    });
  };

  const getUnscannedPallets = () => {
    const unscanned = [];
    detailData?.products?.forEach(product => {
      product.batches?.forEach(batch => {
        (batch.pallet_qrs || []).forEach(pallet => {
          if (!pallet.pallet_check && !scannedPallets.includes(pallet.history_id)) {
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
          title="Chi tiết phiếu xuất"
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
  const isQCApproved = String(ticket?.statusCode || '') === '1';


  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <CustomHeader
        title="Chi tiết phiếu xuất"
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
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Icon name="description" size={22} color="#D32F2F" />
            <Text style={styles.sectionTitle}>Thông tin phiếu</Text>
          </View>
          <View style={styles.infoCard}>
            <InfoRow
              icon="tag"
              label="Mã phiếu xuất kho"
              value={detailData.stock_out_code}
            />
            <InfoRow
              icon="receipt"
              label="Phiếu xuất tạm"
              value={detailData.stock_out_code}
            />
            <InfoRow
              icon="person"
              label="Người lập phiếu"
              value={detailData.creator?.name || 'Không xác định'}
            />
            <InfoRow
              icon="people"
              label="Trình dược viên"
              value={detailData.sales?.name || 'Không xác định'}
            />
            <InfoRow
              icon="warehouse"
              label="Kho xuất"
              value={detailData.warehouse?.name || 'Không xác định'}
            />
            <InfoRow
              icon="business"
              label="Đơn vị nhận"
              value={detailData.destination?.name || 'Không xác định'}
            />
            <InfoRow
              icon="info-outline"
              label="Lý do"
              value={detailData.reason_export_text || 'Không xác định'}
            />
            <InfoRow
              icon="event"
              label="Ngày xuất"
              value={detailData.date_out}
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
                      <Text style={styles.statLabelText}>Số lượng xuất</Text>
                    </View>
                    <Text style={styles.statValue}>
                      {product.quantity} {product.unit}
                    </Text>
                  </View>

                  <View style={styles.statRow}>
                    <View style={styles.statLabel}>
                      <Icon name="inventory-2" size={16} color="#666" />
                      <Text style={styles.statLabelText}>Quy đổi thùng</Text>
                    </View>
                    <Text style={styles.statValue}>
                      {product.quantity} thùng đủ (1 {product.unit}/thùng)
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
                        const isChecked = pallet.pallet_check || scannedPallets.includes(pallet.history_id);

                        return (
                          <View
                            key={`${batch.batch}_${pallet.history_id}_${palletIndex}`}
                            style={styles.palletItem}  // ← Bỏ isChecked && styles.palletItemScanned
                          >
                            <View style={styles.palletInfo}>
                              <Text style={styles.palletCode}>
                                {pallet.pallet_name}
                              </Text>
                              <Text style={styles.palletQuantity}>
                                {pallet.pallet_quantity} {product.unit}
                              </Text>
                            </View>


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
      {!isQCApproved && (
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