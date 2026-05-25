<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class DraftOrderItem extends Model
{
    use HasFactory;

    protected $table = 'draft_order_items';

    protected $fillable = [
        'draft_order_id',
        'product_id',
        'product_code',
        'product_name',
        'quantity',
        'unit_price',
        'discount_percent',
        'han_muc_con',
        'unit_name',
        'line_number',
        'phan_bo_id',
        'goi_thau_id',
        'so_hop_dong',
    ];

    protected $casts = [
        'quantity' => 'float',
        'unit_price' => 'float',
        'discount_percent' => 'float',
        'han_muc_con' => 'float',
    ];

    // ✅ RELATIONSHIP
    public function draftOrder()
    {
        return $this->belongsTo(DraftOrder::class, 'draft_order_id');
    }

    // ✅ HELPER FUNCTIONS
    public function getSubTotal()
    {
        return $this->quantity * $this->unit_price;
    }

    public function getDiscount()
    {
        return $this->getSubTotal() * ($this->discount_percent / 100);
    }

    public function getTotal()
    {
        return $this->getSubTotal() - $this->getDiscount();
    }
}