<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

// ProductStop Model
class ProductStop extends Model
{
    protected $table = 'products_stop';

    protected $fillable = [
        'stop_id',
        'name',
        'quantity',
        'unit'
    ];
}
