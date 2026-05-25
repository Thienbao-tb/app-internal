<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Log;

class OrderConfirmation extends Model
{
    use HasFactory;

    protected $table = 'order_confirmation';

    protected $fillable = [
        'stop_code',
        'confirmation_image_path',
        'confirmation_signature_path',
        'status',
        'failure_reason',
        'confirmed_at',
    ];

    protected $casts = [
        'confirmed_at' => 'datetime',
    ];

    /**
     * Xóa ảnh cũ khỏi public folder
     */
    public function deleteOldImages()
    {
        try {
            // Xóa ảnh POD
            if ($this->confirmation_image_path) {
                $localPath = $this->convertUrlToLocalPath($this->confirmation_image_path);

                if ($localPath && file_exists($localPath)) {
                    unlink($localPath);
                    Log::info('Deleted old confirmation image: ' . $localPath);
                }
            }

            // Xóa ảnh chữ ký
            if ($this->confirmation_signature_path) {
                $localPath = $this->convertUrlToLocalPath($this->confirmation_signature_path);

                if ($localPath && file_exists($localPath)) {
                    unlink($localPath);
                    Log::info('Deleted old signature image: ' . $localPath);
                }
            }
        } catch (\Exception $e) {
            Log::error('Error deleting old images: ' . $e->getMessage());
        }
    }

    /**
     * Convert URL thành local file path trong public/
     */
    private function convertUrlToLocalPath($url)
    {
        $base = rtrim(config('app.url'), '/');

        if (str_starts_with($url, $base)) {
            return public_path(str_replace($base, '', $url));
        }

        return null;
    }

    /**
     * Relationship: Stop
     */
    public function stop()
    {
        return $this->belongsTo(Stop::class, 'stop_code', 'stop_code');
    }

    /**
     * Scope: Chỉ lấy các giao hàng thành công
     */
    public function scopeSuccessful($query)
    {
        return $query->where('status', 'success');
    }

    /**
     * Scope: Chỉ lấy các giao hàng thất bại
     */
    public function scopeFailed($query)
    {
        return $query->where('status', 'failed');
    }

    /**
     * Scope: Chỉ lấy các đơn cần giao lại
     */
    public function scopeRetry($query)
    {
        return $query->where('status', 'retry');
    }

    /**
     * Khi xóa record thì tự xóa file vật lý
     */
    protected static function boot()
    {
        parent::boot();

        static::deleting(function ($confirmation) {
            $confirmation->deleteOldImages();
        });
    }
}
