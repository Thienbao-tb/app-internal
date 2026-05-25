<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Vehicles table
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id(); // Auto increment ID
            $table->integer('vehicle_id')->nullable(); // ID từ hệ thống khác
            $table->string('bien_so');
            $table->string('status');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vehicles');
    }
};
