<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Trip extends Model
{
    protected $fillable = [
        'trip_id',
        'trip_code',
        'trip_date',
        'status',
        'capacity',
        'capacity_used',
        'qr_code_trip',
        'driver_id',
        'vehicle_id',
        'delivery_staff_id',
        'total_stops'
    ];

    /**
     * Người lái xe (driver)
     */
    public function driver()
    {
        return $this->belongsTo(User::class, 'driver_id', 'user_id');
    }

    /**
     * Nhân viên giao nhận (delivery staff)
     */
    public function deliveryStaff()
    {
        return $this->belongsTo(User::class, 'delivery_staff_id', 'user_id');
    }

    /**
     * Phương tiện (vehicle)
     */
    public function vehicle()
    {
        return $this->belongsTo(Vehicle::class, 'vehicle_id', 'vehicle_id');
    }

    public function stops()
    {
        return $this->hasMany(Stop::class, 'trip_id', 'trip_id');
    }
}
