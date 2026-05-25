<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProductBatch extends Model
{
    protected $table = 'scodeweb_product_batch_inventory';
    protected $fillable = [
        'product_id',
        'warehouse_id',
        'batch_code',
        'batch_name',
        'ext_batch_id',
        'mfg_date',
        'exp_date',
        'quantity',
        'is_active'
    ];
}