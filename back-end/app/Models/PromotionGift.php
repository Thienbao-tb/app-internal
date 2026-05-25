<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PromotionGift extends Model
{
    protected $table = 'scodeweb_promotion_gifts';
    public $timestamps = false;

    protected $fillable = [
        'level_id', 'name', 'product_id', 'quantity', 'price',
        'is_choice', 'type'
    ];

    public function level()
    {
        return $this->belongsTo(PromotionLevel::class, 'level_id', 'id');
    }
}