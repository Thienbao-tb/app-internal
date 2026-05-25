<?php

namespace App\Http\Controllers\API\ERP;

use App\Models\DraftOrder;
use App\Models\DraftOrderItem;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use App\Http\Controllers\Controller;

class OrderDraftController extends Controller
{
    // ✅ LƯU HOẶC CẬP NHẬT DRAFT ORDER
    public function saveDraft(Request $request)
    {
        try {
            // VALIDATE INPUT
            $validated = $request->validate([
                'user_id' => 'required|integer',
                'user_name' => 'required|string',
                'user_phone' => 'nullable|string',
                'user_email' => 'nullable|string',

                'warehouse_id' => 'required|integer',
                'warehouse_name' => 'nullable|string',
                'warehouse_code' => 'nullable|string',

                'customer_id' => 'required|integer',
                'customer_name' => 'required|string',
                'customer_code' => 'nullable|string',
                'customer_phone' => 'nullable|string',
                'customer_external_id' => 'nullable|string',

                'discount' => 'nullable|numeric|min:0',
                'notes' => 'nullable|string',

                'order_type' => 'nullable|string|in:don_thuong,don_thau',

                'is_from_subcontractors' => 'nullable|integer|in:0,1',

                'items' => 'required|array|min:1',
                'items.*.product_id' => 'required|integer',
                'items.*.product_code' => 'required|string',
                'items.*.product_name' => 'required|string',
                'items.*.quantity' => 'required|numeric|min:0.01',
                'items.*.unit_price' => 'required|numeric|min:0',
                'items.*.discount_percent' => 'nullable|numeric|min:0|max:100',
                'items.*.han_muc_con' => 'nullable|numeric',
                'items.*.unit_name' => 'nullable|string',
                'items.*.line_number' => 'required|integer',
                'items.*.phan_bo_id' => 'nullable|integer',
                'items.*.goi_thau_id' => 'nullable|integer',
                'items.*.so_hop_dong' => 'nullable|string',
            ]);

            $validated['user_phone'] = $validated['user_phone'] ?? '';
            $validated['user_email'] = $validated['user_email'] ?? '';
            $validated['warehouse_name'] = $validated['warehouse_name'] ?? '';
            $validated['warehouse_code'] = $validated['warehouse_code'] ?? '';
            $validated['customer_code'] = $validated['customer_code'] ?? '';
            $validated['customer_phone'] = $validated['customer_phone'] ?? '';
            $validated['customer_external_id'] = $validated['customer_external_id'] ?? '';
            $validated['discount'] = $validated['discount'] ?? 0;
            $validated['notes'] = $validated['notes'] ?? '';
            $validated['order_type'] = $validated['order_type'] ?? 'don_thuong';

            $isDonThau = $validated['order_type'] === 'don_thau';
            $validated['is_from_subcontractors'] = $isDonThau ? ($validated['is_from_subcontractors'] ?? 1) : 0;

            foreach ($validated['items'] as $index => $item) {
                $validated['items'][$index]['discount_percent'] = $item['discount_percent'] ?? 0;
                $validated['items'][$index]['han_muc_con'] = $item['han_muc_con'] ?? null;
                $validated['items'][$index]['unit_name'] = $item['unit_name'] ?? '';
                $validated['items'][$index]['phan_bo_id'] = $isDonThau ? ($item['phan_bo_id'] ?? null) : null;
                $validated['items'][$index]['goi_thau_id'] = $isDonThau ? ($item['goi_thau_id'] ?? null) : null;
                $validated['items'][$index]['so_hop_dong'] = $isDonThau ? ($item['so_hop_dong'] ?? null) : null;
            }

            // Wrap trong transaction
            DB::beginTransaction();

            // ✅ LUÔN TẠO DRAFT MỚI
            $draftOrder = DraftOrder::create([
                'draft_code' => $this->generateDraftCode(),
                'user_id' => $validated['user_id'],
                'user_name' => $validated['user_name'],
                'user_phone' => $validated['user_phone'],
                'user_email' => $validated['user_email'],
                'warehouse_id' => $validated['warehouse_id'],
                'warehouse_name' => $validated['warehouse_name'],
                'warehouse_code' => $validated['warehouse_code'],
                'customer_id' => $validated['customer_id'],
                'customer_name' => $validated['customer_name'],
                'customer_code' => $validated['customer_code'],
                'customer_phone' => $validated['customer_phone'],
                'customer_external_id' => $validated['customer_external_id'],
                'discount' => $validated['discount'],
                'notes' => $validated['notes'],
                'order_type' => $validated['order_type'],
                'is_from_subcontractors' => $validated['is_from_subcontractors'],
                'status' => 'draft',
            ]);

            Log::info('✅ Tạo draft order mới:', ['id' => $draftOrder->id]);

            // ✅ THÊM ITEMS MỚI
            $items = collect($validated['items'])->map(function ($item) use ($draftOrder) {
                return [
                    'draft_order_id' => $draftOrder->id,
                    'product_id' => $item['product_id'],
                    'product_code' => $item['product_code'],
                    'product_name' => $item['product_name'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'discount_percent' => $item['discount_percent'],
                    'han_muc_con' => $item['han_muc_con'],
                    'unit_name' => $item['unit_name'],
                    'line_number' => $item['line_number'],
                    'phan_bo_id' => $item['phan_bo_id'],
                    'goi_thau_id' => $item['goi_thau_id'],
                    'so_hop_dong' => $item['so_hop_dong'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            })->toArray();

            DraftOrderItem::insert($items);
            Log::info('📦 Thêm items:', ['count' => count($items)]);

            DB::commit();

            return response()->json([
                'status' => true,
                'message' => 'Tạo draft thành công',
                'data' => [
                    'draft_id' => $draftOrder->id,
                    'draft_code' => $draftOrder->draft_code,
                    'order_type' => $draftOrder->order_type,
                    'total_items' => count($items),
                    'created_at' => $draftOrder->created_at,
                    'updated_at' => $draftOrder->updated_at,
                ],
            ], 201);
        } catch (\Illuminate\Validation\ValidationException $e) {
            Log::error('❌ Validation error:', $e->errors());
            return response()->json([
                'status' => false,
                'message' => 'Dữ liệu không hợp lệ',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('❌ Lỗi save draft:', ['error' => $e->getMessage()]);
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra: ' . $e->getMessage(),
            ], 500);
        }
    }

    // ✅ CẬP NHẬT DRAFT ORDER (PUT)
    public function updateDraft(Request $request, $draftId)
    {
        try {
            // VALIDATE INPUT
            $validated = $request->validate([
                'user_id' => 'required|integer',
                'user_name' => 'required|string',
                'user_phone' => 'nullable|string',
                'user_email' => 'nullable|string',

                'warehouse_id' => 'required|integer',
                'warehouse_name' => 'nullable|string',
                'warehouse_code' => 'nullable|string',

                'customer_id' => 'required|integer',
                'customer_name' => 'required|string',
                'customer_code' => 'nullable|string',
                'customer_phone' => 'nullable|string',
                'customer_external_id' => 'nullable|string',

                'discount' => 'nullable|numeric|min:0',
                'notes' => 'nullable|string',

                'order_type' => 'nullable|string|in:don_thuong,don_thau',

                'is_from_subcontractors' => 'nullable|integer|in:0,1',

                'items' => 'required|array|min:1',
                'items.*.product_id' => 'required|integer',
                'items.*.product_code' => 'required|string',
                'items.*.product_name' => 'required|string',
                'items.*.quantity' => 'required|numeric|min:0.01',
                'items.*.unit_price' => 'required|numeric|min:0',
                'items.*.discount_percent' => 'nullable|numeric|min:0|max:100',
                'items.*.han_muc_con' => 'nullable|numeric',
                'items.*.unit_name' => 'nullable|string',
                'items.*.line_number' => 'required|integer',
                'items.*.phan_bo_id' => 'nullable|integer',
                'items.*.goi_thau_id' => 'nullable|integer',
                'items.*.so_hop_dong' => 'nullable|string',
            ]);

            // Set default values
            $validated['user_phone'] = $validated['user_phone'] ?? '';
            $validated['user_email'] = $validated['user_email'] ?? '';
            $validated['warehouse_name'] = $validated['warehouse_name'] ?? '';
            $validated['warehouse_code'] = $validated['warehouse_code'] ?? '';
            $validated['customer_code'] = $validated['customer_code'] ?? '';
            $validated['customer_phone'] = $validated['customer_phone'] ?? '';
            $validated['customer_external_id'] = $validated['customer_external_id'] ?? '';
            $validated['discount'] = $validated['discount'] ?? 0;
            $validated['notes'] = $validated['notes'] ?? '';
            $validated['order_type'] = $validated['order_type'] ?? 'don_thuong';

            $isDonThau = $validated['order_type'] === 'don_thau';
            $validated['is_from_subcontractors'] = $isDonThau ? ($validated['is_from_subcontractors'] ?? 1) : 0;

            foreach ($validated['items'] as $index => $item) {
                $validated['items'][$index]['discount_percent'] = $item['discount_percent'] ?? 0;
                $validated['items'][$index]['han_muc_con'] = $item['han_muc_con'] ?? null;
                $validated['items'][$index]['unit_name'] = $item['unit_name'] ?? '';
                $validated['items'][$index]['phan_bo_id'] = $isDonThau ? ($item['phan_bo_id'] ?? null) : null;
                $validated['items'][$index]['goi_thau_id'] = $isDonThau ? ($item['goi_thau_id'] ?? null) : null;
                $validated['items'][$index]['so_hop_dong'] = $isDonThau ? ($item['so_hop_dong'] ?? null) : null;
            }

            DB::beginTransaction();

            // ✅ TÌM DRAFT THEO ID
            $draftOrder = DraftOrder::find($draftId);

            if (!$draftOrder) {
                return response()->json([
                    'status' => false,
                    'message' => 'Không tìm thấy draft order',
                ], 404);
            }

            // ✅ CẬP NHẬT THÔNG TIN DRAFT (giữ nguyên draft_code cũ)
            $draftOrder->update([
                'user_name' => $validated['user_name'],
                'user_phone' => $validated['user_phone'],
                'user_email' => $validated['user_email'],
                'warehouse_id' => $validated['warehouse_id'],
                'warehouse_name' => $validated['warehouse_name'],
                'warehouse_code' => $validated['warehouse_code'],
                'customer_id' => $validated['customer_id'],
                'customer_name' => $validated['customer_name'],
                'customer_code' => $validated['customer_code'],
                'customer_phone' => $validated['customer_phone'],
                'customer_external_id' => $validated['customer_external_id'],
                'discount' => $validated['discount'],
                'notes' => $validated['notes'],
                'order_type' => $validated['order_type'],
                'is_from_subcontractors' => $validated['is_from_subcontractors'],
            ]);

            Log::info('📝 Cập nhật draft order:', ['id' => $draftOrder->id]);

            // ✅ XÓA ITEMS CŨ RỒI THÊM MỚI
            DraftOrderItem::where('draft_order_id', $draftOrder->id)->delete();

            // ✅ THÊM ITEMS MỚI
            $items = collect($validated['items'])->map(function ($item) use ($draftOrder) {
                return [
                    'draft_order_id' => $draftOrder->id,
                    'product_id' => $item['product_id'],
                    'product_code' => $item['product_code'],
                    'product_name' => $item['product_name'],
                    'quantity' => $item['quantity'],
                    'unit_price' => $item['unit_price'],
                    'discount_percent' => $item['discount_percent'] ?? 0,
                    'han_muc_con' => $item['han_muc_con'],
                    'unit_name' => $item['unit_name'],
                    'line_number' => $item['line_number'],
                    'phan_bo_id' => $item['phan_bo_id'],
                    'goi_thau_id' => $item['goi_thau_id'],
                    'so_hop_dong' => $item['so_hop_dong'],
                    'created_at' => now(),
                    'updated_at' => now(),
                ];
            })->toArray();

            DraftOrderItem::insert($items);
            Log::info('📦 Cập nhật items:', ['count' => count($items)]);

            DB::commit();

            return response()->json([
                'status' => true,
                'message' => 'Cập nhật draft thành công',
                'data' => [
                    'draft_id' => $draftOrder->id,
                    'draft_code' => $draftOrder->draft_code,
                    'total_items' => count($items),
                    'created_at' => $draftOrder->created_at,
                    'updated_at' => $draftOrder->updated_at,
                ],
            ], 200);
        } catch (\Illuminate\Validation\ValidationException $e) {
            Log::error('❌ Validation error:', $e->errors());
            return response()->json([
                'status' => false,
                'message' => 'Dữ liệu không hợp lệ',
                'errors' => $e->errors(),
            ], 422);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('❌ Lỗi update draft:', ['error' => $e->getMessage()]);
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra: ' . $e->getMessage(),
            ], 500);
        }
    }

    private function generateDraftCode()
    {
        $prefix = 'DRAFT';
        $date = now()->format('Ymd'); // VD: 20241222

        // Lấy số thứ tự draft hôm nay
        $lastDraft = DraftOrder::whereDate('created_at', today())
            ->orderBy('id', 'desc')
            ->first();

        $sequence = $lastDraft ?
            (int) substr($lastDraft->draft_code, -4) + 1 : 1;

        // Format: DRAFT20241222-0001
        return sprintf('%s%s-%04d', $prefix, $date, $sequence);
    }
    // ✅ LẤY DANH SÁCH DRAFT CỦA USER
    public function getDrafts(Request $request)
    {
        try {
            $userId = $request->query('user_id');

            if (!$userId) {
                return response()->json([
                    'status' => false,
                    'message' => 'user_id là bắt buộc',
                ], 400);
            }

            // ✅ THÊM: Lấy các params cho phân trang và search
            $limit = $request->query('limit', 10); // Mặc định 10
            $offset = $request->query('offset', 0); // Mặc định 0
            $search = $request->query('search', ''); // Từ khóa tìm kiếm

            // ✅ THÊM: Query builder với search
            $query = DraftOrder::where('user_id', $userId)
                ->where('status', 'draft')
                ->with('items');

            // ✅ THÊM: Xử lý search nếu có
            if (!empty($search)) {
                $query->where(function ($q) use ($search) {
                    $q->where('draft_code', 'LIKE', "%{$search}%")
                        ->orWhere('customer_name', 'LIKE', "%{$search}%")
                        ->orWhere('customer_phone', 'LIKE', "%{$search}%")
                        ->orWhere('notes', 'LIKE', "%{$search}%");
                });
            }

            // ✅ THÊM: Đếm tổng số records trước khi phân trang
            $totalRecords = $query->count();

            // ✅ THÊM: Áp dụng limit và offset
            $drafts = $query->orderBy('created_at', 'desc') // ← SỬA: Sắp xếp theo created_at thay vì updated_at
                ->skip($offset)
                ->take($limit)
                ->get();

            // Map warehouse_name cho từng draft
            $drafts->each(function ($draft) {
                $warehouseName = DB::table('warehouses')
                    ->where('external_id', $draft->warehouse_id)
                    ->value('name');

                $draft->warehouse_name = $warehouseName ?? $draft->warehouse_name ?? 'Chưa chọn';
            });

            // ✅ THÊM: Response với pagination info
            return response()->json([
                'status' => true,
                'message' => 'Lấy danh sách draft thành công',
                'data' => $drafts,
                'pagination' => [
                    'total_records' => $totalRecords,
                    'limit' => $limit,
                    'offset' => $offset,
                    'current_page' => floor($offset / $limit) + 1,
                    'total_pages' => ceil($totalRecords / $limit),
                ],
            ], 200);
        } catch (\Exception $e) {
            Log::error('❌ Lỗi get drafts:', ['error' => $e->getMessage()]);
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra',
            ], 500);
        }
    }

    // ✅ LẤY CHI TIẾT 1 DRAFT
    public function getDraftDetail($draftId)
    {
        try {
            $draft = DraftOrder::with('items')
                ->where('id', $draftId)
                ->where('status', 'draft')
                ->first();

            if (!$draft) {
                return response()->json([
                    'status' => false,
                    'message' => 'Không tìm thấy draft order',
                ], 404);
            }

            // ← THÊM: Lấy tên kho từ warehouse_id
            $warehouseName = DB::table('warehouses')
                ->where('external_id', $draft->warehouse_id)
                ->value('name');

            // ← THÊM: Gán vào draft
            $draft->warehouse_name = $warehouseName ?? $draft->warehouse_name;

            return response()->json([
                'status' => true,
                'data' => $draft,
            ], 200);
        } catch (\Exception $e) {
            Log::error('❌ Lỗi get draft detail:', ['error' => $e->getMessage()]);
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra',
            ], 500);
        }
    }

    // ✅ XÓA DRAFT
    public function deleteDraft($draftId)
    {
        try {
            $draft = DraftOrder::find($draftId);

            if (!$draft) {
                return response()->json([
                    'status' => false,
                    'message' => 'Không tìm thấy draft order',
                ], 404);
            }

            // Chỉ soft delete, đổi status thành cancelled
            // Xóa items trước
            DraftOrderItem::where('draft_order_id', $draftId)->delete();

            // Xóa draft order
            $draft->delete();

            Log::info('🗑️ Xóa draft:', ['id' => $draftId]);

            return response()->json([
                'status' => true,
                'message' => 'Xóa draft thành công',
            ], 200);
        } catch (\Exception $e) {
            Log::error('❌ Lỗi delete draft:', ['error' => $e->getMessage()]);
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra',
            ], 500);
        }
    }

    // ✅ CHUYỂN DRAFT THÀNH ĐƠN HÀNG THỰC
    public function convertToOrder($draftId)
    {
        try {
            DB::beginTransaction();

            $draft = DraftOrder::with('items')->find($draftId);

            if (!$draft) {
                return response()->json([
                    'status' => false,
                    'message' => 'Không tìm thấy draft order',
                ], 404);
            }

            // ✅ TẠO ORDER MỚI (thay theo logic của bạn)
            // VD: Call API tạo order từ draft
            // ...

            // ✅ CẬP NHẬT STATUS DRAFT THÀNH CONVERTED
            // Xóa items
            DraftOrderItem::where('draft_order_id', $draftId)->delete();

            // Xóa draft
            $draft->delete();
            DB::commit();

            return response()->json([
                'status' => true,
                'message' => 'Chuyển đổi thành đơn hàng thành công',
            ], 200);
        } catch (\Exception $e) {
            DB::rollBack();
            Log::error('❌ Lỗi convert draft:', ['error' => $e->getMessage()]);
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra',
            ], 500);
        }
    }
    public function deleteMultipleDrafts(Request $request)
    {
        try {
            $validated = $request->validate([
                'draft_ids' => 'required|array|min:1',
                'draft_ids.*' => 'required|integer|exists:draft_orders,id',
            ]);

            // Xóa items của các draft trước
            DraftOrderItem::whereIn('draft_order_id', $validated['draft_ids'])->delete();

            // Xóa các draft orders
            DraftOrder::whereIn('id', $validated['draft_ids'])->delete();

            return response()->json([
                'status' => true,
                'message' => 'Xóa thành công ' . count($validated['draft_ids']) . ' đơn nháp',
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra',
            ], 500);
        }
    }
    // ✅ TÌM KIẾM DRAFT ORDERS
    public function searchDrafts(Request $request)
    {
        try {
            $userId = $request->query('user_id');
            $keyword = $request->query('keyword', '');

            if (!$userId) {
                return response()->json([
                    'status' => false,
                    'message' => 'user_id là bắt buộc',
                ], 400);
            }

            if (empty(trim($keyword))) {
                return response()->json([
                    'status' => false,
                    'message' => 'Từ khóa tìm kiếm không được để trống',
                ], 400);
            }

            // Pagination params
            $limit = $request->query('limit', 10);
            $offset = $request->query('offset', 0);

            // Query builder
            $query = DraftOrder::where('user_id', $userId)
                ->where('status', 'draft')
                ->with('items');

            // ✅ TÌM KIẾM TRONG NHIỀU TRƯỜNG
            $query->where(function ($q) use ($keyword) {
                $q->where('draft_code', 'LIKE', "%{$keyword}%")
                    ->orWhere('customer_name', 'LIKE', "%{$keyword}%")
                    ->orWhere('customer_phone', 'LIKE', "%{$keyword}%")
                    ->orWhere('customer_code', 'LIKE', "%{$keyword}%")
                    ->orWhere('warehouse_name', 'LIKE', "%{$keyword}%")
                    ->orWhere('warehouse_code', 'LIKE', "%{$keyword}%")
                    ->orWhere('user_name', 'LIKE', "%{$keyword}%")
                    ->orWhere('notes', 'LIKE', "%{$keyword}%");
            });

            // Đếm tổng kết quả
            $totalRecords = $query->count();

            // Phân trang
            $drafts = $query->orderBy('created_at', 'desc')
                ->skip($offset)
                ->take($limit)
                ->get();

            // Map warehouse_name từ DB nếu cần
            $drafts->each(function ($draft) {
                $warehouseName = DB::table('warehouses')
                    ->where('external_id', $draft->warehouse_id)
                    ->value('name');

                $draft->warehouse_name = $warehouseName ?? $draft->warehouse_name ?? 'Chưa chọn';
            });

            return response()->json([
                'status' => true,
                'message' => 'Tìm kiếm thành công',
                'data' => $drafts,
                'pagination' => [
                    'total_records' => $totalRecords,
                    'limit' => $limit,
                    'offset' => $offset,
                    'current_page' => floor($offset / $limit) + 1,
                    'total_pages' => ceil($totalRecords / $limit),
                ],
                'search_keyword' => $keyword,
            ], 200);
        } catch (\Exception $e) {
            Log::error('❌ Lỗi search drafts:', ['error' => $e->getMessage()]);
            return response()->json([
                'status' => false,
                'message' => 'Có lỗi xảy ra: ' . $e->getMessage(),
            ], 500);
        }
    }
}
