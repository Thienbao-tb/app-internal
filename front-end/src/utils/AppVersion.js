import { Platform } from 'react-native';
import DeviceInfo from 'react-native-device-info';

/**
 * Lấy version của app
 * @returns {string} Version string (vd: "1.2.0")
 */
export const getAppVersion = () => {
  try {
    return DeviceInfo.getVersion();
  } catch (error) {
    console.warn('Không thể lấy version từ DeviceInfo:', error);
    return '1.0.0';
  }
};

/**
 * Lấy build number của app
 * @returns {string} Build number (vd: "1")
 */
export const getBuildNumber = () => {
  try {
    return DeviceInfo.getBuildNumber();
  } catch (error) {
    console.warn('Không thể lấy build number từ DeviceInfo:', error);
    return '1';
  }
};

/**
 * Lấy version đầy đủ với build number
 * @returns {string} Full version string (vd: "1.2.0 (1)")
 */
export const getFullVersion = () => {
  const version = getAppVersion();
  const buildNumber = getBuildNumber();
  return `${version} (${buildNumber})`;
};

/**
 * Lấy thông tin version theo platform
 * @returns {object} Object chứa thông tin version
 */
export const getVersionInfo = () => {
  return {
    version: getAppVersion(),
    buildNumber: getBuildNumber(),
    fullVersion: getFullVersion(),
    platform: Platform.OS,
    platformVersion: Platform.Version,
  };
};

export default {
  getAppVersion,
  getBuildNumber,
  getFullVersion,
  getVersionInfo,
};
