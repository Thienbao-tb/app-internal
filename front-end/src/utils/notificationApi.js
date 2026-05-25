/**
 * notificationApi.js
 * Tất cả API calls liên quan đến thông báo (nguồn dữ liệu duy nhất là DB)
 */

import axios from 'axios';
import { API_URL } from '../constant/ApiConfig';
import { getToken } from './UserUtil';

const getAuthHeaders = async () => {
  const token = await getToken();
  if (!token) {
    throw new Error('No authentication token – user not logged in');
  }
  return {
    'Content-Type': 'application/json',
    Authorization: 'Bearer ' + token,
  };
};

const isNetworkError = (error) =>
  !error.response &&
  (error.code === 'ECONNABORTED' ||
    error.message?.toLowerCase().includes('network') ||
    error.message?.toLowerCase().includes('timeout') ||
    error.message?.toLowerCase().includes('connection'));

/**
 * GET /notifications?page=1&per_page=20&unread_only=false
 * Lấy danh sách thông báo (phân trang)
 */
export const fetchNotificationsApi = async (page = 1, perPage = 20, unreadOnly = false) => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.get(`${API_URL}/notifications`, {
      headers,
      params: { page, per_page: perPage, unread_only: unreadOnly },
    });
    return response.data; // { success, data: [...], meta: { current_page, last_page, ... } }
  } catch (error) {
    if (isNetworkError(error)) {
      console.warn('⚠️ fetchNotificationsApi: no network, returning null');
      return null;
    }
    const msg = error.response?.data?.message || error.message;
    console.error('❌ fetchNotificationsApi error:', msg);
    throw error;
  }
};

/**
 * GET /notifications/unread-count
 * Lấy số thông báo chưa đọc
 */
export const fetchUnreadCountApi = async () => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.get(`${API_URL}/notifications/unread-count`, { headers });
    return response.data; // { success, data: { unread_count: N } }
  } catch (error) {
    if (isNetworkError(error)) {
      console.warn('⚠️ fetchUnreadCountApi: no network, returning null');
      return null;
    }
    const msg = error.response?.data?.message || error.message;
    console.error('❌ fetchUnreadCountApi error:', msg);
    throw error;
  }
};

/**
 * PATCH /notifications/{id}/read
 * Đánh dấu một thông báo đã đọc
 */
export const markNotificationAsReadApi = async (id) => {
  try {
    const headers = await getAuthHeaders();
    const url = `${API_URL}/notifications/${id}/read`;
    console.log('📡 markNotificationAsReadApi URL:', url, '| id type:', typeof id);
    const response = await axios.post(url, {}, { headers });
    return response.data;
  } catch (error) {
    if (isNetworkError(error)) {
      console.warn('⚠️ markNotificationAsReadApi: no network');
      throw new Error('Không có kết nối mạng. Vui lòng thử lại.');
    }
    const msg = error.response?.data?.message || error.message;
    console.error('❌ markNotificationAsReadApi error:', msg);
    throw error;
  }
};

/**
 * PATCH /notifications/read-all
 * Đánh dấu tất cả thông báo đã đọc
 */
export const markAllNotificationsAsReadApi = async () => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.post(`${API_URL}/notifications/read-all`, {}, { headers });
    return response.data;
  } catch (error) {
    if (isNetworkError(error)) {
      console.warn('⚠️ markAllNotificationsAsReadApi: no network');
      throw new Error('Không có kết nối mạng. Vui lòng thử lại.');
    }
    const msg = error.response?.data?.message || error.message;
    console.error('❌ markAllNotificationsAsReadApi error:', msg);
    throw error;
  }
};

/**
 * DELETE /notifications/{id}
 * Xóa một thông báo
 */
export const deleteNotificationApi = async (id) => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.post(`${API_URL}/notifications/${id}/delete`, {}, { headers });
    return response.data;
  } catch (error) {
    if (isNetworkError(error)) {
      console.warn('⚠️ deleteNotificationApi: no network');
      throw new Error('Không có kết nối mạng. Vui lòng thử lại.');
    }
    const msg = error.response?.data?.message || error.message;
    console.error('❌ deleteNotificationApi error:', msg);
    throw error;
  }
};

/**
 * DELETE /notifications/read
 * Xóa tất cả thông báo đã đọc
 */
export const deleteReadNotificationsApi = async () => {
  try {
    const headers = await getAuthHeaders();
    const response = await axios.post(`${API_URL}/notifications/delete-read`, {}, { headers });
    return response.data;
  } catch (error) {
    if (isNetworkError(error)) {
      console.warn('⚠️ deleteReadNotificationsApi: no network');
      throw new Error('Không có kết nối mạng. Vui lòng thử lại.');
    }
    const msg = error.response?.data?.message || error.message;
    console.error('❌ deleteReadNotificationsApi error:', msg);
    throw error;
  }
};
