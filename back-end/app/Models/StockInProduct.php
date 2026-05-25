<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StockInProduct extends Model
{
    use HasFactory;

    protected $fillable = [
        'stock_in_id',
        'stock_in_code',
        'product_id',
        'product_code',
        'product_name',
        'batch',
        'quantity',
        'unit',
        'mfg_date',
        'exp_date',
        'pallet_qrs',
    ];

    protected $casts = [
        'pallet_qrs' => 'array',
    ];

    public function stockIn()
    {
        return $this->belongsTo(StockIn::class, 'stock_in_id');
    }
}
