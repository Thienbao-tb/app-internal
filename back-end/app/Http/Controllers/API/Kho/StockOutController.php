<?php

namespace App\Http\Controllers\API\Kho;

use App\Http\Controllers\Controller;
use App\Models\StockOut;
use App\Models\StockOutProduct;
use App\Models\Warehouse;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StockOutController extends Controller
{
    /**
     * Lấy danh sách phiếu xuất chờ QC
     */
    public function pendingQC()
    {
        $data = StockOut::with(['creator', 'warehouse'])
            ->where('status', 0)
            ->orderByDesc('id')
            ->paginate(10);

        return response()->json([
            'status' => true,
            'message' => 'Lấy danh sách phiếu xuất chờ QC thành công',
            'data' => $data
        ]);
    }

    /**
     * Lấy danh sách phiếu xuất đã duyệt QC
     */
    public function completeQC(Request $request)
    {
        $perPage = $request->input('per_page', 10);

        $data = StockOut::with(['creator', 'warehouse'])
            ->where('status', 3)
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json([
            'status' => true,
            'message' => 'Lấy danh sách phiếu xuất đã duyệt QC thành công',
            'data' => $data
        ]);
    }

    /**
     * Nhận JSON danh sách phiếu xuất kho và lưu toàn bộ vào database
     */
    public function saveAll(Request $request)
    {
        DB::beginTransaction();

        try {
            $data = $request->input('data.data', []);

            foreach ($data as $item) {
                $exists = StockOut::where('code', $item['code'])->exists();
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

                /** Tạo phiếu xuất */
                StockOut::create([
                    'code' => $item['code'],
                    'date_out' => date('Y-m-d', strtotime(str_replace('/', '-', $item['date_out']))),
                    'creator_id' => $creatorId,
                    'warehouse_id' => $warehouseId,
                    'export_type' => $item['export_type'] ?? null,
                    'destination_name' => $item['destination_name'] ?? null,
                    'total_product_types' => $item['total_product_types'] ?? 0,
                    'total_quantity' => $item['total_quantity'] ?? 0,
                    'status' => $item['status'] ?? 0,
                ]);
            }

            DB::commit();

            return response()->json([
                'status' => true,
                'message' => 'Lưu danh sách phiếu xuất kho thành công!',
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
     * 🧩 Nhận chi tiết phiếu xuất (gồm sản phẩm, batch, pallet) và lưu lại
     */
    public function saveDetail(Request $request)
    {
        DB::beginTransaction();

        try {
            $data = $request->input('data');
            $stockOutId = $data['stock_out_id'] ?? null;
            $stockOutCode = $data['stock_out_code'] ?? null;

            foreach ($data['products'] as $product) {
                foreach ($product['batches'] as $batch) {
                    StockOutProduct::create([
                        'stock_out_id' => $stockOutId,
                        'stock_out_code' => $stockOutCode,
                        'product_id' => $product['product_id'],
                        'product_code' => $product['product_code'],
                        'product_name' => $product['product_name'],
                        'quantity' => $batch['quantity'],
                        'unit' => $product['unit'],
                        'product_detail_id' => $batch['product_detail_id'] ?? null,
                        'batch' => $batch['batch'] ?? null,
                        'mfg_date' => date('Y-m-d', strtotime($batch['mfg_date'])),
                        'exp_date' => date('Y-m-d', strtotime($batch['exp_date'])),
                        'pallet_qrs' => json_encode(
                            collect($batch['pallet_qrs'])->map(function ($p) {
                                return [
                                    'history_id' => $p['history_id'] ?? null,
                                    'pallet_name' => $p['pallet_name'] ?? null,
                                    'pallet_quantity' => $p['pallet_quantity'] ?? 0,
                                    'pallet_check' => false, // ✅ mặc định chưa quét
                                ];
                            })
                        ),
                    ]);
                }
            }

            DB::commit();

            return response()->json([
                'status' => true,
                'message' => 'Lưu chi tiết phiếu xuất kho thành công!',
            ]);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi lưu chi tiết phiếu xuất kho: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * 📦 Lấy chi tiết phiếu xuất kho (kèm sản phẩm, batch, pallet)
     */
    public function getDetail($code)
    {
        try {
            $stockOut = StockOut::with(['creator', 'warehouse'])
                ->where('code', $code)
                ->first();

            if (!$stockOut) {
                return response()->json([
                    'status' => false,
                    'message' => 'Không tìm thấy phiếu xuất kho với mã: ' . $code,
                ], 404);
            }

            $products = StockOutProduct::where('stock_out_code', $stockOut->code)->get();

            $grouped = $products->groupBy('product_id')->map(function ($items) {
                $first = $items->first();
                return [
                    'product_id' => $first->product_id,
                    'product_code' => $first->product_code,
                    'product_name' => $first->product_name,
                    'unit' => $first->unit,
                    'quantity' => $items->sum('quantity'),
                    'batches' => $items->map(function ($b) {
                        return [
                            'product_detail_id' => $b->product_detail_id,
                            'batch' => $b->batch,
                            'mfg_date' => $b->mfg_date,
                            'exp_date' => $b->exp_date,
                            'quantity' => $b->quantity,
                            'pallet_qrs' => json_decode($b->pallet_qrs, true) ?? [],
                        ];
                    })->values(),
                ];
            })->values();

            $data = [
                'stock_out_id' => $stockOut->id,
                'stock_out_code' => $stockOut->code,
                'date_out' => $stockOut->date_out,
                'creator' => $stockOut->creator ? [
                    'id' => $stockOut->creator->id,
                    'name' => $stockOut->creator->name,
                ] : null,
                'warehouse' => $stockOut->warehouse ? [
                    'id' => $stockOut->warehouse->id,
                    'name' => $stockOut->warehouse->name,
                ] : null,
                'export_type' => $stockOut->export_type,
                'destination_name' => $stockOut->destination_name,
                'status' => $stockOut->status,
                'created_at' => $stockOut->created_at->format('d/m/Y H:i:s'),
                'products' => $grouped,
            ];

            return response()->json([
                'status' => true,
                'message' => 'Lấy chi tiết phiếu xuất kho thành công',
                'data' => $data,
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi lấy chi tiết phiếu xuất kho: ' . $e->getMessage(),
            ], 500);
        }
    }

    /**
     * ✅ Xác nhận quét pallet (confirmPalletScan)
     */
    public function confirmPalletScan(Request $request)
    {
        try {
            $stockOutCode = $request->input('stock_out_code');
            $historyId = $request->input('history_id');

            if (!$stockOutCode || !$historyId) {
                return response()->json([
                    'status' => false,
                    'message' => 'Thiếu thông tin stock_out_code hoặc history_id',
                ], 400);
            }

            $products = StockOutProduct::where('stock_out_code', $stockOutCode)->get();
            $found = false;

            foreach ($products as $product) {
                $pallets = json_decode($product->pallet_qrs, true) ?? [];

                foreach ($pallets as &$pallet) {
                    if (isset($pallet['history_id']) && (int)$pallet['history_id'] === (int)$historyId) {
                        if (!empty($pallet['pallet_check']) && $pallet['pallet_check'] === true) {
                            return response()->json([
                                'status' => false,
                                'message' => "Pallet (history_id={$historyId}) đã được quét trước đó!",
                            ], 409);
                        }

                        $pallet['pallet_check'] = true;
                        $found = true;
                    }
                }

                if ($found) {
                    $product->pallet_qrs = json_encode($pallets, JSON_UNESCAPED_UNICODE);
                    $product->save();
                    break;
                }
            }

            if (!$found) {
                return response()->json([
                    'status' => false,
                    'message' => "Không tìm thấy pallet với history_id={$historyId} trong phiếu {$stockOutCode}",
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
     * ✅ Cập nhật trạng thái phiếu xuất kho (updateStatus)
     */
    public function updateStatus(Request $request)
    {
        try {
            $stockOutCode = $request->input('stock_out_code');
            $newStatus = $request->input('status', 3); // mặc định 3 = đã duyệt QC

            if (!$stockOutCode) {
                return response()->json([
                    'status' => false,
                    'message' => 'Thiếu mã phiếu xuất (stock_out_code)',
                ], 400);
            }

            $stockOut = StockOut::where('code', $stockOutCode)->first();

            if (!$stockOut) {
                return response()->json([
                    'status' => false,
                    'message' => "Không tìm thấy phiếu xuất có mã: {$stockOutCode}",
                ], 404);
            }

            $oldStatus = $stockOut->status;
            $stockOut->status = $newStatus;
            $stockOut->save();

            return response()->json([
                'status' => true,
                'message' => "Cập nhật trạng thái phiếu {$stockOutCode} từ {$oldStatus} → {$newStatus} thành công!",
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => false,
                'message' => 'Lỗi khi cập nhật trạng thái: ' . $e->getMessage(),
            ], 500);
        }
    }
}
