<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up()
    {
        Schema::create('stock_outs', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->date('date_out');
            $table->foreignId('creator_id')->constrained('users');
            $table->foreignId('warehouse_id')->constrained('warehouses');
            $table->string('export_type')->nullable();
            $table->string('destination_name')->nullable();
            $table->integer('total_product_types')->default(0);
            $table->integer('total_quantity')->default(0);
            $table->tinyInteger('status')->default(0);
            $table->timestamps();
        });
    }


    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('stock_outs');
    }
};
