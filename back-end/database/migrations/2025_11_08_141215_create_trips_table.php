<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Trips table
        Schema::create('trips', function (Blueprint $table) {
            $table->id(); // Auto increment ID
            $table->integer('trip_id')->nullable(); // ID từ hệ thống khác
            $table->string('trip_code')->unique();
            $table->timestamp('trip_date');
            $table->string('status');
            $table->integer('capacity');
            $table->integer('capacity_used')->default(0);
            $table->text('qr_code_trip')->nullable();
            $table->string('driver_id')->nullable(); // ID từ hệ thống khác
            $table->unsignedBigInteger('vehicle_id')->nullable(); // Foreign key nội bộ
            $table->string('delivery_staff_id')->nullable(); // ID từ hệ thống khác
            $table->integer('total_stops')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trips');
    }
};
