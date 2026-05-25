<?php

// ========== app/Models/DraftOrder.php ==========

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class DraftOrder extends Model
{
    use HasFactory;

    protected $table = 'draft_orders';

    protected $fillable = [
        'draft_code',
        'user_id',
        'user_name',
        'user_phone',
        'user_email',
        'warehouse_id',
        'warehouse_name',
        'warehouse_code',
        'customer_id',
        'customer_name',
        'customer_code',
        'customer_phone',
        'customer_external_id',
        'order_code',
        'order_date',
        'discount',
        'notes',
        'order_type',
        'is_from_subcontractors',
        'status',
    ];

    protected $casts = [
        'discount' => 'float',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    // ✅ RELATIONSHIP
    public function items()
    {
        return $this->hasMany(DraftOrderItem::class, 'draft_order_id');
    }

    // ✅ SCOPES
    public function scopeActive($query)
    {
        return $query->where('status', 'draft');
    }

    public function scopeByUser($query, $userId)
    {
        return $query->where('user_id', $userId);
    }

    public function scopeByCustomer($query, $customerId)
    {
        return $query->where('customer_id', $customerId);
    }

    // ✅ HELPER FUNCTIONS
    public function getTotalAmount()
    {
        return $this->items->sum(function ($item) {
            $itemTotal = $item->quantity * $item->unit_price;
            $discount = $itemTotal * ($item->discount_percent / 100);
            return $itemTotal - $discount;
        });
    }

    public function getTotalItems()
    {
        return $this->items->count();
    }
}
