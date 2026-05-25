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
        Schema::create('users', function (Blueprint $table) {
            $table->id(); // id tự tăng
            $table->unsignedBigInteger('user_id')->unique(); // id từ JSON
            $table->string('username', 50)->unique();
            $table->string('email', 100)->unique();
            $table->string('password');
            $table->string('first_name', 50);
            $table->string('last_name', 50);
            $table->string('phone', 20)->nullable();
            $table->string('company', 100)->nullable();
            $table->enum('gender', ['male', 'female', 'other'])->nullable();
            $table->unsignedBigInteger('group_id')->nullable();
            $table->string('group_name', 50)->nullable();
            $table->unsignedBigInteger('warehouse_id')->nullable();
            $table->json('warehouse_ids')->nullable();
            $table->unsignedBigInteger('manager_id')->nullable();
            $table->json('customer_groups_ids')->nullable();
            $table->string('dieuphoi_truong', 100)->nullable();
            $table->timestamps(); // created_at và updated_at
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
