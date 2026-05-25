<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class PromotionProduct extends Model
{
    protected $table = 'scodeweb_promotion_products';
    public $timestamps = false;

    protected $fillable = [
        'promotion_id', 'product_name', 'product_id'
    ];

    public function promotion()
    {
        return $this->belongsTo(Promotion::class, 'promotion_id', 'id');
    }
}