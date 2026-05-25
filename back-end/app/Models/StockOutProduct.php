<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StockOutProduct extends Model
{
    use HasFactory;

    protected $fillable = [
        'stock_out_id',
        'stock_out_code',
        'product_id',
        'product_code',
        'product_name',
        'quantity',
        'unit',
        'product_detail_id',
        'batch',
        'mfg_date',
        'exp_date',
        'pallet_qrs',
    ];

    protected $casts = [
        'pallet_qrs' => 'array', // Laravel tự decode JSON
    ];

    public function stockOut()
    {
        return $this->belongsTo(StockOut::class, 'stock_out_id');
    }
}
