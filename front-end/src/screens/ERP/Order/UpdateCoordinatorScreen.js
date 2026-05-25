import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
} from "react-native";
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from "react-native-vector-icons/Ionicons";
import { useNavigation, useRoute } from "@react-navigation/native";
import { API_URL } from "../../../constant/ApiConfig";
import CustomHeader from "../../../components/CustomHeader";

const UpdateCoordinatorScreen = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const { orderId } = route.params || {};

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [orderInfo, setOrderInfo] = useState(null);
  const [selectedCoordinator, setSelectedCoordinator] = useState(null);
  const [coordinators, setCoordinators] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [note, setNote] = useState("");
  const [currentUser, setCurrentUser] = useState(null);

  // Fetch order details and coordinators
  useEffect(() => {
    if (orderId) {
      loadUserData();
    }
  }, [orderId]);

  const loadUserData = async () => {
    try {
      const userData = await AsyncStorage.getItem('userData');
      if (!userData) {
        Alert.alert('Lỗi', 'Không tìm thấy thông tin người dùng');
        setLoading(false);
        return;
      }

      const parsedData = JSON.parse(userData);
      console.log('Parsed user data:', parsedData);
      
      // Xử lý cả 2 trường hợp: data.user hoặc data trực tiếp
      let user = null;
      if (parsedData.user) {
        // Trường hợp: {status: "success", user: {...}, token: "..."}
        user = parsedData.user;
      } else if (parsedData.id || parsedData.user_id) {
        // Trường hợp: data chính là user object
        user = parsedData;
      }
      
      if (!user) {
        Alert.alert('Lỗi', 'Cấu trúc dữ liệu người dùng không hợp lệ');
        setLoading(false);
        return;
      }
      
      setCurrentUser(user);
      console.log('Current user:', user);
      console.log('Warehouse ID:', user.warehouse_id);

      // Sau khi có user data, gọi API
      await fetchOrderDetails();
      await fetchCoordinators(user.warehouse_id);
      
    } catch (error) {
      console.error('Error loading user data:', error);
      Alert.alert('Lỗi', 'Không thể tải thông tin người dùng');
      setLoading(false);
    }
  };

  const fetchOrderDetails = async () => {
    try {
      console.log(`${API_URL}/order/detail/${orderId}`);
      const response = await fetch(`${API_URL}/order/detail/${orderId}`);
      if (!response.ok) throw new Error("Failed to fetch order");
      const result = await response.json();
      
      console.log('Order detail response:', result);
      
      // Lấy order object từ response
      const order = result.order || result;
      
      setOrderInfo({
        orderCode: order.reference_no || "N/A",
        exportCode: order.phieu_xuat_api_code || "N/A",
        staff: order.created_by_name || "N/A",
        warehouse: order.warehouse?.name || order.warehouse_name || "N/A",
        customer: order.customer?.name || "N/A",
        status: order.sale_status || "pending",
        paymentStatus: order.payment_status || "pending",
      });
      
      if (order.coordinator_id) {
        setSelectedCoordinator({
          id: order.coordinator_id,
          name: order.coordinator_name,
        });
      }
    } catch (error) {
      console.error("Error fetching order:", error);
      Alert.alert("Lỗi", "Không thể tải thông tin đơn hàng");
    }
  };

  const fetchCoordinators = async (warehouseId) => {
    try {
      // Chỉ thêm warehouse_id vào URL khi warehouseId có giá trị
      // Nếu null hoặc undefined, không gửi param (admin xem tất cả)
      let apiUrl = `${API_URL}/order/coordinators`;
      
      if (warehouseId !== null && warehouseId !== undefined) {
        apiUrl += `?warehouse_id=${warehouseId}`;
      }
      
      console.log('Fetching coordinators from:', apiUrl);
      console.log('Warehouse ID:', warehouseId);
      
      const response = await fetch(apiUrl);
      if (!response.ok) throw new Error("Failed to fetch coordinators");
      const data = await response.json();
      
      console.log('Coordinators response:', data);
      
      // Lấy danh sách coordinators từ response
      const coordinatorsList = Array.isArray(data) 
        ? data 
        : (data.coordinators || []);
      
      setCoordinators(coordinatorsList);
      
      // Hiển thị thông tin cho user
      if (coordinatorsList.length === 0) {
        Alert.alert(
          "Thông báo", 
          warehouseId 
            ? "Không có điều phối viên nào cho kho này" 
            : "Không có điều phối viên nào trong hệ thống"
        );
      }
    } catch (error) {
      console.error("Error fetching coordinators:", error);
      Alert.alert("Lỗi", "Không thể tải danh sách điều phối viên");
      setCoordinators([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCoordinator = (coordinator) => {
    setSelectedCoordinator(coordinator);
    setShowDropdown(false);
  };

  const handleSave = async () => {
    if (!selectedCoordinator) {
      Alert.alert("Thông báo", "Vui lòng chọn điều phối viên");
      return;
    }

    try {
      setSaving(true);
      const response = await fetch(`${API_URL}/order/update-coordinator`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          order_id: orderId,
          coordinator_id: selectedCoordinator.id,
          note: note.trim(),
        }),
      });

      if (!response.ok) throw new Error("Failed to update");

      Alert.alert("Thành công", "Cập nhật điều phối viên thành công", [
        {
          text: "OK",
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.error("Error updating coordinator:", error);
      Alert.alert("Lỗi", "Không thể cập nhật điều phối viên");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <CustomHeader 
          title="Cập nhật điều phối" 
          showBack={true} 
          onBack={() => navigation.goBack()} 
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#059669" />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <CustomHeader 
        title="Cập nhật điều phối" 
        showBack={true} 
        onBack={() => navigation.goBack()} 
      />

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Order Info Card */}
        <View style={styles.infoCard}>
          <InfoRow label="Mã đơn hàng" value={orderInfo?.orderCode} />
          <InfoRow label="Phiếu xuất kho" value={orderInfo?.exportCode} />
          <InfoRow label="Nhân viên" value={orderInfo?.staff} />
          <InfoRow label="Kho hàng" value={orderInfo?.warehouse} />
          <InfoRow label="Khách hàng" value={orderInfo?.customer} />
          <InfoRow
            label="Trạng thái"
            value={getStatusText(orderInfo?.status)}
            valueStyle={styles.statusValue}
          />
          <InfoRow
            label="Trạng thái thanh toán"
            value={getPaymentStatusText(orderInfo?.paymentStatus)}
            valueStyle={styles.paymentValue}
            isLast
          />
        </View>

        {/* Coordinator Selection */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>
            Điều phối chính <Text style={styles.required}>*</Text>
          </Text>
          
          <TouchableOpacity
            style={styles.dropdown}
            onPress={() => setShowDropdown(!showDropdown)}
          >
            <Text
              style={[
                styles.dropdownText,
                !selectedCoordinator && styles.dropdownPlaceholder,
              ]}
            >
              {selectedCoordinator?.name || "Chọn điều phối viên"}
            </Text>
            <Icon
              name={showDropdown ? "chevron-up" : "chevron-down"}
              size={20}
              color="#6c757d"
            />
          </TouchableOpacity>

          {showDropdown && (
            <View style={styles.dropdownList}>
              {coordinators.length > 0 ? (
                coordinators.map((coordinator) => (
                  <TouchableOpacity
                    key={coordinator.id}
                    style={[
                      styles.dropdownItem,
                      selectedCoordinator?.id === coordinator.id &&
                        styles.dropdownItemSelected,
                    ]}
                    onPress={() => handleSelectCoordinator(coordinator)}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selectedCoordinator?.id === coordinator.id &&
                          styles.dropdownItemTextSelected,
                      ]}
                    >
                      {coordinator.name}
                    </Text>
                    {selectedCoordinator?.id === coordinator.id && (
                      <Icon name="checkmark" size={20} color="#059669" />
                    )}
                  </TouchableOpacity>
                ))
              ) : (
                <View style={styles.dropdownItem}>
                  <Text style={styles.dropdownItemText}>
                    Không có điều phối viên
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>

        {/* Note Section */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Ghi chú</Text>
          <TextInput
            style={styles.noteInput}
            multiline
            numberOfLines={6}
            placeholder="Nhập ghi chú về việc điều phối..."
            placeholderTextColor="#adb5bd"
            value={note}
            onChangeText={setNote}
            textAlignVertical="top"
          />
        </View>
      </ScrollView>

      {/* Save Button */}
      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>Cập nhật</Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const InfoRow = ({ label, value, valueStyle, isLast }) => (
  <View style={[styles.infoRow, isLast && styles.infoRowLast]}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={[styles.infoValue, valueStyle]}>{value}</Text>
  </View>
);

const getStatusText = (status) => {
  const statusMap = {
    completed: "Hoàn thành",
    pending: "Đang xử lý",
    delivering: "Đang vận chuyển",
    delivery_failed: "Giao hàng thất bại",
  };
  return statusMap[status] || "Đang vận chuyển";
};

const getPaymentStatusText = (status) => {
  const statusMap = {
    paid: "Đã thanh toán",
    partially_paid: "Thanh toán một phần",
    pending: "Chưa thanh toán",
    chuathanhtoan: "Chưa thanh toán",
  };
  return statusMap[status] || "Chưa thanh toán";
};

export default UpdateCoordinatorScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8f9fa",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e9ecef",
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#212529",
    letterSpacing: 0.5,
  },
  placeholder: {
    width: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  content: {
    flex: 1,
  },
  infoCard: {
    backgroundColor: "#fff",
    margin: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e9ecef",
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f3f5",
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontSize: 14,
    color: "#6c757d",
    fontWeight: "500",
    flex: 1,
  },
  infoValue: {
    fontSize: 14,
    color: "#212529",
    fontWeight: "600",
    flex: 1,
    textAlign: "right",
  },
  statusValue: {
    color: "#059669",
  },
  paymentValue: {
    color: "#dc2626",
  },
  section: {
    backgroundColor: "#fff",
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e9ecef",
  },
  sectionLabel: {
    fontSize: 14,
    color: "#212529",
    fontWeight: "600",
    marginBottom: 8,
  },
  required: {
    color: "#dc2626",
  },
  dropdown: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ced4da",
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  dropdownText: {
    fontSize: 14,
    color: "#212529",
    flex: 1,
  },
  dropdownPlaceholder: {
    color: "#adb5bd",
  },
  dropdownList: {
    marginTop: 8,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e9ecef",
    borderRadius: 6,
    maxHeight: 200,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f3f5",
  },
  dropdownItemSelected: {
    backgroundColor: "#f0fdf4",
  },
  dropdownItemText: {
    fontSize: 14,
    color: "#212529",
    flex: 1,
  },
  dropdownItemTextSelected: {
    color: "#059669",
    fontWeight: "600",
  },
  noteInput: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#ced4da",
    borderRadius: 8,
    padding: 14,
    fontSize: 14,
    color: "#212529",
    minHeight: 140,
    lineHeight: 20,
  },
  footer: {
    backgroundColor: "#fff",
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#e9ecef",
  },
  saveButton: {
    backgroundColor: "#E53935",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    backgroundColor: "#EF5350",
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#fff",
  },
});