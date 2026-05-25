<?php

namespace App\Http\Controllers\API\GiaoVan;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use App\Models\Trip;
use App\Models\Vehicle;
use App\Models\Order;
use App\Models\OrderDetail;
use App\Models\Stop;
use App\Models\ProductStop;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class TripSyncController extends Controller
{

    public function show($tripId)
    {
        try {
            // Tìm trip theo trip_id (không phải id tự tăng)
            $trip = Trip::where('trip_id', $tripId)->first();

            if (!$trip) {
                return response()->json([
                    'success' => false,
                    'message' => 'Trip not found'
                ], 404);
            }

            // Lấy thông tin Vehicle
            $vehicle = null;
            if ($trip->vehicle_id) {
                $vehicleData = Vehicle::find($trip->vehicle_id);
                if ($vehicleData) {
                    $vehicle = [
                        'id' => (int)$vehicleData->vehicle_id,
                        'bien_so' => $vehicleData->bien_so,
                        'status' => $vehicleData->status
                    ];
                }
            }

            // Lấy thông tin Driver
            $driver = [
                'id' => $trip->driver_id,
                'name' => null,
                'phone' => null,
                'status' => null
            ];

            // Lấy thông tin NV giao nhận
            $nvGiaoNhan = [
                'id' => $trip->delivery_staff_id,
                'name' => null,
                'phone' => null
            ];

            // Lấy danh sách stops
            $stops = Stop::where('trip_id', $trip->trip_id)->get();
            $stopsData = [];

            foreach ($stops as $stop) {
                // Lấy thông tin Order
                $order = null;
                if ($stop->order_id) {
                    $orderData = Order::find($stop->order_id);
                    if ($orderData) {
                        $order = [
                            'order_id' => (int)$orderData->order_id,
                            'tracking_number' => $orderData->tracking_number,
                            'id_warehouse' => $orderData->id_warehouse,
                            'id_dieu_phoi' => $orderData->id_dieu_phoi,
                            'dieu_phoi' => $orderData->dieu_phoi,
                            'sales' => $orderData->sales,
                            'id_sales' => $orderData->id_sales,
                            'customer_name' => $orderData->customer_name,
                            'customer_phone' => $orderData->customer_phone,
                            'delivery_address' => $orderData->delivery_address,
                            'total_price' => $orderData->total_price,
                            'status' => $orderData->status
                        ];
                    }
                }

                // Lấy products từ products_stop
                $productsStop = ProductStop::where('stop_id', $stop->id)->get();
                $products = [];
                foreach ($productsStop as $product) {
                    $products[] = [
                        'name' => $product->name,
                        'quantity' => (int)$product->quantity,
                        'unit' => $product->unit
                    ];
                }

                $stopsData[] = [
                    'stop_code' => $stop->stop_code,
                    'trip_id' => $trip->trip_id,
                    'order_id' => $order ? (int)$order['order_id'] : null,
                    'stop_status' => $stop->stop_status,
                    'note_fail' => $stop->note_fail,
                    'qr_code_stop' => $stop->qr_code_stop,
                    'order' => $order,
                    'products' => $products
                ];
            }

            $tripData = [
                'trip_id' => $trip->trip_id,
                'trip_code' => $trip->trip_code,
                'trip_date' => $trip->trip_date,
                'status' => $trip->status,
                'capacity' => (int)$trip->capacity,
                'capacity_used' => (int)$trip->capacity_used,
                'qr_code_trip' => $trip->qr_code_trip,
                'driver' => $driver,
                'vehicle' => $vehicle,
                'NV_giao_nhan' => $nvGiaoNhan,
                'stop' => $stopsData,
                'total_stop' => count($stopsData)
            ];

            return response()->json([
                'success' => true,
                'data' => $tripData
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching trip',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function index(Request $request)
    {
        try {
            $perPage = $request->input('per_page', 15);
            $page = $request->input('page', 1);

            // Chỉ lấy all trips
            $tripsQuery = Trip::query();

            // Phân trang
            $totalTrips = $tripsQuery->count();
            $trips = $tripsQuery->orderBy('created_at', 'asc')
                ->skip(($page - 1) * $perPage)
                ->take($perPage)
                ->get();

            $tripsData = [];

            foreach ($trips as $trip) {
                // Lấy thông tin Vehicle
                $vehicle = null;
                if ($trip->vehicle_id) {
                    $vehicleData = Vehicle::find($trip->vehicle_id);
                    if ($vehicleData) {
                        $vehicle = [
                            'id' => $vehicleData->vehicle_id,
                            'bien_so' => $vehicleData->bien_so,
                            'status' => $vehicleData->status
                        ];
                    }
                }

                // Lấy thông tin Driver từ bảng users
                $driver = [
                    'id' => $trip->driver_id,
                    'name' => null,
                    'phone' => null,
                    'status' => null
                ];
                if ($trip->driver_id) {
                    $driverData = User::where('user_id', $trip->driver_id)->first();
                    if ($driverData) {
                        $driver = [
                            'id' => $driverData->user_id,
                            'name' => trim(($driverData->first_name ?? '') . ' ' . ($driverData->last_name ?? '')),
                            'phone' => $driverData->phone,
                            'status' => '1'
                        ];
                    }
                }

                // Lấy thông tin NV giao nhận từ bảng users
                $nvGiaoNhan = [
                    'id' => $trip->delivery_staff_id,
                    'name' => null,
                    'phone' => null
                ];
                if ($trip->delivery_staff_id) {
                    $staffData = User::where('user_id', $trip->delivery_staff_id)->first();
                    if ($staffData) {
                        $nvGiaoNhan = [
                            'id' => $staffData->user_id,
                            'name' => trim(($staffData->first_name ?? '') . ' ' . ($staffData->last_name ?? '')),
                            'phone' => $staffData->phone
                        ];
                    }
                }

                // Lấy danh sách stops
                $stops = Stop::where('trip_id', $trip->trip_id)->get();
                $stopsData = [];

                foreach ($stops as $stop) {
                    // Lấy thông tin Order
                    $order = null;
                    if ($stop->order_id) {
                        $orderData = Order::find($stop->order_id);
                        if ($orderData) {
                            $orderDetails = OrderDetail::where('order_id', $orderData->order_id)->get();
                            $ordersDetailData = [];
                            foreach ($orderDetails as $detail) {
                                $ordersDetailData[] = [
                                    'product_name' => $detail->product_name,
                                    'quantity' => $detail->quantity,
                                    'unit' => $detail->unit
                                ];
                            }

                            $order = [
                                'order_id' => $orderData->order_id,
                                'tracking_number' => $orderData->tracking_number,
                                'id_warehouse' => $orderData->id_warehouse,
                                'id_dieu_phoi' => $orderData->id_dieu_phoi,
                                'dieu_phoi' => $orderData->dieu_phoi,
                                'sales' => $orderData->sales,
                                'id_sales' => $orderData->id_sales,
                                'customer_name' => $orderData->customer_name,
                                'customer_phone' => $orderData->customer_phone,
                                'delivery_address' => $orderData->delivery_address,
                                'total_price' => $orderData->total_price,
                                'status' => $orderData->status,
                                'orders_detail' => $ordersDetailData
                            ];
                        }
                    }

                    // Lấy products_stop
                    $productsStop = ProductStop::where('stop_id', $stop->id)->get();
                    $productsStopData = [];
                    foreach ($productsStop as $product) {
                        $productsStopData[] = [
                            'name' => $product->name,
                            'quantity' => $product->quantity,
                            'unit' => $product->unit
                        ];
                    }

                    $stopsData[] = [
                        'stop_code' => $stop->stop_code,
                        'trip_id' => $trip->trip_id,
                        'order_id' => $order ? $order['order_id'] : null,
                        'stop_status' => $stop->stop_status,
                        'note_fail' => $stop->note_fail,
                        'pod_image_url' => $stop->pod_image_url,
                        'qr_code_stop' => $stop->qr_code_stop,
                        'order' => $order,
                        'products_stop' => $productsStopData
                    ];
                }

                $tripsData[] = [
                    'trip_id' => $trip->trip_id,
                    'trip_code' => $trip->trip_code,
                    'trip_date' => $trip->trip_date,
                    'status' => $trip->status,
                    'capacity' => $trip->capacity,
                    'capacity_used' => $trip->capacity_used,
                    'qr_code_trip' => $trip->qr_code_trip,
                    'driver' => $driver,
                    'vehicle' => $vehicle,
                    'NV_giao_nhan' => $nvGiaoNhan,
                    'stops' => $stopsData,
                    'total_stops' => $trip->total_stops,
                    'created_at' => $trip->created_at,
                    'updated_at' => $trip->updated_at
                ];
            }

            return response()->json([
                'success' => true,
                'data' => [
                    'trips' => $tripsData,
                    'pagination' => [
                        'total' => $totalTrips,
                        'per_page' => $perPage,
                        'current_page' => $page,
                        'last_page' => ceil($totalTrips / $perPage),
                        'from' => ($page - 1) * $perPage + 1,
                        'to' => min($page * $perPage, $totalTrips)
                    ]
                ]
            ], 200);
        } catch (\Exception $e) {
            return response()->json([
                'success' => false,
                'message' => 'Error fetching data',
                'error' => $e->getMessage()
            ], 500);
        }
    }

    public function store(Request $request)
    {
        try {
            DB::beginTransaction();

            $trips = $request->input('data.trips', []);

            foreach ($trips as $tripData) {
                // Save Vehicle
                $vehicle = null;
                if (isset($tripData['vehicle'])) {
                    $vehicle = Vehicle::updateOrCreate(
                        ['vehicle_id' => $tripData['vehicle']['id']],
                        [
                            'bien_so' => $tripData['vehicle']['bien_so'],
                            'status' => $tripData['vehicle']['status']
                        ]
                    );
                }

                // Save Trip
                $trip = Trip::updateOrCreate(
                    ['trip_code' => $tripData['trip_code']],
                    [
                        'trip_id' => $tripData['trip_id'] ?? null,
                        'trip_date' => $tripData['trip_date'],
                        'status' => $tripData['status'],
                        'capacity' => $tripData['capacity'],
                        'capacity_used' => $tripData['capacity_used'],
                        'qr_code_trip' => $tripData['qr_code_trip'] ?? null,
                        'driver_id' => $tripData['driver']['id'] ?? null,
                        'vehicle_id' => $vehicle ? $vehicle->id : null,
                        'delivery_staff_id' => $tripData['NV_giao_nhan']['id'] ?? null,
                        'total_stops' => $tripData['total_stops']
                    ]
                );

                // Save Stops
                if (isset($tripData['stops'])) {
                    foreach ($tripData['stops'] as $stopData) {
                        // Save Order
                        $order = null;
                        if (isset($stopData['order'])) {
                            $orderData = $stopData['order'];
                            $order = Order::updateOrCreate(
                                ['order_id' => $orderData['order_id']],
                                [
                                    'tracking_number' => $orderData['tracking_number'],
                                    'id_warehouse' => $orderData['id_warehouse'] ?? null,
                                    'id_dieu_phoi' => $orderData['id_dieu_phoi'] ?? null,
                                    'dieu_phoi' => $orderData['dieu_phoi'] ?? null,
                                    'sales' => $orderData['sales'] ?? null,
                                    'id_sales' => $orderData['id_sales'] ?? null,
                                    'customer_name' => $orderData['customer_name'],
                                    'customer_phone' => $orderData['customer_phone'],
                                    'delivery_address' => $orderData['delivery_address'],
                                    'total_price' => $orderData['total_price'] ?? null,
                                    'status' => $orderData['status']
                                ]
                            );

                            // Save Order Details
                            if (isset($orderData['orders_detail'])) {
                                foreach ($orderData['orders_detail'] as $detail) {
                                    OrderDetail::updateOrCreate(
                                        [
                                            'order_id' => $orderData['order_id'],
                                            'product_name' => $detail['product_name']
                                        ],
                                        [
                                            'quantity' => $detail['quantity'],
                                            'unit' => $detail['unit']
                                        ]
                                    );
                                }
                            }
                        }

                        // Save Stop
                        $stop = Stop::updateOrCreate(
                            ['stop_code' => $stopData['stop_code']],
                            [
                                'stop_id' => $stopData['order_id'] ?? null,
                                'trip_id' => $trip->trip_id,
                                'order_id' => $order ? $order->id : null,
                                'stop_status' => $stopData['stop_status'],
                                'note_fail' => $stopData['note_fail'] ?? null,
                                'pod_image_url' => $stopData['pod_image_url'] ?? null,
                                'qr_code_stop' => $stopData['qr_code_stop'] ?? null
                            ]
                        );

                        // Save Products Stop
                        if (isset($stopData['products_stop'])) {
                            foreach ($stopData['products_stop'] as $product) {
                                ProductStop::updateOrCreate(
                                    [
                                        'stop_id' => $stop->id,
                                        'name' => $product['name']
                                    ],
                                    [
                                        'quantity' => $product['quantity'],
                                        'unit' => $product['unit']
                                    ]
                                );
                            }
                        }
                    }
                }
            }

            DB::commit();

            return response()->json([
                'success' => true,
                'message' => 'Data saved successfully'
            ], 201);
        } catch (\Exception $e) {
            DB::rollBack();

            return response()->json([
                'success' => false,
                'message' => 'Error saving data',
                'error' => $e->getMessage()
            ], 500);
        }
    }
}
