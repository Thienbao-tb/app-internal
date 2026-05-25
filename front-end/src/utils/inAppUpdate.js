import React, { useState, useEffect, useCallback } from 'react';
import {
  Platform,
  NativeModules,
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  StyleSheet,
  Dimensions,
} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';

const { InAppUpdates } = NativeModules;

const { width } = Dimensions.get('window');

/**
 * Hook kiểm tra cập nhật từ Play Store.
 * Trả về { updateVisible, startUpdate, dismissUpdate }
 */
export const useInAppUpdate = () => {
  const [updateVisible, setUpdateVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const check = async () => {
      try {
        const result = await InAppUpdates.checkNeedsUpdate();
        console.log('📦 Update check result:', result);
        if (result.shouldUpdate) {
          setUpdateVisible(true);
        }
      } catch (error) {
        console.log('⚠️ In-app update check error:', error);
      }
    };

    check();
  }, []);

  const startUpdate = useCallback(() => {
    setUpdateVisible(false);
    InAppUpdates.checkForUpdate('FLEXIBLE').catch((err) => {
      console.log('⚠️ Start update error:', err);
    });
  }, []);

  const dismissUpdate = useCallback(() => {
    setUpdateVisible(false);
  }, []);

  return { updateVisible, startUpdate, dismissUpdate };
};

/**
 * Component Modal thông báo cập nhật - đồng bộ UI với app.
 */
export const UpdateModal = ({ visible, onUpdate, onDismiss }) => {
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <TouchableWithoutFeedback onPress={onDismiss}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.container}>
              {/* Icon */}
              <View style={styles.iconWrapper}>
                <Icon name="arrow-up-circle" size={48} color="#fff" />
              </View>

              {/* Title */}
              <Text style={styles.title}>Cập nhật mới</Text>

              {/* Description */}
              <Text style={styles.description}>
                Đã có phiên bản mới của ứng dụng. Vui lòng cập nhật để trải nghiệm các tính năng mới nhất và cải thiện hiệu suất.
              </Text>

              {/* Buttons */}
              <View style={styles.buttonRow}>
                <TouchableOpacity
                  style={styles.laterButton}
                  onPress={onDismiss}
                  activeOpacity={0.7}
                >
                  <Text style={styles.laterButtonText}>Để sau</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.updateButton}
                  onPress={onUpdate}
                  activeOpacity={0.8}
                >
                  <Icon name="download-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
                  <Text style={styles.updateButtonText}>Cập nhật ngay</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: width * 0.85,
    backgroundColor: '#fff',
    borderRadius: 28,
    paddingBottom: 24,
    alignItems: 'center',
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  iconWrapper: {
    width: '100%',
    backgroundColor: '#D32F2F',
    paddingVertical: 28,
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 10,
  },
  description: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    lineHeight: 21,
    paddingHorizontal: 24,
    marginBottom: 24,
  },
  buttonRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
  },
  laterButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E8E8E8',
  },
  laterButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  updateButton: {
    flex: 1.5,
    flexDirection: 'row',
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: '#E53935',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#E53935',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  updateButtonText: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#fff',
  },
});
