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
        Schema::create('order_confirmation', function (Blueprint $table) {
            $table->id();
            $table->string('stop_code')->unique();
            $table->string('confirmation_image_path')->nullable();
            $table->string('confirmation_signature_path')->nullable();
            $table->enum('status', ['success', 'failed', 'retry'])->default('success');
            $table->text('failure_reason')->nullable(); // Lý do thất bại/giao lại
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamps();

            $table->index('stop_code');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('order_confirmation');
    }
};
