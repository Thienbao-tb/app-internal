<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $table = 'scodeweb_products'; // nếu bảng không phải tên products thì đổi lại

    protected $fillable = [
        'code', 'name', 'unit', 'cost', 'price', 'alert_quantity', 'image',
        'category_id', 'subcategory_id', 'cf1', 'cf2', 'cf3', 'cf4', 'cf5',
        'cf6', 'quantity', 'tax_rate', 'track_quantity', 'details',
        'warehouse', 'barcode_symbology', 'file', 'product_details',
        'tax_method', 'type', 'supplier1', 'supplier1price', 'supplier2',
        'supplier2price', 'supplier3', 'supplier3price', 'supplier4',
        'supplier4price', 'supplier5', 'supplier5price', 'promotion',
        'promo_price', 'start_date', 'end_date', 'supplier1_part_no',
        'supplier2_part_no', 'supplier3_part_no', 'supplier4_part_no',
        'supplier5_part_no', 'sale_unit', 'purchase_unit', 'brand', 'gia_si',
        'xuatxu', 'baohanh', 'group_id', 'id_woo', 'weight', 'id_woo_attr',
        'vitri', 'is_active_tmdt', 'tmdt_product_id', 'external_id',
        'created', 'user_init', 'updated'
    ];
}
