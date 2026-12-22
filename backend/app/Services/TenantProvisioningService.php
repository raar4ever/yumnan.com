<?php

namespace App\Services;

use App\Models\Tenant;
use App\Models\ChartOfAccount;
use App\Models\CostCenter;
use App\Models\ActivityLog;
use Illuminate\Support\Facades\DB;

class TenantProvisioningService
{
    /**
     * Provision the standard non-profit setup for a newly registered or existing tenant.
     */
    public static function provisionStandardOrganization(Tenant $tenant): void
    {
        DB::transaction(function () use ($tenant) {
            // Check if chart of accounts already exists for this tenant
            if (ChartOfAccount::where('tenant_id', $tenant->id)->exists()) {
                return;
            }

            // 1. Level 1: Core Financial Elements (معايير المحاسبة الموحدة للمنظمات غير الربحية)
            $assets = ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'account_code' => '1000',
                'account_name' => 'الأصول (Assets)',
                'account_type' => 'asset',
                'restriction_type' => 'unrestricted',
                'level' => 1,
                'is_active' => true,
            ]);

            $liabilities = ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'account_code' => '2000',
                'account_name' => 'الخصوم والالتزامات (Liabilities)',
                'account_type' => 'liability',
                'restriction_type' => 'unrestricted',
                'level' => 1,
                'is_active' => true,
            ]);

            $netAssets = ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'account_code' => '3000',
                'account_name' => 'صافي الأصول (Net Assets)',
                'account_type' => 'net_asset',
                'restriction_type' => 'unrestricted',
                'level' => 1,
                'is_active' => true,
            ]);

            $revenues = ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'account_code' => '4000',
                'account_name' => 'التبرعات والإيرادات (Revenues)',
                'account_type' => 'revenue',
                'restriction_type' => 'unrestricted',
                'level' => 1,
                'is_active' => true,
            ]);

            $expenses = ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'account_code' => '5000',
                'account_name' => 'المصروفات والبرامج (Expenses)',
                'account_type' => 'expense',
                'restriction_type' => 'unrestricted',
                'level' => 1,
                'is_active' => true,
            ]);

            // 2. Level 2 & 3: Standard Sub-Accounts
            // Assets -> Current Assets -> Cash & Banks
            $currentAssets = ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $assets->id,
                'account_code' => '1100',
                'account_name' => 'الأصول المتداولة والنقدية',
                'account_type' => 'asset',
                'restriction_type' => 'unrestricted',
                'level' => 2,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $currentAssets->id,
                'account_code' => '1101',
                'account_name' => 'صندوق النثرية والمقر الرئيسي',
                'account_type' => 'asset',
                'restriction_type' => 'unrestricted',
                'level' => 3,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $currentAssets->id,
                'account_code' => '1102',
                'account_name' => 'الحساب البنكي الرئيسي - مصرف الراجحي',
                'account_type' => 'asset',
                'restriction_type' => 'unrestricted',
                'level' => 3,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $currentAssets->id,
                'account_code' => '1103',
                'account_name' => 'حساب الزكاة البنكي المستقل (أموال مقيدة شرعاً)',
                'account_type' => 'asset',
                'restriction_type' => 'permanently_restricted',
                'level' => 3,
                'is_active' => true,
            ]);

            // Revenues: Zakat, General Donations, Endowments
            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $revenues->id,
                'account_code' => '4101',
                'account_name' => 'إيرادات التبرعات العامة والصدقات',
                'account_type' => 'revenue',
                'restriction_type' => 'unrestricted',
                'level' => 2,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $revenues->id,
                'account_code' => '4102',
                'account_name' => 'إيرادات أموال الزكاة الشرعية (مقيدة)',
                'account_type' => 'revenue',
                'restriction_type' => 'temporarily_restricted',
                'level' => 2,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $revenues->id,
                'account_code' => '4103',
                'account_name' => 'ريع الأوقاف والاستثمار الخيري',
                'account_type' => 'revenue',
                'restriction_type' => 'permanently_restricted',
                'level' => 2,
                'is_active' => true,
            ]);

            // Expenses: Aid Programs, General & Administrative, Fundraising
            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $expenses->id,
                'account_code' => '5101',
                'account_name' => 'مصروفات المساعدات النقدية للأسر',
                'account_type' => 'expense',
                'restriction_type' => 'unrestricted',
                'level' => 2,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $expenses->id,
                'account_code' => '5102',
                'account_name' => 'مصروفات المساعدات العينية والسلال الغذائية',
                'account_type' => 'expense',
                'restriction_type' => 'unrestricted',
                'level' => 2,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $expenses->id,
                'account_code' => '5201',
                'account_name' => 'الرواتب والأجور والبدلات (الموارد البشرية)',
                'account_type' => 'expense',
                'restriction_type' => 'unrestricted',
                'level' => 2,
                'is_active' => true,
            ]);

            ChartOfAccount::create([
                'tenant_id' => $tenant->id,
                'parent_id' => $expenses->id,
                'account_code' => '5202',
                'account_name' => 'مصاريف تشغيل وصيانة أسطول الحركة',
                'account_type' => 'expense',
                'restriction_type' => 'unrestricted',
                'level' => 2,
                'is_active' => true,
            ]);

            // 3. Default Standard Cost Centers (Zero initial budget — set by the organization itself)
            CostCenter::create([
                'tenant_id' => $tenant->id,
                'center_code' => 'CC-PRG-01',
                'center_name' => 'برامج الرعاية والمساعدات الاجتماعية',
                'category' => 'program',
                'allocated_budget' => 0.00,
                'is_active' => true,
            ]);

            CostCenter::create([
                'tenant_id' => $tenant->id,
                'center_code' => 'CC-ADM-01',
                'center_name' => 'المصاريف الإدارية والعمومية وتشغيل المقر',
                'category' => 'administrative',
                'allocated_budget' => 0.00,
                'is_active' => true,
            ]);

            CostCenter::create([
                'tenant_id' => $tenant->id,
                'center_code' => 'CC-FND-01',
                'center_name' => 'تنمية الموارد المالية والحملات التسويقية',
                'category' => 'department',
                'allocated_budget' => 0.00,
                'is_active' => true,
            ]);

            // 4. Initial Audit Log
            ActivityLog::record(
                $tenant->id,
                'governance',
                'create',
                'تهيئة وتفعيل الحسابات ومراكز التكلفة الافتراضية وفق معايير المحاسبة للقطاع غير الربحي (NCNP)',
                ['accounts_count' => 14, 'cost_centers_count' => 3]
            );
        });
    }
}
