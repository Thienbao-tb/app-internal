<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

class CreateStockInProductsTable extends Migration
{
    public function up(): void
    {
        Schema::create('stock_in_products', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('stock_in_id');
            $table->string('stock_in_code')->nullable();

            // Thông tin sản phẩm
            $table->unsignedBigInteger('product_id')->nullable();
            $table->string('product_code')->nullable();
            $table->string('product_name')->nullable();
            $table->string('batch')->nullable();
            $table->decimal('quantity', 18, 2)->default(0);
            $table->string('unit')->nullable();
            $table->date('mfg_date')->nullable();
            $table->date('exp_date')->nullable();

            // 🧩 JSON chứa toàn bộ danh sách pallet
            $table->json('pallet_qrs')->nullable();

            $table->timestamps();

            $table->foreign('stock_in_id')
                ->references('id')
                ->on('stock_ins')
                ->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_in_products');
    }
}
