<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('saudi_cities')) {
            Schema::create('saudi_cities', function (Blueprint $table) {
                $table->id();
                $table->string('name_ar', 100)->unique();
                $table->string('name_en', 100);
                $table->string('region_ar', 100)->index();
                $table->unsignedSmallInteger('sort_order')->default(100);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        $cities = [
            // Major cities first
            ['الرياض', 'Riyadh', 'منطقة الرياض', 1],
            ['جدة', 'Jeddah', 'منطقة مكة المكرمة', 2],
            ['مكة المكرمة', 'Makkah', 'منطقة مكة المكرمة', 3],
            ['المدينة المنورة', 'Madinah', 'منطقة المدينة المنورة', 4],
            ['الدمام', 'Dammam', 'المنطقة الشرقية', 5],
            ['الخبر', 'Khobar', 'المنطقة الشرقية', 6],
            ['الظهران', 'Dhahran', 'المنطقة الشرقية', 7],
            ['الأحساء', 'Al-Ahsa', 'المنطقة الشرقية', 8],
            ['الطائف', 'Taif', 'منطقة مكة المكرمة', 9],
            ['بريدة', 'Buraidah', 'منطقة القصيم', 10],
            ['أبها', 'Abha', 'منطقة عسير', 11],
            ['خميس مشيط', 'Khamis Mushait', 'منطقة عسير', 12],
            ['تبوك', 'Tabuk', 'منطقة تبوك', 13],
            ['حائل', 'Hail', 'منطقة حائل', 14],
            ['جازان', 'Jazan', 'منطقة جازان', 15],
            ['نجران', 'Najran', 'منطقة نجران', 16],
            ['الباحة', 'Al-Baha', 'منطقة الباحة', 17],
            ['سكاكا', 'Sakaka', 'منطقة الجوف', 18],
            ['عرعر', 'Arar', 'منطقة الحدود الشمالية', 19],
            ['الجبيل', 'Jubail', 'المنطقة الشرقية', 20],
            ['ينبع', 'Yanbu', 'منطقة المدينة المنورة', 21],
            ['القطيف', 'Qatif', 'المنطقة الشرقية', 22],
            ['حفر الباطن', 'Hafr Al-Batin', 'المنطقة الشرقية', 23],
            ['الخرج', 'Al-Kharj', 'منطقة الرياض', 24],
            ['عنيزة', 'Unaizah', 'منطقة القصيم', 25],
            ['الرس', 'Ar Rass', 'منطقة القصيم', 26],
            ['البكيرية', 'Al-Bukayriyah', 'منطقة القصيم', 27],
            ['المذنب', 'Al-Mithnab', 'منطقة القصيم', 28],
            ['الزلفي', 'Al-Zulfi', 'منطقة الرياض', 29],
            ['المجمعة', 'Al-Majmaah', 'منطقة الرياض', 30],
            ['الدوادمي', 'Al-Dawadmi', 'منطقة الرياض', 31],
            ['وادي الدواسر', 'Wadi Al-Dawasir', 'منطقة الرياض', 32],
            ['الأفلاج', 'Al-Aflaj', 'منطقة الرياض', 33],
            ['شقراء', 'Shaqra', 'منطقة الرياض', 34],
            ['القنفذة', 'Al-Qunfudhah', 'منطقة مكة المكرمة', 35],
            ['الليث', 'Al-Lith', 'منطقة مكة المكرمة', 36],
            ['رابغ', 'Rabigh', 'منطقة مكة المكرمة', 37],
            ['العلا', 'AlUla', 'منطقة المدينة المنورة', 38],
            ['بدر', 'Badr', 'منطقة المدينة المنورة', 39],
            ['الخفجي', 'Khafji', 'المنطقة الشرقية', 40],
            ['بقيق', 'Abqaiq', 'المنطقة الشرقية', 41],
            ['رأس تنورة', 'Ras Tanura', 'المنطقة الشرقية', 42],
            ['النعيرية', 'Nairyah', 'المنطقة الشرقية', 43],
            ['بيشة', 'Bisha', 'منطقة عسير', 44],
            ['محايل عسير', 'Muhayil Asir', 'منطقة عسير', 45],
            ['النماص', 'Al-Namas', 'منطقة عسير', 46],
            ['صبيا', 'Sabya', 'منطقة جازان', 47],
            ['أبو عريش', 'Abu Arish', 'منطقة جازان', 48],
            ['صامطة', 'Samtah', 'منطقة جازان', 49],
            ['شرورة', 'Sharurah', 'منطقة نجران', 50],
            ['بلجرشي', 'Baljurashi', 'منطقة الباحة', 51],
            ['المخواة', 'Al-Makhwah', 'منطقة الباحة', 52],
            ['القريات', 'Al-Qurayyat', 'منطقة الجوف', 53],
            ['دومة الجندل', 'Dumat Al-Jandal', 'منطقة الجوف', 54],
            ['رفحاء', 'Rafha', 'منطقة الحدود الشمالية', 55],
            ['طريف', 'Turaif', 'منطقة الحدود الشمالية', 56],
            ['أملج', 'Umluj', 'منطقة تبوك', 57],
            ['الوجه', 'Al-Wajh', 'منطقة تبوك', 58],
            ['ضباء', 'Duba', 'منطقة تبوك', 59],
            ['حقل', 'Haql', 'منطقة تبوك', 60],
            ['تيماء', 'Tayma', 'منطقة تبوك', 61],
        ];

        $now = now();
        foreach ($cities as [$ar, $en, $region, $order]) {
            DB::table('saudi_cities')->updateOrInsert(
                ['name_ar' => $ar],
                [
                    'name_en' => $en,
                    'region_ar' => $region,
                    'sort_order' => $order,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]
            );
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('saudi_cities');
    }
};
