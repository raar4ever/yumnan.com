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
        Schema::create('donation_carts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained()->cascadeOnDelete();
            $table->string('cart_token')->unique()->nullable();
            $table->string('donor_name');
            $table->string('donor_phone');
            $table->string('donor_email')->nullable();
            $table->string('program_name');
            $table->decimal('amount', 14, 2);
            $table->boolean('is_gift')->default(false);
            $table->string('recipient_name')->nullable();
            $table->string('recipient_phone')->nullable();
            $table->string('occasion')->nullable();
            $table->text('gift_message')->nullable();
            $table->string('gift_card_theme')->default('emerald');
            $table->enum('status', ['pending', 'completed', 'abandoned', 'recovered'])->default('abandoned');
            $table->timestamp('abandoned_at')->nullable();
            $table->timestamp('last_reminded_at')->nullable();
            $table->integer('reminder_count')->default(0);
            $table->timestamp('completed_at')->nullable();
            $table->foreignId('receipt_voucher_id')->nullable()->constrained('receipt_vouchers')->nullOnDelete();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('donation_carts');
    }
};

