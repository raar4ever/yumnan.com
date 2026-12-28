<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('warehouses')) {
            Schema::create('warehouses', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('code', 50)->nullable();
                $table->string('name');
                $table->string('city', 120)->nullable();
                $table->string('location')->nullable();
                $table->unsignedBigInteger('manager_employee_id')->nullable();
                $table->enum('status', ['active', 'inactive'])->default('active');
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('reference_lists')) {
            Schema::create('reference_lists', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->nullable()->index();
                $table->string('list_type', 60)->index();
                $table->string('code', 80)->nullable();
                $table->string('name_ar');
                $table->string('name_en')->nullable();
                $table->string('parent_value', 120)->nullable()->index();
                $table->integer('sort_order')->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('products')) {
            Schema::create('products', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('code', 60);
                $table->string('barcode', 100)->nullable();
                $table->string('name');
                $table->unsignedBigInteger('category_id')->nullable();
                $table->unsignedBigInteger('default_unit_id')->nullable();
                $table->decimal('standard_value', 14, 2)->default(0);
                $table->boolean('track_expiry')->default(false);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('suppliers')) {
            Schema::create('suppliers', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('name');
                $table->enum('type', ['supplier', 'workshop', 'both'])->default('supplier');
                $table->string('phone', 30)->nullable();
                $table->string('email')->nullable();
                $table->string('city', 120)->nullable();
                $table->string('tax_number', 50)->nullable();
                $table->text('notes')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('waqf_tenants')) {
            Schema::create('waqf_tenants', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->string('name');
                $table->string('id_or_cr', 50)->nullable();
                $table->string('phone', 30)->nullable();
                $table->string('email')->nullable();
                $table->text('notes')->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasTable('waqf_units')) {
            Schema::create('waqf_units', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('tenant_id')->index();
                $table->unsignedBigInteger('awqaf_asset_id')->index();
                $table->string('unit_code', 50)->nullable();
                $table->string('unit_name');
                $table->string('unit_type', 60)->default('apartment');
                $table->decimal('annual_rent', 14, 2)->default(0);
                $table->enum('status', ['vacant', 'leased', 'maintenance'])->default('vacant');
                $table->timestamps();
            });
        }

        // Add normalized foreign-key / lookup columns cleanly to existing tables
        if (Schema::hasTable('inventory_items')) {
            Schema::table('inventory_items', function (Blueprint $table) {
                if (!Schema::hasColumn('inventory_items', 'warehouse_id')) $table->unsignedBigInteger('warehouse_id')->nullable()->index();
                if (!Schema::hasColumn('inventory_items', 'product_id')) $table->unsignedBigInteger('product_id')->nullable()->index();
                if (!Schema::hasColumn('inventory_items', 'category_id')) $table->unsignedBigInteger('category_id')->nullable();
                if (!Schema::hasColumn('inventory_items', 'unit_id')) $table->unsignedBigInteger('unit_id')->nullable();
                if (!Schema::hasColumn('inventory_items', 'supplier_id')) $table->unsignedBigInteger('supplier_id')->nullable();
            });
        }

        if (Schema::hasTable('inventory_transactions')) {
            Schema::table('inventory_transactions', function (Blueprint $table) {
                if (!Schema::hasColumn('inventory_transactions', 'source_warehouse_id')) $table->unsignedBigInteger('source_warehouse_id')->nullable();
                if (!Schema::hasColumn('inventory_transactions', 'destination_warehouse_id')) $table->unsignedBigInteger('destination_warehouse_id')->nullable();
                if (!Schema::hasColumn('inventory_transactions', 'supplier_id')) $table->unsignedBigInteger('supplier_id')->nullable();
                if (!Schema::hasColumn('inventory_transactions', 'beneficiary_id')) $table->unsignedBigInteger('beneficiary_id')->nullable();
            });
        }

        if (Schema::hasTable('beneficiary_entitlements')) {
            Schema::table('beneficiary_entitlements', function (Blueprint $table) {
                if (!Schema::hasColumn('beneficiary_entitlements', 'warehouse_id')) $table->unsignedBigInteger('warehouse_id')->nullable();
                if (!Schema::hasColumn('beneficiary_entitlements', 'basket_template_id')) $table->unsignedBigInteger('basket_template_id')->nullable();
            });
        }

        if (Schema::hasTable('vehicles')) {
            Schema::table('vehicles', function (Blueprint $table) {
                if (!Schema::hasColumn('vehicles', 'driver_employee_id')) $table->unsignedBigInteger('driver_employee_id')->nullable();
                if (!Schema::hasColumn('vehicles', 'brand')) $table->string('brand', 80)->nullable();
                if (!Schema::hasColumn('vehicles', 'vehicle_model')) $table->string('vehicle_model', 80)->nullable();
            });
        }

        if (Schema::hasTable('vehicle_trips')) {
            Schema::table('vehicle_trips', function (Blueprint $table) {
                if (!Schema::hasColumn('vehicle_trips', 'driver_employee_id')) $table->unsignedBigInteger('driver_employee_id')->nullable();
                if (!Schema::hasColumn('vehicle_trips', 'purpose_id')) $table->unsignedBigInteger('purpose_id')->nullable();
            });
        }

        if (Schema::hasTable('vehicle_maintenances')) {
            Schema::table('vehicle_maintenances', function (Blueprint $table) {
                if (!Schema::hasColumn('vehicle_maintenances', 'supplier_id')) $table->unsignedBigInteger('supplier_id')->nullable();
            });
        }

        if (Schema::hasTable('correspondence_records')) {
            Schema::table('correspondence_records', function (Blueprint $table) {
                if (!Schema::hasColumn('correspondence_records', 'assigned_employee_id')) $table->unsignedBigInteger('assigned_employee_id')->nullable();
                if (!Schema::hasColumn('correspondence_records', 'external_entity_id')) $table->unsignedBigInteger('external_entity_id')->nullable();
            });
        }

        if (Schema::hasTable('governance_compliance_deadlines')) {
            Schema::table('governance_compliance_deadlines', function (Blueprint $table) {
                if (!Schema::hasColumn('governance_compliance_deadlines', 'owner_user_id')) $table->unsignedBigInteger('owner_user_id')->nullable();
                if (!Schema::hasColumn('governance_compliance_deadlines', 'regulatory_body_id')) $table->unsignedBigInteger('regulatory_body_id')->nullable();
            });
        }

        if (Schema::hasTable('awqaf_assets')) {
            Schema::table('awqaf_assets', function (Blueprint $table) {
                if (!Schema::hasColumn('awqaf_assets', 'nazir_employee_id')) $table->unsignedBigInteger('nazir_employee_id')->nullable();
            });
        }

        if (Schema::hasTable('waqf_leases')) {
            Schema::table('waqf_leases', function (Blueprint $table) {
                if (!Schema::hasColumn('waqf_leases', 'waqf_tenant_id')) $table->unsignedBigInteger('waqf_tenant_id')->nullable();
                if (!Schema::hasColumn('waqf_leases', 'waqf_unit_id')) $table->unsignedBigInteger('waqf_unit_id')->nullable();
            });
        }

        if (Schema::hasTable('employees')) {
            Schema::table('employees', function (Blueprint $table) {
                if (!Schema::hasColumn('employees', 'job_title_id')) $table->unsignedBigInteger('job_title_id')->nullable();
                if (!Schema::hasColumn('employees', 'department_id')) $table->unsignedBigInteger('department_id')->nullable();
                if (!Schema::hasColumn('employees', 'bank_name')) $table->string('bank_name', 120)->nullable();
            });
        }

        if (Schema::hasTable('employee_custodies')) {
            Schema::table('employee_custodies', function (Blueprint $table) {
                if (!Schema::hasColumn('employee_custodies', 'fixed_asset_id')) $table->unsignedBigInteger('fixed_asset_id')->nullable();
            });
        }

        if (Schema::hasTable('beneficiaries')) {
            Schema::table('beneficiaries', function (Blueprint $table) {
                if (!Schema::hasColumn('beneficiaries', 'district_id')) $table->unsignedBigInteger('district_id')->nullable();
                if (!Schema::hasColumn('beneficiaries', 'health_status_id')) $table->unsignedBigInteger('health_status_id')->nullable();
            });
        }

        if (Schema::hasTable('donors')) {
            Schema::table('donors', function (Blueprint $table) {
                if (!Schema::hasColumn('donors', 'tags')) $table->json('tags')->nullable();
            });
        }

        if (Schema::hasTable('cost_centers')) {
            Schema::table('cost_centers', function (Blueprint $table) {
                if (!Schema::hasColumn('cost_centers', 'center_type')) $table->string('center_type', 60)->nullable();
            });
        }

        if (Schema::hasTable('volunteer_opportunities')) {
            Schema::table('volunteer_opportunities', function (Blueprint $table) {
                if (!Schema::hasColumn('volunteer_opportunities', 'location_id')) $table->unsignedBigInteger('location_id')->nullable();
                if (!Schema::hasColumn('volunteer_opportunities', 'partner_id')) $table->unsignedBigInteger('partner_id')->nullable();
            });
        }

        $this->seedGlobalReferenceLists();
        $this->migrateExistingInventoryToDefinitions();
    }

    private function seedGlobalReferenceLists(): void
    {
        if (DB::table('reference_lists')->whereNull('tenant_id')->count() > 0) {
            return;
        }

        $now = now();
        $rows = [];
        $add = function (string $type, array $items) use (&$rows, $now) {
            foreach ($items as $idx => $item) {
                $rows[] = [
                    'tenant_id' => null,
                    'list_type' => $type,
                    'code' => $item['code'] ?? null,
                    'name_ar' => $item['ar'],
                    'name_en' => $item['en'] ?? null,
                    'parent_value' => $item['parent'] ?? null,
                    'sort_order' => $idx + 1,
                    'is_active' => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ];
            }
        };

        $add('item_category', [
            ['code' => 'food', 'ar' => 'سلال ومواد غذائية', 'en' => 'Food & Baskets'],
            ['code' => 'clothing', 'ar' => 'ملابس وكسوة', 'en' => 'Clothing & Winter Aid'],
            ['code' => 'medical', 'ar' => 'مستلزمات طبية', 'en' => 'Medical Supplies'],
            ['code' => 'furniture', 'ar' => 'أثاث وأجهزة منزلية', 'en' => 'Furniture & Appliances'],
            ['code' => 'education', 'ar' => 'مستلزمات مدرسية', 'en' => 'School Supplies'],
            ['code' => 'hygiene', 'ar' => 'مواد عناية ونظافة', 'en' => 'Hygiene & Care'],
        ]);

        $add('item_unit', [
            ['code' => 'basket', 'ar' => 'سلة', 'en' => 'Basket'],
            ['code' => 'carton', 'ar' => 'كرتون', 'en' => 'Carton'],
            ['code' => 'piece', 'ar' => 'قطعة', 'en' => 'Piece'],
            ['code' => 'kg', 'ar' => 'كيلوجرام', 'en' => 'Kilogram'],
            ['code' => 'pack', 'ar' => 'عبوة', 'en' => 'Pack'],
            ['code' => 'voucher', 'ar' => 'قسيمة', 'en' => 'Voucher'],
        ]);

        $add('pickup_slot', [
            ['code' => 'morning', 'ar' => 'الفترة الصباحية (9:00 ص - 12:00 م)', 'en' => 'Morning (9:00 AM - 12:00 PM)'],
            ['code' => 'afternoon', 'ar' => 'فترة ما بعد الظهر (1:00 م - 4:00 م)', 'en' => 'Afternoon (1:00 PM - 4:00 PM)'],
            ['code' => 'evening', 'ar' => 'الفترة المسائية (4:30 م - 8:00 م)', 'en' => 'Evening (4:30 PM - 8:00 PM)'],
        ]);

        $add('basket_template', [
            ['code' => 'monthly_food', 'ar' => 'سلة غذائية شهرية متكاملة', 'en' => 'Monthly Food Basket'],
            ['code' => 'ramadan_food', 'ar' => 'سلة غذائية رمضانية', 'en' => 'Ramadan Food Basket'],
            ['code' => 'winter_kit', 'ar' => 'حقيبة كسوة الشتاء', 'en' => 'Winter Clothing Kit'],
            ['code' => 'school_bag', 'ar' => 'حقيبة مدرسية متكاملة', 'en' => 'Complete School Bag'],
            ['code' => 'cash_aid', 'ar' => 'مساعدة مالية مقطوعة', 'en' => 'Lump-sum Cash Aid'],
            ['code' => 'rent_aid', 'ar' => 'دعم سداد إيجار السكن', 'en' => 'Housing Rent Support'],
        ]);

        $add('saudi_bank', [
            ['code' => 'RJHI', 'ar' => 'مصرف الراجحي', 'en' => 'Al Rajhi Bank'],
            ['code' => 'NCBK', 'ar' => 'البنك الأهلي السعودي', 'en' => 'Saudi National Bank (SNB)'],
            ['code' => 'RIBL', 'ar' => 'بنك الرياض', 'en' => 'Riyad Bank'],
            ['code' => 'ALBI', 'ar' => 'بنك البلاد', 'en' => 'Bank Albilad'],
            ['code' => 'INMA', 'ar' => 'مصرف الإنماء', 'en' => 'Alinma Bank'],
            ['code' => 'SABB', 'ar' => 'البنك السعودي الأول (الأول)', 'en' => 'Saudi Awwal Bank (SAB)'],
            ['code' => 'BSFR', 'ar' => 'البنك السعودي الفرنسي', 'en' => 'Banque Saudi Fransi'],
            ['code' => 'ARNB', 'ar' => 'البنك العربي الوطني', 'en' => 'Arab National Bank (ANB)'],
            ['code' => 'BJAZ', 'ar' => 'بنك الجزيرة', 'en' => 'Bank AlJazira'],
            ['code' => 'SIBC', 'ar' => 'البنك السعودي للاستثمار', 'en' => 'Saudi Investment Bank (SAIB)'],
            ['code' => 'GULF', 'ar' => 'بنك الخليج الدولي (ميم)', 'en' => 'Gulf International Bank'],
            ['code' => 'STC', 'ar' => 'بنك STC', 'en' => 'STC Bank'],
        ]);

        $add('cost_center_type', [
            ['code' => 'program', 'ar' => 'برنامج خيري', 'en' => 'Charitable Program'],
            ['code' => 'project', 'ar' => 'مشروع موسمي', 'en' => 'Seasonal Project'],
            ['code' => 'admin', 'ar' => 'إداري وعمومي', 'en' => 'Administrative'],
            ['code' => 'waqf', 'ar' => 'وقف واستثمار', 'en' => 'Waqf & Endowment'],
            ['code' => 'fundraising', 'ar' => 'تنمية موارد', 'en' => 'Fundraising'],
        ]);

        $add('regulatory_body', [
            ['code' => 'ncnp', 'ar' => 'المركز الوطني لتنمية القطاع غير الربحي', 'en' => 'NCNP'],
            ['code' => 'hrsd', 'ar' => 'وزارة الموارد البشرية والتنمية الاجتماعية', 'en' => 'HRSD'],
            ['code' => 'zatca', 'ar' => 'هيئة الزكاة والضريبة والجمارك', 'en' => 'ZATCA'],
            ['code' => 'awqaf', 'ar' => 'الهيئة العامة للأوقاف', 'en' => 'General Authority for Awqaf'],
            ['code' => 'socpa', 'ar' => 'الهيئة السعودية للمراجعين والمحاسبين', 'en' => 'SOCPA'],
        ]);

        $add('external_entity', [
            ['code' => 'ncnp', 'ar' => 'المركز الوطني لتنمية القطاع غير الربحي', 'en' => 'NCNP'],
            ['code' => 'emirate', 'ar' => 'إمارة المنطقة', 'en' => 'Regional Governorate'],
            ['code' => 'municipality', 'ar' => 'أمانة المنطقة / البلدية', 'en' => 'Municipality'],
            ['code' => 'hrsd', 'ar' => 'وزارة الموارد البشرية والتنمية الاجتماعية', 'en' => 'HRSD'],
            ['code' => 'awqaf', 'ar' => 'الهيئة العامة للأوقاف', 'en' => 'General Authority for Awqaf'],
            ['code' => 'bank', 'ar' => 'البنك المتعامل معه', 'en' => 'Partner Bank'],
        ]);

        $add('job_title', [
            ['code' => 'ceo', 'ar' => 'المدير التنفيذي', 'en' => 'Executive Director'],
            ['code' => 'accountant', 'ar' => 'محاسب', 'en' => 'Accountant'],
            ['code' => 'auditor', 'ar' => 'مدقق داخلي', 'en' => 'Internal Auditor'],
            ['code' => 'researcher', 'ar' => 'باحث اجتماعي', 'en' => 'Social Researcher'],
            ['code' => 'distributor', 'ar' => 'مندوب توزيع ومستودع', 'en' => 'Distribution Officer'],
            ['code' => 'hr_officer', 'ar' => 'أخصائي موارد بشرية', 'en' => 'HR Specialist'],
            ['code' => 'driver', 'ar' => 'سائق', 'en' => 'Driver'],
            ['code' => 'admin_coord', 'ar' => 'منسق إداري', 'en' => 'Admin Coordinator'],
        ]);

        $add('department', [
            ['code' => 'executive', 'ar' => 'الإدارة التنفيذية', 'en' => 'Executive Management'],
            ['code' => 'finance', 'ar' => 'الشؤون المالية والمحاسبة', 'en' => 'Finance & Accounting'],
            ['code' => 'social', 'ar' => 'البرامج والخدمات الاجتماعية', 'en' => 'Social Programs'],
            ['code' => 'warehouses', 'ar' => 'المستودعات والتوزيع', 'en' => 'Warehouses & Distribution'],
            ['code' => 'resources', 'ar' => 'تنمية الموارد والأوقاف', 'en' => 'Resource Dev & Awqaf'],
            ['code' => 'hr', 'ar' => 'الموارد البشرية والشؤون الإدارية', 'en' => 'HR & Admin'],
            ['code' => 'volunteering', 'ar' => 'التطوع والشراكات', 'en' => 'Volunteering & Partnerships'],
        ]);

        $add('fixed_asset', [
            ['code' => 'laptop', 'ar' => 'جهاز حاسب محمول (لابتوب)', 'en' => 'Laptop Computer'],
            ['code' => 'phone', 'ar' => 'جهاز جوال عمل', 'en' => 'Work Mobile Phone'],
            ['code' => 'scanner', 'ar' => 'قارئ باركود ميداني', 'en' => 'Barcode Scanner'],
            ['code' => 'tablet', 'ar' => 'جهاز لوحي للبحث الميداني', 'en' => 'Field Tablet'],
            ['code' => 'vehicle_key', 'ar' => 'مفتاح مركبة الجمعية', 'en' => 'Vehicle Key'],
        ]);

        $add('custody_status', [
            ['code' => 'active', 'ar' => 'قيد العهدة (سليمة)', 'en' => 'Active (Good)'],
            ['code' => 'returned', 'ar' => 'مُستردة للمستودع', 'en' => 'Returned'],
            ['code' => 'maintenance', 'ar' => 'تحت الصيانة', 'en' => 'Under Maintenance'],
            ['code' => 'damaged', 'ar' => 'تالفة / مفقودة', 'en' => 'Damaged / Lost'],
        ]);

        $add('health_status', [
            ['code' => 'healthy', 'ar' => 'سليم — لا توجد أمراض مزمنة', 'en' => 'Healthy'],
            ['code' => 'chronic', 'ar' => 'مرض مزمن (سكري / ضغط / قلب)', 'en' => 'Chronic Illness'],
            ['code' => 'disability', 'ar' => 'إعاقة حركية أو حسية', 'en' => 'Disability'],
            ['code' => 'critical', 'ar' => 'حالة صحية حرجة تتطلب علاجاً مستمراً', 'en' => 'Critical Medical Condition'],
            ['code' => 'elderly_care', 'ar' => 'كبير سن يحتاج رعاية', 'en' => 'Elderly Care'],
        ]);

        $add('vehicle_brand', [
            ['code' => 'toyota', 'ar' => 'تويوتا', 'en' => 'Toyota'],
            ['code' => 'hyundai', 'ar' => 'هيونداي', 'en' => 'Hyundai'],
            ['code' => 'isuzu', 'ar' => 'إيسوزو', 'en' => 'Isuzu'],
            ['code' => 'ford', 'ar' => 'فورد', 'en' => 'Ford'],
            ['code' => 'nissan', 'ar' => 'نيسان', 'en' => 'Nissan'],
            ['code' => 'gmc', 'ar' => 'جي إم سي', 'en' => 'GMC'],
        ]);

        $add('vehicle_model', [
            ['code' => 'hilux', 'ar' => 'هايلوكس', 'en' => 'Hilux', 'parent' => 'تويوتا'],
            ['code' => 'hiace', 'ar' => 'هايس', 'en' => 'HiAce', 'parent' => 'تويوتا'],
            ['code' => 'camry', 'ar' => 'كامري', 'en' => 'Camry', 'parent' => 'تويوتا'],
            ['code' => 'staria', 'ar' => 'ستاريا', 'en' => 'Staria', 'parent' => 'هيونداي'],
            ['code' => 'h1', 'ar' => 'H1 فان', 'en' => 'H1 Van', 'parent' => 'هيونداي'],
            ['code' => 'dmax', 'ar' => 'دي ماكس', 'en' => 'D-Max', 'parent' => 'إيسوزو'],
            ['code' => 'npr', 'ar' => 'دينا NPR', 'en' => 'NPR Truck', 'parent' => 'إيسوزو'],
            ['code' => 'transit', 'ar' => 'ترانزيت', 'en' => 'Transit', 'parent' => 'فورد'],
            ['code' => 'urvan', 'ar' => 'أورفان', 'en' => 'Urvan', 'parent' => 'نيسان'],
            ['code' => 'savana', 'ar' => 'سافانا', 'en' => 'Savana', 'parent' => 'جي إم سي'],
        ]);

        $add('trip_purpose', [
            ['code' => 'aid_delivery', 'ar' => 'توزيع سلال ومساعدات عينية', 'en' => 'Aid & Basket Delivery'],
            ['code' => 'field_visit', 'ar' => 'زيارة بحث ميداني للأسر', 'en' => 'Field Social Visit'],
            ['code' => 'warehouse_transfer', 'ar' => 'نقل مخزون بين المستودعات', 'en' => 'Warehouse Transfer'],
            ['code' => 'official_errand', 'ar' => 'مراجعة جهة رسمية', 'en' => 'Official Errand'],
            ['code' => 'maintenance_trip', 'ar' => 'نقل للصيانة والفحص الدوري', 'en' => 'Maintenance & Inspection'],
        ]);

        $add('donor_tag', [
            ['code' => 'major', 'ar' => 'كبار الداعمين', 'en' => 'Major Donor'],
            ['code' => 'monthly', 'ar' => 'متبرع شهري منتظم', 'en' => 'Monthly Recurring'],
            ['code' => 'waqf_founder', 'ar' => 'مساهم أوقاف', 'en' => 'Waqf Contributor'],
            ['code' => 'corporate', 'ar' => 'شراكة مجتمعية / شركة', 'en' => 'Corporate Partner'],
            ['code' => 'zakat', 'ar' => 'داعم زكاة', 'en' => 'Zakat Donor'],
        ]);

        $add('volunteer_location', [
            ['code' => 'hq', 'ar' => 'مقر الجمعية الرئيسي', 'en' => 'Main Headquarters'],
            ['code' => 'warehouse', 'ar' => 'المستودع الخيري', 'en' => 'Charity Warehouse'],
            ['code' => 'field', 'ar' => 'توزيع ميداني بالأحياء', 'en' => 'Field Distribution'],
            ['code' => 'remote', 'ar' => 'تطوع عن بُعد', 'en' => 'Remote Volunteering'],
        ]);

        $add('volunteer_partner', [
            ['code' => 'nvp', 'ar' => 'المنصة الوطنية للعمل التطوعي', 'en' => 'National Volunteering Platform'],
            ['code' => 'university', 'ar' => 'جامعة / نادي طلابي', 'en' => 'University / Student Club'],
            ['code' => 'local_team', 'ar' => 'فريق تطوعي مجتمعي', 'en' => 'Community Volunteer Team'],
        ]);

        $add('district', [
            ['ar' => 'حي العليا', 'parent' => 'الرياض'],
            ['ar' => 'حي النرجس', 'parent' => 'الرياض'],
            ['ar' => 'حي الملز', 'parent' => 'الرياض'],
            ['ar' => 'حي السويدي', 'parent' => 'الرياض'],
            ['ar' => 'حي النسيم', 'parent' => 'الرياض'],
            ['ar' => 'حي الشفا', 'parent' => 'الرياض'],
            ['ar' => 'حي الروضة', 'parent' => 'جدة'],
            ['ar' => 'حي الحمراء', 'parent' => 'جدة'],
            ['ar' => 'حي الصفا', 'parent' => 'جدة'],
            ['ar' => 'حي الفيصلية', 'parent' => 'جدة'],
            ['ar' => 'حي الشاطئ', 'parent' => 'الدمام'],
            ['ar' => 'حي الفيصلية', 'parent' => 'الدمام'],
            ['ar' => 'حي العزيزية', 'parent' => 'مكة المكرمة'],
            ['ar' => 'حي الشوقية', 'parent' => 'مكة المكرمة'],
            ['ar' => 'حي قباء', 'parent' => 'المدينة المنورة'],
            ['ar' => 'حي العوالي', 'parent' => 'المدينة المنورة'],
            ['ar' => 'حي الحوية', 'parent' => 'الطائف'],
            ['ar' => 'حي شهار', 'parent' => 'الطائف'],
        ]);

        DB::table('reference_lists')->insert($rows);
    }

    private function migrateExistingInventoryToDefinitions(): void
    {
        if (!Schema::hasTable('inventory_items')) {
            return;
        }

        $items = DB::table('inventory_items')->get();
        if ($items->isEmpty()) {
            return;
        }

        $now = now();
        $defaultCategoryId = DB::table('reference_lists')->where('list_type', 'item_category')->value('id');
        $unitsByAr = DB::table('reference_lists')->where('list_type', 'item_unit')->pluck('id', 'name_ar');

        foreach ($items->groupBy('tenant_id') as $tenantId => $tenantItems) {
            // Ensure a default warehouse exists for this tenant
            $warehouseId = DB::table('warehouses')->where('tenant_id', $tenantId)->value('id');
            if (!$warehouseId) {
                $warehouseId = DB::table('warehouses')->insertGetId([
                    'tenant_id' => $tenantId,
                    'code' => 'WH-01',
                    'name' => 'المستودع الرئيسي',
                    'city' => 'الرياض',
                    'location' => 'المقر الرئيسي',
                    'status' => 'active',
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            }

            foreach ($tenantItems as $item) {
                $unitId = $unitsByAr[$item->unit_of_measure] ?? $unitsByAr->first();
                $productId = DB::table('products')
                    ->where('tenant_id', $tenantId)
                    ->where('code', $item->item_code)
                    ->value('id');

                if (!$productId) {
                    $productId = DB::table('products')->insertGetId([
                        'tenant_id' => $tenantId,
                        'code' => $item->item_code,
                        'name' => $item->item_name,
                        'category_id' => $defaultCategoryId,
                        'default_unit_id' => $unitId,
                        'standard_value' => (float) ($item->estimated_unit_value ?? 0),
                        'track_expiry' => !empty($item->expiry_date),
                        'is_active' => true,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }

                // Preserve current_stock, item_code, estimated_unit_value untouched — only link definitions
                DB::table('inventory_items')->where('id', $item->id)->update([
                    'warehouse_id' => $item->warehouse_id ?: $warehouseId,
                    'product_id' => $item->product_id ?: $productId,
                    'category_id' => $item->category_id ?: $defaultCategoryId,
                    'unit_id' => $item->unit_id ?: $unitId,
                ]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('waqf_units');
        Schema::dropIfExists('waqf_tenants');
        Schema::dropIfExists('suppliers');
        Schema::dropIfExists('products');
        Schema::dropIfExists('reference_lists');
        Schema::dropIfExists('warehouses');
    }
};
