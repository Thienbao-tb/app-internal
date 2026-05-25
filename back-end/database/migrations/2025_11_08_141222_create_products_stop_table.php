<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Products stop table
        Schema::create('products_stop', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('stop_id');
            $table->string('name');
            $table->integer('quantity');
            $table->string('unit');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('products_stop');
    }
};
