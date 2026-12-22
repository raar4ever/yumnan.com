<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Onboarding Leads (طلبات التفعيل من الصفحة الرئيسية)
        Schema::create('onboarding_leads', function (Blueprint $table) {
            $table->id();
            $table->string('org_type', 40)->default('association'); // association, waqf, foundation
            $table->string('organization_name', 255);
            $table->string('license_number', 100)->nullable();
            $table->string('contact_name', 150);
            $table->string('phone', 40);
            $table->string('email', 150);
            $table->string('status', 30)->default('new')->index(); // new, contacted, proposal_sent, converted, rejected
            $table->text('notes')->nullable();
            $table->foreignId('converted_tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->string('utm_source', 100)->nullable();
            $table->timestamps();
        });

        // 2. Subscription Plans (الباقات والخطط التسعيرية)
        Schema::create('subscription_plans', function (Blueprint $table) {
            $table->id();
            $table->string('name', 150);
            $table->string('code', 50)->unique();
            $table->text('description')->nullable();
            $table->decimal('price_sar', 12, 2)->default(0);
            $table->string('billing_cycle', 30)->default('annual'); // monthly, semi_annual, annual
            $table->unsignedSmallInteger('trial_days')->default(14);
            $table->unsignedInteger('max_users')->default(25);
            $table->json('features_json')->nullable();
            $table->boolean('is_active')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(1);
            $table->timestamps();
        });

        // 3. Subscription Invoices (الفواتير الضريبية والمدفوعات)
        Schema::create('subscription_invoices', function (Blueprint $table) {
            $table->id();
            $table->string('invoice_number', 60)->unique();
            $table->foreignId('tenant_id')->constrained('tenants')->cascadeOnDelete();
            $table->foreignId('plan_id')->nullable()->constrained('subscription_plans')->nullOnDelete();
            $table->decimal('subtotal_sar', 12, 2)->default(0);
            $table->decimal('discount_sar', 12, 2)->default(0);
            $table->decimal('vat_sar', 12, 2)->default(0);
            $table->decimal('total_sar', 12, 2)->default(0);
            $table->string('coupon_code', 50)->nullable();
            $table->string('payment_method', 40)->default('bank_transfer');
            $table->string('status', 30)->default('paid')->index(); // paid, pending, overdue, refunded
            $table->timestamp('issued_at')->useCurrent();
            $table->timestamp('paid_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
        });

        // 4. Marketing Coupons (أكواد الخصم والحملات)
        Schema::create('marketing_coupons', function (Blueprint $table) {
            $table->id();
            $table->string('code', 50)->unique();
            $table->string('title', 150);
            $table->string('discount_type', 20)->default('percentage'); // percentage, fixed
            $table->decimal('discount_value', 10, 2)->default(10);
            $table->unsignedInteger('max_uses')->default(100);
            $table->unsignedInteger('used_count')->default(0);
            $table->date('expires_at')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // 5. Platform Broadcasts (التعميمات والإشعارات الجماعية)
        Schema::create('platform_broadcasts', function (Blueprint $table) {
            $table->id();
            $table->string('title', 200);
            $table->text('message');
            $table->string('channel', 20)->default('in_app'); // in_app, email, both
            $table->string('target_audience', 30)->default('all'); // all, active, expiring_soon
            $table->string('severity', 20)->default('info'); // info, success, warning
            $table->unsignedInteger('recipients_count')->default(0);
            $table->foreignId('sent_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('sent_at')->useCurrent();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // 6. Support Tickets (تذاكر الدعم الفني)
        Schema::create('support_tickets', function (Blueprint $table) {
            $table->id();
            $table->string('ticket_number', 50)->unique();
            $table->foreignId('tenant_id')->nullable()->constrained('tenants')->nullOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('subject', 200);
            $table->string('category', 40)->default('technical'); // technical, billing, governance, general
            $table->string('priority', 20)->default('medium'); // low, medium, high, urgent
            $table->string('status', 30)->default('open')->index(); // open, in_progress, resolved, closed
            $table->text('description');
            $table->text('admin_reply')->nullable();
            $table->timestamp('replied_at')->nullable();
            $table->timestamps();
        });

        // 7. Admin Audit Logs (سجل نشاط إدارة المنصة)
        Schema::create('admin_audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('admin_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('admin_name', 150);
            $table->string('action', 80)->index();
            $table->string('target_type', 80)->nullable();
            $table->unsignedBigInteger('target_id')->nullable();
            $table->string('summary', 500);
            $table->string('ip_address', 45)->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
        });

        // Seed 3 default Saudi Non-Profit SaaS Plans
        DB::table('subscription_plans')->insert([
            [
                'name' => 'باقة الجمعيات الشاملة (سنوي)',
                'code' => 'NGO-ANNUAL',
                'description' => 'جميع الوحدات الـ 14 كاملة للجمعيات الأهلية مع البوابة العامة المستقلة والدعم الفني.',
                'price_sar' => 9600.00,
                'billing_cycle' => 'annual',
                'trial_days' => 14,
                'max_users' => 50,
                'features_json' => json_encode(['14 وحدة تشغيلية كاملة', 'حوكمة NCNP ومجالس الإدارة', 'بوابة تبرع مستقلة', 'مسيرات سريع ومدد']),
                'is_active' => true,
                'sort_order' => 1,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'باقة الأوقاف والمؤسسات المانحة (سنوي)',
                'code' => 'WAQF-ANNUAL',
                'description' => 'مصممة للكيانات الوقفية والمؤسسات المانحة لإدارة الأصول، العقود، التحصيل، ومصارف الريع.',
                'price_sar' => 12000.00,
                'billing_cycle' => 'annual',
                'trial_days' => 14,
                'max_users' => 100,
                'features_json' => json_encode(['إدارة الأصول الوقفية والعقود', 'متابعة مصارف الريع الشرعية', 'قوائم مالية غير ربحية', 'دعم مخصص وتدريب']),
                'is_active' => true,
                'sort_order' => 2,
                'created_at' => now(),
                'updated_at' => now(),
            ],
            [
                'name' => 'الباقة الشهرية المرنة',
                'code' => 'NGO-MONTHLY',
                'description' => 'اشتراك شهري مرن بكامل المميزات بدون التزام سنوي.',
                'price_sar' => 950.00,
                'billing_cycle' => 'monthly',
                'trial_days' => 14,
                'max_users' => 25,
                'features_json' => json_encode(['جميع الوحدات التشغيلية', 'دعم فني عبر التذاكر', 'إلغاء أو ترقية في أي وقت']),
                'is_active' => true,
                'sort_order' => 3,
                'created_at' => now(),
                'updated_at' => now(),
            ],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('admin_audit_logs');
        Schema::dropIfExists('support_tickets');
        Schema::dropIfExists('platform_broadcasts');
        Schema::dropIfExists('marketing_coupons');
        Schema::dropIfExists('subscription_invoices');
        Schema::dropIfExists('subscription_plans');
        Schema::dropIfExists('onboarding_leads');
    }
};
