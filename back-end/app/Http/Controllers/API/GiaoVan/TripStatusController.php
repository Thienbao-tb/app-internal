<?php

namespace App\Http\Controllers\API\GiaoVan;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;

class TripStatusController extends Controller
{
    public function updateStatus(Request $request)
    {
        // 1. Validate body
        $validator = Validator::make($request->all(), [
            'trip_data' => 'required|array',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Dữ liệu không hợp lệ',
                'errors'  => $validator->errors(),
            ], 422);
        }

        // 2. Lấy trip_data
        $raw = $request->input('trip_data');

        // Nếu FE gửi dạng { success: true, data: {...} }
        if (isset($raw['data'])) {
            $tripData = $raw['data'];
        } else {
            $tripData = $raw;
        }

        $stops = $tripData['stop'] ?? [];

        if (empty($stops)) {
            return response()->json([
                'success' => false,
                'message' => 'Không có danh sách stop để lưu timeline',
            ], 422);
        }

        try {
            DB::transaction(function () use ($stops) {

                $now = now();
                $rows = [];

                foreach ($stops as $stop) {
                    if (!isset($stop['stop_code'])) {
                        continue;
                    }

                    $rows[] = [
                        'stop_code'   => $stop['stop_code'],
                        'status'      => 3,
                        'desc'        => 'Đang vận chuyển',
                        'happened_at' => $now,
                        'created_at'  => $now,
                    ];
                }

                if (!empty($rows)) {
                    DB::table('stop_timeline')->insert($rows);
                    // 🔥 Nếu bảng bạn tên stop_timelines thì sửa lại dòng trên
                }
            });

            return response()->json([
                'success' => true,
                'message' => 'Lưu timeline "Đang vận chuyển" thành công',
            ]);
        } catch (\Throwable $e) {

            return response()->json([
                'success' => false,
                'message' => 'Có lỗi xảy ra khi lưu timeline',
                'error'   => $e->getMessage(), // để debug
            ], 500);
        }
    }
}
