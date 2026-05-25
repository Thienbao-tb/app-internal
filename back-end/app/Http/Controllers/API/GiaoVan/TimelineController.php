<?php

namespace App\Http\Controllers\API\GiaoVan;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class TimelineController extends Controller
{
    /**
     * Format datetime về dd-mm-yyyy HH:MM theo giờ VN (UTC+7)
     */
    private function formatVNDateTime($dateTime)
    {
        if (!$dateTime) return null;

        return Carbon::parse($dateTime)
            ->timezone('Asia/Ho_Chi_Minh')
            ->format('d-m-Y H:i');
    }

    /**
     * Lấy timeline + thông tin xác nhận đơn theo stop_code
     */
    public function getByStopCode($stopCode)
    {
        if (!$stopCode) {
            return response()->json([
                'success' => false,
                'message' => 'stop_code là bắt buộc',
            ], 422);
        }

        // 1) Lấy timeline & format thời gian
        $timelines = DB::table('stop_timeline')
            ->where('stop_code', $stopCode)
            ->orderBy('happened_at', 'asc')
            ->get()
            ->map(function ($item) {
                return [
                    'id'          => $item->id,
                    'stop_code'   => $item->stop_code,
                    'status'      => $item->status,
                    'desc'        => $item->desc,
                    'happened_at' => $this->formatVNDateTime($item->happened_at),
                    'created_at'  => $this->formatVNDateTime($item->created_at),
                ];
            });

        // 2) Lấy thông tin xác nhận đơn
        $confirmation = DB::table('order_confirmation')
            ->where('stop_code', $stopCode)
            ->first();

        $confirmationData = null;

        if ($confirmation) {
            $confirmationData = [
                'id'                           => $confirmation->id,
                'stop_code'                    => $confirmation->stop_code,
                'status'                       => $confirmation->status,
                'failure_reason'               => $confirmation->failure_reason,
                'confirmed_at'                 => $this->formatVNDateTime($confirmation->confirmed_at),
                'confirmation_image_path'      => $confirmation->confirmation_image_path,
                'confirmation_signature_path'  => $confirmation->confirmation_signature_path,
            ];
        }

        return response()->json([
            'success' => true,
            'message' => 'Lấy dữ liệu timeline & xác nhận đơn thành công',
            'data'    => [
                'stop_code'    => $stopCode,
                'timeline'     => $timelines,
                'confirmation' => $confirmationData,
            ],
        ]);
    }
}
