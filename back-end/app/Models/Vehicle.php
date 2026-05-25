<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

// Vehicle Model
class Vehicle extends Model
{
    protected $fillable = [
        'vehicle_id',
        'bien_so',
        'status'
    ];
}
