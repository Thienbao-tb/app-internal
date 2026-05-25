<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FcmToken extends Model
{
    protected $fillable = [
        'user_id',
        'device_token',
        'device_type',
        'device_model',
        'is_active',
        'last_used_at'
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'last_used_at' => 'datetime',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    /**
     * ✅ Quan hệ với User
     * fcm_tokens.user_id -> users.user_id (không phải users.id)
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id', 'user_id');
        //                                     ↑           ↑
        //                          foreign key     owner key
    }

    // Scope: lấy token active
    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }
}