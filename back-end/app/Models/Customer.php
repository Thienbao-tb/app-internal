<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    protected $table = 'scodeweb_companies'; // đổi đúng tên bảng nếu khác

    protected $fillable = [
        'group_id',
        'group_name',
        'customer_group_id',
        'customer_group_name',
        'name',
        'customer_code',
        'company',
        'vat_no',
        'address',
        'city',
        'state',
        'postal_code',
        'country',
        'phone',
        'email',
        'cf1','cf2','cf3','cf4','cf5','cf6',
        'invoice_footer',
        'payment_term',
        'logo',
        'award_points',
        'deposit_amount',
        'price_group_id',
        'price_group_name',
        'nobandau',
        'woo_customer_id',
        'gioitinh',
        'ngaysinh',
        'ghichu',
        'loaikhach',
        'facebook',
        'idimport',
        'santmdt_customer_id',
        'external_id',
        'bank_account',
        'vat_address',
        'name_buy_vat',
        'contact',
        'city_id',
        'warehouse_id',
        'user_init',
        'list_nhanvien',
        'is_warehouse_temp',
        'is_default_warehouse'
    ];
}
