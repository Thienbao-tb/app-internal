<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('top_qr_scans', function (Blueprint $table) {
            $table->id();
            // Khóa chuyến
            $table->unsignedBigInteger('trip_id');
            // Mã stop quét từ QR (string)
            $table->string('stop_code');
            // Đã quét hay chưa
            $table->boolean('scanned')->default(true);
            // Thời gian quét (bigint timestamp)
            $table->bigInteger('scanned_at')->nullable();
            // Timestamps dạng bigint (custom)
            $table->bigInteger('created_at');
            $table->bigInteger('updated_at');
            // Người quét
            $table->unsignedBigInteger('scanned_by')->nullable();
        });
    }
    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('top_qr_scans');
    }
};
