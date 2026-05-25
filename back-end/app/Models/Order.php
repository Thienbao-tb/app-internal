<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;


// Order Model
class Order extends Model
{
    protected $fillable = [
        'order_id',
        'tracking_number',
        'id_warehouse',
        'id_dieu_phoi',
        'dieu_phoi',
        'sales',
        'id_sales',
        'customer_name',
        'customer_phone',
        'delivery_address',
        'total_price',
        'status'
    ];
}
