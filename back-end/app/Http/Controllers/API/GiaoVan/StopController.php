<?php

namespace App\Http\Controllers\API\GiaoVan;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class StopController extends Controller
{
    // ===============================
    //  1) STORE - LƯU BẢN QUÉT
    // ===============================
    public function store(Request $request)
    {
        try {
            // Validate
            $validator = Validator::make($request->all(), [
                'trip_id' => 'required|integer',
                'stop_code' => 'required|string',
                'scanned_by' => 'nullable|integer',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Dữ liệu không hợp lệ',
                    'errors' => $validator->errors()
                ], 400);
            }

            $tripId = $request->trip_id;
            $stopCode = $request->stop_code;
            $scannedBy = $request->scanned_by;

            // Kiểm tra xem đã quét chưa
            $existingScan = DB::table('top_qr_scans')
                ->where('trip_id', $tripId)
                ->where('stop_code', $stopCode)
                ->first();

            if ($existingScan) {
                return response()->json([
                    'success' => true,
                    'message' => 'Stop này đã được quét trước đó',
                    'data' => [
                        'id' => $existingScan->id,
                        'trip_id' => $existingScan->trip_id,
                        'stop_code' => $existingScan->stop_code,
                        'scanned' => (bool)$existingScan->scanned,
                        'already_scanned' => true,
                        'scanned_at' => $existingScan->scanned_at,
                    ]
                ], 200);
            }

            $timestamp = now()->timestamp;
            $now = now();
            DB::beginTransaction();

            $insertId = DB::table('top_qr_scans')->insertGetId([
                'trip_id' => $tripId,
                'stop_code' => $stopCode,
                'scanned' => true,
                'scanned_at' => $timestamp,
                'scanned_by' => $scannedBy,
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ]);

            DB::table('stop_timeline')->insert([
                'stop_code'   => $stopCode,
                'status'      => 1,                      // 1 = Quét QR lấy hàng
                'desc'        => 'Quét QR lấy hàng',
                'happened_at' => $now,
                'created_at'  => $now,
            ]);

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Quét QR thành công',
                'data' => [
                    'id' => $insertId,
                    'trip_id' => $tripId,
                    'stop_code' => $stopCode,
                    'scanned' => true,
                    'scanned_at' => $timestamp,
                    'scanned_by' => $scannedBy,
                    'already_scanned' => false,
                ]
            ], 200);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('Error storing QR scan: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Lỗi hệ thống: ' . $e->getMessage()
            ], 500);
        }
    }

    // ===============================
    //  2) GET LIST SCANNED BY TRIP
    // ===============================
    public function getScannedOrders($tripId)
    {
        try {
            $scannedOrders = DB::table('top_qr_scans')
                ->where('trip_id', $tripId)
                ->where('scanned', true)
                ->orderBy('scanned_at', 'desc')
                ->get();

            return response()->json([
                'success' => true,
                'message' => 'Lấy danh sách thành công',
                'data' => $scannedOrders
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error getting scanned orders: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Lỗi hệ thống: ' . $e->getMessage()
            ], 500);
        }
    }

    // ===============================
    //  3) CHECK IF SCANNED
    // ===============================
    public function checkScanned(Request $request)
    {
        try {
            $validator = Validator::make($request->all(), [
                'trip_id' => 'required|integer',
                'stop_code' => 'required|string',
            ]);

            if ($validator->fails()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Dữ liệu không hợp lệ',
                    'errors' => $validator->errors()
                ], 400);
            }

            $scan = DB::table('top_qr_scans')
                ->where('trip_id', $request->trip_id)
                ->where('stop_code', $request->stop_code)
                ->first();

            return response()->json([
                'success' => true,
                'data' => [
                    'is_scanned' => $scan !== null,
                    'scan_info' => $scan
                ]
            ], 200);
        } catch (\Exception $e) {
            Log::error('Error checking scanned status: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Lỗi hệ thống: ' . $e->getMessage()
            ], 500);
        }
    }

    // ===============================
    //  4) DELETE SCAN
    // ===============================
    public function deleteScan($id)
    {
        try {
            $deleted = DB::table('top_qr_scans')
                ->where('id', $id)
                ->delete();

            if ($deleted) {
                return response()->json([
                    'success' => true,
                    'message' => 'Xóa bản ghi thành công'
                ], 200);
            }

            return response()->json([
                'success' => false,
                'message' => 'Không tìm thấy bản ghi'
            ], 404);
        } catch (\Exception $e) {
            Log::error('Error deleting scan: ' . $e->getMessage());

            return response()->json([
                'success' => false,
                'message' => 'Lỗi hệ thống: ' . $e->getMessage()
            ], 500);
        }
    }
}
