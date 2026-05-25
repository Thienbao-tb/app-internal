<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

// OrderDetail Model
class OrderDetail extends Model
{
    protected $table = 'orders_detail';

    protected $fillable = [
        'order_id',
        'product_name',
        'quantity',
        'unit'
    ];
}
