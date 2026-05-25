<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CustomerGroup extends Model
{
    use HasFactory;

    // Các cột có thể mass assign
    protected $fillable = [
        'customer_group_id', // map với JSON 'id'
        'name',
        'external_id'
    ];
}
