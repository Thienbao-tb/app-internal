<?php

use App\Http\Controllers\API\Kho\StockInController;
use App\Http\Controllers\API\Kho\StockOutController;
use App\Http\Controllers\API\UserController;
use App\Http\Controllers\API\GiaoVan\TripSyncController;
use App\Http\Controllers\API\GiaoVan\StopController;
use App\Http\Controllers\API\GiaoVan\OrderConfirmationController;
use App\Http\Controllers\API\GiaoVan\TripStatusController;
use App\Http\Controllers\API\GiaoVan\TimelineController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\API\ERP\CreateOrderController;
use App\Http\Controllers\API\ERP\ListOrderController;
use App\Http\Controllers\API\ERP\OrderDraftController;
use App\Http\Controllers\Api\FcmTokenController;
use App\Http\Controllers\Api\NotificationController;

// Route::middleware('auth:sanctum')->get('/user', function (Request $request) {
//     return $request->user();
// });

Route::post('/user/save-users', [UserController::class, 'saveAllData']);
Route::post('/login', [UserController::class, 'login']);
Route::post('/register', [UserController::class, 'register']);

// Check token - Protected route (cần gửi kèm Bearer token)
Route::middleware('auth:sanctum')->post('/check-token', [UserController::class, 'checkToken']);

// Kho API

Route::prefix('stock-in')->group(function () {
    Route::get('pending-qc', [StockInController::class, 'pendingQC']);
    Route::get('complete-qc', [StockInController::class, 'completeQC']);
    Route::post('save-all', [StockInController::class, 'saveAll']);
    Route::post('save-detail', [StockInController::class, 'saveDetail']);
    Route::get('detail/{id}', [StockInController::class, 'getDetail']);
    Route::patch('confirm-pallet-scan', [StockInController::class, 'confirmPalletScan']);
    Route::post('update-status', [StockInController::class, 'updateStatus']);
});
Route::prefix('stock-out')->group(function () {
    Route::get('pending-qc', [StockOutController::class, 'pendingQC']);
    Route::get('complete-qc', [StockOutController::class, 'completeQC']);
    Route::post('save-all', [StockOutController::class, 'saveAll']);
    Route::post('save-detail', [StockOutController::class, 'saveDetail']);
    Route::get('detail/{id}', [StockOutController::class, 'getDetail']);
    Route::post('confirm-pallet-scan', [StockOutController::class, 'confirmPalletScan']);
    Route::post('update-status', [StockOutController::class, 'updateStatus']);
});

//API Local
Route::post('/trips/import', [TripSyncController::class, 'store']);
Route::get('/trips', [TripSyncController::class, 'index']);
Route::get('/trips/{trip_id}', [TripSyncController::class, 'show']);

//Xác nhận giao hàng
Route::post('/delivery/confirm', [OrderConfirmationController::class, 'store']);
//Cập nhật trạng thái ghi vào bảng timeline trạng thái là đang vận chuyển
Route::post('/trip/status', [TripStatusController::class, 'updateStatus']);


// Quét QR
Route::post('/top-qr-scans', [StopController::class, 'store']);
// Lấy danh sách đơn đã quét theo trip
Route::get('/top-qr-scans/trip/{tripId}', [StopController::class, 'getScannedOrders']);
// Kiểm tra đơn đã quét chưa
Route::post('/top-qr-scans/check', [StopController::class, 'checkScanned']);
// Xóa bản ghi (nếu cần)
Route::delete('/top-qr-scans/{id}', [StopController::class, 'deleteScan']);
//Lấy timeline
Route::get('/timeline/{stop_code}', [TimelineController::class, 'getByStopCode']);


// ERP
// PRODUCT
Route::get('/products', [CreateOrderController::class, 'index']);
Route::get('/products/search', [CreateOrderController::class, 'search']);

// WAREHOUSE
Route::get('/warehouses', [CreateOrderController::class, 'warehouses']);
Route::get('/warehouses/search', [CreateOrderController::class, 'searchWarehouses']);

// CUSTOMERS
Route::get('/customers', [CreateOrderController::class, 'customers']);
Route::get('/customers/search', [CreateOrderController::class, 'searchCustomers']);


//ERP
Route::prefix("order")->group(function () {
    Route::get('list', [ListOrderController::class, 'index']);
    Route::get('detail/{id}', [ListOrderController::class, 'detail']);
    Route::get('payments/{orderId}', [ListOrderController::class, 'getPayments']);
    Route::get('/coordinators', [ListOrderController::class, 'getCoordinatorByBranch']);
});

Route::get('/batches/{productId}', [CreateOrderController::class, 'getByProduct']);
Route::get('/batches/{productId}/{warehouseId}', [CreateOrderController::class, 'getByProductAndWarehouse']);
Route::get('/getuser/{warehouseId}', [CreateOrderController::class, 'getUserByWarehouse']);

Route::get('/check-promotion', [CreateOrderController::class, 'checkPromotion']);

Route::post('/users/sync-from-erp', [UserController::class, 'syncFromERP']);

Route::prefix('draft-orders')->group(function () {
    Route::post('/', [OrderDraftController::class, 'saveDraft']);
    Route::get('/', [OrderDraftController::class, 'getDrafts']);

    // ✅ ĐẶT /search TRƯỚC /{draftId}
    Route::get('/search', [OrderDraftController::class, 'searchDrafts']);

    Route::get('/{draftId}', [OrderDraftController::class, 'getDraftDetail']);
    Route::post('/{draftId}/update', [OrderDraftController::class, 'updateDraft']);
    Route::delete('/{draftId}', [OrderDraftController::class, 'deleteDraft']);
    Route::post('/{draftId}/convert', [OrderDraftController::class, 'convertToOrder']);
    Route::post('/delete-multiple', [OrderDraftController::class, 'deleteMultipleDrafts']);
});

Route::middleware('auth:sanctum')->group(function () {
    // FCM Token endpoints
    Route::post('/fcm-tokens', [FcmTokenController::class, 'store']);
    Route::delete('/fcm-tokens', [FcmTokenController::class, 'destroy']);
    Route::patch('/fcm-tokens/disable', [FcmTokenController::class, 'disable']);

    // Notification endpoints (cần auth)
    Route::prefix('notifications')->group(function () {
        Route::get('/',                [NotificationController::class, 'index']);
        Route::get('/unread-count',   [NotificationController::class, 'unreadCount']);
        Route::post('/read-all',      [NotificationController::class, 'markAllAsRead']);
        Route::post('/{id}/read',     [NotificationController::class, 'markAsRead']);
        Route::post('/delete-read',   [NotificationController::class, 'destroyRead']);
        Route::post('/{id}/delete',   [NotificationController::class, 'destroy']);
    });
});

Route::post('/order-notification', [FcmTokenController::class, 'notifyOrderStatusChange']);
Route::post('/fcm-tokens/destroy', [FcmTokenController::class, 'destroy']);
Route::post('/driver-notifications/new-delivery', [FcmTokenController::class, 'notifyNewDelivery']);
Route::post('/driver-notifications/cancel-delivery', [FcmTokenController::class, 'notifyDeliveryCancelled']);
