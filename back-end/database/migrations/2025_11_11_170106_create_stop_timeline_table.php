<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('stop_timeline', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->string('stop_code', 50);
            $table->smallInteger('status')->default(0);
            $table->string('desc', 255)->default('Chờ giao hàng');
            $table->dateTime('happened_at', 3);

            // Sửa dòng này
            $table->dateTime('created_at', 3)->default(DB::raw('CURRENT_TIMESTAMP(3)'));
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('stop_timeline');
    }
};
