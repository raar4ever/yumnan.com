<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminAuditLog;
use App\Models\MarketingCoupon;
use App\Models\OnboardingLead;
use App\Models\PlatformBroadcast;
use App\Models\PlatformPageView;
use App\Models\PlatformSetting;
use App\Models\SaasContract;
use App\Models\SaasPaymentReceipt;
use App\Models\SubscriptionInvoice;
use App\Models\SubscriptionPlan;
use App\Models\SupportTicket;
use App\Models\Tenant;
use App\Models\User;
use App\Services\TenantProvisioningService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class SaasAdminController extends Controller
{
    /**
     * Public: Capture onboarding lead from Landing Page activation form.
     */
    public function captureLead(Request $request): JsonResponse
    {
        // Silent Honeypot anti-spam trap (real users leave this hidden field empty)
        if ($request->filled('website')) {
            return response()->json([
                'success' => true,
                'message' => 'تم استلام طلب التفعيل بنجاح. سيتواصل معك فريق يمنان خلال يوم عمل واحد.',
            ], 201);
        }

        $validated = $request->validate([
            'org_type' => 'nullable|in:association,waqf,foundation',
            'organization_name' => 'required|string|max:255',
            'license_number' => 'nullable|string|max:100',
            'contact_name' => 'required|string|max:150',
            'phone' => 'required|string|max:40',
            'email' => 'required|email|max:150',
            'notes' => 'nullable|string|max:1000',
            'utm_source' => 'nullable|string|max:100',
        ]);

        $lead = OnboardingLead::create([
            'org_type' => $validated['org_type'] ?? 'association',
            'organization_name' => $validated['organization_name'],
            'license_number' => $validated['license_number'] ?? null,
            'contact_name' => $validated['contact_name'],
            'phone' => $validated['phone'],
            'email' => $validated['email'],
            'status' => 'new',
            'notes' => $validated['notes'] ?? null,
            'utm_source' => $validated['utm_source'] ?? null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم استلام طلب التفعيل بنجاح. سيتواصل معك فريق يمنان خلال يوم عمل واحد.',
            'data' => $lead,
        ], 201);
    }

    /**
     * 1. Executive SaaS Overview (4 Traceable Financial KPIs — Zero Fake Numbers, Excludes Demo Tenants)
     */
    public function executiveOverview(): JsonResponse
    {
        $allTenants = Tenant::all();
        $realTenants = $allTenants->where('is_demo', false);
        $demoTenantsCount = $allTenants->where('is_demo', true)->count();

        $totalTenants = $realTenants->count();
        $activeTenants = $realTenants->filter(fn ($t) => $t->isSubscriptionActive())->count();
        $suspendedTenants = $realTenants->where('subscription_status', 'suspended')->count();
        $expiringSoon = $realTenants->filter(fn ($t) => $t->isSubscriptionActive() && $t->days_remaining <= 30)->values();

        $realTenantIds = $realTenants->pluck('id');

        // 1) Active Contracts Value (real non-demo tenants only)
        $activeContracts = SaasContract::whereIn('tenant_id', $realTenantIds)
            ->whereIn('status', ['active', 'signed'])
            ->get();
        $activeContractsValue = round((float) $activeContracts->sum('total_amount_sar'), 2);

        // 2) Contracted MRR Equivalent from actual agreed amounts on active contracts (ZERO hardcoded 800 fallback!)
        $contractedMrr = round((float) $activeContracts->sum(function (SaasContract $c) {
            return $c->duration_months > 0 ? ($c->agreed_amount_sar / $c->duration_months) : 0;
        }), 2);
        $contractedArr = round($contractedMrr * 12, 2);

        // 3) Invoiced & Unpaid (Receivables) from real invoices
        $invoicedUnpaid = round((float) SubscriptionInvoice::whereIn('tenant_id', $realTenantIds)
            ->whereIn('status', ['pending', 'overdue'])
            ->sum('total_sar'), 2);

        // 4) Actually Collected via Payment Receipts (net of reversals)
        $receipts = SaasPaymentReceipt::whereIn('tenant_id', $realTenantIds)->get();
        $collectedReceiptsTotal = round((float) $receipts->sum(
            fn ($r) => $r->receipt_type === 'reversal' ? -$r->amount_sar : $r->amount_sar
        ), 2);

        $totalLeads = OnboardingLead::count();
        $newLeads = OnboardingLead::where('status', 'new')->count();
        $convertedLeads = OnboardingLead::where('status', 'converted')->count();
        $conversionRate = $totalLeads > 0 ? round(($convertedLeads / $totalLeads) * 100, 1) : 0;

        $openTickets = SupportTicket::whereIn('status', ['open', 'in_progress'])->count();
        $views30d = PlatformPageView::where('created_at', '>=', now()->subDays(30))->count();

        // 6-month growth series (real non-demo tenants + real leads + real receipts)
        $growthSeries = [];
        for ($i = 5; $i >= 0; $i--) {
            $monthStart = Carbon::now()->subMonths($i)->startOfMonth();
            $monthEnd = Carbon::now()->subMonths($i)->endOfMonth();
            $monthReceipts = SaasPaymentReceipt::whereIn('tenant_id', $realTenantIds)
                ->whereBetween('payment_date', [$monthStart->toDateString(), $monthEnd->toDateString()])
                ->get();
            $growthSeries[] = [
                'month' => $monthStart->format('Y-m'),
                'tenants' => Tenant::where('is_demo', false)->where('created_at', '<=', $monthEnd)->count(),
                'leads' => OnboardingLead::whereBetween('created_at', [$monthStart, $monthEnd])->count(),
                'revenue' => round((float) $monthReceipts->sum(fn ($r) => $r->receipt_type === 'reversal' ? -$r->amount_sar : $r->amount_sar), 2),
            ];
        }

        return response()->json([
            'success' => true,
            'data' => [
                'kpis' => [
                    'active_contracts_value_sar' => $activeContractsValue,
                    'active_contracts_count' => $activeContracts->count(),
                    'contracted_mrr_sar' => $contractedMrr,
                    'contracted_arr_sar' => $contractedArr,
                    'invoiced_unpaid_sar' => $invoicedUnpaid,
                    'collected_receipts_sar' => $collectedReceiptsTotal,
                    'total_tenants' => $totalTenants,
                    'active_tenants' => $activeTenants,
                    'suspended_tenants' => $suspendedTenants,
                    'demo_tenants_count' => $demoTenantsCount,
                    'total_leads' => $totalLeads,
                    'new_leads' => $newLeads,
                    'conversion_rate' => $conversionRate,
                    'open_tickets' => $openTickets,
                    'views_30d' => $views30d,
                ],
                'growth_series' => $growthSeries,
                'expiring_soon' => $expiringSoon->take(6)->map(fn ($t) => [
                    'id' => $t->id,
                    'ngo_name' => $t->ngo_name,
                    'license_number' => $t->license_number,
                    'days_remaining' => $t->days_remaining,
                    'subscription_end_at' => $t->subscription_end_at,
                ]),
                'recent_leads' => OnboardingLead::orderByDesc('created_at')->limit(5)->get(),
            ],
        ]);
    }

    /**
     * 2. Leads CRM (List, Update Status/Notes, 1-Click Convert to Active Tenant)
     */
    public function listLeads(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => OnboardingLead::orderByDesc('created_at')->get(),
        ]);
    }

    public function updateLead(Request $request, int $id): JsonResponse
    {
        $lead = OnboardingLead::findOrFail($id);
        $validated = $request->validate([
            'status' => 'nullable|in:new,contacted,proposal_sent,converted,rejected',
            'notes' => 'nullable|string|max:2000',
        ]);

        $lead->update($validated);
        AdminAuditLog::record('lead_updated', "تحديث حالة طلب التفعيل: {$lead->organization_name} ({$lead->status})", 'lead', $lead->id);

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث حالة الطلب بنجاح',
            'data' => $lead,
        ]);
    }

    public function convertLead(Request $request, int $id): JsonResponse
    {
        $lead = OnboardingLead::findOrFail($id);

        $validated = $request->validate([
            'domain_subdomain' => 'required|string|max:80|alpha_dash|unique:tenants,domain_subdomain',
            'admin_password' => 'required|string|min:6',
            'duration_months' => 'nullable|integer|min:1|max:36',
        ]);

        if (User::where('email', $lead->email)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'البريد الإلكتروني لهذا الطلب مستخدم بالفعل في حساب آخر.',
            ], 422);
        }

        $months = (int) ($validated['duration_months'] ?? 12);

        $result = DB::transaction(function () use ($lead, $validated, $months) {
            $tenant = Tenant::create([
                'ngo_name' => $lead->organization_name,
                'license_number' => $lead->license_number ?: ('NCNP-' . random_int(10000, 99999)),
                'domain_subdomain' => strtolower($validated['domain_subdomain']),
                'subscription_status' => 'active',
                'is_activated' => true,
                'subscription_start_at' => now(),
                'subscription_end_at' => now()->addMonths($months),
            ]);

            $user = User::create([
                'tenant_id' => $tenant->id,
                'name' => $lead->contact_name,
                'email' => $lead->email,
                'phone' => $lead->phone,
                'password' => Hash::make($validated['admin_password']),
                'user_type' => 'admin',
                'is_active' => true,
            ]);

            \App\Services\RolePermissionService::syncUserRole($user);

            TenantProvisioningService::provisionStandardOrganization($tenant);

            $lead->update([
                'status' => 'converted',
                'converted_tenant_id' => $tenant->id,
            ]);

            AdminAuditLog::record('lead_converted', "تحويل طلب التفعيل إلى جمعية مفعّلة: {$tenant->ngo_name}", 'tenant', $tenant->id);

            return ['tenant' => $tenant, 'user' => $user];
        });

        return response()->json([
            'success' => true,
            'message' => 'تم تحويل الطلب وتفعيل الجمعية وتهيئة دليل الحسابات بنجاح',
            'data' => $result,
        ], 201);
    }

    /**
     * 3. Billing: Plans, Invoices & Marketing Coupons
     */
    public function billingOverview(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'plans' => SubscriptionPlan::orderBy('sort_order')->get(),
                'invoices' => SubscriptionInvoice::with(['tenant:id,ngo_name,license_number,portal_logo_url,is_demo', 'plan:id,name'])
                    ->orderByDesc('issued_at')
                    ->limit(100)
                    ->get(),
                'coupons' => MarketingCoupon::orderByDesc('created_at')->get(),
                'tenants' => Tenant::orderBy('ngo_name')->get(['id', 'ngo_name', 'license_number']),
            ],
        ]);
    }

    public function storePlan(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:150',
            'code' => 'required|string|max:50|unique:subscription_plans,code',
            'description' => 'nullable|string|max:1000',
            'price_sar' => 'required|numeric|min:0',
            'billing_cycle' => 'required|in:monthly,semi_annual,annual',
            'trial_days' => 'nullable|integer|min:0|max:90',
            'max_users' => 'nullable|integer|min:1|max:10000',
            'is_active' => 'nullable|boolean',
        ]);

        $plan = SubscriptionPlan::create([
            'name' => $validated['name'],
            'code' => strtoupper($validated['code']),
            'description' => $validated['description'] ?? null,
            'price_sar' => $validated['price_sar'],
            'billing_cycle' => $validated['billing_cycle'],
            'trial_days' => $validated['trial_days'] ?? 14,
            'max_users' => $validated['max_users'] ?? 50,
            'is_active' => $validated['is_active'] ?? true,
            'sort_order' => SubscriptionPlan::count() + 1,
        ]);

        AdminAuditLog::record('plan_created', "إنشاء باقة اشتراك جديدة: {$plan->name}", 'plan', $plan->id);

        return response()->json(['success' => true, 'data' => $plan], 201);
    }

    public function updatePlan(Request $request, int $id): JsonResponse
    {
        $plan = SubscriptionPlan::findOrFail($id);
        $validated = $request->validate([
            'name' => 'nullable|string|max:150',
            'price_sar' => 'nullable|numeric|min:0',
            'billing_cycle' => 'nullable|in:monthly,semi_annual,annual',
            'trial_days' => 'nullable|integer|min:0|max:90',
            'max_users' => 'nullable|integer|min:1|max:10000',
            'is_active' => 'nullable|boolean',
            'description' => 'nullable|string|max:1000',
        ]);

        $plan->update($validated);
        AdminAuditLog::record('plan_updated', "تعديل باقة الاشتراك: {$plan->name}", 'plan', $plan->id);

        return response()->json(['success' => true, 'data' => $plan]);
    }

    public function storeInvoice(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'plan_id' => 'nullable|exists:subscription_plans,id',
            'subtotal_sar' => 'required|numeric|min:1',
            'coupon_code' => 'nullable|string|max:50',
            'payment_method' => 'required|in:bank_transfer,moyasar,mada,apple_pay,cash',
            'status' => 'required|in:paid,pending,overdue,refunded',
            'notes' => 'nullable|string|max:500',
        ]);

        $subtotal = (float) $validated['subtotal_sar'];
        $discount = 0.0;
        $couponCode = null;

        if (!empty($validated['coupon_code'])) {
            $coupon = MarketingCoupon::where('code', strtoupper($validated['coupon_code']))
                ->where('is_active', true)
                ->first();
            if ($coupon && $coupon->used_count < $coupon->max_uses) {
                $couponCode = $coupon->code;
                $discount = $coupon->discount_type === 'percentage'
                    ? round($subtotal * ($coupon->discount_value / 100), 2)
                    : min($subtotal, (float) $coupon->discount_value);
                $coupon->increment('used_count');
            }
        }

        $setting = PlatformSetting::current();
        $vatRate = (float) ($setting->vat_percentage ?? 15);
        $taxable = max(0, $subtotal - $discount);
        $vat = round($taxable * ($vatRate / 100), 2);
        $total = round($taxable + $vat, 2);

        $invoiceNumber = 'INV-' . date('Y') . '-' . str_pad((string) (SubscriptionInvoice::count() + 1), 4, '0', STR_PAD_LEFT);

        $invoice = SubscriptionInvoice::create([
            'invoice_number' => $invoiceNumber,
            'tenant_id' => $validated['tenant_id'],
            'plan_id' => $validated['plan_id'] ?? null,
            'subtotal_sar' => $subtotal,
            'discount_sar' => $discount,
            'vat_sar' => $vat,
            'total_sar' => $total,
            'coupon_code' => $couponCode,
            'payment_method' => $validated['payment_method'],
            'status' => $validated['status'],
            'issued_at' => now(),
            'paid_at' => $validated['status'] === 'paid' ? now() : null,
            'notes' => $validated['notes'] ?? null,
        ]);

        AdminAuditLog::record('invoice_created', "إصدار فاتورة اشتراك {$invoiceNumber} بمبلغ {$total} ر.س", 'invoice', $invoice->id);

        return response()->json(['success' => true, 'data' => $invoice->load(['tenant:id,ngo_name,license_number,portal_logo_url', 'plan:id,name'])], 201);
    }

    public function updateInvoiceStatus(Request $request, int $id): JsonResponse
    {
        $invoice = SubscriptionInvoice::findOrFail($id);
        $validated = $request->validate([
            'status' => 'required|in:paid,pending,overdue,refunded',
        ]);

        $invoice->status = $validated['status'];
        if ($validated['status'] === 'paid' && !$invoice->paid_at) {
            $invoice->paid_at = now();
        }
        $invoice->save();

        AdminAuditLog::record('invoice_updated', "تحديث حالة الفاتورة {$invoice->invoice_number} إلى {$invoice->status}", 'invoice', $invoice->id);

        return response()->json(['success' => true, 'data' => $invoice]);
    }

    public function storeCoupon(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => 'required|string|max:50|unique:marketing_coupons,code',
            'title' => 'required|string|max:150',
            'discount_type' => 'required|in:percentage,fixed',
            'discount_value' => 'required|numeric|min:1',
            'max_uses' => 'nullable|integer|min:1|max:100000',
            'expires_at' => 'nullable|date',
        ]);

        $coupon = MarketingCoupon::create([
            'code' => strtoupper(trim($validated['code'])),
            'title' => $validated['title'],
            'discount_type' => $validated['discount_type'],
            'discount_value' => $validated['discount_value'],
            'max_uses' => $validated['max_uses'] ?? 100,
            'expires_at' => $validated['expires_at'] ?? null,
            'is_active' => true,
        ]);

        AdminAuditLog::record('coupon_created', "إنشاء كود خصم تسويقي: {$coupon->code}", 'coupon', $coupon->id);

        return response()->json(['success' => true, 'data' => $coupon], 201);
    }

    public function toggleCoupon(int $id): JsonResponse
    {
        $coupon = MarketingCoupon::findOrFail($id);
        $coupon->is_active = !$coupon->is_active;
        $coupon->save();

        AdminAuditLog::record('coupon_toggled', "تغيير حالة كود الخصم {$coupon->code}", 'coupon', $coupon->id);

        return response()->json(['success' => true, 'data' => $coupon]);
    }

    public function deleteCoupon(int $id): JsonResponse
    {
        $coupon = MarketingCoupon::findOrFail($id);
        $code = $coupon->code;
        $coupon->delete();

        AdminAuditLog::record('coupon_deleted', "حذف كود الخصم: {$code}", 'coupon', $id);

        return response()->json(['success' => true, 'message' => 'تم حذف كود الخصم']);
    }

    /**
     * 4. Broadcasts & Announcements (In-App + Optional Email via SMTP)
     */
    public function listBroadcasts(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => PlatformBroadcast::orderByDesc('sent_at')->get(),
        ]);
    }

    public function storeBroadcast(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:200',
            'message' => 'required|string|max:4000',
            'channel' => 'required|in:in_app,email,both',
            'target_audience' => 'required|in:all,active,expiring_soon',
            'severity' => 'required|in:info,success,warning',
        ]);

        $tenants = Tenant::all();
        if ($validated['target_audience'] === 'active') {
            $tenants = $tenants->filter(fn ($t) => $t->isSubscriptionActive());
        } elseif ($validated['target_audience'] === 'expiring_soon') {
            $tenants = $tenants->filter(fn ($t) => $t->isSubscriptionActive() && $t->days_remaining <= 30);
        }

        $tenantIds = $tenants->pluck('id');
        $recipients = User::whereIn('tenant_id', $tenantIds)->where('user_type', 'admin')->where('is_active', true)->get();

        if (in_array($validated['channel'], ['email', 'both'], true) && $recipients->isNotEmpty()) {
            PlatformSetting::applyMailConfig();
            foreach ($recipients as $recipient) {
                try {
                    Mail::raw($validated['message'], function ($m) use ($recipient, $validated) {
                        $m->to($recipient->email, $recipient->name)
                            ->subject($validated['title'] . ' — منصة يمنان');
                    });
                } catch (\Throwable) {
                    // Continue delivering to other recipients
                }
            }
        }

        $broadcast = PlatformBroadcast::create([
            'title' => $validated['title'],
            'message' => $validated['message'],
            'channel' => $validated['channel'],
            'target_audience' => $validated['target_audience'],
            'severity' => $validated['severity'],
            'recipients_count' => $tenants->count(),
            'sent_by' => $request->user()?->id,
            'sent_at' => now(),
            'is_active' => true,
        ]);

        AdminAuditLog::record('broadcast_sent', "إرسال تعميم جماعي: {$broadcast->title} ({$broadcast->recipients_count} جمعية)", 'broadcast', $broadcast->id);

        return response()->json(['success' => true, 'data' => $broadcast], 201);
    }

    public function toggleBroadcast(int $id): JsonResponse
    {
        $broadcast = PlatformBroadcast::findOrFail($id);
        $broadcast->is_active = !$broadcast->is_active;
        $broadcast->save();

        return response()->json(['success' => true, 'data' => $broadcast]);
    }

    /**
     * 5. Support Tickets + Admin Audit Logs & System Health
     */
    public function listTickets(): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => SupportTicket::with(['tenant:id,ngo_name', 'user:id,name,email'])
                ->orderByDesc('created_at')
                ->get(),
        ]);
    }

    public function storeTicket(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => 'nullable|exists:tenants,id',
            'subject' => 'required|string|max:200',
            'category' => 'required|in:technical,billing,governance,general',
            'priority' => 'required|in:low,medium,high,urgent',
            'description' => 'required|string|max:4000',
        ]);

        $ticket = SupportTicket::create([
            'ticket_number' => 'TKT-' . date('Y') . '-' . str_pad((string) (SupportTicket::count() + 1), 4, '0', STR_PAD_LEFT),
            'tenant_id' => $validated['tenant_id'] ?? $request->user()?->tenant_id,
            'user_id' => $request->user()?->id,
            'subject' => $validated['subject'],
            'category' => $validated['category'],
            'priority' => $validated['priority'],
            'status' => 'open',
            'description' => $validated['description'],
        ]);

        return response()->json(['success' => true, 'data' => $ticket->load(['tenant:id,ngo_name', 'user:id,name,email'])], 201);
    }

    public function updateTicket(Request $request, int $id): JsonResponse
    {
        $ticket = SupportTicket::findOrFail($id);
        $validated = $request->validate([
            'status' => 'nullable|in:open,in_progress,resolved,closed',
            'admin_reply' => 'nullable|string|max:4000',
        ]);

        if (isset($validated['status'])) {
            $ticket->status = $validated['status'];
        }
        if (array_key_exists('admin_reply', $validated) && !empty($validated['admin_reply'])) {
            $ticket->admin_reply = $validated['admin_reply'];
            $ticket->replied_at = now();
        }
        $ticket->save();

        AdminAuditLog::record('ticket_updated', "الرد/تحديث التذكرة {$ticket->ticket_number} ({$ticket->status})", 'ticket', $ticket->id);

        return response()->json(['success' => true, 'data' => $ticket->load(['tenant:id,ngo_name', 'user:id,name,email'])]);
    }

    public function auditAndHealth(): JsonResponse
    {
        $setting = PlatformSetting::current();
        $diskFreeGb = round((@disk_free_space(base_path()) ?: 0) / (1024 ** 3), 1);
        $diskTotalGb = round((@disk_total_space(base_path()) ?: 1) / (1024 ** 3), 1);

        $pendingJobs = 0;
        $failedJobs = 0;
        try {
            $pendingJobs = DB::table('jobs')->count();
            $failedJobs = DB::table('failed_jobs')->count();
        } catch (\Throwable) {
        }

        $isLocalRelay = in_array($setting->mail_host, ['127.0.0.1', 'localhost'], true);
        $lastSmtpLog = AdminAuditLog::whereIn('action', ['smtp_test_succeeded', 'smtp_test_failed'])
            ->orderByDesc('created_at')
            ->first();

        return response()->json([
            'success' => true,
            'data' => [
                'logs' => AdminAuditLog::orderByDesc('created_at')->limit(60)->get(),
                'health' => [
                    'php_version' => PHP_VERSION,
                    'laravel_version' => app()->version(),
                    'environment' => app()->environment(),
                    'db_connected' => true,
                    'smtp_configured' => !empty($setting->mail_host) && ($setting->has_mail_password || $isLocalRelay),
                    'smtp_host' => $setting->mail_host,
                    'last_smtp_test' => $lastSmtpLog ? [
                        'status' => $lastSmtpLog->action === 'smtp_test_succeeded' ? 'success' : 'failed',
                        'summary' => $lastSmtpLog->summary,
                        'tested_at' => $lastSmtpLog->created_at?->toIso8601String(),
                    ] : null,
                    'gtm_id' => $setting->gtm_id ?: 'GTM-NWQ2BK6X',
                    'pending_jobs' => $pendingJobs,
                    'failed_jobs' => $failedJobs,
                    'disk_free_gb' => $diskFreeGb,
                    'disk_total_gb' => $diskTotalGb,
                ],
            ],
        ]);
    }
}
