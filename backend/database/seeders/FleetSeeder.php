<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Tenant;
use App\Models\Vehicle;
use App\Models\VehicleTrip;
use App\Models\VehicleMaintenance;

class FleetSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $tenant1 = Tenant::first();
        if (!$tenant1) {
            return;
        }

        // Avoid duplicate seeding
        if (Vehicle::where('tenant_id', $tenant1->id)->exists()) {
            return;
        }

        $v1 = Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'أ ب ح 1042',
            'vehicle_type' => 'bus',
            'make_model' => 'تويوتا هايس (Toyota HiAce Van)',
            'year' => 2023,
            'vin_number' => 'JTFSS22P4N8029141',
            'driver_name' => 'أبو فهد الشمري',
            'current_odometer' => 42150,
            'registration_expiry' => now()->addMonths(8)->toDateString(),
            'insurance_expiry' => now()->addDays(18)->toDateString(), // Expiring in 18 days
            'inspection_expiry' => now()->addMonths(5)->toDateString(),
            'status' => 'available',
            'notes' => 'مخصصة لنقل الأيتام والرحلات الميدانية والأنشطة التربوية',
        ]);

        $v2 = Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'ر س د 5820',
            'vehicle_type' => 'truck',
            'make_model' => 'تويوتا هايلوكس غمارتين (Toyota Hilux)',
            'year' => 2022,
            'vin_number' => 'MROFX22G5M0094182',
            'driver_name' => 'راشد القحطاني',
            'current_odometer' => 68450,
            'registration_expiry' => now()->addMonths(3)->toDateString(),
            'insurance_expiry' => now()->addMonths(7)->toDateString(),
            'inspection_expiry' => now()->addDays(22)->toDateString(), // Expiring in 22 days
            'status' => 'on_mission',
            'notes' => 'مخصصة لتوزيع السلال الغذائية ونقل التبرعات العينية من المستودعات',
        ]);

        $v3 = Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'ط ق م 9134',
            'vehicle_type' => 'van',
            'make_model' => 'هيونداي ستاريا (Hyundai Staria)',
            'year' => 2024,
            'vin_number' => 'KMHWC81HPRU019283',
            'driver_name' => 'ناصر الدوسري',
            'current_odometer' => 19500,
            'registration_expiry' => now()->addYears(2)->toDateString(),
            'insurance_expiry' => now()->addMonths(11)->toDateString(),
            'inspection_expiry' => now()->addYears(1)->toDateString(),
            'status' => 'available',
            'notes' => 'مخصصة لزيارات الباحثين الاجتماعيين الميدانية للأسر المستفيدة',
        ]);

        $v4 = Vehicle::create([
            'tenant_id' => $tenant1->id,
            'plate_number' => 'ن ك ع 4410',
            'vehicle_type' => 'sedan',
            'make_model' => 'تويوتا كامري (Toyota Camry LE)',
            'year' => 2021,
            'vin_number' => '4T1B11HK5MU018924',
            'driver_name' => 'سعد المنصور',
            'current_odometer' => 95200,
            'registration_expiry' => now()->addMonths(4)->toDateString(),
            'insurance_expiry' => now()->addMonths(6)->toDateString(),
            'inspection_expiry' => now()->addMonths(2)->toDateString(),
            'status' => 'maintenance',
            'notes' => 'سيارة الإدارة والاتصالات الحكومية والمراجعات الرسمية',
        ]);

        // Seed Trips
        VehicleTrip::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v2->id,
            'driver_name' => 'راشد القحطاني',
            'purpose' => 'توزيع دفعة السلال الغذائية لشهر أكتوبر لمستفيدي حي السويدي',
            'destination' => 'حي السويدي والشفاء - الرياض',
            'odometer_start' => 68300,
            'odometer_end' => null,
            'distance_km' => null,
            'start_time' => now()->subHours(2),
            'status' => 'in_progress',
            'notes' => 'تم شحن 50 كرتون سلة غذائية من المستودع المركزي',
        ]);

        VehicleTrip::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v1->id,
            'driver_name' => 'أبو فهد الشمري',
            'purpose' => 'نقل الأيتام لفعالية اليوم الوطني في مركز الملك فهد الثقافي',
            'destination' => 'مركز الملك فهد الثقافي',
            'odometer_start' => 42080,
            'odometer_end' => 42150,
            'distance_km' => 70,
            'start_time' => now()->subDays(2)->setHour(14),
            'end_time' => now()->subDays(2)->setHour(20),
            'status' => 'completed',
            'notes' => 'مهمة ناجحة واكتمال عودة جميع الأبناء بسلام',
        ]);

        // Seed Maintenance Records
        VehicleMaintenance::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v4->id,
            'maintenance_type' => 'periodic',
            'description' => 'صيانة دورية 90,000 كم (تغيير زيت المحرك وفلتر الزيت وفلتر المكيف وفحمات الفرامل)',
            'workshop_name' => 'مركز بترومين إكسبرس المعتمد',
            'invoice_number' => 'INV-PTR-2026-9912',
            'cost' => 850.00,
            'odometer_at_maintenance' => 95000,
            'maintenance_date' => now()->subDays(1)->toDateString(),
            'status' => 'in_progress',
            'notes' => 'بانتظار استلام السيارة غداً صباحاً',
        ]);

        VehicleMaintenance::create([
            'tenant_id' => $tenant1->id,
            'vehicle_id' => $v2->id,
            'maintenance_type' => 'tires_oil',
            'description' => 'تغيير 4 إطارات ميشلان أصلية مع الترصيص وميزان أذرعة',
            'workshop_name' => 'شركة الجميح للإطارات والمحركات',
            'invoice_number' => 'INV-JOM-88341',
            'cost' => 2400.00,
            'odometer_at_maintenance' => 65000,
            'maintenance_date' => now()->subMonths(1)->toDateString(),
            'status' => 'completed',
            'notes' => 'ضمان الوكيل سنتين على الإطارات',
        ]);
    }
}
