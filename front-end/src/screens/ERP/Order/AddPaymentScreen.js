import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  Platform,
  Alert,
} from 'react-native';
import * as DocumentPicker from '@react-native-documents/picker';
import CustomHeader from '../../../components/CustomHeader';
import { useNavigation, useRoute } from '@react-navigation/native';
const PRIMARY_COLOR = '#E53935';
const PRIMARY_DARK = '#B71C1C';
const BORDER_COLOR = '#E0E0E0';
const TEXT_MAIN = '#212121';
const TEXT_MUTED = '#757575';
const BG_SCREEN = '#F9FAFB';
const CARD_BG = '#FFFFFF';

export default function AddPaymentScreen() {
  const navigation = useNavigation();
  const [date, setDate] = useState('30/11/2023 23:15');
  const [orderCode, setOrderCode] = useState('');
  const [amount, setAmount] = useState('6300000');
  const [paymentMethod, setPaymentMethod] = useState('Tiền Mặt');
  const [customerName, setCustomerName] = useState('Nhà Thuốc Kim Sơn');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState(
    '69 Gò Xoài, Bình Hưng Hòa A, Q.Bình Tân',
  );
  const [attachment, setAttachment] = useState('');
  const [note, setNote] = useState('');
  const [showPaymentPicker, setShowPaymentPicker] = useState(false);

  const paymentMethods = ['Tiền Mặt', 'Chuyển Khoản', 'Thẻ'];

  const handleSubmit = () => {
    console.log({
      date,
      orderCode,
      amount,
      paymentMethod,
      customerName,
      phone,
      address,
      attachment,
      note,
    });
    Alert.alert('Thành công', 'Đã thêm thanh toán thành công!');
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.pick({
        type: ['*/*'],
        allowMultiSelection: false,
      });

      if (result && result.length > 0) {
        const file = result[0];
        setAttachment(file.name || file.uri || 'Đã chọn tệp');
        console.log('FILE PICKED:', file);
      }
    } catch (err) {
      // User cancel
      if (DocumentPicker.isCancel && DocumentPicker.isCancel(err)) {
        console.log('User cancelled file picker');
      } else {
        console.log('Error picking file:', err);
        Alert.alert('Lỗi', 'Không thể chọn tệp, vui lòng thử lại.');
      }
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <CustomHeader
        title="Thêm thanh toán"
        showBack={true}
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Thông tin thanh toán</Text>

          {/* Row 1: Ngày & Mã đơn */}
          <View style={styles.row}>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>
                Ngày <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                value={date}
                onChangeText={setDate}
                placeholder="DD/MM/YYYY HH:MM"
                placeholderTextColor={TEXT_MUTED}
              />
            </View>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>Mã đơn hàng</Text>
              <TextInput
                style={styles.input}
                value={orderCode}
                onChangeText={setOrderCode}
                placeholder="Nhập mã đơn"
                placeholderTextColor={TEXT_MUTED}
              />
            </View>
          </View>

          {/* Row 2: Số tiền & Thanh toán bằng */}
          <View style={styles.row}>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>
                Số tiền <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor={TEXT_MUTED}
              />
            </View>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>
                Thanh toán bằng <Text style={styles.required}>*</Text>
              </Text>
              <TouchableOpacity
                style={styles.picker}
                onPress={() => setShowPaymentPicker(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.pickerText}>{paymentMethod}</Text>
                <Text style={styles.pickerArrow}>▼</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={[styles.sectionTitle, { marginTop: 8 }]}>
            Thông tin khách hàng
          </Text>

          {/* Row 3: Tên & Điện thoại */}
          <View style={styles.row}>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>
                Tên <Text style={styles.required}>*</Text>
              </Text>
              <TextInput
                style={styles.input}
                value={customerName}
                onChangeText={setCustomerName}
                placeholder="Nhập tên"
                placeholderTextColor={TEXT_MUTED}
              />
            </View>
            <View style={styles.halfWidth}>
              <Text style={styles.label}>Điện thoại</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                placeholder="Nhập số điện thoại"
                placeholderTextColor={TEXT_MUTED}
              />
            </View>
          </View>

          {/* Địa chỉ */}
          <View style={styles.fullWidth}>
            <Text style={styles.label}>Địa chỉ</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={address}
              onChangeText={setAddress}
              multiline
              numberOfLines={3}
              placeholder="Nhập địa chỉ"
              placeholderTextColor={TEXT_MUTED}
            />
          </View>

          <Text style={styles.sectionTitle}>Khác</Text>

          {/* Đính kèm */}
          <View style={styles.fullWidth}>
            <Text style={styles.label}>Đính kèm</Text>
            <View style={styles.attachmentContainer}>
              <TextInput
                style={[styles.input, styles.attachmentInput]}
                value={attachment}
                placeholder="Chưa chọn tệp"
                placeholderTextColor={TEXT_MUTED}
                editable={false}
              />
              <TouchableOpacity
                style={styles.attachButton}
                activeOpacity={0.85}
                onPress={handlePickDocument}
              >
                <Text style={styles.attachButtonText}>📎 Chọn</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Ghi chú */}
          <View style={styles.fullWidth}>
            <Text style={styles.label}>Ghi chú</Text>
            <TextInput
              style={[styles.input, styles.multilineInput]}
              value={note}
              onChangeText={setNote}
              multiline
              numberOfLines={4}
              placeholder="Nhập ghi chú"
              placeholderTextColor={TEXT_MUTED}
            />
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={styles.submitButton}
            onPress={handleSubmit}
            activeOpacity={0.9}
          >
            <Text style={styles.submitButtonText}>Thêm thanh toán</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Payment Method Picker Modal */}
      <Modal
        visible={showPaymentPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPaymentPicker(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowPaymentPicker(false)}
        >
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Chọn phương thức</Text>
            {paymentMethods.map(method => {
              const isActive = method === paymentMethod;
              return (
                <TouchableOpacity
                  key={method}
                  style={[styles.modalItem, isActive && styles.modalItemActive]}
                  onPress={() => {
                    setPaymentMethod(method);
                    setShowPaymentPicker(false);
                  }}
                >
                  <Text
                    style={[
                      styles.modalItemText,
                      isActive && styles.modalItemTextActive,
                    ]}
                  >
                    {method}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BG_SCREEN,
  },
  header: {
    backgroundColor: PRIMARY_COLOR,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 52 : 18,
    paddingBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.18,
    shadowRadius: 4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  closeButton: {
    padding: 4,
    paddingHorizontal: 8,
  },
  closeButtonText: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '300',
  },
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: CARD_BG,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: PRIMARY_DARK,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  halfWidth: {
    width: '48%',
  },
  fullWidth: {
    width: '100%',
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    color: TEXT_MAIN,
    marginBottom: 6,
    fontWeight: '500',
  },
  required: {
    color: PRIMARY_COLOR,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: TEXT_MAIN,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  picker: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerText: {
    fontSize: 14,
    color: TEXT_MAIN,
  },
  pickerArrow: {
    fontSize: 11,
    color: TEXT_MUTED,
  },
  attachmentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  attachmentInput: {
    flex: 1,
    marginRight: 8,
  },
  attachButton: {
    borderWidth: 1,
    borderColor: PRIMARY_COLOR,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    backgroundColor: '#FFF5F5',
  },
  attachButtonText: {
    color: PRIMARY_COLOR,
    fontSize: 13,
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: PRIMARY_COLOR,
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: 'center',
    marginTop: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    width: '100%',
    maxWidth: 360,
    overflow: 'hidden',
  },
  modalTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: TEXT_MAIN,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  modalItem: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5F5F5',
  },
  modalItemActive: {
    backgroundColor: '#FFEBEE',
  },
  modalItemText: {
    fontSize: 15,
    color: TEXT_MAIN,
  },
  modalItemTextActive: {
    color: PRIMARY_DARK,
    fontWeight: '600',
  },
});
