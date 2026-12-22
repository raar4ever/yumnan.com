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
        // 1. Employees (الموارد البشرية وفريق العمل)
        Schema::create('employees', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('employee_code', 50)->index();
            $table->string('full_name', 255);
            $table->string('national_id', 20)->index();
            $table->string('phone', 25)->nullable();
            $table->string('email', 255)->nullable();
            $table->string('job_title', 100);
            $table->string('department', 100);
            $table->decimal('basic_salary', 10, 2);
            $table->decimal('housing_allowance', 10, 2)->default(0.00);
            $table->decimal('transport_allowance', 10, 2)->default(0.00);
            $table->string('gosi_number', 50)->nullable();
            $table->string('iban', 50);
            $table->date('hire_date');
            $table->enum('status', ['active', 'on_leave', 'terminated'])->default('active');
            $table->timestamps();

            $table->unique(['tenant_id', 'employee_code']);
        });

        // 2. Employee Attendance (الحضور والدوام الذكي)
        Schema::create('employee_attendance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('employee_id')->constrained('employees')->onDelete('cascade');
            $table->date('attendance_date');
            $table->time('check_in')->nullable();
            $table->time('check_out')->nullable();
            $table->decimal('geo_lat', 10, 8)->nullable();
            $table->decimal('geo_lng', 11, 8)->nullable();
            $table->enum('status', ['present', 'absent', 'late', 'excused'])->default('present');
            $table->timestamps();
        });

        // 3. Inventory Items (دليل الأصناف والمستودعات والتبرعات العينية)
        Schema::create('inventory_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('item_code', 50)->index();
            $table->string('item_name', 255);
            $table->string('unit_of_measure', 50)->default('unit');
            $table->integer('current_stock')->default(0);
            $table->integer('reorder_level')->default(5);
            $table->decimal('estimated_unit_value', 10, 2)->default(0.00);
            $table->timestamps();

            $table->unique(['tenant_id', 'item_code']);
        });

        // 4. Inventory Transactions (حركات المخزون العينية)
        Schema::create('inventory_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->foreignId('item_id')->constrained('inventory_items')->onDelete('cascade');
            $table->enum('transaction_type', ['in_donation', 'in_purchase', 'out_aid', 'out_damage', 'adjustment']);
            $table->integer('quantity');
            $table->unsignedBigInteger('related_voucher_id')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // 5. Correspondence Records (الاتصالات الإدارية - الصادر والوارد)
        Schema::create('correspondence_records', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->string('tracking_number', 50)->index();
            $table->enum('type', ['incoming', 'outgoing']);
            $table->string('subject', 255);
            $table->string('source_or_destination', 255);
            $table->enum('security_level', ['normal', 'confidential', 'top_secret'])->default('normal');
            $table->string('attachment_url', 500)->nullable();
            $table->enum('status', ['registered', 'referred', 'replied', 'archived'])->default('registered');
            $table->timestamps();

            $table->unique(['tenant_id', 'tracking_number']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('correspondence_records');
        Schema::dropIfExists('inventory_transactions');
        Schema::dropIfExists('inventory_items');
        Schema::dropIfExists('employee_attendance');
        Schema::dropIfExists('employees');
    }
};
