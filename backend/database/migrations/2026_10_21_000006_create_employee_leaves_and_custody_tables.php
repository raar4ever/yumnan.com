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
        // 1. Employee Leave & Permission Requests (طلبات الإجازات والاستئذان)
        Schema::create('employee_leave_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('employee_id')->constrained('employees')->onDelete('cascade');
            $table->enum('leave_type', ['annual', 'emergency', 'sick', 'unpaid', 'permission'])->default('annual');
            $table->date('start_date');
            $table->date('end_date');
            $table->decimal('days_count', 5, 1)->default(1.0);
            $table->text('reason')->nullable();
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('rejection_reason', 255)->nullable();
            $table->timestamps();
        });

        // 2. Employee Custody & Equipment Records (العهد الإدارية والتقنية للموظفين)
        Schema::create('employee_custodies', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('employee_id')->constrained('employees')->onDelete('cascade');
            $table->string('custody_code', 50)->index();
            $table->enum('custody_type', ['laptop', 'vehicle', 'official_seal', 'mobile_device', 'office_key', 'financial_cash', 'other'])->default('laptop');
            $table->string('item_name', 255);
            $table->string('serial_number', 100)->nullable();
            $table->decimal('estimated_value', 10, 2)->default(0.00);
            $table->date('handed_over_at');
            $table->date('returned_at')->nullable();
            $table->string('condition_on_handover', 100)->default('ممتازة - بحالة المصنع');
            $table->string('condition_on_return', 100)->nullable();
            $table->enum('status', ['active', 'returned', 'damaged', 'lost'])->default('active');
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('employee_custodies');
        Schema::dropIfExists('employee_leave_requests');
    }
};
