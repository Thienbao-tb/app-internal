<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Orders table
        Schema::create('orders', function (Blueprint $table) {
            $table->id(); // Auto increment ID
            $table->integer('order_id')->nullable(); // ID từ hệ thống khác
            $table->string('tracking_number');
            $table->string('id_warehouse')->nullable();
            $table->string('id_dieu_phoi')->nullable();
            $table->string('dieu_phoi')->nullable();
            $table->string('sales')->nullable();
            $table->string('id_sales')->nullable();
            $table->string('customer_name');
            $table->string('customer_phone');
            $table->text('delivery_address');
            $table->string('total_price')->nullable();
            $table->string('status');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
