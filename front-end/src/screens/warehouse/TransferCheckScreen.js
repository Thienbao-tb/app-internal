import React from 'react';
import { View, StyleSheet, StatusBar, Alert } from 'react-native';
import CustomHeader from '../../components/CustomHeader';
import QRScannerView from '../../components/QRScannerView';

export default function TransferCheckScreen({ navigation }) {
  const handleQRScan = (data) => {
    console.log('QR Scanned:', data);
    
    Alert.alert(
      'Quét thành công',
      `Mã: ${data.code}\nLoại: ${data.type}`,
      [
        { 
          text: 'OK',
          onPress: () => {
            // TODO: Navigate to detail screen or fetch data
            // navigation.navigate('TransferDetail', { code: data.code });
          }
        }
      ]
    );
    
    // TODO: Gọi API để lấy thông tin phiếu chuyển hàng
    // fetchTransferTicket(data.code);
  };

  const fetchTransferTicket = async (code) => {
    try {
      // Example API call
      // const response = await fetch(`${API_URL}/transfer-tickets/${code}`);
      // const data = await response.json();
      // navigation.navigate('TransferDetail', { ticket: data });
    } catch (error) {
      console.error('Error fetching transfer ticket:', error);
      Alert.alert('Lỗi', 'Không thể lấy thông tin phiếu chuyển hàng');
    }
  };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#D32F2F" />
      <View style={styles.container}>
        <CustomHeader 
          title="Kiểm phiếu chuyển hàng" 
          showBack={true}
          onBack={() => navigation.goBack()}
        />
        <View style={styles.content}>
          <View style={styles.scannerWrapper}>
            <QRScannerView
              onScan={handleQRScan}
              title="Quét Mã Phiếu Chuyển Hàng"
              subtitle="Đưa camera vào mã QR trên phiếu chuyển hàng"
            />
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 30,
  },
  scannerWrapper: {
    width: '100%',
    height: '90%',
    maxHeight: 800,
    overflow: 'hidden',
    backgroundColor: '#000',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});