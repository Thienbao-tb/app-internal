<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

// Stop Model
class Stop extends Model
{
    protected $fillable = [
        'stop_id',
        'stop_code',
        'trip_id',
        'order_id',
        'stop_status',
        'note_fail',
        'pod_image_url',
        'qr_code_stop'
    ];

    /**
     * Mỗi Stop thuộc về một Trip
     */
    public function trip()
    {
        return $this->belongsTo(Trip::class, 'trip_id', 'trip_id');
    }

    /**
     * (Tuỳ chọn) Mỗi Stop thuộc về một Order
     */
    public function order()
    {
        return $this->belongsTo(Order::class, 'order_id', 'order_id');
    }
}
