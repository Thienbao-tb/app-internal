<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\FcmToken;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class FcmTokenController extends Controller
{
    /**
     * Lưu FCM Token từ app
     */
    public function store(Request $request)
    {
        $request->validate([
            'device_token' => 'required|string',
            'device_type' => 'required|in:ios,android,web',
            'device_model' => 'nullable|string',
        ]);

        $user = Auth::user();

        // ✅ FIX: Lấy user_id thay vì id
        $userId = $user->user_id;

        $existingToken = FcmToken::where('device_token', $request->device_token)->first();

        if ($existingToken) {
            $existingToken->update([
                'user_id' => $userId, // ✅ Dùng user_id từ ERP
                'device_type' => $request->device_type,
                'device_model' => $request->device_model,
                'is_active' => true,
                'last_used_at' => now(),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Token updated successfully',
                'data' => $existingToken
            ]);
        }

        $token = FcmToken::create([
            'user_id' => $userId, // ✅ Dùng user_id từ ERP
            'device_token' => $request->device_token,
            'device_type' => $request->device_type,
            'device_model' => $request->device_model,
            'is_active' => true,
            'last_used_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Token saved successfully',
            'data' => $token
        ], 201);
    }

    /**
     * Xoá token (khi user logout)
     */
    public function destroy(Request $request)
    {
        $request->validate([
            'device_token' => 'required|string'
        ]);

        $token = FcmToken::where('device_token', $request->device_token)->first();

        if (!$token) {
            return response()->json([
                'success' => false,
                'message' => 'Token not found'
            ], 404);
        }

        $token->delete();

        return response()->json([
            'success' => true,
            'message' => 'Token deleted successfully'
        ]);
    }

    /**
     * Disable token (thiết bị không sử dụng)
     */
    public function disable(Request $request)
    {
        $request->validate([
            'device_token' => 'required|string'
        ]);

        $token = FcmToken::where('device_token', $request->device_token)->first();

        if (!$token) {
            return response()->json([
                'success' => false,
                'message' => 'Token not found'
            ], 404);
        }

        $token->update(['is_active' => false]);

        return response()->json([
            'success' => true,
            'message' => 'Token disabled successfully'
        ]);
    }

    /**
     * API cho ERP gọi khi thay đổi trạng thái đơn hàng
     */
    public function notifyOrderStatusChange(Request $request)
    {
        $request->validate([
            'order_id' => 'required|integer',
            'reference_no' => 'required|string',
            'user_id' => 'required|integer',
            'notification_type' => 'required|string|in:order_status,payment_status',
            'sale_status' => 'nullable|string|in:new_order,pending,delivering,completed,delivery_failed',
            'payment_status' => 'nullable|string|in:paid,partially_paid,due,chuathanhtoan,pending',
        ]);

        try {
            // ✅ user_id đã được truyền từ ERP, không cần thay đổi
            $userId = $request->user_id;

            $fcmTokens = FcmToken::where('user_id', $userId)
                ->where('is_active', true)
                ->pluck('device_token')
                ->toArray();

            if (empty($fcmTokens)) {
                return response()->json([
                    'success' => true,
                    'message' => 'No active devices found for this customer',
                    'data' => [
                        'sent_count' => 0,
                        'failed_count' => 0
                    ]
                ]);
            }

            // ✅ Lưu thông báo vào DB một lần (trước khi vòng lặp gửi FCM)
            $this->saveNotificationToDB(
                $userId,
                $request->notification_type,
                $request->reference_no,
                $request->sale_status,
                $request->payment_status,
                [
                    'order_id'        => (string) $request->order_id,
                    'reference_no'    => $request->reference_no,
                    'sale_status'     => $request->sale_status ?? '',
                    'payment_status'  => $request->payment_status ?? '',
                ]
            );

            $sentCount = 0;
            $failedCount = 0;

            foreach ($fcmTokens as $deviceToken) {
                try {
                    $this->sendFcmNotification(
                        $deviceToken,
                        $request->reference_no,
                        $request->notification_type,
                        $request->sale_status,
                        $request->payment_status,
                        $request->order_id
                    );
                    $sentCount++;

                    FcmToken::where('device_token', $deviceToken)
                        ->update(['last_used_at' => now()]);
                } catch (\Exception $e) {
                    $failedCount++;
                    Log::error('FCM Send Error for token: ' . $deviceToken, [
                        'error' => $e->getMessage()
                    ]);

                    if (strpos($e->getMessage(), 'invalid') !== false) {
                        FcmToken::where('device_token', $deviceToken)
                            ->update(['is_active' => false]);
                    }
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Notifications sent successfully',
                'data' => [
                    'order_id' => $request->order_id,
                    'reference_no' => $request->reference_no,
                    'sent_count' => $sentCount,
                    'failed_count' => $failedCount,
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Order Notification Error', [
                'error' => $e->getMessage(),
                'order_id' => $request->order_id
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error sending notifications'
            ], 500);
        }
    }

    /**
     * Thông báo cho tài xế khi có chuyến giao hàng mới
     */
    public function notifyNewDelivery(Request $request)
    {
        $request->validate([
            'delivery_id' => 'required|integer',
            'delivery_code' => 'required|string',
            'driver_id' => 'required|integer',
        ]);

        try {
            $driverId = $request->driver_id;

            $fcmTokens = FcmToken::where('user_id', $driverId)
                ->where('is_active', true)
                ->pluck('device_token')
                ->toArray();

            if (empty($fcmTokens)) {
                return response()->json([
                    'success' => true,
                    'message' => 'No active devices found for this driver',
                    'data' => [
                        'sent_count' => 0,
                        'failed_count' => 0
                    ]
                ]);
            }

            // ✅ Lưu thông báo vào DB một lần
            $this->saveNotificationToDB(
                $driverId,
                'new_delivery',
                $request->delivery_code,
                null,
                null,
                [
                    'delivery_id'  => (string) $request->delivery_id,
                    'reference_no' => $request->delivery_code,
                ]
            );

            $sentCount = 0;
            $failedCount = 0;

            foreach ($fcmTokens as $deviceToken) {
                try {
                    $this->sendFcmNotification(
                        $deviceToken,
                        $request->delivery_code,
                        'new_delivery',
                        null,
                        null,
                        $request->delivery_id
                    );
                    $sentCount++;

                    FcmToken::where('device_token', $deviceToken)
                        ->update(['last_used_at' => now()]);
                } catch (\Exception $e) {
                    $failedCount++;
                    Log::error('FCM Send Error for driver token: ' . $deviceToken, [
                        'error' => $e->getMessage(),
                        'delivery_id' => $request->delivery_id
                    ]);

                    if (strpos($e->getMessage(), 'invalid') !== false) {
                        FcmToken::where('device_token', $deviceToken)
                            ->update(['is_active' => false]);
                    }
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Driver notifications sent successfully',
                'data' => [
                    'delivery_id' => $request->delivery_id,
                    'delivery_code' => $request->delivery_code,
                    'sent_count' => $sentCount,
                    'failed_count' => $failedCount,
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Driver Delivery Notification Error', [
                'error' => $e->getMessage(),
                'delivery_id' => $request->delivery_id
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error sending driver notifications'
            ], 500);
        }
    }

    /**
     * Thông báo cho tài xế khi chuyến hàng bị hủy
     */
    public function notifyDeliveryCancelled(Request $request)
    {
        $request->validate([
            'delivery_id' => 'required|integer',
            'delivery_code' => 'required|string',
            'driver_id' => 'required|integer',
            'cancellation_reason' => 'nullable|string',
        ]);

        try {
            $driverId = $request->driver_id;

            $fcmTokens = FcmToken::where('user_id', $driverId)
                ->where('is_active', true)
                ->pluck('device_token')
                ->toArray();

            if (empty($fcmTokens)) {
                return response()->json([
                    'success' => true,
                    'message' => 'No active devices found for this driver',
                    'data' => [
                        'sent_count' => 0,
                        'failed_count' => 0
                    ]
                ]);
            }

            // ✅ Lưu thông báo vào DB một lần
            $this->saveNotificationToDB(
                $driverId,
                'delivery_cancelled',
                $request->delivery_code,
                null,
                $request->cancellation_reason,
                [
                    'delivery_id'          => (string) $request->delivery_id,
                    'reference_no'         => $request->delivery_code,
                    'cancellation_reason'  => $request->cancellation_reason ?? '',
                ]
            );

            $sentCount = 0;
            $failedCount = 0;

            foreach ($fcmTokens as $deviceToken) {
                try {
                    $this->sendFcmNotification(
                        $deviceToken,
                        $request->delivery_code,
                        'delivery_cancelled',
                        null,
                        $request->cancellation_reason,
                        $request->delivery_id
                    );
                    $sentCount++;

                    FcmToken::where('device_token', $deviceToken)
                        ->update(['last_used_at' => now()]);
                } catch (\Exception $e) {
                    $failedCount++;
                    Log::error('FCM Send Error for driver token: ' . $deviceToken, [
                        'error' => $e->getMessage(),
                        'delivery_id' => $request->delivery_id
                    ]);

                    if (strpos($e->getMessage(), 'invalid') !== false) {
                        FcmToken::where('device_token', $deviceToken)
                            ->update(['is_active' => false]);
                    }
                }
            }

            return response()->json([
                'success' => true,
                'message' => 'Driver cancellation notifications sent successfully',
                'data' => [
                    'delivery_id' => $request->delivery_id,
                    'delivery_code' => $request->delivery_code,
                    'sent_count' => $sentCount,
                    'failed_count' => $failedCount,
                ]
            ]);
        } catch (\Exception $e) {
            Log::error('Driver Cancellation Notification Error', [
                'error' => $e->getMessage(),
                'delivery_id' => $request->delivery_id
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Error sending cancellation notifications'
            ], 500);
        }
    }

    /**
     * Lưu thông báo vào DB (gọi một lần / user trước khi loop thiết bị)
     */
    private function saveNotificationToDB(int $userId, string $notificationType, string $referenceNo, $param1 = null, $param2 = null, array $extraData = []): void
    {
        $title = '';
        $body  = '';

        if ($notificationType === 'order_status') {
            $statusMap = [
                'new_order'       => 'Mới đặt hàng',
                'pending'         => 'Đang xử lý (ĐP đã duyệt)',
                'delivering'      => 'Đang vận chuyển',
                'completed'       => 'Hoàn thành',
                'delivery_failed' => 'Giao hàng thất bại',
            ];
            $title = 'Thông báo thay đổi trạng thái đơn hàng';
            $body  = "Đơn hàng #{$referenceNo} - " . ($statusMap[$param1] ?? 'Cập nhật trạng thái');
        } elseif ($notificationType === 'payment_status') {
            $paymentStatusMap = [
                'paid'           => 'Đã thanh toán',
                'partially_paid' => 'Thanh toán một phần',
                'due'            => 'Nợ',
                'chuathanhtoan'  => 'Chưa thanh toán',
                'pending'        => 'Chưa thanh toán',
            ];
            $title = 'Thông báo thay đổi trạng thái thanh toán';
            $body  = "Đơn hàng #{$referenceNo} - " . ($paymentStatusMap[$param2] ?? 'Chưa thanh toán');
        } elseif ($notificationType === 'new_delivery') {
            $title = '🚚 Có chuyến giao hàng mới';
            $body  = "Mã chuyến: {$referenceNo}";
        } elseif ($notificationType === 'delivery_cancelled') {
            $title = '❌ Chuyến hàng bị hủy';
            $reason = $param2 ? "\nLý do: {$param2}" : '';
            $body  = "Mã chuyến: {$referenceNo}{$reason}";
        }

        try {
            AppNotification::create([
                'user_id'           => $userId,
                'notification_type' => $notificationType,
                'title'             => $title,
                'body'              => $body,
                'data'              => $extraData,
                'is_read'           => false,
            ]);
        } catch (\Exception $e) {
            Log::error('Failed to save notification to DB', [
                'user_id' => $userId,
                'type'    => $notificationType,
                'error'   => $e->getMessage(),
            ]);
        }
    }

    /**
     * Gửi notification qua FCM API
     */
    private function sendFcmNotification($deviceToken, $referenceNo, $notificationType, $param1 = null, $param2 = null, $orderId = null, $customerName = null, $deliveryFee = null)
    {
        $title = '';
        $body = '';

        if ($notificationType === 'order_status') {
            $statusMap = [
                'new_order' => 'Mới đặt hàng',
                'pending' => 'Đang xử lý (ĐP đã duyệt)',
                'delivering' => 'Đang vận chuyển',
                'completed' => 'Hoàn thành',
                'delivery_failed' => 'Giao hàng thất bại',
            ];
            $title = 'Thông báo thay đổi trạng thái đơn hàng';
            $statusText = $statusMap[$param1] ?? 'Thông báo thay đổi trạng thái đơn hàng';
            $body = "Đơn hàng #{$referenceNo} - {$statusText}";
        } elseif ($notificationType === 'payment_status') {
            $paymentStatusMap = [
                'paid' => 'Đã thanh toán',
                'partially_paid' => 'Thanh toán một phần',
                'due' => 'Nợ',
                'chuathanhtoan' => 'Chưa thanh toán',
                'pending' => 'Chưa thanh toán',
            ];
            $title = 'Thông báo thay đổi trạng thái thanh toán';
            $paymentStatusText = $paymentStatusMap[$param2] ?? 'Chưa thanh toán';
            $body = "Đơn hàng #{$referenceNo} - {$paymentStatusText}";
        } elseif ($notificationType === 'new_delivery') {
            $title = '🚚 Có chuyến giao hàng mới';
            $body = "Mã chuyến: {$referenceNo}";
        } elseif ($notificationType === 'delivery_cancelled') {
            $title = '❌ Chuyến hàng bị hủy';
            $body = "Mã chuyến: {$referenceNo}\nLý do: {$param2}";
        }

        $credentialsPath = storage_path('app/firebase-credentials.json');
        if (!file_exists($credentialsPath)) {
            throw new \Exception('Firebase credentials file not found');
        }

        $credentials = json_decode(file_get_contents($credentialsPath), true);
        $projectId = $credentials['project_id'] ?? null;

        if (empty($projectId)) {
            throw new \Exception('Firebase project ID not found in credentials');
        }

        $payload = [
            'message' => [
                'token' => $deviceToken,
                'notification' => [
                    'title' => $title,
                    'body' => $body,
                ],
                'data' => [
                    'reference_no' => $referenceNo,
                    'notification_type' => $notificationType,
                    'click_action' => 'FLUTTER_NOTIFICATION_CLICK',
                ]
            ]
        ];

        // Xử lý dữ liệu cho order_status và payment_status
        if ($notificationType === 'order_status' || $notificationType === 'payment_status') {
            $payload['message']['data']['order_id'] = (string)$orderId;
            $payload['message']['data']['sale_status'] = $param1 ?? '';
            $payload['message']['data']['payment_status'] = $param2 ?? '';
        }
        // Xử lý dữ liệu cho new_delivery
        elseif ($notificationType === 'new_delivery') {
            $payload['message']['data']['delivery_id'] = (string)$orderId;
        }
        // Xử lý dữ liệu cho delivery_cancelled
        elseif ($notificationType === 'delivery_cancelled') {
            $payload['message']['data']['delivery_id'] = (string)$orderId;
            $payload['message']['data']['cancellation_reason'] = $param2 ?? '';
        }

        Log::debug('FCM Request', [
            'project_id' => $projectId,
            'device_token' => $deviceToken,
            'notification_type' => $notificationType,
        ]);

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $this->getAccessToken(),
            'Content-Type' => 'application/json',
        ])->post(
            "https://fcm.googleapis.com/v1/projects/{$projectId}/messages:send",
            $payload
        );

        if ($response->failed()) {
            throw new \Exception('FCM API Error: ' . $response->body());
        }

        return $response->json();
    }

    /**
     * Lấy Access Token từ Service Account
     */
    private function getAccessToken()
    {
        $credentialsPath = storage_path('app/firebase-credentials.json');

        if (!file_exists($credentialsPath)) {
            throw new \Exception('Firebase credentials file not found');
        }

        $credentials = json_decode(file_get_contents($credentialsPath), true);

        $response = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
            'assertion' => $this->createJwt($credentials),
        ]);

        if ($response->failed()) {
            Log::error('Firebase Token Error', ['response' => $response->body()]);
            throw new \Exception('Failed to get access token: ' . $response->body());
        }

        return $response->json()['access_token'];
    }

    /**
     * Tạo JWT token từ Service Account
     */
    private function createJwt($credentials)
    {
        $header = json_encode([
            'alg' => 'RS256',
            'typ' => 'JWT'
        ]);

        $now = time();
        $payload = json_encode([
            'iss' => $credentials['client_email'],
            'sub' => $credentials['client_email'],
            'aud' => 'https://oauth2.googleapis.com/token',
            'iat' => $now,
            'exp' => $now + 3600,
            'scope' => 'https://www.googleapis.com/auth/firebase.messaging'
        ]);

        $base64Header = rtrim(strtr(base64_encode($header), '+/', '-_'), '=');
        $base64Payload = rtrim(strtr(base64_encode($payload), '+/', '-_'), '=');
        $message = "{$base64Header}.{$base64Payload}";

        $privateKey = $credentials['private_key'];
        openssl_sign($message, $signature, $privateKey, 'sha256');

        $base64Signature = rtrim(strtr(base64_encode($signature), '+/', '-_'), '=');

        return "{$message}.{$base64Signature}";
    }
}
