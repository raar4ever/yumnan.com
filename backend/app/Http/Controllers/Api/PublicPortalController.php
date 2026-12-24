<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AidRequest;
use App\Models\AwqafAsset;
use App\Models\Beneficiary;
use App\Models\Campaign;
use App\Models\CostCenter;
use App\Models\Donor;
use App\Models\NcnpComplianceTracker;
use App\Models\ReceiptVoucher;
use App\Models\Tenant;
use App\Models\TransparencyDisclosure;
use App\Services\AccountingPostingService;
use App\Services\PaymentGatewayService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PublicPortalController extends Controller
{
    /**
     * List Saudi cities from DB for dropdown selects across the entire platform.
     */
    public function cities(): JsonResponse
    {
        $cities = \Illuminate\Support\Facades\DB::table('saudi_cities')
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name_ar')
            ->get(['id', 'name_ar', 'name_en', 'region_ar']);

        return response()->json([
            'success' => true,
            'data' => $cities,
        ]);
    }

    /**
     * Get public profile and disclosures for an NGO.
     */
    public function getPublicProfile(string $slugOrId): JsonResponse
    {
        $tenant = Tenant::where('id', $slugOrId)
            ->orWhere('domain_subdomain', $slugOrId)
            ->first();

        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'NGO profile not found.',
            ], 404);
        }

        $disclosures = TransparencyDisclosure::where('tenant_id', $tenant->id)
            ->where('is_public', true)
            ->orderBy('year', 'desc')
            ->get();

        $campaigns = Campaign::with('costCenter:id,center_code,center_name')
            ->withCount(['vouchers as donations_count' => function ($q) {
                $q->where('status', 'confirmed')->where('voucher_number', 'not like', 'RV-WQF%');
            }])
            ->where('tenant_id', $tenant->id)
            ->where('is_published_on_portal', true)
            ->where('status', 'active')
            ->orderByDesc('id')
            ->get()
            ->map(function (Campaign $c) {
                return [
                    'id' => $c->id,
                    'code' => $c->code,
                    'name' => $c->title,
                    'name_en' => $c->title_en,
                    'description' => $c->description,
                    'description_en' => $c->description_en,
                    'cost_center_name' => $c->costCenter?->center_name,
                    'image_url' => $c->image_url ?? null,
                    'beneficiaries_count' => (int) ($c->target_beneficiaries ?? 0),
                    'donations_count' => (int) ($c->donations_count ?? 0),
                    'allocated_budget' => (float) $c->goal_amount,
                    'spent_amount' => (float) $c->raised_amount,
                    'raised_amount' => (float) $c->raised_amount,
                    'goal_amount' => (float) $c->goal_amount,
                    'target_remaining' => (float) $c->remaining_amount,
                    'completion_percentage' => (float) $c->completion_percentage,
                    'cost_center_id' => $c->cost_center_id,
                    'is_campaign' => true,
                    'start_date' => $c->start_date?->toDateString(),
                    'end_date' => $c->end_date?->toDateString(),
                ];
            });

        $projects = $campaigns->isNotEmpty()
            ? $campaigns
            : CostCenter::where('tenant_id', $tenant->id)
                ->where('allocated_budget', '>', 0)
                ->orderBy('id', 'asc')
                ->get()
                ->map(function ($cc) {
                    return [
                        'id' => $cc->id,
                        'code' => $cc->center_code,
                        'name' => $cc->center_name,
                        'allocated_budget' => (float) $cc->allocated_budget,
                        'spent_amount' => (float) ($cc->spent_amount ?? 0),
                        'target_remaining' => max(0, (float) $cc->allocated_budget - (float) ($cc->spent_amount ?? 0)),
                        'completion_percentage' => $cc->allocated_budget > 0
                            ? round((($cc->spent_amount ?? 0) / $cc->allocated_budget) * 100, 1)
                            : 0,
                        'is_campaign' => false,
                    ];
                });

        $awqaf = AwqafAsset::where('tenant_id', $tenant->id)
            ->orderBy('id', 'asc')
            ->get();

        $complianceCount = NcnpComplianceTracker::where('tenant_id', $tenant->id)->count();
        $totalAchievedScore = (float) NcnpComplianceTracker::where('tenant_id', $tenant->id)->sum('achieved_score');
        $nonPendingCount = NcnpComplianceTracker::where('tenant_id', $tenant->id)
            ->whereIn('status', ['fully_compliant', 'partially_compliant', 'non_compliant'])
            ->count();
        // Zero fake numbers: match internal Governance & Dashboard average achieved_score; null when unassessed
        $governanceScore = ($complianceCount > 0 && ($totalAchievedScore > 0 || $nonPendingCount > 0))
            ? round($totalAchievedScore / $complianceCount, 1)
            : null;

        // Real transparency figures matching DashboardController exactly (donations separated from Waqf rent)
        $aidDisbursedTotal = round(
            (float) \App\Models\PaymentVoucher::where('tenant_id', $tenant->id)->whereIn('status', ['approved', 'paid'])->sum('amount')
            + (float) \App\Models\AidDisbursement::where('tenant_id', $tenant->id)->where('status', 'disbursed')->sum('amount'),
            2
        );
        $donationsTotal = round((float) ReceiptVoucher::where('tenant_id', $tenant->id)->where('status', 'confirmed')->where('voucher_number', 'not like', 'RV-WQF%')->sum('amount'), 2);
        $campaignsDonationsTotal = round((float) ReceiptVoucher::where('tenant_id', $tenant->id)->where('status', 'confirmed')->where('voucher_number', 'not like', 'RV-WQF%')->whereNotNull('campaign_id')->sum('amount'), 2);
        $generalDonationsTotal = round(max(0, $donationsTotal - $campaignsDonationsTotal), 2);

        $earliestVoucherDate = ReceiptVoucher::where('tenant_id', $tenant->id)
            ->where('status', 'confirmed')
            ->min('voucher_date');
        $todayRiyadh = Carbon::now('Asia/Riyadh');
        $periodStart = $earliestVoucherDate
            ? Carbon::parse($earliestVoucherDate)->format('d/m/Y')
            : $todayRiyadh->copy()->startOfYear()->format('d/m/Y');
        $periodEnd = $todayRiyadh->format('d/m/Y');

        $transparency = [
            'donations_total' => $donationsTotal,
            'campaigns_donations_total' => $campaignsDonationsTotal,
            'general_donations_total' => $generalDonationsTotal,
            'donations_count' => ReceiptVoucher::where('tenant_id', $tenant->id)->where('status', 'confirmed')->where('voucher_number', 'not like', 'RV-WQF%')->count(),
            'waqf_rent_collected' => round((float) ReceiptVoucher::where('tenant_id', $tenant->id)->where('status', 'confirmed')->where('voucher_number', 'like', 'RV-WQF%')->sum('amount'), 2),
            'aid_disbursed_total' => $aidDisbursedTotal,
            'beneficiaries_count' => Beneficiary::where('tenant_id', $tenant->id)->where('status', 'active')->count(),
            'beneficiaries_served' => \App\Models\AidDisbursement::where('tenant_id', $tenant->id)->where('status', 'disbursed')->distinct('beneficiary_id')->count('beneficiary_id'),
            'period_start' => $periodStart,
            'period_end' => $periodEnd,
            'updated_at' => $periodEnd,
        ];

        $rawLogo = $tenant->portal_logo_url ?? $tenant->logo_url ?? null;
        $metaVersion = substr(md5(implode('|', [
            'v2-rtl',
            (string) $tenant->ngo_name,
            (string) ($tenant->portal_bio ?? ''),
            (string) ($rawLogo ?? ''),
            (string) ($tenant->license_number ?? ''),
            (string) ($tenant->updated_at ?? ''),
        ])), 0, 12);

        $logoUrl = $rawLogo
            ? url('/api/v1/public/tenants/' . $tenant->id . '/logo?v=' . $metaVersion)
            : null;

        return response()->json([
            'success' => true,
            'data' => [
                'tenant' => [
                    'id' => $tenant->id,
                    'ngo_name' => $tenant->ngo_name,
                    'ngo_name_en' => $tenant->ngo_name_en,
                    'license_number' => $tenant->license_number,
                    'domain_subdomain' => $tenant->domain_subdomain,
                    'tax_number' => $tenant->tax_number,
                    'national_address' => $tenant->national_address,
                    'portal_bio' => $tenant->portal_bio,
                    'portal_logo_url' => $logoUrl,
                    'logo_url' => $logoUrl,
                    'meta_version' => $metaVersion,
                    'is_demo' => (bool) $tenant->is_demo,
                    'governance_score' => $governanceScore,
                    'governance_evaluated_count' => $complianceCount,
                    'is_test_mode' => (bool) ($tenant->is_demo || filter_var(env('PAYMENT_TEST_MODE', true), FILTER_VALIDATE_BOOLEAN)),
                ],
                'disbursements_note' => null,
                'transparency' => $transparency,
                'disclosures' => $disclosures,
                'campaigns' => $campaigns,
                'projects' => $projects,
                'awqaf' => $awqaf,
            ],
        ]);
    }

    /**
     * Submit a direct public donation.
     */
    public function storeDonation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'donor_name' => 'required|string|max:255',
            'donor_phone' => 'required|string|max:25',
            'donor_email' => 'nullable|email|max:255',
            'amount' => 'required|numeric|min:10',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'campaign_id' => 'nullable|exists:campaigns,id',
            'payment_method' => 'required|in:mada,apple_pay,credit_card,bank_transfer',
            'donation_category' => 'nullable|in:zakat,sadaqah,waqf',
            'restriction_type' => 'nullable|in:unrestricted,temporarily_restricted,permanently_restricted',
            'notes' => 'nullable|string|max:500',
            'is_gift' => 'nullable|boolean',
            'recipient_name' => 'nullable|string|max:255',
            'recipient_phone' => 'nullable|string|max:25',
            'occasion' => 'nullable|string|max:100',
            'gift_message' => 'nullable|string|max:500',
            'gift_card_theme' => 'nullable|string|in:emerald,gold,blue,royal_blue,ruby',
            'cart_token' => 'nullable|string|max:100',
            'payment_id' => 'nullable|string|max:120',
        ]);

        $paymentGateway = app(PaymentGatewayService::class);
        $paymentResult = $paymentGateway->processDonationPayment($validated);

        if (!$paymentResult['verified']) {
            return response()->json([
                'success' => false,
                'error_code' => 'PAYMENT_VERIFICATION_FAILED',
                'message' => $paymentResult['message'],
                'payment' => $paymentResult,
            ], 422);
        }

        $voucherNumber = AccountingPostingService::nextVoucherNumber((int) $validated['tenant_id'], 'RV');
        $donationCategory = $validated['donation_category'] ?? 'sadaqah';
        $categoryRestriction = match ($donationCategory) {
            'zakat' => 'temporarily_restricted',
            'waqf' => 'permanently_restricted',
            default => 'unrestricted',
        };

        $isGift = !empty($validated['is_gift']);
        $giftNote = $isGift ? ' [بطاقة إهداء خيري: ' . ($validated['recipient_name'] ?? '') . ' بمناسبة ' . ($validated['occasion'] ?? '') . ']' : '';
        $dbPaymentMethod = in_array($validated['payment_method'], ['mada', 'apple_pay'], true)
            ? 'online'
            : $validated['payment_method'];
        $txRefNote = ' [Method: ' . $validated['payment_method'] . ' | Ref: ' . $paymentResult['transaction_reference'] . ' | ' . $paymentResult['provider'] . ']';

        $campaign = !empty($validated['campaign_id'])
            ? Campaign::where('tenant_id', $validated['tenant_id'])->find($validated['campaign_id'])
            : null;
        $costCenterId = $validated['cost_center_id'] ?? $campaign?->cost_center_id;

        $voucher = ReceiptVoucher::create([
            'tenant_id' => $validated['tenant_id'],
            'voucher_number' => $voucherNumber,
            'voucher_date' => Carbon::now()->toDateString(),
            'amount' => $validated['amount'],
            'donor_name' => $validated['donor_name'],
            'donor_phone' => $validated['donor_phone'],
            'payment_method' => $dbPaymentMethod,
            'transfer_reference' => $paymentResult['transaction_reference'] ?? null,
            'cost_center_id' => $costCenterId,
            'campaign_id' => $campaign?->id,
            'donation_category' => $donationCategory,
            'restriction_type' => $campaign?->restriction_type ?? ($validated['restriction_type'] ?? $categoryRestriction),
            'notes' => ($validated['notes'] ?? 'تبرع عبر البوابة العامة') . $giftNote . $txRefNote,
            'status' => 'confirmed',
        ]);

        if ($campaign) {
            $campaign->raised_amount = round((float) $campaign->raised_amount + (float) $validated['amount'], 2);
            $campaign->save();
        }

        // Auto-post balanced double-entry Journal Entry
        AccountingPostingService::postDonationReceipt($voucher, null);

        // Find project name if cost center provided
        $projectName = 'تبرع عام لصالح برامج الجمعية';
        if (!empty($validated['cost_center_id'])) {
            $costCenter = CostCenter::find($validated['cost_center_id']);
            if ($costCenter) {
                $projectName = $costCenter->center_name;
            }
        }

        // Record or recover donation cart
        $cart = null;
        if (!empty($validated['cart_token'])) {
            $cart = \App\Models\DonationCart::where('tenant_id', $validated['tenant_id'])
                ->where('cart_token', $validated['cart_token'])
                ->first();
        }

        if (!$cart) {
            $cart = new \App\Models\DonationCart();
            $cart->tenant_id = $validated['tenant_id'];
            $cart->cart_token = $validated['cart_token'] ?? Str::uuid()->toString();
        }

        $wasAbandoned = ($cart->status === 'abandoned');
        $cart->donor_name = $validated['donor_name'];
        $cart->donor_phone = $validated['donor_phone'];
        $cart->donor_email = $validated['donor_email'] ?? null;
        $cart->program_name = $projectName;
        $cart->amount = $validated['amount'];
        $cart->is_gift = $isGift;
        $cart->recipient_name = $validated['recipient_name'] ?? null;
        $cart->recipient_phone = $validated['recipient_phone'] ?? null;
        $cart->occasion = $validated['occasion'] ?? null;
        $cart->gift_message = $validated['gift_message'] ?? null;
        $cart->gift_card_theme = $validated['gift_card_theme'] ?? 'emerald';
        $cart->status = $wasAbandoned ? 'recovered' : 'completed';
        $cart->completed_at = Carbon::now();
        $cart->receipt_voucher_id = $voucher->id;
        $cart->save();

        // Update or create donor in CRM
        $donor = Donor::firstOrNew([
            'tenant_id' => $validated['tenant_id'],
            'phone' => $validated['donor_phone'],
        ]);

        if (!$donor->exists) {
            $donor->name = $validated['donor_name'];
            $donor->donor_type = 'individual';
            $donor->donor_tier = 'regular';
            $donor->total_contributions = 0;
        }

        $donor->total_contributions = ((float) $donor->total_contributions) + ((float) $validated['amount']);
        if ($donor->total_contributions >= 100000) {
            $donor->donor_tier = 'platinum';
        } elseif ($donor->total_contributions >= 50000) {
            $donor->donor_tier = 'gold';
        } else {
            $donor->donor_tier = 'regular';
        }

        $donor->save();

        return response()->json([
            'success' => true,
            'message' => 'Donation processed successfully and receipt voucher issued.',
            'data' => [
                'receipt_voucher' => $voucher,
                'donor' => $donor,
                'cart' => $cart,
                'payment' => $paymentResult,
            ],
        ], 201);
    }

    /**
     * Handle verified payment gateway webhooks (e.g. Moyasar / HyperPay).
     */
    public function handlePaymentWebhook(Request $request, PaymentGatewayService $gateway): JsonResponse
    {
        $signature = $request->header('X-Webhook-Signature');
        if (!$gateway->verifyWebhookSignature($signature, $request->getContent())) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid webhook signature.',
            ], 401);
        }

        return response()->json([
            'success' => true,
            'message' => 'Webhook acknowledged.',
        ]);
    }

    /**
     * Record initiated cart (for abandoned cart tracking)
     */
    public function trackCart(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'cart_token' => 'required|string|max:100',
            'donor_name' => 'required|string|max:255',
            'donor_phone' => 'required|string|max:25',
            'donor_email' => 'nullable|email|max:255',
            'program_name' => 'required|string|max:255',
            'amount' => 'required|numeric|min:10',
            'is_gift' => 'nullable|boolean',
            'recipient_name' => 'nullable|string|max:255',
            'recipient_phone' => 'nullable|string|max:25',
            'occasion' => 'nullable|string|max:100',
            'gift_message' => 'nullable|string|max:500',
            'gift_card_theme' => 'nullable|string|in:emerald,gold,blue,royal_blue,ruby',
        ]);

        $cart = \App\Models\DonationCart::firstOrNew([
            'tenant_id' => $validated['tenant_id'],
            'cart_token' => $validated['cart_token'],
        ]);

        if ($cart->status !== 'completed' && $cart->status !== 'recovered') {
            $cart->donor_name = $validated['donor_name'];
            $cart->donor_phone = $validated['donor_phone'];
            $cart->donor_email = $validated['donor_email'] ?? null;
            $cart->program_name = $validated['program_name'];
            $cart->amount = $validated['amount'];
            $cart->is_gift = !empty($validated['is_gift']);
            $cart->recipient_name = $validated['recipient_name'] ?? null;
            $cart->recipient_phone = $validated['recipient_phone'] ?? null;
            $cart->occasion = $validated['occasion'] ?? null;
            $cart->gift_message = $validated['gift_message'] ?? null;
            $cart->gift_card_theme = $validated['gift_card_theme'] ?? 'emerald';
            $cart->status = 'abandoned';
            $cart->abandoned_at = Carbon::now();
            $cart->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Cart state tracked.',
            'data' => $cart,
        ]);
    }

    /**
     * Submit remote assistance / aid request from citizens.
     */
    public function submitAidRequest(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'phone' => 'required|string|max:25',
            'marital_status' => 'nullable|in:married,single,widowed,divorced',
            'family_members_count' => 'nullable|integer|min:1',
            'monthly_income' => 'nullable|numeric|min:0',
            'monthly_expenses' => 'nullable|numeric|min:0',
            'social_status_category' => 'nullable|in:orphans,widows,special_needs,impoverished,chronic_illness',
            'assistance_type' => 'nullable|string|max:255',
            'requested_amount' => 'required|numeric|min:1',
            'notes' => 'nullable|string|max:1000',
        ], [
            'full_name.required' => 'يرجى إدخال الاسم الكامل.',
            'national_id.required' => 'يرجى إدخال رقم الهوية الوطنية أو الإقامة.',
            'phone.required' => 'يرجى إدخال رقم الجوال.',
            'requested_amount.required' => 'يرجى إدخال المبلغ المطلوب.',
            'requested_amount.min' => 'يجب أن يكون المبلغ المطلوب أكبر من صفر.',
        ]);

        $maritalStatus = $validated['marital_status'] ?? 'married';
        $familyCount = (int) ($validated['family_members_count'] ?? 1);
        $monthlyIncome = (float) ($validated['monthly_income'] ?? 0);
        $monthlyExpenses = (float) ($validated['monthly_expenses'] ?? 0);
        $socialCategory = $validated['social_status_category'] ?? 'impoverished';
        $assistanceTypeLabel = trim((string) ($validated['assistance_type'] ?? '')) !== ''
            ? trim((string) $validated['assistance_type'])
            : 'مساعدة مالية';

        // Poverty line threshold in KSA: baseline 4000 + 1000 per dependent
        $familyPovertyLine = 4000 + (max(0, $familyCount - 1) * 1000);
        $gap = max(0, $familyPovertyLine - $monthlyIncome);

        $beneficiary = Beneficiary::firstOrNew([
            'tenant_id' => $validated['tenant_id'],
            'national_id' => $validated['national_id'],
        ]);

        if (!$beneficiary->exists) {
            $bfSeq = Beneficiary::where('tenant_id', $validated['tenant_id'])->count() + 1;
            do {
                $fileNumber = 'BF-' . date('Y') . '-' . str_pad((string) $bfSeq, 4, '0', STR_PAD_LEFT);
                $bfSeq++;
            } while (Beneficiary::where('tenant_id', $validated['tenant_id'])->where('file_number', $fileNumber)->exists());
            $beneficiary->file_number = $fileNumber;
            $beneficiary->status = 'active';
        }

        $beneficiary->full_name = $validated['full_name'];
        $beneficiary->phone = $validated['phone'];
        $beneficiary->marital_status = $maritalStatus;
        $beneficiary->family_members_count = $familyCount;
        $beneficiary->monthly_income = $monthlyIncome;
        $beneficiary->monthly_expenses = $monthlyExpenses;
        $beneficiary->poverty_line_gap = $gap;
        $beneficiary->social_status_category = $socialCategory;
        $beneficiary->save();

        $reqSeq = AidRequest::where('tenant_id', $validated['tenant_id'])->count() + 1;
        do {
            $requestNumber = 'REQ-' . date('Y') . '-' . str_pad((string) $reqSeq, 4, '0', STR_PAD_LEFT);
            $reqSeq++;
        } while (AidRequest::where('tenant_id', $validated['tenant_id'])->where('request_number', $requestNumber)->exists());

        // Map free-text assistance_type to valid aid_type enum
        $rawType = mb_strtolower($assistanceTypeLabel);
        $aidType = 'financial_cash';
        if (str_contains($rawType, 'إيجار') || str_contains($rawType, 'سكن') || str_contains($rawType, 'rent')) {
            $aidType = 'rent_relief';
        } elseif (str_contains($rawType, 'علاج') || str_contains($rawType, 'طب') || str_contains($rawType, 'medic')) {
            $aidType = 'medical_support';
        } elseif (str_contains($rawType, 'تعليم') || str_contains($rawType, 'دراس') || str_contains($rawType, 'edu')) {
            $aidType = 'educational';
        } elseif (str_contains($rawType, 'سلة') || str_contains($rawType, 'غذاء') || str_contains($rawType, 'food')) {
            $aidType = 'food_basket';
        } elseif (str_contains($rawType, 'طارئ') || str_contains($rawType, 'عاجل') || str_contains($rawType, 'emerg')) {
            $aidType = 'emergency';
        }

        // Compute objective need score (0-100) from poverty gap and household deficit
        $deficit = max(0, $monthlyExpenses - $monthlyIncome);
        $gapRatio = $familyPovertyLine > 0 ? min(1, $gap / $familyPovertyLine) : 0;
        $needScore = (int) min(100, max(10, round(($gapRatio * 65) + min(25, ($deficit / 200)) + ($familyCount >= 5 ? 10 : 0))));

        $aidRequest = AidRequest::create([
            'tenant_id' => $validated['tenant_id'],
            'beneficiary_id' => $beneficiary->id,
            'request_number' => $requestNumber,
            'aid_type' => $aidType,
            'requested_amount' => $validated['requested_amount'],
            'recommended_amount' => 0.00,
            'need_score' => $needScore,
            'installments_count' => 1,
            'disbursed_amount' => 0.00,
            'status' => 'committee_review',
            'research_report' => 'طلب وارد عبر البوابة العامة — نوع المساعدة: ' . $assistanceTypeLabel . (!empty($validated['notes']) ? ' | ملاحظات: ' . $validated['notes'] : ''),
        ]);

        try {
            \App\Models\ActivityLog::record(
                (int) $validated['tenant_id'],
                'beneficiaries',
                'create',
                "استلام طلب مساعدة عبر البوابة العامة ({$requestNumber}) للمستفيد {$beneficiary->full_name} بمبلغ {$validated['requested_amount']} ر.س",
                ['aid_request_id' => $aidRequest->id, 'request_number' => $requestNumber, 'beneficiary_id' => $beneficiary->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم استلام طلب المساعدة وإحالته إلى لجنة المساعدات بنجاح.',
            'data' => [
                'request_number' => $requestNumber,
                'file_number' => $beneficiary->file_number,
                'need_score' => $needScore,
                'status' => $aidRequest->status,
            ],
        ], 201);
    }

    /**
     * Public volunteer registration from the NGO's public portal.
     */
    public function registerVolunteer(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tenant_id' => 'required|exists:tenants,id',
            'opportunity_id' => 'nullable|exists:volunteer_opportunities,id',
            'full_name' => 'required|string|max:150',
            'national_id' => 'nullable|string|max:30',
            'phone' => 'required|string|max:40',
            'email' => 'nullable|email|max:150',
            'skills' => 'nullable|string|max:1000',
        ]);

        $id = \Illuminate\Support\Facades\DB::table('volunteer_registrations')->insertGetId([
            'tenant_id' => $validated['tenant_id'],
            'opportunity_id' => $validated['opportunity_id'] ?? null,
            'full_name' => $validated['full_name'],
            'national_id' => $validated['national_id'] ?? null,
            'phone' => $validated['phone'],
            'email' => $validated['email'] ?? null,
            'skills' => $validated['skills'] ?? null,
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم استلام طلب تسجيلك كمتطوع بنجاح، وسيتواصل معك فريق التطوع قريباً.',
            'data' => ['registration_id' => $id, 'status' => 'pending'],
        ], 201);
    }
}
