<?php

namespace App\Http\Controllers\API\GiaoVan;

use App\Http\Controllers\Controller;
use App\Models\OrderConfirmation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;

class OrderConfirmationController extends Controller
{
    public function store(Request $request)
    {
        $transactionId = $request->input('transaction_id');
        $stopCode = $request->input('stop_code');

        try {
            // =====================================================
            // 1. CHECK IDEMPOTENCY - Tránh duplicate khi retry
            // =====================================================
            if ($transactionId) {
                $cacheKey = "order_confirm_{$transactionId}";
                $cached = Cache::get($cacheKey);

                if ($cached) {
                    Log::info("Duplicate transaction detected: {$transactionId}");
                    return response()->json([
                        'success' => true,
                        'message' => 'Transaction already processed',
                        'data' => $cached,
                        'is_duplicate' => true,
                    ], 200);
                }
            }

            // =====================================================
            // 2. CHECK RECENT SUBMISSION (5 phút)
            // =====================================================
            $recentConfirm = OrderConfirmation::where('stop_code', $stopCode)
                ->where('updated_at', '>', now()->subMinutes(5))
                ->orderBy('updated_at', 'desc')
                ->first();

            if ($recentConfirm) {
                Log::warning("Recent submission detected for stop: {$stopCode}");

                return response()->json([
                    'success' => true,
                    'message' => 'Recent submission found, using existing data',
                    'data' => [
                        'id' => $recentConfirm->id,
                        'stop_code' => $recentConfirm->stop_code,
                        'status' => $recentConfirm->status,
                        'stop_status' => $this->getStopStatusNumber($recentConfirm->status),
                        'failure_reason' => $recentConfirm->failure_reason,
                        'confirmation_image_url' => $recentConfirm->confirmation_image_path,
                        'confirmation_signature_url' => $recentConfirm->confirmation_signature_path,
                        'confirmed_at' => $recentConfirm->confirmed_at->format('Y-m-d H:i:s'),
                    ],
                    'is_duplicate' => true,
                ], 200);
            }

            // =====================================================
            // 3. VALIDATE INPUT
            // =====================================================
            $validator = Validator::make($request->all(), [
                'stop_code' => 'required|string',
                'status' => 'required|in:2,3,4',

                // Ảnh POD: vẫn bắt buộc nếu status = 2 (giao thành công)
                'confirmation_image' => 'required_if:status,2|nullable|image|mimes:jpeg,png,jpg|max:5120',

                // Chữ ký: KHÔNG bắt buộc ở mọi trạng thái
                'confirmation_signature' => 'nullable|image|mimes:png,jpg,jpeg|max:5120',

                // Lý do thất bại: chỉ bắt buộc nếu status = 3 hoặc 4
                'failure_reason' => 'required_if:status,3,4|nullable|string|max:1000',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Dữ liệu không hợp lệ',
                    'errors' => $validator->errors()
                ], 422);
            }

            // =====================================================
            // 4. PROCESS CONFIRMATION
            // =====================================================
            DB::beginTransaction();

            $stopStatus = (int) $request->status;
            $statusTextMap = [
                2 => 'success',
                3 => 'failed',
                4 => 'retry',
            ];

            // Update stop status
            DB::table('stops')
                ->where('stop_code', $stopCode)
                ->update([
                    'stop_status' => $stopStatus,
                    'updated_at' => now()
                ]);

            // Update or insert confirmation
            $confirmation = OrderConfirmation::updateOrCreate(
                ['stop_code' => $stopCode],
                [
                    'status' => $statusTextMap[$stopStatus],
                    'failure_reason' => $request->failure_reason,
                    'confirmed_at' => now(),
                    'transaction_id' => $transactionId, // Track transaction
                ]
            );

            // Upload POD image
            if ($request->hasFile('confirmation_image')) {
                $confirmation->confirmation_image_path =
                    $this->uploadImage(
                        $request->file('confirmation_image'),
                        $stopCode,
                        'pod'
                    );
            }

            // Upload signature (optional)
            if ($request->hasFile('confirmation_signature')) {
                $confirmation->confirmation_signature_path =
                    $this->uploadImage(
                        $request->file('confirmation_signature'),
                        $stopCode,
                        'signature'
                    );
            }

            $confirmation->save();

            // =====================================================
            // 5. INSERT TIMELINE - CHỈ KHI CHƯA CÓ
            // =====================================================
            $this->insertTimelineIfNotExists($stopCode);

            DB::commit();

            $responseData = [
                'id' => $confirmation->id,
                'stop_code' => $confirmation->stop_code,
                'status' => $confirmation->status,
                'stop_status' => $stopStatus,
                'failure_reason' => $confirmation->failure_reason,
                'confirmation_image_url' => $confirmation->confirmation_image_path,
                'confirmation_signature_url' => $confirmation->confirmation_signature_path,
                'confirmed_at' => $confirmation->confirmed_at->format('Y-m-d H:i:s'),
                'transaction_id' => $transactionId,
            ];

            // =====================================================
            // 6. CACHE RESULT - 1 hour idempotency
            // =====================================================
            if ($transactionId) {
                $cacheKey = "order_confirm_{$transactionId}";
                Cache::put($cacheKey, $responseData, now()->addHour());
            }

            return response()->json([
                'success' => true,
                'message' => $this->getSuccessMessage($stopStatus),
                'data' => $responseData
            ], 200);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Order Confirmation Error: ' . $e->getMessage(), [
                'stop_code' => $stopCode,
                'status' => $request->status,
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Có lỗi xảy ra: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * =====================================================
     * INSERT TIMELINE - ONLY IF NOT EXISTS
     * =====================================================
     */
    private function insertTimelineIfNotExists($stopCode)
    {
        $now = now();

        // Timeline entries to insert
        $timelineEntries = [
            [
                'stop_code' => $stopCode,
                'status' => 4,
                'desc' => 'Xác thực điểm giao (Quét QR stop)',
            ],
            [
                'stop_code' => $stopCode,
                'status' => 5,
                'desc' => 'Ghi nhận bằng chứng giao hàng (POD & chữ ký)',
            ],
            [
                'stop_code' => $stopCode,
                'status' => 6,
                'desc' => 'Xác nhận hoàn tất đơn hàng',
            ],
        ];

        // Check và insert từng entry
        foreach ($timelineEntries as $entry) {
            // Check if already exists (cùng stop_code + status + desc)
            $exists = DB::table('stop_timeline')
                ->where('stop_code', $stopCode)
                ->where('status', $entry['status'])
                ->where('desc', $entry['desc'])
                ->exists();

            if (!$exists) {
                DB::table('stop_timeline')->insert([
                    'stop_code' => $entry['stop_code'],
                    'status' => $entry['status'],
                    'desc' => $entry['desc'],
                    'happened_at' => $now,
                    'created_at' => $now,
                ]);

                Log::info("Timeline inserted", [
                    'stop_code' => $stopCode,
                    'status' => $entry['status'],
                    'desc' => $entry['desc'],
                ]);
            } else {
                Log::info("Timeline already exists, skipped", [
                    'stop_code' => $stopCode,
                    'status' => $entry['status'],
                ]);
            }
        }
    }

    /**
     * =====================================================
     * UPLOAD IMAGE
     * =====================================================
     */
    private function uploadImage($file, $stopCode, $type = 'pod')
    {
        if (!$file->isValid()) {
            throw new \Exception('File không hợp lệ');
        }

        // Base URL
        $apiBaseUrl = rtrim(config('app.url'), '/');

        // Directory inside public
        $folder = $type === 'signature'
            ? 'confirmations_upload/signatures'
            : 'confirmations_upload/images';

        // Make sure directory exists
        $fullDir = public_path($folder);
        if (!is_dir($fullDir)) {
            mkdir($fullDir, 0777, true);
        }

        // File name with unique timestamp
        $prefix = $type === 'signature' ? 'signature_' : 'pod_';
        $fileName = $prefix . Str::slug($stopCode) . '_' . time() . '_' . uniqid() . '.' . $file->getClientOriginalExtension();

        // Move file into public/<folder>
        $file->move($fullDir, $fileName);

        // FULL URL to save in DB
        return $apiBaseUrl . '/' . $folder . '/' . $fileName;
    }

   
    /**
     * =====================================================
     * GET SUCCESS MESSAGE
     * =====================================================
     */
    private function getSuccessMessage($status)
    {
        return match ($status) {
            2 => 'Đã xác nhận giao hàng thành công',
            3 => 'Đã ghi nhận giao hàng thất bại',
            4 => 'Đã lên lịch giao lại',
            default => 'Đã cập nhật trạng thái',
        };
    }

    /**
     * =====================================================
     * GET STOP STATUS NUMBER FROM TEXT
     * =====================================================
     */
    private function getStopStatusNumber($statusText)
    {
        $statusMap = [
            'success' => 2,
            'failed' => 3,
            'retry' => 4,
        ];

        return $statusMap[$statusText] ?? 0;
    }

    /**
     * =====================================================
     * GET CONFIRMATION BY STOP CODE
     * =====================================================
     */
    public function show($stopCode)
    {
        try {
            $confirmation = OrderConfirmation::where('stop_code', $stopCode)->first();

            if (!$confirmation) {
                return response()->json([
                    'success' => false,
                    'message' => 'Không tìm thấy xác nhận giao hàng'
                ], 404);
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'id' => $confirmation->id,
                    'stop_code' => $confirmation->stop_code,
                    'status' => $confirmation->status,
                    'failure_reason' => $confirmation->failure_reason,
                    'confirmation_image_url' => $confirmation->confirmation_image_path,
                    'confirmation_signature_url' => $confirmation->confirmation_signature_path,
                    'confirmed_at' => $confirmation->confirmed_at?->format('Y-m-d H:i:s'),
                ]
            ], 200);
        } catch (\Exception $e) {
            Log::error('Get Confirmation Error: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Có lỗi xảy ra: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * =====================================================
     * DELETE/ROLLBACK CONFIRMATION
     * =====================================================
     */
    public function destroy($stopCode)
    {
        try {
            DB::beginTransaction();

            // Get confirmation
            $confirmation = OrderConfirmation::where('stop_code', $stopCode)->first();

            if (!$confirmation) {
                return response()->json([
                    'success' => false,
                    'message' => 'Không tìm thấy xác nhận'
                ], 404);
            }

            // Delete images if exist
            if ($confirmation->confirmation_image_path) {
                $this->deleteImageFile($confirmation->confirmation_image_path);
            }
            if ($confirmation->confirmation_signature_path) {
                $this->deleteImageFile($confirmation->confirmation_signature_path);
            }

            // Reset stop status
            DB::table('stops')
                ->where('stop_code', $stopCode)
                ->update([
                    'stop_status' => 1, // Reset to pending
                    'updated_at' => now()
                ]);

            // Delete timeline entries (optional)
            DB::table('stop_timeline')
                ->where('stop_code', $stopCode)
                ->whereIn('status', [4, 5, 6])
                ->delete();

            // Delete confirmation
            $confirmation->delete();

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Đã xóa xác nhận thành công'
            ], 200);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Delete Confirmation Error: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Có lỗi xảy ra: ' . $e->getMessage()
            ], 500);
        }
    }

    /**
     * =====================================================
     * DELETE IMAGE FILE
     * =====================================================
     */
    private function deleteImageFile($url)
    {
        try {
            // Extract file path from URL
            $path = parse_url($url, PHP_URL_PATH);
            $filePath = public_path(ltrim($path, '/'));

            if (file_exists($filePath)) {
                unlink($filePath);
                Log::info("Deleted file: {$filePath}");
            }
        } catch (\Exception $e) {
            Log::warning("Failed to delete file: {$url} - " . $e->getMessage());
        }
    }
}
