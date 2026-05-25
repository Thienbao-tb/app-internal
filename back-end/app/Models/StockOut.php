<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class StockOut extends Model
{
    use HasFactory;

    protected $fillable = [
        'code',
        'date_out',
        'creator_id',
        'warehouse_id',
        'export_type',
        'destination_name',
        'total_product_types',
        'total_quantity',
        'status',
    ];

    public function creator()
    {
        return $this->belongsTo(User::class, 'creator_id', 'user_id');

    }

    public function warehouse()
    {
        return $this->belongsTo(Warehouse::class);
    }
}
