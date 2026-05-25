import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../components/CustomHeader';

export default function PromotionDetailScreen({ route, navigation }) {
  const { promotion } = route.params;
  const [copiedField, setCopiedField] = useState(null);

  const copyToClipboard = (text, fieldName) => {
    Clipboard.setString(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const isInvoicePromotion = promotion.type?.value === 'total';

  const getStatusDisplay = (statusValue) => {
    if (statusValue === 1) {
      return {
        text: 'Đang áp dụng',
        color: '#2E7D32',
        bg: '#E8F5E9',
        icon: 'check-circle',
      };
    }
    return {
      text: 'Ngừng áp dụng',
      color: '#C62828',
      bg: '#FFEBEE',
      icon: 'cancel',
    };
  };

  const groupLevelsByProduct = () => {
    if (!promotion.details?.levels) return [];

    if (isInvoicePromotion) {
      return [{
        product: null,
        levels: promotion.details.levels
      }];
    }

    const grouped = {};
    promotion.details.levels.forEach(level => {
      const productCode = level.item?.product_code || 'no-product';
      if (!grouped[productCode]) {
        grouped[productCode] = {
          product: level.item,
          levels: []
        };
      }
      grouped[productCode].levels.push(level);
    });

    return Object.values(grouped);
  };

  const handleEdit = () => {
    Alert.alert('Chỉnh sửa', 'Chức năng chỉnh sửa sẽ được cập nhật');
  };

  const renderDetailRow = (icon, label, value, isBold = false, fieldName = null) => (
    <TouchableOpacity
      style={styles.detailRow}
      onPress={() => fieldName && copyToClipboard(value, fieldName)}
      activeOpacity={0.7}
    >
      <View style={styles.detailLeft}>
        <Icon name={icon} size={14} color="#999" />
        <Text style={styles.detailLabel}>{label}</Text>
      </View>
      <View style={styles.detailRight}>
        <Text style={[styles.detailValue, isBold && styles.detailValueBold]} numberOfLines={2}>
          {value}
        </Text>
        {fieldName && (
          <Icon
            name={copiedField === fieldName ? 'check' : 'content-copy'}
            size={14}
            color={copiedField === fieldName ? '#2E7D32' : '#999'}
            style={styles.copyIcon}
          />
        )}
      </View>
    </TouchableOpacity>
  );

  const renderProductCard = (group, index) => (
    <View key={`product-group-${index}`} style={styles.productCard}>
      {group.product && group.product.product_name && (
        <View style={styles.productHeader}>
          <Icon name="shopping-cart" size={14} color="#fff" />
          <View style={styles.productContent}>
            <Text style={styles.productName}>{group.product.product_name}</Text>
            {group.product.product_code && (
              <Text style={styles.productCode}>{group.product.product_code}</Text>
            )}
          </View>
        </View>
      )}

      <View style={styles.levelsContainer}>
        {group.levels.map((level, idx) => (
          <View key={`level-${level.id}-${idx}`}>
            <View style={styles.compactRow}>
              <View style={styles.compactItem}>
                <Text style={styles.compactLabel}>Điều kiện</Text>
                <Text style={styles.compactValue}>
                  {isInvoicePromotion
                    ? `Từ ${level.condition?.min_total?.toLocaleString()}đ${level.condition?.max_total > 0 ? ` - ${level.condition.max_total.toLocaleString()}đ` : '+'}`
                    : level.condition?.quantity
                      ? `Số lượng ${level.condition.operator || ''} ${level.condition.quantity}`
                      : 'Không có'}
                </Text>
              </View>

              {(isInvoicePromotion ? level.discount > 0 : (level.discount?.percent > 0 || level.discount?.amount > 0)) && (
                <View style={styles.compactItem}>
                  <Text style={styles.compactLabel}>Giảm giá</Text>
                  <Text style={[styles.compactValue, styles.discountValue]}>
                    {isInvoicePromotion
                      ? `${level.discount}%`
                      : level.discount.percent > 0
                        ? `${level.discount.percent}%`
                        : `${level.discount.amount.toLocaleString()}đ`}
                  </Text>
                </View>
              )}
            </View>

            {level.gifts && level.gifts.length > 0 && (
              <View style={styles.giftSection}>
                <View style={styles.giftLabelRow}>
                  <Icon name="card-giftcard" size={11} color="#F57C00" />
                  <Text style={styles.giftLabel}>
                    Quà ({level.gifts.length}) {level.gift_mode === 'choose_one' ? '- Chọn 1' : ''}
                  </Text>
                </View>
                {level.gifts.map((gift, giftIdx) => (
                  <Text key={`gift-${level.id}-${gift.id}-${giftIdx}`} style={styles.giftItem}>
                    • {gift.name} {gift.quantity > 1 ? `x${gift.quantity}` : ''}
                  </Text>
                ))}
              </View>
            )}

            {idx < group.levels.length - 1 && <View style={styles.levelDivider} />}
          </View>
        ))}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />

      <CustomHeader
        title="Chi tiết khuyến mãi"
        subtitle={promotion.code}
        showBack={true}
        onBack={() => navigation.goBack()}
        onRightPress={handleEdit}
      />

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Thông tin cơ bản */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Thông tin cơ bản</Text>
          {renderDetailRow('description', 'Tên', promotion.name, true, 'name')}
          {renderDetailRow('qr-code-2', 'Mã', promotion.code, false, 'code')}
          {renderDetailRow('category', 'Loại', promotion.type.label)}
          {renderDetailRow('event', 'Từ', promotion.date_range.start)}
          {renderDetailRow('event-busy', 'Đến', promotion.date_range.end)}

          <View style={styles.detailRow}>
            <View style={styles.detailLeft}>
              <Icon name="info" size={14} color="#999" />
              <Text style={styles.detailLabel}>Trạng thái</Text>
            </View>
            {(() => {
              const statusInfo = getStatusDisplay(promotion.status.value);
              return (
                <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
                  <Icon name={statusInfo.icon} size={12} color={statusInfo.color} />
                  <Text style={[styles.statusText, { color: statusInfo.color }]}>
                    {statusInfo.text}
                  </Text>
                </View>
              );
            })()}
          </View>
        </View>

        {/* Danh sách sản phẩm áp dụng */}
        {isInvoicePromotion && promotion.details?.items && promotion.details.items.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sản phẩm áp dụng ({promotion.details.items.length})</Text>
            {promotion.details.items.map((item, idx) => (
              <View key={`item-${item.product_id}-${idx}`} style={styles.appliedItem}>
                <Icon name="check-circle" size={14} color="#2E7D32" />
                <Text style={styles.appliedText}>{item.product_name}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Các mức khuyến mãi */}
        {promotion.details?.levels && promotion.details.levels.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Các mức khuyến mãi</Text>
            {groupLevelsByProduct().map((group, idx) => renderProductCard(group, idx))}
          </View>
        )}

        <View style={{ height: 10 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FA',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 10,
    paddingBottom: 15,
  },

  // Card
  card: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
    borderWidth: 1,
    borderColor: '#F0F0F0',
  },
  cardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#212121',
    marginBottom: 8,
  },

  // Detail Row
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 0.9,
  },
  detailLabel: {
    fontSize: 12,
    color: '#666',
    fontWeight: '500',
  },
  detailRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1.1,
    justifyContent: 'flex-end',
  },
  detailValue: {
    fontSize: 12,
    color: '#212121',
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
  },
  detailValueBold: {
    fontWeight: '700',
    color: '#D32F2F',
  },
  copyIcon: {
    padding: 4,
  },

  // Status Badge
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    gap: 4,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },

  // Product Card
  productCard: {
    backgroundColor: '#FAFAFA',
    borderRadius: 6,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    overflow: 'hidden',
  },
  productHeader: {
    backgroundColor: '#D32F2F',
    padding: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  productContent: {
    flex: 1,
  },
  productName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 2,
  },
  productCode: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.8)',
  },

  // Levels Container
  levelsContainer: {
    padding: 6,
  },
  levelDivider: {
    height: 1,
    backgroundColor: '#E0E0E0',
    marginVertical: 6,
  },

  // Compact Row
  compactRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 6,
  },
  compactItem: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 6,
    padding: 8,
    borderWidth: 1,
    borderColor: '#E0E0E0',
  },
  compactLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#666',
    textTransform: 'uppercase',
    marginBottom: 3,
  },
  compactValue: {
    fontSize: 12,
    fontWeight: '700',
    color: '#212121',
    lineHeight: 15,
  },
  discountValue: {
    color: '#D32F2F',
  },

  // Gift Section
  giftSection: {
    backgroundColor: '#FFF8E1',
    borderRadius: 6,
    padding: 6,
    borderLeftWidth: 2,
    borderLeftColor: '#F57C00',
    marginTop: 6,
  },
  giftLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
  },
  giftLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#E65100',
  },
  giftItem: {
    fontSize: 11,
    color: '#424242',
    marginBottom: 1,
    lineHeight: 14,
  },

  // Applied Products
  appliedItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  appliedText: {
    fontSize: 12,
    color: '#212121',
    fontWeight: '500',
    flex: 1,
  },
});