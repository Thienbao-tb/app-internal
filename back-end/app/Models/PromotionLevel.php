<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PromotionLevel extends Model
{
    protected $table = 'scodeweb_promotion_levels';
    public $timestamps = false;

    protected $fillable = [
        'promotion_id', 'product_id', 'quantity', 'operator',
        'discount_percent', 'discount_amount', 'gift_mode'
    ];

    public function promotion()
    {
        return $this->belongsTo(Promotion::class, 'promotion_id', 'id');
    }

    public function gifts()
    {
        return $this->hasMany(PromotionGift::class, 'level_id', 'id');
    }
}