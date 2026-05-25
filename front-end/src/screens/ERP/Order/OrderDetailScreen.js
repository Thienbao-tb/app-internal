import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import CustomHeader from '../../../components/CustomHeader';
import { useRoute, useNavigation } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { formatCurrency, formatDateTime } from '../../../utils/Format';

// Hàm decode HTML entities
const decodeHtmlEntities = (text) => {
  if (!text) return '';
  
  const htmlEntities = {
    '&lt;': '<',
    '&gt;': '>',
    '&amp;': '&',
    '&quot;': '"',
    '&apos;': "'",
    '&sol;': '/',
    '&nbsp;': ' ',
    // Tiếng Việt
    '&agrave;': 'à',
    '&aacute;': 'á',
    '&acirc;': 'â',
    '&atilde;': 'ã',
    '&egrave;': 'è',
    '&eacute;': 'é',
    '&ecirc;': 'ê',
    '&igrave;': 'ì',
    '&iacute;': 'í',
    '&ograve;': 'ò',
    '&oacute;': 'ó',
    '&ocirc;': 'ô',
    '&otilde;': 'õ',
    '&ugrave;': 'ù',
    '&uacute;': 'ú',
    '&yacute;': 'ý',
    '&Agrave;': 'À',
    '&Aacute;': 'Á',
    '&Acirc;': 'Â',
    '&Atilde;': 'Ã',
    '&Egrave;': 'È',
    '&Eacute;': 'É',
    '&Ecirc;': 'Ê',
    '&Igrave;': 'Ì',
    '&Iacute;': 'Í',
    '&Ograve;': 'Ò',
    '&Oacute;': 'Ó',
    '&Ocirc;': 'Ô',
    '&Otilde;': 'Õ',
    '&Ugrave;': 'Ù',
    '&Uacute;': 'Ú',
    '&Yacute;': 'Ý',
  };
  
  let decoded = text;
  
  // Decode các HTML entities đã định nghĩa
  Object.keys(htmlEntities).forEach(entity => {
    decoded = decoded.replace(new RegExp(entity, 'g'), htmlEntities[entity]);
  });
  
  // Decode các numeric entities (&#xxx; hoặc &#xHHH;)
  decoded = decoded.replace(/&#(\d+);/g, (match, dec) => {
    return String.fromCharCode(dec);
  });
  decoded = decoded.replace(/&#x([0-9a-fA-F]+);/g, (match, hex) => {
    return String.fromCharCode(parseInt(hex, 16));
  });
  
  // Loại bỏ các thẻ HTML
  decoded = decoded.replace(/<[^>]*>/g, '');
  
  return decoded;
};

const mapOrderStatusText = (saleStatus, deliveryStatusText) => {
  switch (saleStatus) {
    case "new_order": return "Mới đặt hàng";
    case "pending": return "Đang xử lý (ĐP đã duyệt)";
    case "delivering": return "Đang vận chuyển";
    case "completed": return "Hoàn thành";
    case "delivery_failed": return "Giao hàng thất bại";
    case "huydonhang": return "Đơn hàng hủy";
    default: return deliveryStatusText || "Không xác định";
  }
};

const mapPaymentStatusText = paymentStatus => {
  switch (paymentStatus) {
    case 'paid': return 'Đã thanh toán';
    case 'partially_paid': return 'Thanh toán một phần';
    case "due": return "Nợ";
    default: return 'Chưa thanh toán';
  }
};

const getOrderStatusType = (saleStatus) => {
  if (saleStatus === "completed") return "order-success";
  if (saleStatus === "delivery_failed") return "order-fail";
    if (saleStatus === "huydonhang") return "order-fail";
  if (saleStatus === "delivering") return "order-warning";
  return "order-info";
};

const getPaymentStatusType = (paymentStatus) => {
  if (paymentStatus === "paid") return "payment-success";
  if (paymentStatus === "partially_paid") return "payment-warning";
  if (paymentStatus === "due") return "payment-warning";
  return "payment";
};

const StatusBadge = ({ label, type }) => {
  const badgeStyles = {
    "order-fail": { bg: '#FEE2E2', text: '#DC2626' },
    "order-success": { bg: '#D1FAE5', text: '#059669' },
    "order-warning": { bg: '#FEF3C7', text: '#D97706' },
    "order-info": { bg: '#DBEAFE', text: '#2563EB' },
    "payment-success": { bg: '#D1FAE5', text: '#059669' },
    "payment-warning": { bg: '#FEF3C7', text: '#D97706' },
    "payment": { bg: '#DBEAFE', text: '#2563EB' },
  };

  const style = badgeStyles[type] || badgeStyles["order-info"];

  return (
    <View style={[styles.badge, { backgroundColor: style.bg }]}>
      <Text style={[styles.badgeText, { color: style.text }]}>{label}</Text>
    </View>
  );
};




const transformOrderFromListToDetail = (orderData) => {
  const grandTotalNum = Number(orderData.grand_total || 0);
  const paidNum = Number(orderData.paid || 0);
  const isPaid = orderData.payment_status === 'paid';
  const debt = isPaid ? 0 : (grandTotalNum - paidNum);

  // ✅ BƯỚC 1: Xác định các sản phẩm chính (được mua) từ promotions
  const mainProductItemIds = new Set();
  if (Array.isArray(orderData.promotions)) {
    orderData.promotions.forEach((promo) => {
      (promo.applied_products || []).forEach((ap) => {
        mainProductItemIds.add(ap.sale_item_id);
      });
    });
  }

  // ✅ BƯỚC 2: Xác định quà tặng từ promotions
  const promotionGiftItemIds = new Set();
  if (Array.isArray(orderData.promotions)) {
    orderData.promotions.forEach((promo) => {
      (promo.applied_products || []).forEach((ap) => {
        (ap.gift_items || []).forEach((gift) => {
          promotionGiftItemIds.add(gift.sale_item_id);
        });
      });
    });
  }

  const displayProducts = [];
  const manualGiftItems = new Map();

  // ✅ BƯỚC 3: Xử lý từng item
  (orderData.items || []).forEach((item) => {
    const quantity = Number(item.unit_quantity || item.quantity || 0);
    const itemPrice = Number(item.unit_price || item.net_unit_price || 0);
    const subtotal = Number(item.subtotal || 0);
    const discount = Number(item.item_discount || 0);
    const tax = Number(item.item_tax || 0);
    const itemId = Number(item.id);

    // ✅ Sản phẩm chính: gift_id = "0" VÀ price > 0
    if (item.gift_id === "0" && itemPrice > 0) {
      displayProducts.push({
        id: item.id,
        code: item.product_code,
        name: item.product_name,
        unit: item.product_unit_code,
        price: itemPrice,
        quantity: quantity,
        paid_quantity: quantity,
        gift_quantity: 0,
        total_discount: discount,
        total_tax: tax,
        total_subtotal: subtotal,
        items: [item],
        is_main_product: true,
        is_manual_gift: false,
      });
    }
    // ✅ Quà tặng thủ công: gift_id = "0" VÀ price = 0
    else if (item.gift_id === "0" && itemPrice === 0) {
      const key = item.product_code;
      if (!manualGiftItems.has(key)) {
        manualGiftItems.set(key, {
          id: `gift_${item.id}`,
          code: item.product_code,
          name: item.product_name,
          unit: item.product_unit_code,
          price: 0,
          quantity: quantity,
          is_manual_gift: true,
          is_main_product: false,
          gift_id: item.gift_id,
          promotions: [],
          total_subtotal: subtotal,
          total_tax: 0,
          total_discount: 0,
          is_gift: true,
        });
      } else {
        manualGiftItems.get(key).quantity += quantity;
        manualGiftItems.get(key).total_subtotal += subtotal;
      }
    }
    // ✅ Quà tặng từ promotion: gift_id != "0"
    else if (item.gift_id !== "0") {
      // Skip - sẽ hiển thị trong phần promotion của sản phẩm chính
    }
  });

  // ✅ Kết hợp sản phẩm chính + quà tặng thủ công
  const allProductsWithGifts = [
    ...displayProducts,
    ...Array.from(manualGiftItems.values())
  ];

  const allPromotions = [];
const productPromotions = new Map(); // sale_item_id -> array of promos
const processedPromoIds = new Set();

// ✅ XỬ LÝ PRODUCT PROMOTIONS (khuyến mãi sản phẩm)
if (orderData.promotions?.product_promotions && Array.isArray(orderData.promotions.product_promotions)) {
  orderData.promotions.product_promotions.forEach((promo) => {
    // promo chứa danh sách các promotion riêng lẻ
    const allGiftItems = [];
    
    if (promo.promotions && Array.isArray(promo.promotions)) {
      promo.promotions.forEach(p => {
        // Mỗi promotion trong promotions array
        const productGiftItems = [];
        if (p.gifts && Array.isArray(p.gifts)) {
          p.gifts.forEach(gift => {
            productGiftItems.push({
              code: gift.product_code,
              name: gift.product_name,
              gift_qty: gift.quantity,
            });
            // Thu thập tất cả gift items
            const exists = allGiftItems.some(
              g => g.code === gift.product_code && g.name === gift.product_name
            );
            if (!exists) {
              allGiftItems.push({
                code: gift.product_code,
                name: gift.product_name,
                gift_qty: gift.quantity,
              });
            }
          });
        }

        const promoSpecific = {
          id: p.promotion_id,
          code: p.promotion_code,
          name: p.promotion_name,
          type: 'product',
          percent: p.discount?.percent || 0,
          amount: p.discount?.amount || 0,
          discount: {
            percent: p.discount?.percent || 0,
            amount: p.discount?.amount || 0,
            total: p.discount?.total || 0,
            text: p.discount?.text || '',
          },
          discount_text: p.discount?.text || '',
          gift_items: productGiftItems,
        };

        // Gán promotion cho từng product
        if (!productPromotions.has(promo.sale_item_id)) {
          productPromotions.set(promo.sale_item_id, []);
        }
        productPromotions.get(promo.sale_item_id).push(promoSpecific);
      });
    }

    // Tạo promotion record tổng hợp
    const promoData = {
      id: promo.sale_item_id,
      code: promo.promotions?.[0]?.promotion_code || '',
      name: promo.promotions?.[0]?.promotion_name || '',
      type: 'product',
      amount: promo.total_discount || 0,
      discount_summary: promo.discount_summary,
      batch_info: promo.batch_info || null,
      applied_products: [{
        code: promo.product_code,
        name: promo.product_name,
        quantity: promo.quantity,
        discount_text: promo.discount_summary?.text || '',
      }],
      gift_items: allGiftItems,
    };

    allPromotions.push(promoData);
  });
}

if (orderData.promotions?.invoice_promotions && Array.isArray(orderData.promotions.invoice_promotions)) {
  orderData.promotions.invoice_promotions.forEach((promo) => {
    const giftItems = [];
    if (promo.gifts && Array.isArray(promo.gifts)) {
      promo.gifts.forEach(gift => {
        giftItems.push({
          code: gift.product_code,
          name: gift.product_name,
          gift_qty: gift.quantity,
        });
      });
    }

    const promoData = {
      id: promo.promotion_id,
      code: promo.promotion_code,
      name: promo.promotion_name,
      type: 'invoice', // ✅ Thay đổi từ 'order' thành 'invoice'
      amount: promo.total_discount || 0,
      discount_percent: promo.discount_percent || 0,
      discount_text: promo.text || '',
      base_total: promo.base_total || 0,
      applied_products: [],
      gift_items: giftItems,
    };

    allPromotions.push(promoData);
  });
}

// Gắn promotion theo sale_item_id (từ items array)
(orderData.items || []).forEach((item) => {
  const product = allProductsWithGifts.find(p => p.id === item.id);
  if (product && product.is_main_product && !product.is_manual_gift) {
    product.promotions = productPromotions.get(Number(item.id)) || [];
  } else if (product) {
    product.promotions = [];
  }
});

const productPromotionsData = allPromotions.filter(p => p.type === 'product');
const invoicePromotionsData = allPromotions.filter(p => p.type === 'invoice');

  return {
    id: orderData.id,
    orderCode: orderData.reference_no || '',
    exportCode: orderData.phieu_xuat_api_code || '',
    orderDate: orderData.date,
    status: mapOrderStatusText(orderData.sale_status, orderData.delivery_status_text),  // ✅ "Mới đặt hàng", "Đang xử lý"...
    paymentStatus: mapPaymentStatusText(orderData.payment_status),  // ✅ "Đã thanh toán", "Nợ"...
    statusType: getOrderStatusType(orderData.sale_status),        // ✅ Màu thay đổi theo status
    paymentStatusType: getPaymentStatusType(orderData.payment_status), // ✅ Màu thay đổi theo payment status
    customer: orderData.customer,
    sales_phone: orderData.sales_phone,
    email: orderData.email || '',
    warehouse_name: orderData.warehouse_name,
    warehouse_code: orderData.warehouse_code,
    products: allProductsWithGifts,
    product_discount: Number(orderData.product_discount || 0),
    total_tax: Number(orderData.total_tax || 0),
    note: orderData.note || '',
    
    allPromotions: allPromotions,
    productPromotions: productPromotionsData,
    invoicePromotions: invoicePromotionsData, 

    summary: {
      subtotal: grandTotalNum,
      product_discount: Number(orderData.product_discount || 0),
      order_discount: Number(orderData.order_discount || 0),
      paid: paidNum,
      debt,
      total: debt,
    },
    order_discount_percent: orderData.order_discount_id || '',
    customer_address: orderData.customer_address || '',
    customer_address_new: orderData.customer_address_new || '',
    customer_phone: orderData.customer_phone || '',
    customer_email: orderData.customer_email || '',
    warehouse_address: orderData.warehouse_address || '',
    warehouse_phone: orderData.warehouse_phone || '',
    warehouse_email: orderData.warehouse_email || '',
  };
};


const OrderDetailScreen = () => {
  const route = useRoute();
  const navigation = useNavigation();
  const { orderData } = route.params || {};

  const [orderDetail, setOrderDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (orderData) {
      try {
        const transformed = transformOrderFromListToDetail(orderData);
        console.log('Order detail transformed:', JSON.stringify(transformed, null, 2));
        setOrderDetail(transformed);
      } catch (error) {
        console.error('Error transforming order:', error);
        Alert.alert('Lỗi', 'Không thể xử lý dữ liệu đơn hàng');
        navigation.goBack();
      }
    } else {
      Alert.alert('Lỗi', 'Không tìm thấy thông tin đơn hàng');
      navigation.goBack();
    }
    setLoading(false);
  }, [orderData, navigation]);

  const InfoSection = ({ title, children }) => (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionContent}>{children}</View>
    </View>
  );

  const InfoRow = ({ label, value, icon }) => (
    <View style={styles.infoRowInline}>
      <View style={styles.infoLabelRow}>
        
        <Text style={styles.infoLabelInline}>{label}:</Text>
      </View>
      <Text style={styles.infoValueInline}>{value || ''}</Text>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CustomHeader title="Chi tiết đơn hàng" onBack={() => navigation.goBack()} showBack={true} />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#DC2626" />
          <Text style={styles.loadingText}>Đang tải dữ liệu...</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!orderDetail) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <CustomHeader title="Chi tiết đơn hàng" showBack={true} onBack={() => navigation.goBack()} />
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyTitle}>Không tìm thấy dữ liệu</Text>
          <Text style={styles.emptyText}>Không thể tải thông tin đơn hàng</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <CustomHeader
        title="Chi tiết đơn hàng"
        showBack={true}
        onBack={() => navigation.goBack()}
        subtitle={`Đơn hàng ${orderDetail.orderCode}`}
      />
      <ScrollView style={styles.scrollView}>
        <View style={styles.content}>

          {/* Thông tin đơn hàng */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin đơn hàng</Text>
            <View style={styles.headerCard}>
              <View style={styles.headerInfo}>
                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>Ngày:</Text>
                  <Text style={styles.headerValue}>{orderDetail.orderDate}</Text>
                </View>
                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>Hóa đơn:</Text>
                  <Text style={styles.headerValue}>{orderDetail.orderCode}</Text>
                </View>
                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>Phiếu xuất:</Text>
                  <Text style={styles.headerValue}>{orderDetail.exportCode || ''}</Text>
                </View>

                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>TT đơn hàng:</Text>
                  <StatusBadge label={orderDetail.status} type={orderDetail.statusType} />
                </View>
                <View style={styles.headerRow}>
                  <Text style={styles.headerLabel}>TT thanh toán:</Text>
                  <StatusBadge label={orderDetail.paymentStatus} type={orderDetail.paymentStatusType} />
                </View>
              </View>
            </View>
          </View>

          {/* Thông tin khách hàng - 2 cột */}
          {/* Thông tin khách hàng */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin khách hàng</Text>
            <View style={styles.sectionContent}>
              <InfoRow icon="person-outline" label="Tên" value={orderDetail.customer} />
              <InfoRow icon="location-outline" label="Địa chỉ cũ" value={orderDetail.customer_address} />
              {orderDetail.customer_address_new?.trim() ? (
                <InfoRow icon="location-outline" label="Địa chỉ mới" value={orderDetail.customer_address_new} />
              ) : null}
              <InfoRow icon="call-outline" label="Điện thoại" value={orderDetail.customer_phone} />
              <InfoRow icon="mail-outline" label="Email" value={orderDetail.customer_email} />
            </View>
          </View>

          {/* Thông tin kho hàng */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Thông tin kho hàng</Text>
            <View style={styles.sectionContent}>
              <InfoRow icon="business-outline" label="Tên kho" value={orderDetail.warehouse_name} />
              <InfoRow icon="location-outline" label="Địa chỉ" value={orderDetail.warehouse_address} />
              <InfoRow icon="call-outline" label="Điện thoại" value={orderDetail.warehouse_phone} />
              <InfoRow icon="mail-outline" label="Email" value={orderDetail.warehouse_email} />
            </View>
          </View>




{/* Danh sách sản phẩm */}
<View style={styles.sectionContainer}>
  <Text style={styles.sectionTitle}>Sản phẩm ({orderDetail.products.length})</Text>
  {orderDetail.products.map((product, index) => (
    <View key={product.id} style={styles.productCard}>
      <View style={styles.productHeader}>
        <View style={styles.productInfo}>
          <Text style={styles.productCode}>#{index + 1} {product.code}</Text>
          <Text style={styles.productName} numberOfLines={1}>{product.name}</Text>
          
          {/* Không hiển thị badge cho quà tặng thủ công */}
        </View>
        <Text style={styles.productPrice}>
          {formatCurrency(product.total_subtotal)}
        </Text>
      </View>

      <View style={styles.productDetails}>
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Số Lượng</Text>
          <Text style={styles.detailValue}>{product.quantity || product.paid_quantity}</Text>
        </View>
        
        <View style={styles.detailItem}>
          <Text style={styles.detailLabel}>Đơn Giá</Text>
          <Text style={styles.detailValue}>
            {formatCurrency(product.price || 0)}
          </Text>
        </View>
        
        {/* Hiển thị VAT/Chiết khấu cho tất cả sản phẩm */}
        {product.total_tax > 0 && (
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>VAT</Text>
            <Text style={styles.detailValue}>{formatCurrency(product.total_tax)}</Text>
          </View>
        )}
        {product.total_discount > 0 && (
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Chiết Khấu</Text>
            <Text style={styles.detailValue}>{formatCurrency(product.total_discount)}</Text>
          </View>
        )}
      </View>

      {/* ✅ Chỉ hiển thị promotion cho sản phẩm chính (KHÔNG phải quà tặng thủ công) */}
      {/* ✅ Chỉ hiển thị promotion cho sản phẩm chính (KHÔNG phải quà tặng thủ công) */}
{product.is_main_product && !product.is_manual_gift && product.promotions && product.promotions.length > 0 && (
  <View style={{ marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F3F4F6' }}>
    {product.promotions.map((promo, idx) => (
      <View key={idx} style={{ 
        backgroundColor: '#FEF3C7', 
        borderRadius: 8, 
        padding: 10, 
        marginBottom: idx < product.promotions.length - 1 ? 8 : 0 
      }}>
        <Text style={styles.promotionTitle}>{promo.name} ({promo.code})</Text>
        
        {/* ✅ HIỂN thị discount - SỬA CHỖ NÀY */}
        {(promo.amount > 0 || promo.discount?.total > 0) && (
          <View style={styles.promotionHeaderRow}>
            <Icon name="pricetag-sharp" size={14} color="#F59E0B" />
            <Text style={styles.promotionPercent}>
              ({(promo.percent || promo.discount?.percent || 0).toFixed(2)}%)
            </Text>
            <Text style={styles.promotionEquals}>=</Text>
            <Text style={styles.promotionAmount}>
              {formatCurrency(promo.discount?.total || promo.amount || 0)}
            </Text>
          </View>
        )}
        
        {promo.gift_items && promo.gift_items.length > 0 && (
          <View style={{ marginTop: 8 }}>
            {promo.gift_items.map((item, itemIdx) => (
              <View 
                key={itemIdx} 
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 4,
                }}
              >
                <Text style={{ fontSize: 14 }}>🎁</Text>
                <Text style={{ fontSize: 11, color: '#92400E', flex: 1 }}>
                  {item.name} × {item.gift_qty}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    ))}
  </View>
)}
    </View>
  ))}
</View>

         {/* Khuyến mãi hóa đơn */}
{orderDetail.invoicePromotions && orderDetail.invoicePromotions.length > 0 && (
  <View style={styles.section}>
    {orderDetail.invoicePromotions.map((promo, idx) => (
      <View key={idx} style={{ 
        backgroundColor: '#DBEAFE', 
        borderRadius: 8, 
        padding: 12, 
        marginBottom: 8,
        borderLeftWidth: 4,
        borderLeftColor: '#2563EB'
      }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: '#1E40AF', marginBottom: 6 }}>
          {promo.name} ({promo.code})
        </Text>
        {promo.amount > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 11, color: '#1E40AF' }}>Giảm giá ({promo.discount_percent}%):</Text>
            <Text style={{ fontSize: 12, fontWeight: '700', color: '#1E40AF' }}>
              {formatCurrency(promo.amount)}
            </Text>
          </View>
        )}
        {promo.gift_items && promo.gift_items.length > 0 && (
          <View style={{ marginTop: 4 }}>
            <Text style={{ fontSize: 11, fontWeight: '600', color: '#1E40AF', marginBottom: 4 }}>
              🎁 Quà tặng:
            </Text>
            {promo.gift_items.map((item, itemIdx) => (
              <View key={itemIdx} style={{ 
                flexDirection: 'row', 
                alignItems: 'center', 
                gap: 6, 
                marginBottom: 2,
                paddingLeft: 12
              }}>
                <Text style={{ fontSize: 11, color: '#1E40AF' }}>
                  • {item.name} × {item.gift_qty}
                </Text>
              </View>
            ))}
          </View>
        )}
      </View>
    ))}
  </View>
)}

{/* Quà tặng thủ công */}
{orderDetail.giftPromotions && orderDetail.giftPromotions.length > 0 && (
  <View style={styles.section}>
    <Text style={styles.sectionTitle}>Quà tặng thêm</Text>
    {orderDetail.giftPromotions.map((promo, idx) => (
      <View key={idx} style={{ 
        backgroundColor: '#DCFCE7', 
        borderRadius: 8, 
        padding: 12, 
        marginBottom: 8,
        borderLeftWidth: 4,
        borderLeftColor: '#16A34A'
      }}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: '#15803D', marginBottom: 8 }}>
          🎁 {promo.name}
        </Text>
        {promo.gift_items && promo.gift_items.map((item, itemIdx) => (
          <View key={itemIdx} style={{ marginBottom: 4 }}>
            <Text style={{ fontSize: 11, color: '#15803D' }}>
              • {item.name} × {item.gift_qty}
            </Text>
          </View>
        ))}
      </View>
    ))}
  </View>
)}
          

          {/* Tổng kết thanh toán */}
          <View style={styles.summaryCard}>
{orderDetail.summary.order_discount > 0 && (
  <View style={styles.summaryRow}>
    <Text style={styles.summaryLabel}>
      Chiết khấu đơn hàng:
    </Text>
    <Text style={styles.summaryValue}>{orderDetail.order_discount_percent ? `(${orderDetail.order_discount_percent})` : ''} {formatCurrency(orderDetail.summary.order_discount)}</Text>
  </View>
)}
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Tổng cộng:</Text>
              <Text style={styles.summaryValue}>{formatCurrency(orderDetail.summary.subtotal)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Đã thanh toán:</Text>
              <Text style={styles.summaryValue}>{formatCurrency(orderDetail.summary.paid)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Dư nợ:</Text>
              <Text style={styles.summaryValue}>{formatCurrency(orderDetail.summary.debt)}</Text>
            </View>
 
          </View>

          {/* Ghi chú */}
          {orderDetail.note && (
            <View style={styles.noteCard}>
              <View style={styles.noteHeader}>
                <Icon name="document-text-outline" size={16} color="#6B7280" />
                <Text style={styles.noteTitle}>Ghi chú đơn hàng</Text>
              </View>
              <Text style={styles.noteContent}>{decodeHtmlEntities(orderDetail.note)}</Text>
            </View>
          )}

        </View>
      </ScrollView>
    </SafeAreaProvider>
  );
};

const styles = StyleSheet.create({
  scrollView: { flex: 1 },
  content: { padding: 16 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 14, color: '#666' },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937', marginTop: 16, marginBottom: 8 },
  emptyText: { fontSize: 14, color: '#6B7280', textAlign: 'center' },

  section: { marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1F2937', marginBottom: 10 },
  sectionContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },

  headerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  headerInfo: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    marginBottom: 8,
    alignItems: 'center',
  },
  headerLabel: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
    width: 120,
  },
  headerValue: {
    fontSize: 13,
    color: '#1F2937',
    fontWeight: '600',
    flex: 1,
  },

  infoRowInline: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  infoIcon: { marginRight: 8 },
  infoLabelInline: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
    width: 90,
  },
  infoValueInline: {
    fontSize: 13,
    color: '#1F2937',
    flex: 1,
    fontWeight: '600',
  },

  sectionContainer: { marginBottom: 12 },

  productCard: {
    backgroundColor: '#FFF',
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#DC2626',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  productHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  productInfo: { flex: 1 },
  productCode: { fontSize: 12, fontWeight: '700', color: '#DC2626' },
  productName: { fontSize: 12, fontWeight: '600', color: '#1F2937', marginTop: 2 },
  productPrice: { fontSize: 13, fontWeight: '700', color: '#DC2626' },
  productDetails: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  detailItem: {
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 4,
    backgroundColor: '#F9FAFB',
    borderRadius: 6,
  },
  detailLabel: { fontSize: 10, color: '#9CA3AF', fontWeight: '500' },
  detailValue: { fontSize: 11, fontWeight: '700', color: '#1F2937', marginTop: 1 },

  discountSummaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  discountSummaryTitle: {
    fontSize: 13,
    color: '#1F2937',
    fontWeight: '600',
  },

  promotionCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  promotionTitle: {
    fontSize: 13,
    color: '#92400E',
    fontWeight: '700',
    marginBottom: 10,
  },
  promotionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  promotionPercent: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '700',
  },
  promotionEquals: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '600',
  },
  promotionAmount: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '700',
  },
  promotionItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  
  promotionItemIcon: { fontSize: 14 },
  promotionItemText: {
    fontSize: 12,
    color: '#92400E',
    fontWeight: '500',
  },
  infoLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 100,
  },
  infoIcon: {
    marginRight: 6
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  summaryLabel: { fontSize: 13, color: '#6B7280' },
  summaryValue: { fontSize: 13, color: '#1F2937', fontWeight: '500' },
  summaryDivider: { height: 1, backgroundColor: '#E5E7EB', marginVertical: 10 },
  summaryLabelTotal: { fontSize: 15, color: '#1F2937', fontWeight: '700' },
  summaryValueTotal: { fontSize: 16, color: '#DC2626', fontWeight: '700' },

  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 12, fontWeight: '600' },

  noteCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#F59E0B',
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  noteTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  noteContent: {
    fontSize: 13,
    color: '#78350F',
    lineHeight: 20,
  },

  twoColumnContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    gap: 12,
  },
  columnLeft: {
    flex: 1,
    paddingRight: 8,
    borderRightWidth: 1,
    borderRightColor: '#E5E7EB',
  },
  columnRight: {
    flex: 1,
    paddingLeft: 8,
  },
  columnTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#DC2626',
    marginBottom: 8,
  },

});

export default OrderDetailScreen;