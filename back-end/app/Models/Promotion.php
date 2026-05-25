<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Promotion extends Model
{
    protected $table = 'scodeweb_promotions';
    public $timestamps = false;

    protected $fillable = [
        'name', 'promotion_code', 'start_date', 'end_date',
        'customer_group', 'customer_ids', 'mode', 'status',
        'is_stackable', 'promotion_type', 'attachment', 'created',
        'created_by', 'deleted', 'note', 'warehouse_id'
    ];

    public function levels()
    {
        return $this->hasMany(PromotionLevel::class, 'promotion_id', 'id');
    }

    public function gifts()
    {
        return $this->hasManyThrough(
            PromotionGift::class,
            PromotionLevel::class,
            'promotion_id',
            'level_id',
            'id',
            'id'
        );
    }

    public function products()
    {
        return $this->hasMany(PromotionProduct::class, 'promotion_id', 'id');
    }
}
