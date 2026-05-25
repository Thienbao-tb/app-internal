import axios from 'axios';
import {API_URL, API_URL_DELIVERY} from '../constant/ApiConfig';
import {getToken} from './UserUtil';

function getFormData(formObject = {}) {
  if (!formObject) {
    return null;
  }

  const formData = new FormData();
  const keys = Object.keys(formObject);

  keys.forEach((key) => {
    formData.append(key, formObject[key]);
  });
  return formData;
}

export async function postApi(url, formdata) {
  const token = await getToken();

  console.log('## postApi URL:', url);
  console.log('## postApi TOKEN:', token);
  
  const isFormData = formdata instanceof FormData;
  
  const API = axios.create({
    baseURL: API_URL,
    responseType: 'json',
    headers: {
      'Content-Type': 'multipart/form-data',
      Authorization: 'Bearer ' + token,
    },
    transformResponse: [
      function (data) {
        return data;
      },
    ],
    transformRequest: isFormData ? undefined : [
      function (data, headers) {
        const formData = getFormData(data);
        return formData;
      },
    ],
  });
  
  try {
    const response = await API.post(url, formdata);
    // ✅ Chỉ throw error nếu status ngoài range 200-299
    if (response.status >= 200 && response.status < 300) {
      return response.data;
    }
    const error = `ERROR - ${response.status} - ${response.statusText}`;
    throw error;
  } catch (error) {
    // ✅ Kiểm tra xem error có response data không (lỗi từ server)
    if (error.response) {
      // ✅ Server trả về response với HTTP status error (401, 404, 500, etc)
      console.log(
        `## postApi ERROR - ${url} - Status: ${error.response.status} - ${JSON.stringify(error.response.data)}`,
      );
      // ✅ Trả về response data thay vì throw, để LoginScreen xử lý
      return error.response.data;
    } else {
      // ❌ Lỗi mạng hoặc không thể kết nối
      console.log(
        `## postApi ERROR - ${url} - ${isFormData ? '[FormData]' : JSON.stringify(formdata)} # ${error}`,
      );
      throw error;
    }
  }
}

export async function getApi(url, formdata) {
  const token = await getToken();
  const API = axios.create({
    baseURL: API_URL,
    responseType: 'json',
    headers: {
      'Content-Type': 'multipart/form-data',
      Authorization: 'Bearer ' + token,
    },
    transformResponse: [
      function (data) {
        return data;
      },
    ],
    transformRequest: [
      function (data, headers) {
        const formData = getFormData(data);
        return formData;
      },
    ],
  });
  
  try {
    const response = await API.get(url);
    if (response.status >= 200 && response.status < 300) {
      return response.data;
    }
    const error = `ERROR - ${response.status} - ${response.statusText}`;
    throw error;
  } catch (error) {
    if (error.response) {
      console.log(
        `## getApi ERROR - ${url} - Status: ${error.response.status} - ${JSON.stringify(error.response.data)}`,
      );
      return error.response.data;
    } else {
      console.log(
        `## getApi ERROR - ${url} - ${JSON.stringify(formdata)} # ${error}`,
      );
      throw error;
    }
  }
}

export async function postApiDelivery(url, formdata) {
  const token = await getToken();

  const isFormData = formdata instanceof FormData;

  const API = axios.create({
    baseURL: API_URL_DELIVERY,
    responseType: 'json',
    headers: {
      'Content-Type': 'multipart/form-data',
      Authorization: 'Bearer ' + token,
    },
    transformResponse: [
      function (data) {
        return data;
      },
    ],
    transformRequest: isFormData
      ? undefined
      : [
          function (data, headers) {
            return getFormData(data);
          },
        ],
  });

  try {
    const response = await API.post(url, formdata);
    if (response.status >= 200 && response.status < 300) {
      return response.data;
    }
    throw `ERROR - ${response.status} - ${response.statusText}`;
  } catch (error) {
    if (error.response) {
      console.log(
        `## postApiDelivery ERROR - ${url} - Status: ${error.response.status}`,
      );
      return error.response.data;
    } else {
      console.log(
        `## postApiDelivery ERROR - ${url} - ${
          isFormData ? '[FormData]' : JSON.stringify(formdata)
        } # ${error}`,
      );
      throw error;
    }
  }
}

export async function getApiDelivery(url, formdata) {
  const token = await getToken();

  const API = axios.create({
    baseURL: API_URL_DELIVERY,
    responseType: 'json',
    headers: {
      'Content-Type': 'multipart/form-data',
      Authorization: 'Bearer ' + token,
    },
    transformResponse: [
      function (data) {
        return data;
      },
    ],
    transformRequest: [
      function (data, headers) {
        return getFormData(data);
      },
    ],
  });

  try {
    const response = await API.get(url);
    if (response.status >= 200 && response.status < 300) {
      return response.data;
    }
    throw `ERROR - ${response.status} - ${response.statusText}`;
  } catch (error) {
    if (error.response) {
      console.log(
        `## getApiDelivery ERROR - ${url} - Status: ${error.response.status}`,
      );
      return error.response.data;
    } else {
      console.log(
        `## getApiDelivery ERROR - ${url} - ${JSON.stringify(formdata)} # ${error}`,
      );
      throw error;
    }
  }
}