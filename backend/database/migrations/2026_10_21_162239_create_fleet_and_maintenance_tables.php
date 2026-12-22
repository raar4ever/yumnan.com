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
        // 1. Vehicles & Fleet Directory (أسطول المركبات)
        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->string('plate_number', 20);
            $table->string('vehicle_type', 50)->default('sedan'); // sedan, van, bus, truck, suv
            $table->string('make_model', 100); // e.g. تويوتا هايلوكس، هيونداي H1
            $table->integer('year')->default(2023);
            $table->string('vin_number', 50)->nullable();
            $table->foreignId('assigned_driver_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->string('driver_name', 100)->nullable();
            $table->integer('current_odometer')->default(0);
            $table->date('registration_expiry');
            $table->date('insurance_expiry');
            $table->date('inspection_expiry')->nullable();
            $table->enum('status', ['available', 'on_mission', 'maintenance', 'out_of_service'])->default('available');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'status']);
            $table->index(['tenant_id', 'plate_number']);
        });

        // 2. Vehicle Trips & Field Missions (الرحلات والمهمات الميدانية)
        Schema::create('vehicle_trips', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->string('driver_name', 100);
            $table->string('purpose', 255); // الغرض: توزيع سلال، زيارة باحث ميداني، نقل مستفيدين
            $table->string('destination', 255);
            $table->integer('odometer_start');
            $table->integer('odometer_end')->nullable();
            $table->integer('distance_km')->nullable();
            $table->dateTime('start_time');
            $table->dateTime('end_time')->nullable();
            $table->enum('status', ['in_progress', 'completed', 'cancelled'])->default('in_progress');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'status']);
        });

        // 3. Maintenance & Work Orders (أوامر وسجلات الصيانة الدورية والطارئة)
        Schema::create('vehicle_maintenances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained('vehicles')->cascadeOnDelete();
            $table->enum('maintenance_type', ['periodic', 'emergency', 'inspection', 'tires_oil'])->default('periodic');
            $table->text('description');
            $table->string('workshop_name', 150);
            $table->string('invoice_number', 100)->nullable();
            $table->decimal('cost', 10, 2)->default(0);
            $table->integer('odometer_at_maintenance')->nullable();
            $table->date('maintenance_date');
            $table->enum('status', ['scheduled', 'in_progress', 'completed'])->default('completed');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['tenant_id', 'maintenance_date']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('vehicle_maintenances');
        Schema::dropIfExists('vehicle_trips');
        Schema::dropIfExists('vehicles');
    }
};
