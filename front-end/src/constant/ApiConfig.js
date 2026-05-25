const LOCAL = {
  API_URL: 'http://192.168.1.74:8000/api',
  API_URL_DELIVERY_IMAGE: 'http://192.168.1.74:8000',
  API_URL_DELIVERY: 'https://devgiaovan.kimdopharma.com/api',
  API_URL_WAREHOUSE: 'https://devkho.kimdopharma.com/api',
  API_ERP: 'https://deverp.kimdopharma.com/api',
  API_KM: 'https://kimdocpsapp.kimdopharma.com/api',
  API_THAU: 'https://devthau.kimdopharma.com',
};

const DEV = {
  API_URL: 'https://devappnoibo.kimdopharma.com/api',
  API_URL_DELIVERY_IMAGE: 'https://devappnoibo.kimdopharma.com',
  API_URL_DELIVERY: 'https://devgiaovan.kimdopharma.com/api',
  API_URL_WAREHOUSE: 'https://devkho.kimdopharma.com/api',
  API_ERP: 'https://deverp.kimdopharma.com/api',
  API_KM: 'https://kimdocpsapp.kimdopharma.com/api',
  API_THAU: 'https://devthau.kimdopharma.com',
};

const PRODUCTION = {
  API_URL: 'https://devappnoibo.kimdopharma.com/api',
  API_URL_DELIVERY_IMAGE: 'https://devappnoibo.kimdopharma.com',
  API_URL_DELIVERY: 'https://giaovan.kimdopharma.com/api',
  API_URL_WAREHOUSE: 'https://kho.kimdopharma.com/api',
  API_ERP: 'https://erp.kimdopharma.com/api',
  API_KM: 'https://kimdocpsapp.kimdopharma.com/api',
  API_THAU: 'https://thau.kimdopharma.com',
};

export const X_API_KEY = 'gszjgproqj4nivesvgs4564zjgproqjnivesv'

// Chọn môi trường đang dùng
// const USE_ENV = DEV;
// const USE_ENV = LOCAL;
const USE_ENV = PRODUCTION;

export const API_URL = USE_ENV.API_URL;
export const API_URL_DELIVERY_IMAGE = USE_ENV.API_URL_DELIVERY_IMAGE;
export const API_URL_DELIVERY = USE_ENV.API_URL_DELIVERY;
export const API_URL_WAREHOUSE = USE_ENV.API_URL_WAREHOUSE;
export const API_ERP = USE_ENV.API_ERP;
export const API_KM = USE_ENV.API_KM;
export const API_THAU = USE_ENV.API_THAU;

// API URL
export const ApiUrl = {
  LOGIN: '/login',
  REGISTER: '/register',
  CHECK_TOKEN: '/check-token',

  // STOCK IN
  PENDINGQCSI: '/stock-in/pending-qc',
  APPROVEQCSI: '/stock-in/approve-qc',
  DETAILSI: '/stock-in/pending-qc/{id}',
  DETAILAPPROVEQCSI: '/stock-in/approve-qc/{id}',
  updateStockInStatus: '/stock-in/qc-approve/{id}', 
  // STOCK OUT
  PENDINGQCSO: '/stock-out/pending-qc',
  APPROVEQCSO: '/stock-out/approve-qc',
  DETAILSO: '/stock-out/pending-qc/{id}',
  DETAILAPPROVEQCSO: '/stock-out/approve-qc/{id}',
  updateStockInStatusSO: '/stock-out/qc-approve/{id}', 
  // Location 
  PENDINGLC: '/move/list',
  APPROVELC: '/move/done',
  DETAILLC: '/move/{id}',
  DETAILAPPROVELC: '/move/done/{id}',
  updateLC: '/move/{id}/approve', 
  cancelLC: '/move/{id}/cancel', 

  //DELIVERY
  ALLTRIP: '/delivery-trips', 
  TRIP_DETAIL: '/trips',
  TRIP_STATUS: '/trip/status', 
  TRIP_BY_DRIVER_ID: 'getDeliveryTrip_driver',
  POST_STATUS_DELIVERING:'await-delivery-multiple',
  TRIP_BY_DISPATCHER_ID: 'getDeliveryTrip_dieuphoi',
  OWNERS_ONGOING: "/owners/trips/ongoing",
  OWNERS_COMPLETED: "/owners/trips/completed"
};