<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('stock_out_products', function (Blueprint $table) {
            $table->id();

            /** 🔗 Liên kết với phiếu xuất kho (stock_outs) */
            $table->unsignedBigInteger('stock_out_id');
            $table->string('stock_out_code')->nullable();

            /** 🧾 Thông tin sản phẩm */
            $table->unsignedBigInteger('product_id')->nullable();
            $table->string('product_code')->nullable();
            $table->string('product_name')->nullable();
            $table->decimal('quantity', 18, 2)->default(0);
            $table->string('unit')->nullable();

            /** 🧱 Thông tin batch (lô sản phẩm) */
            $table->unsignedBigInteger('product_detail_id')->nullable();
            $table->string('batch')->nullable();
            $table->date('mfg_date')->nullable(); // ngày sản xuất
            $table->date('exp_date')->nullable(); // hạn sử dụng

            /** 📦 JSON chứa danh sách pallet (mỗi pallet gồm: id, name, quantity, qr_data, qr_image_url) */
            $table->json('pallet_qrs')->nullable();

            /** 🕓 Thời gian tạo / cập nhật */
            $table->timestamps();

            /** 🔒 Ràng buộc khóa ngoại */
            $table->foreign('stock_out_id')
                ->references('id')
                ->on('stock_outs')
                ->onDelete('cascade');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('stock_out_products');
    }
};
