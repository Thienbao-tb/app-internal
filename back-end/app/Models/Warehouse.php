<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Warehouse extends Model
{
    protected $table = 'warehouses';

    protected $fillable = [	
        'warehouse_id',
        'code',
        'name',
        'external_id',
        'created_at',
        'updated_at',
    ];
	public $timestamps = false;
}
