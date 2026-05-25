import React, { useState } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  StatusBar, 
  ScrollView,
  TouchableOpacity,
  Platform 
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import CustomHeader from '../../components/CustomHeader';

export default function InventoryReportScreen({ navigation }) {
  const [selectedProduct, setSelectedProduct] = useState('Sản phẩm B');
  const [selectedDate, setSelectedDate] = useState('Chọn ngày');

  const inventoryData = [
    {
      id: 1,
      product: 'Sản phẩm A',
      unit: 'Cái',
      openingStock: 50,
      closingStock: 75,
      trend: 'up'
    },
    {
      id: 2,
      product: 'Sản phẩm B',
      unit: 'Thùng',
      openingStock: 20,
      closingStock: 10,
      trend: 'down'
    },
  ];

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#1976D2" />
      <View style={styles.container}>
        <CustomHeader 
          title="Quản lý xuất nhập tồn" 
          showBack={true}
          onBack={() => navigation.goBack()}
        />

        {/* Filter Section - Modern Card Style */}
        <View style={styles.filterSection}>
          <View style={styles.filterCard}>
            <View style={styles.filterRow}>
              <View style={styles.filterItem}>
                <Text style={styles.filterLabel}>
                  <Icon name="inventory" size={16} color="#1976D2" /> Sản phẩm
                </Text>
                <TouchableOpacity style={styles.filterButton}>
                  <Text style={styles.filterText}>{selectedProduct}</Text>
                  <Icon name="expand-more" size={20} color="#1976D2" />
                </TouchableOpacity>
              </View>

              <View style={styles.filterItem}>
                <Text style={styles.filterLabel}>
                  <Icon name="calendar-today" size={16} color="#1976D2" /> Ngày
                </Text>
                <TouchableOpacity style={styles.filterButton}>
                  <Text style={styles.filterText}>{selectedDate}</Text>
                  <Icon name="expand-more" size={20} color="#1976D2" />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>

        {/* Content */}
        <ScrollView 
          style={styles.scrollView} 
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Table Cards */}
          <View style={styles.contentContainer}>
            <Text style={styles.sectionTitle}>Danh sách sản phẩm</Text>
            
            {inventoryData.map((item, index) => (
              <View key={item.id} style={styles.productCard}>
                <View style={styles.cardHeader}>
                  <View style={styles.productInfo}>
                    <View style={styles.productBadge}>
                      <Text style={styles.badgeText}>#{item.id}</Text>
                    </View>
                    <View style={styles.productDetails}>
                      <Text style={styles.productName}>{item.product}</Text>
                      <Text style={styles.productUnit}>Đơn vị: {item.unit}</Text>
                    </View>
                  </View>
                  <TouchableOpacity style={styles.menuButton}>
                    <Icon name="more-vert" size={24} color="#666" />
                  </TouchableOpacity>
                </View>

                <View style={styles.cardDivider} />

                <View style={styles.stockContainer}>
                  <View style={styles.stockItem}>
                    <View style={[styles.stockIconBox, { backgroundColor: '#E3F2FD' }]}>
                      <Icon name="login" size={20} color="#2196F3" />
                    </View>
                    <View style={styles.stockInfo}>
                      <Text style={styles.stockLabel}>Tồn đầu</Text>
                      <Text style={[styles.stockValue, { color: '#2196F3' }]}>
                        {item.openingStock}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.stockArrow}>
                    <Icon 
                      name={item.trend === 'up' ? 'arrow-forward' : 'arrow-forward'} 
                      size={24} 
                      color="#BDBDBD" 
                    />
                  </View>

                  <View style={styles.stockItem}>
                    <View style={[
                      styles.stockIconBox, 
                      { backgroundColor: item.trend === 'up' ? '#E8F5E9' : '#FFEBEE' }
                    ]}>
                      <Icon 
                        name="logout" 
                        size={20} 
                        color={item.trend === 'up' ? '#4CAF50' : '#F44336'} 
                      />
                    </View>
                    <View style={styles.stockInfo}>
                      <Text style={styles.stockLabel}>Tồn cuối</Text>
                      <Text style={[
                        styles.stockValue, 
                        { color: item.trend === 'up' ? '#4CAF50' : '#F44336' }
                      ]}>
                        {item.closingStock}
                      </Text>
                    </View>
                  </View>
                </View>

                
              </View>
            ))}
          </View>

          
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8F9FD',
  },
  filterSection: {
    backgroundColor: '#fff',
    paddingTop: 4,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  filterCard: {
    padding: 16,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 12,
  },
  filterItem: {
    flex: 1,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F5F7FA',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  filterText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  contentContainer: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 12,
    marginLeft: 4,
  },
  productCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  productInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  productBadge: {
    backgroundColor: '#1976D2',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  badgeText: {
    color: '#fff',
    fontSize: 13,
    fontWeight: '700',
  },
  productDetails: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1A1A',
    marginBottom: 4,
  },
  productUnit: {
    fontSize: 13,
    color: '#666',
  },
  menuButton: {
    padding: 4,
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#F0F0F0',
    marginBottom: 16,
  },
  stockContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  stockItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  stockIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stockInfo: {
    flex: 1,
  },
  stockLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 2,
  },
  stockValue: {
    fontSize: 20,
    fontWeight: '700',
  },
  stockArrow: {
    marginHorizontal: 8,
  },
  trendContainer: {
    alignItems: 'center',
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  trendUp: {
    backgroundColor: '#E8F5E9',
  },
  trendDown: {
    backgroundColor: '#FFEBEE',
  },
  trendText: {
    fontSize: 13,
    fontWeight: '600',
  },
  summarySection: {
    padding: 16,
    paddingTop: 8,
  },
  summaryContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  statCardBlue: {
    backgroundColor: '#1976D2',
  },
  statCardGreen: {
    backgroundColor: '#4CAF50',
  },
  statCardOrange: {
    backgroundColor: '#FF9800',
  },
  statHeader: {
    marginBottom: 12,
  },
  statIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    fontWeight: '500',
    marginBottom: 8,
  },
  statFooter: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statFooterText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
  },
});