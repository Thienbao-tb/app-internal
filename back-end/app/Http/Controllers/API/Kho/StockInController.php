<?php

namespace App\Http\Controllers\API\Kho;

use App\Http\Controllers\Controller;
use App\Models\StockIn;
use App\Models\StockInProduct;
use App\Models\User;
use App\Models\Warehouse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StockInController extends Controller
{
    /**
     * Lấy danh sách phiếu nhập chờ QC
     */
    public function pendingQC(Request $request)
    {
        $perPage = $request->input('per_page', 10); // mặc định 10, có thể đổi qua query param

        $data = StockIn::with(['creator', 'warehouse'])
            ->where('status', 2)
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json([
            'status' => true,
            'message' => 'Lấy danh sách phiếu chờ QC thành công',
            'data' => $data
        ]);
    }

    /**
     * 📦 Lấy danh sách phiếu nhập đã QC xong (đã duyệt)
     */
    public function completeQC(Request $request)
    {
        $perPage = $request->input('per_page', 10); // mặc định 10, có thể đổi qua query param

        $data = StockIn::with(['creator', 'warehouse'])
            ->where('status', 3)
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json([
            'status' => true,
            'message' => 'Lấy danh sách phiếu đã duyệt QC thành công',
            'data' => $data
        ]);
    }


    /**
     * Nhận JSON danh sách phiếu nhập kho và lưu toàn bộ vào database
     */
    public function saveAll(Request $request)
    {
        DB::beginTransaction();

        try {
            $data = $request->input('data.data', []);

            foreach ($data as $item) {
                $exists = StockIn::where('code', $item['code'])->exists();
                if ($exists) continue;

                /** Map warehouse theo external_id */
                $warehouseExternalId = $item['warehouse']['id'] ?? null;
                $warehouseId = null;
                if ($warehouseExternalId) {
                    $warehouse = Warehouse::where('external_id', $warehouseExternalId)->first();
                    if (!$warehouse) {
                        $warehouse = Warehouse::create([
                            'name' => $item['warehouse']['name'] ?? 'Kho chưa xác định',
                            'code' => $item['warehouse']['name'] ?? 'Unknown',
                            'external_id' => $warehouseExternalId,
                        ]);
                    }
                    $warehouseId = $warehouse->id;
                }

                /** Creator */
                $creatorId = $item['creator']['id'] ?? null;
                if ($creatorId) {
                    User::firstOrCreate(
                        ['id' => $creatorId],
                        [
                            'name' => $item['creator']['name'] ?? 'Người dùng chưa xác định',
                            'email' => 'placeholder' . $creatorId . '@example.com',
                            'password' => bcrypt('123456')
                        ]
                    );
                }

                /** Tạo phiếu nhập */
                StockIn::create([
                    'code' => $item['code'],
                    'date_in' => date('Y-m-d', strtotime(str_replace('/', '-', $item['date_in']))),
                    'creator_id' => $creatorId,
                    'warehouse_id' => $warehouseId,
                    'total_product_types' => $item['total_product_types'] ?? 0,
                    'total_quantity' => $item['total_quantity'] ?? 0,
                    'status' => $item['status'] ?? 0,
                ]);
            }

            DB::commit();

            return response()->json([
                'status' => true,
                'message' => 'Lưu danh sách phiếu nhập kho thành công!',
            ]);
        } catch (\Exception $e) {
            DB::rollBack();
            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi lưu dữ liệu: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * 🧩 Nhận chi tiết phiếu nhập (gồm sản phẩm & pallet) và lưu lại
     */
    public function saveDetail(Request $request)
    {
        DB::beginTransaction();

        try {
            $data = $request->input('data');
            $stockInId = $data['stock_in_id'] ?? null;
            $stockInCode = $data['stock_in_code'] ?? null;

            foreach ($data['products'] as $product) {
                StockInProduct::create([
                    'stock_in_id' => $stockInId,
                    'stock_in_code' => $stockInCode,
                    'product_id' => $product['product_id'],
                    'product_code' => $product['product_code'],
                    'product_name' => $product['product_name'],
                    'batch' => $product['batch'],
                    'quantity' => $product['quantity'],
                    'unit' => $product['unit'],
                    'mfg_date' => date('Y-m-d', strtotime($product['mfg_date'])),
                    'exp_date' => date('Y-m-d', strtotime($product['exp_date'])),
                    // chỉ lưu pallet_name & pallet_quantity (bỏ qr_data)
                    'pallet_qrs' => json_encode(
                        collect($product['pallet_qrs'])->map(function ($p) {
                            return [
                                'history_id' => $p['history_id'] ?? null,
                                'pallet_name' => $p['pallet_name'] ?? null,
                                'pallet_quantity' => $p['pallet_quantity'] ?? 0,
                                'pallet_check' => false, // ✅ thêm mặc định chưa quét
                            ];
                        })
                    ),

                ]);
            }

            DB::commit();

            return response()->json([
                'status' => true,
                'message' => 'Lưu chi tiết phiếu nhập thành công!',
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi lưu chi tiết phiếu nhập: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * 📦 Lấy chi tiết phiếu nhập kho theo stock_in_code (kèm sản phẩm & pallet)
     */
    public function getDetail($stockInCode)
    {
        try {
            // Lấy phiếu nhập chính theo mã code
            $stockIn = StockIn::with(['creator', 'warehouse'])
                ->where('code', $stockInCode)
                ->first();

            if (!$stockIn) {
                return response()->json([
                    'status' => false,
                    'message' => 'Không tìm thấy phiếu nhập kho với mã: ' . $stockInCode,
                ], 404);
            }

            // Lấy danh sách sản phẩm thuộc phiếu nhập này
            $products = StockInProduct::where('stock_in_code', $stockInCode)->get()->map(function ($p) {
                return [
                    'product_id' => $p->product_id,
                    'product_code' => $p->product_code,
                    'product_name' => $p->product_name,
                    'batch' => $p->batch,
                    'quantity' => $p->quantity,
                    'unit' => $p->unit,
                    'mfg_date' => $p->mfg_date,
                    'exp_date' => $p->exp_date,
                    // Giải mã JSON pallet_qrs nếu có
                    'pallet_qrs' => is_string($p->pallet_qrs)
                        ? json_decode($p->pallet_qrs, true)
                        : ($p->pallet_qrs ?? []),
                ];
            });

            // Format response
            $data = [
                'stock_in_id' => $stockIn->id,
                'stock_in_code' => $stockIn->code,
                'date_in' => $stockIn->date_in,
                'creator' => $stockIn->creator ? [
                    'id' => $stockIn->creator->id,
                    'name' => $stockIn->creator->name,
                ] : null,
                'warehouse' => $stockIn->warehouse ? [
                    'id' => $stockIn->warehouse->id,
                    'name' => $stockIn->warehouse->name,
                ] : null,
                'status' => $stockIn->status,
                'created_at' => $stockIn->created_at->format('d/m/Y H:i:s'),
                'products' => $products,
            ];

            return response()->json([
                'status' => true,
                'message' => 'Lấy chi tiết phiếu nhập kho thành công',
                'data' => $data,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi lấy chi tiết phiếu nhập: ' . $e->getMessage(),
            ], 500);
        }
    }
    public function confirmPalletScan(Request $request)
    {
        try {
            $stockInCode = $request->input('stock_in_code');
            $historyId = $request->input('history_id');

            if (!$stockInCode || !$historyId) {
                return response()->json([
                    'status' => false,
                    'message' => 'Thiếu thông tin stock_in_code hoặc history_id',
                ], 400);
            }

            // Lấy danh sách sản phẩm trong phiếu nhập
            $products = StockInProduct::where('stock_in_code', $stockInCode)->get();

            $found = false;

            foreach ($products as $product) {
                $pallets = json_decode($product->pallet_qrs, true) ?? [];

                foreach ($pallets as &$pallet) {
                    if (isset($pallet['history_id']) && (int)$pallet['history_id'] === (int)$historyId) {
                        // Nếu pallet đã quét rồi → bỏ qua
                        if (!empty($pallet['pallet_check']) && $pallet['pallet_check'] === true) {
                            return response()->json([
                                'status' => false,
                                'message' => "Pallet (history_id={$historyId}) đã được quét trước đó!",
                            ], 409);
                        }

                        // ✅ Cập nhật trạng thái quét
                        $pallet['pallet_check'] = true;
                        $found = true;
                    }
                }

                // Nếu đã cập nhật → lưu lại và thoát
                if ($found) {
                    $product->pallet_qrs = json_encode($pallets, JSON_UNESCAPED_UNICODE);
                    $product->save();
                    break;
                }
            }

            if (!$found) {
                return response()->json([
                    'status' => false,
                    'message' => "Không tìm thấy pallet với history_id={$historyId} trong phiếu {$stockInCode}",
                ], 404);
            }

            return response()->json([
                'status' => true,
                'message' => "Cập nhật pallet (history_id={$historyId}) thành công!",
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi xác nhận quét pallet: ' . $e->getMessage(),
            ], 500);
        }
    }
    /**
     * 🔄 Cập nhật trạng thái phiếu nhập kho (status)
     */
    /**
     * ✅ Cập nhật trạng thái phiếu nhập (status)
     */
    public function updateStatus(Request $request)
    {
        try {
            $stockInCode = $request->input('stock_in_code');
            $newStatus = $request->input('status', 3); // mặc định 3 (đã duyệt)

            if (!$stockInCode) {
                return response()->json([
                    'status' => false,
                    'message' => 'Thiếu mã phiếu nhập (stock_in_code)',
                ], 400);
            }

            $stockIn = StockIn::where('code', $stockInCode)->first();

            if (!$stockIn) {
                return response()->json([
                    'status' => false,
                    'message' => "Không tìm thấy phiếu nhập có mã: {$stockInCode}",
                ], 404);
            }

            $oldStatus = $stockIn->status;
            $stockIn->status = $newStatus;
            $stockIn->save();

            return response()->json([
                'status' => true,
                'message' => "Cập nhật trạng thái phiếu {$stockInCode} từ {$oldStatus} → {$newStatus} thành công!",
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi cập nhật trạng thái: ' . $e->getMessage(),
            ], 500);
        }
    }
}
