<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Stops table
        Schema::create('stops', function (Blueprint $table) {
            $table->id(); // Auto increment ID
            $table->string('stop_id')->nullable(); // ID từ hệ thống khác
            $table->string('stop_code')->unique();
            $table->unsignedBigInteger('trip_id'); // Foreign key nội bộ
            $table->unsignedBigInteger('order_id'); // Foreign key nội bộ
            $table->string('stop_status');
            $table->string('is_qr_scanned')->default('0');
            $table->text('note_fail')->nullable();
            $table->text('pod_image_url')->nullable();
            $table->text('qr_code_stop')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stops');
    }
};
