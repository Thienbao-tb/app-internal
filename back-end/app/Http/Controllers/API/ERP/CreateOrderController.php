<?php

namespace App\Http\Controllers\API\ERP;

use App\Http\Controllers\Controller;
use App\Models\Product;
use App\Models\Warehouse;
use App\Models\Customer; // ---- thêm model khách hàng
use Illuminate\Http\Request;
use App\Models\ProductBatch; // thêm dòng này
use App\Models\Promotion;
use App\Models\User;
use Carbon\Carbon;

class CreateOrderController extends Controller
{
    // ===================== PRODUCT =====================
    public function index()
    {
        $products = Product::all();
        return response()->json([
            'status' => true,
            'data' => $products
        ]);
    }

    public function search(Request $request)
    {
        $key = $request->input('key');

        if (!$key) return response()->json([]);

        $products = Product::where('name', 'LIKE', "%$key%")
            ->limit(5)
            ->get();

        return response()->json($products);
    }

    // ===================== WAREHOUSE =====================
    public function warehouses()
    {
        $warehouses = Warehouse::all();

        return response()->json([
            'status' => true,
            'data' => $warehouses
        ]);
    }

    public function searchWarehouses(Request $request)
    {
        $key = $request->input('key');

        if (!$key) return response()->json([]);

        $warehouses = Warehouse::where('name', 'LIKE', "%$key%")
            ->orWhere('code', 'LIKE', "%$key%")
            ->limit(5)
            ->get();

        return response()->json($warehouses);
    }


    // ===================== CUSTOMER =====================
    public function customers()
    {
        $customers = Customer::where('group_name', 'customer')
            ->limit(200)
            ->get();

        return response()->json([
            'status' => true,
            'data' => $customers
        ]);
    }

    public function searchCustomers(Request $request)
    {
        $key = $request->input('key');

        if (!$key) return response()->json([]);

        $customers = Customer::where('group_name', 'customer')
            ->where(function ($query) use ($key) {
                $query->where('name', 'LIKE', "%$key%")
                    ->orWhere('customer_code', 'LIKE', "%$key%")
                    ->orWhere('phone', 'LIKE', "%$key%");
            })
            ->limit(5)
            ->get();

        return response()->json($customers);
    }

    public function getByProduct($productId)
    {
        $batchInventories = ProductBatch::where('product_id', $productId)
            ->get();

        return response()->json([
            'status' => true,
            'data' => $batchInventories
        ]);
    }
    public function getByProductAndWarehouse($productId, $warehouseId)
    {
        $batchInventories = ProductBatch::where('product_id', $productId)
            ->where('warehouse_id', $warehouseId)
            ->get();

        return response()->json([
            'status' => true,
            'data' => $batchInventories
        ]);
    }
    public function getUserByWarehouse($warehouseId, Request $request)
    {
        $key = $request->input('key', ''); // Lấy key từ query parameter

        $query = User::where('group_id', 5)
            ->where('warehouse_id', $warehouseId);

        // Nếu có key, thêm điều kiện tìm kiếm
        if ($key) {
            $query->where(function ($q) use ($key) {
                $q->where('first_name', 'LIKE', "%$key%")
                    ->orWhere('last_name', 'LIKE', "%$key%")
                    ->orWhere('username', 'LIKE', "%$key%")
                    ->orWhere('email', 'LIKE', "%$key%")
                    ->orWhere('phone', 'LIKE', "%$key%");
            });
        }

        $salesStaff = $query->select([
            'id',
            'user_id',
            'username',
            'email',
            'first_name',
            'last_name',
            'phone',
            'company',
            'gender',
            'warehouse_id',
            'manager_id',
            'created_at',
            'updated_at'
        ])
            ->limit(5)
            ->get();

        return response()->json([
            'status' => true,
            'data' => $salesStaff
        ]);
    }
    public function checkPromotion(Request $request)
    {
        $productId = $request->get('product_id');
        $quantity = $request->get('quantity');
        $warehouseId = $request->get('warehouse_id');

        // Kiểm tra dữ liệu đầu vào
        if (!$productId || !$quantity) {
            return response()->json([
                'success' => false,
                'message' => 'product_id và quantity không được để trống'
            ], 400);
        }

        try {
            $now = Carbon::now();

            // Tìm khuyến mãi phù hợp
            $query = Promotion::where('status', 1)
                ->where('deleted', 1    )
                ->where(function ($q) use ($now) {
                    $q->whereNull('start_date')
                        ->orWhere('start_date', '<=', $now);
                })
                ->where(function ($q) use ($now) {
                    $q->whereNull('end_date')
                        ->orWhere('end_date', '>=', $now);
                });

            // Lọc theo warehouse nếu có
            if ($warehouseId) {
                $query->where('warehouse_id', $warehouseId);
            }

            $promotions = $query->with(['levels', 'products'])->get();

            // Lọc khuyến mãi liên quan đến sản phẩm này
            $promotions = $promotions->filter(function ($promotion) use ($productId) {
                return $promotion->products->where('product_id', $productId)->isNotEmpty();
            });

            if ($promotions->isEmpty()) {
                return response()->json([
                    'success' => true,
                    'message' => 'Không có khuyến mãi nào cho sản phẩm này',
                    'data' => []
                ]);
            }

            // Tìm level phù hợp với số lượng
            $result = [];
            foreach ($promotions as $promotion) {
                foreach ($promotion->levels as $level) {
                    if ($this->checkQuantity($quantity, $level->quantity, $level->operator)) {
                        $result[] = [
                            'promotion_id' => $promotion->id,
                            'promotion_name' => $promotion->name,
                            'promotion_code' => $promotion->promotion_code,
                            'promotion_type' => $promotion->promotion_type,
                            'quantity_required' => $level->quantity,
                            'operator' => $level->operator ?? '>=',
                            'discount_percent' => $level->discount_percent,
                            'discount_amount' => $level->discount_amount,
                            'gift_mode' => $level->gift_mode
                        ];
                    }
                }
            }

            if (empty($result)) {
                return response()->json([
                    'success' => true,
                    'message' => 'Số lượng không đủ để áp dụng khuyến mãi',
                    'data' => []
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'Tìm thấy khuyến mãi phù hợp',
                'data' => $result
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Lỗi: ' . $e->getMessage()
            ], 500);
        }
    }
  
    /**
     * So sánh số lượng
     */
    private function checkQuantity($quantity, $levelQuantity, $operator)
    {
        $operator = $operator ?? '>=';

        switch ($operator) {
            case '>=':
                return $quantity >= $levelQuantity;
            case '>':
                return $quantity > $levelQuantity;
            case '<=':
                return $quantity <= $levelQuantity;
            case '<':
                return $quantity < $levelQuantity;
            case '=':
            case '==':
                return $quantity == $levelQuantity;
            default:
                return $quantity >= $levelQuantity;
        }
    }
}
