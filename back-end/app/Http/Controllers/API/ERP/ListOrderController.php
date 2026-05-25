<?php

namespace App\Http\Controllers\API\ERP;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use PhpParser\Node\Expr\FuncCall;

class ListOrderController extends Controller
{
    // Lấy danh sách đơn hàng
    public function index(Request $request)
    {
        try {
            // Xác thực người dùng
            // $user = auth()->user();
            // if (!$user) {
            //     return response()->json([
            //         'message' => 'Unauthorized',
            //     ], 401);
            // }

            $page = (int) $request->input('page', 1);
            $perPage = (int) $request->input('per_page', 15);
            $offset = ($page - 1) * $perPage;

            // Query chính
            $query = DB::table('scodeweb_sales as s')
                ->leftJoin('scodeweb_warehouses as w', 's.warehouse_id', '=', 'w.id')
                ->leftJoin('users as u1', 's.created_by', '=', 'u1.user_id')
                ->leftJoin('users as u2', 's.dieuphoi', '=', 'u2.user_id')
                ->select(
                    's.id',
                    's.date',
                    's.reference_no',
                    's.phieu_xuat_api_code',
                    'w.name as warehouse_name',
                    DB::raw("CONCAT(u1.first_name, ' ', u1.last_name) as created_by_name"),
                    DB::raw("CONCAT(u2.first_name, ' ', u2.last_name) as coordinator_name"),
                    's.customer',
                    's.grand_total',
                    's.sale_status',
                    's.delivery_status',
                    's.delivery_status_text',
                    's.payment_status',
                    // 's.invoice_status'
                );

            // --- Filter (Lọc dữ liệu) ---

            // Lọc keyword
            if ($keyword = $request->input('keyword')) {
                $query->where(function ($q) use ($keyword) {
                    $q->where('s.reference_no', 'LIKE', "%$keyword%")
                        ->orWhere('s.customer', 'LIKE', "%$keyword%")
                        ->orWhere('s.phieu_xuat_api_code', 'LIKE', "%$keyword%")
                        ->orWhere('w.name', 'LIKE', "%$keyword%");
                });
            }

            // Lọc theo warehouse
            if ($warehouseId = $request->input('warehouse_id')) {
                $query->where('s.warehouse_id', $warehouseId);
            }

            // Lọc theo trạng thái
            if ($saleStatus = $request->input('sale_status')) {
                $query->where('s.sale_status', $saleStatus);
            }

            if ($deliveryStatus = $request->input('delivery_status')) {
                $query->where('s.delivery_status', $deliveryStatus);
            }

            if ($paymentStatus = $request->input('payment_status')) {
                $query->where('s.payment_status', $paymentStatus);
            }


            // Lọc theo ngày
            if ($from = $request->input('from_date')) {
                $query->whereDate('s.date', '>=', $from);
            }

            if ($to = $request->input('to_date')) {
                $query->whereDate('s.date', '<=', $to);
            }

            // Tổng số bản ghi
            $total = $query->count();

            // Lấy dữ liệu phân trang
            $orders = $query
                ->orderBy('s.date', 'desc')
                ->offset($offset)
                ->limit($perPage)
                ->get();

            return response()->json([
                "message" => "Lấy đơn hàng thành công",
                "page" => $page,
                "per_page" => $perPage,
                "total" => $total,
                "orders" => $orders
            ]);
        } catch (\Exception $e) {
            Log::error('Lỗi lấy danh sách đơn hàng: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                "message" => "Lấy đơn hàng thất bại",
                "error" => $e->getMessage()
            ], 500);
        }
    }


    // Lấy chi tiết đơn hàng
    public function detail(Request $request)
    {
        // Lấy thông tin order chính
        $order = DB::table('scodeweb_sales as s')
            ->leftJoin('scodeweb_warehouses as w', 's.warehouse_id', '=', 'w.id')
            ->leftJoin('users as u1', 's.created_by', '=', 'u1.id')
            ->leftJoin('users as u2', 's.dieuphoi', '=', 'u2.id')
            ->leftJoin('scodeweb_companies as c', 's.customer_id', '=', 'c.id')
            ->select(
                's.id',
                's.date',
                's.reference_no',
                's.phieu_xuat_api_code',
                's.grand_total',
                's.sale_status',
                's.delivery_status',
                's.delivery_status_text',
                's.payment_status',
                // 's.invoice_status',
                // Customer
                'c.id as customer_id',
                'c.name as customer_name',
                'c.phone as customer_phone',
                'c.email as customer_email',
                'c.address as customer_address',
                // Warehouse
                'w.id as warehouse_id',
                'w.name as warehouse_name',
                'w.phone as warehouse_phone',
                'w.email as warehouse_email',
                'w.address as warehouse_address'
            )
            ->where('s.id', $request->id)
            ->first();

        if (!$order) {
            return response()->json([
                'message' => 'Không tìm thấy đơn hàng',
            ], 404);
        }

        // Lấy danh sách sản phẩm trong đơn hàng
        $items = DB::table('scodeweb_sale_items')
            ->where('sale_id', $order->id)
            ->get();

        // Tạo object customer
        $order->customer = [
            'id' => $order->customer_id,
            'name' => $order->customer_name,
            'phone' => $order->customer_phone,
            'email' => $order->customer_email,
            'address' => $order->customer_address,
        ];

        // Tạo object warehouse
        $order->warehouse = [
            'id' => $order->warehouse_id,
            'name' => $order->warehouse_name,
            'phone' => $order->warehouse_phone,
            'email' => $order->warehouse_email,
            'address' => $order->warehouse_address,
        ];

        // Gán danh sách sản phẩm
        $order->items = $items;

        // Xóa các trường riêng lẻ không cần nữa
        unset(
            $order->customer_id,
            $order->customer_name,
            $order->customer_phone,
            $order->customer_email,
            $order->customer_address,
            $order->warehouse_id,
            $order->warehouse_name,
            $order->warehouse_phone,
            $order->warehouse_email,
            $order->warehouse_address
        );
        return response()->json([
            'message' => 'Lấy chi tiết đơn hàng thành công',
            'order' => $order
        ]);
    }

    // Lấy thông tin thanh toán theo order_id
    public function getPayments(Request $request, $saleId)
    {
        try {
            // Query thông tin thanh toán
            $payments = DB::table('scodeweb_payments as p')
                ->leftJoin('users as u', 'p.created_by', '=', 'u.user_id')
                ->select(
                    'p.id',
                    'p.sale_id',
                    'p.amount',
                    'p.paid_by',
                    'p.date',
                    'p.note',
                    DB::raw("CONCAT(u.first_name, ' ', u.last_name) as created_by_name")
                )
                ->where('p.sale_id', $saleId) // Lọc theo sale_id
                ->orderBy('p.date', 'desc')
                ->get();

            return response()->json([
                'message' => 'Lấy thông tin thanh toán thành công',
                'sale_id' => $saleId,
                'total' => $payments->count(),
                'payments' => $payments
            ]);
        } catch (\Exception $e) {
            Log::error('Lỗi lấy thanh toán: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                'message' => 'Lấy thông tin thanh toán thất bại',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function getCoordinatorByBranch(Request $request)
    {
        try {
            $warehouseId = $request->input('warehouse_id');

            $query = DB::table('users')
                ->select(
                    'user_id as id',
                    DB::raw("CONCAT(first_name, ' ', last_name) as name"),
                    'email',
                    'phone',
                    'warehouse_id',
                    'group_id'
                )
                ->where('group_id', 8)
                ->whereNotNull('user_id');

            // Chỉ lọc theo warehouse_id nếu có (không phải admin)
            // Nếu warehouse_id = null thì là admin, lấy hết tất cả
            if ($warehouseId !== null) {
                $query->where('warehouse_id', $warehouseId);
            }

            $coordinators = $query
                ->orderBy('first_name', 'asc')
                ->get();

            return response()->json([
                'message' => 'Lấy danh sách điều phối viên thành công',
                'warehouse_id' => $warehouseId,
                'is_admin' => $warehouseId === null,
                'group_id' => "8",
                'total' => $coordinators->count(),
                'coordinators' => $coordinators
            ]);
        } catch (\Exception $e) {
            Log::error('Lỗi lấy danh sách điều phối viên: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                'message' => 'Lấy danh sách điều phối viên thất bại',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
