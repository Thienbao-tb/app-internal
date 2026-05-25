<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     */
    protected $fillable = [
        'user_id',           // id từ JSON
        'username',
        'email',
        'first_name',
        'last_name',
        'phone',
        'company',
        'gender',
        'group_id',
        'group_name',
        'warehouse_id',
        'warehouse_ids',     // json array
        'manager_id',
        'customer_groups_ids', // json array
        'dieuphoi_truong',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * The attributes that should be cast.
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'warehouse_ids' => 'array',
        'customer_groups_ids' => 'array',
    ];


    // -------------------------
    // Quan hệ với bảng groups
    // -------------------------
    public function group()
    {
        return $this->belongsTo(Group::class, 'group_id', 'group_id');
    }

    // -------------------------
    // Quan hệ với bảng warehouses
    // -------------------------
    public function warehouse()
    {
        return $this->belongsTo(Warehouse::class, 'id', 'id');
    }
}
