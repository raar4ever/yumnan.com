<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\AidDisbursement;
use App\Models\AidRequest;
use App\Models\Beneficiary;
use App\Services\AccountingPostingService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class BeneficiaryController extends Controller
{
    private function isDistributorContext(Request $request): bool
    {
        $user = $request->user();
        if (!$user) {
            return false;
        }
        $previewRole = strtolower(trim((string) $request->header('X-Preview-Role', '')));
        if (($user->isSuperAdmin() || $user->user_type === 'admin') && $previewRole !== '') {
            return $previewRole === 'distributor';
        }
        return $user->user_type === 'distributor';
    }

    private function sanitizeForDistributor(Beneficiary $b): array
    {
        $arr = $b->toArray();
        $arr['national_id'] = \App\Http\Controllers\Api\BeneficiaryPortalController::maskNationalId($b->national_id);
        $arr['email'] = null;
        $arr['birth_date'] = null;
        $arr['attachments_json'] = null;
        $arr['applicant_signature'] = null;
        $arr['iban'] = null;
        return $arr;
    }

    /**
     * List all beneficiaries with their family metrics.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $beneficiaries = Beneficiary::with('dependents')
            ->where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        $payload = $this->isDistributorContext($request)
            ? $beneficiaries->map(fn (Beneficiary $b) => $this->sanitizeForDistributor($b))->values()
            : $beneficiaries;

        return response()->json([
            'success' => true,
            'data' => $payload,
        ]);
    }

    /**
     * List all aid requests and approval workflows.
     */
    public function requests(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        // Backfill: approved requests approved before the disbursement module get a single-installment plan
        AidRequest::where('tenant_id', $tenantId)
            ->where('status', 'approved')
            ->where('recommended_amount', '>', 0)
            ->whereDoesntHave('disbursements')
            ->get()
            ->each(function (AidRequest $r) use ($tenantId) {
                AidDisbursement::create([
                    'tenant_id' => $tenantId,
                    'aid_request_id' => $r->id,
                    'beneficiary_id' => $r->beneficiary_id,
                    'installment_number' => 1,
                    'amount' => round((float) $r->recommended_amount, 2),
                    'due_date' => now()->toDateString(),
                    'status' => 'scheduled',
                ]);
            });

        $requests = AidRequest::with(['beneficiary', 'researcher', 'decisions', 'disbursements.journalEntry:id,entry_number', 'journalEntry:id,entry_number'])
            ->where('tenant_id', $tenantId)
            ->orderBy('id', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $requests,
        ]);
    }

    /**
     * Create a new beneficiary record.
     */
    public function store(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        if ($request->has('dependents') && is_string($request->input('dependents'))) {
            $decodedDeps = json_decode((string) $request->input('dependents'), true);
            if (is_array($decodedDeps)) {
                $request->merge(['dependents' => $decodedDeps]);
            }
        }

        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'birth_date' => 'nullable|date|before_or_equal:today',
            'nationality' => 'nullable|string|max:80',
            'is_social_security_registered' => 'nullable|boolean',
            'email' => 'required|email|max:180',
            'phone' => 'required|string|max:25',
            'secondary_phone' => 'nullable|string|max:25',
            'city' => 'nullable|string|max:100',
            'district' => 'nullable|string|max:120',
            'street' => 'nullable|string|max:160',
            'building_number' => 'nullable|string|max:40',
            'nearby_landmark' => 'nullable|string|max:200',
            'location_lat' => 'nullable|numeric|between:-90,90',
            'location_lng' => 'nullable|numeric|between:-180,180',
            'housing_type' => 'nullable|in:owned,rented,with_relatives,charity,other',
            'housing_other_details' => 'nullable|string|max:255',
            'marital_status' => 'required|in:married,single,widowed,divorced',
            'sons_count' => 'nullable|integer|min:0|max:25',
            'daughters_count' => 'nullable|integer|min:0|max:25',
            'family_members_count' => 'required|integer|min:1',
            'monthly_income' => 'required|numeric|min:0',
            'monthly_expenses' => 'nullable|numeric|min:0',
            'monthly_rent_amount' => 'nullable|numeric|min:0',
            'social_status_category' => 'required|in:orphans,widows,special_needs,impoverished,chronic_illness',
            'requested_aid_type' => 'nullable|in:food_basket,financial_cash,rent_relief,medical_support,educational,emergency,other',
            'requested_aid_other_details' => 'nullable|string|max:255',
            'declaration_accepted' => 'nullable|boolean',
            'applicant_name' => 'nullable|string|max:180',
            'applicant_signature' => 'nullable|string|max:500000',
            'doc_national_id' => 'nullable',
            'doc_national_id.*' => 'file|mimes:pdf,jpg,jpeg,png,webp|max:5120',
            'doc_lease_contract' => 'nullable',
            'doc_lease_contract.*' => 'file|mimes:pdf,jpg,jpeg,png,webp|max:5120',
            'doc_medical_report' => 'nullable',
            'doc_medical_report.*' => 'file|mimes:pdf,jpg,jpeg,png,webp|max:5120',
            'doc_other' => 'nullable',
            'doc_other.*' => 'file|mimes:pdf,jpg,jpeg,png,webp|max:5120',
            'dependents' => 'nullable|array|max:30',
            'dependents.*.full_name' => 'required_with:dependents|string|min:2|max:150',
            'dependents.*.relationship' => 'required_with:dependents|string|max:80',
            'dependents.*.national_id' => 'nullable|string|max:20',
        ]);

        // Normalize Arabic-Indic digits & validate National ID / Iqama against Nationality
        $normalizedId = strtr(trim($validated['national_id']), ['٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']);
        $validated['national_id'] = $normalizedId;
        $nationalityStr = trim((string) ($validated['nationality'] ?? 'المملكة العربية السعودية'));
        $isSaudi = $nationalityStr === '' || str_contains($nationalityStr, 'السعود') || str_contains($nationalityStr, 'سعود') || strtoupper($nationalityStr) === 'SA';

        if (!preg_match('/^\d{10}$/', $normalizedId)) {
            return response()->json([
                'success' => false,
                'message' => $isSaudi
                    ? 'رقم الهوية الوطنية يجب أن يتكون من 10 أرقام إنجليزية بالضبط.'
                    : 'رقم الإقامة يجب أن يتكون من 10 أرقام إنجليزية بالضبط.',
            ], 422);
        }
        if ($isSaudi && !str_starts_with($normalizedId, '1')) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الهوية الوطنية للمواطن السعودي يجب أن يبدأ بالرقم 1.',
            ], 422);
        }
        if (!$isSaudi && !str_starts_with($normalizedId, '2')) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الإقامة للمقيم غير السعودي يجب أن يبدأ بالرقم 2.',
            ], 422);
        }
        // Standard Saudi ID / Iqama Mod-10 checksum enforcement
        $checksumSum = 0;
        for ($ci = 0; $ci < 10; $ci++) {
            $d = (int) $normalizedId[$ci];
            if ($ci % 2 === 0) {
                $dbl = $d * 2;
                $checksumSum += ($dbl > 9) ? ($dbl - 9) : $dbl;
            } else {
                $checksumSum += $d;
            }
        }
        if ($checksumSum % 10 !== 0) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الهوية / الإقامة غير صحيح (فشل التحقق الرقمي القياسي). يرجى التأكد من الرقم قبل الحفظ.',
            ], 422);
        }

        $duplicate = Beneficiary::where('tenant_id', $tenantId)
            ->where('national_id', $normalizedId)
            ->first();
        if ($duplicate) {
            return response()->json([
                'success' => false,
                'message' => "رقم الهوية مسجل مسبقاً للمستفيد ({$duplicate->full_name} — ملف {$duplicate->file_number}).",
                'duplicate' => $duplicate,
            ], 422);
        }

        $dependentsInput = is_array($validated['dependents'] ?? null) ? $validated['dependents'] : [];
        $sonsCount = (int) ($validated['sons_count'] ?? 0);
        $daughtersCount = (int) ($validated['daughters_count'] ?? 0);
        $expectedDependents = $sonsCount + $daughtersCount + ($validated['marital_status'] === 'married' ? 1 : 0);

        if ($request->boolean('enforce_dependents_match') || $request->has('dependents')) {
            if ($expectedDependents > 0 && count($dependentsInput) < $expectedDependents) {
                return response()->json([
                    'success' => false,
                    'message' => "عدد صفوف أفراد الأسرة (" . count($dependentsInput) . ") لا يطابق العدد المدخل ({$expectedDependents}). يرجى إدخال جميع أفراد الأسرة.",
                ], 422);
            }
            foreach ($dependentsInput as $idx => $depRow) {
                if (trim((string) ($depRow['full_name'] ?? '')) === '') {
                    return response()->json([
                        'success' => false,
                        'message' => 'يرجى إدخال اسم فرد الأسرة رقم ' . ($idx + 1) . ' (الاسم إلزامي لكل فرد).',
                    ], 422);
                }
            }
        }

        $computedFamily = 1 + $expectedDependents;
        $familyCount = max((int) $validated['family_members_count'], $computedFamily);
        $monthlyRent = (float) ($validated['monthly_rent_amount'] ?? 0);
        $monthlyExpenses = (float) ($validated['monthly_expenses'] ?? $monthlyRent);
        $gap = max(0, $monthlyExpenses - (float) $validated['monthly_income']);

        $bfSeq = Beneficiary::where('tenant_id', $tenantId)->count() + 1;
        do {
            $fileNumber = 'BEN-' . date('Y') . '-' . str_pad((string) $bfSeq, 4, '0', STR_PAD_LEFT);
            $bfSeq++;
        } while (Beneficiary::where('tenant_id', $tenantId)->where('file_number', $fileNumber)->exists());

        $appSeq = Beneficiary::where('tenant_id', $tenantId)->whereNotNull('application_number')->count() + 1;
        do {
            $applicationNumber = 'APP-' . date('Y') . '-' . str_pad((string) $appSeq, 4, '0', STR_PAD_LEFT);
            $appSeq++;
        } while (Beneficiary::where('tenant_id', $tenantId)->where('application_number', $applicationNumber)->exists());

        do {
            $cardCode = 'YMN-CRD-' . strtoupper(Str::random(8));
        } while (Beneficiary::where('card_code', $cardCode)->exists());

        $now = now();
        $hijriDate = \App\Support\HijriDate::format($now);

        $lat = isset($validated['location_lat']) ? round((float) $validated['location_lat'], 7) : null;
        $lng = isset($validated['location_lng']) ? round((float) $validated['location_lng'], 7) : null;
        $locationMapUrl = ($lat !== null && $lng !== null) ? "https://www.google.com/maps?q={$lat},{$lng}" : null;
        $declarationAccepted = filter_var($validated['declaration_accepted'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $attachments = [];
        $docCategories = [
            'doc_national_id' => ['category' => 'national_id', 'label' => 'صورة الهوية الوطنية / الإقامة'],
            'doc_lease_contract' => ['category' => 'lease_contract', 'label' => 'عقد الإيجار'],
            'doc_medical_report' => ['category' => 'medical_report', 'label' => 'تقرير طبي'],
            'doc_other' => ['category' => 'other', 'label' => 'مستند إضافي'],
        ];
        $hostBase = rtrim($request->getSchemeAndHttpHost() ?: (string) config('app.url'), '/');
        foreach ($docCategories as $fieldKey => $meta) {
            if ($request->hasFile($fieldKey)) {
                $rawFiles = $request->file($fieldKey);
                $filesList = is_array($rawFiles) ? $rawFiles : [$rawFiles];
                foreach ($filesList as $idx => $uploaded) {
                    if (!$uploaded || !$uploaded->isValid()) {
                        continue;
                    }
                    $storedPath = $uploaded->store("tenants/{$tenantId}/beneficiaries/registration", 'public');
                    $suffix = count($filesList) > 1 ? ' (' . ($idx + 1) . ')' : '';
                    $attachments[] = [
                        'id' => (string) Str::uuid(),
                        'category' => $meta['category'],
                        'label' => $meta['label'] . $suffix,
                        'file_name' => $uploaded->getClientOriginalName(),
                        'url' => $hostBase . '/storage/' . $storedPath,
                        'uploaded_at' => $now->toIso8601String(),
                        'uploaded_by' => $request->user()?->name ?: trim($validated['full_name']),
                        'review_status' => 'approved',
                    ];
                }
            }
        }

        $beneficiary = DB::transaction(function () use (
            $validated, $tenantId, $fileNumber, $applicationNumber, $now, $hijriDate,
            $sonsCount, $daughtersCount, $familyCount, $monthlyExpenses, $monthlyRent,
            $lat, $lng, $locationMapUrl, $declarationAccepted, $cardCode, $gap,
            $attachments, $request, $hostBase
        ) {
            $beneficiary = Beneficiary::create(array_merge($validated, [
                'tenant_id' => $tenantId,
                'file_number' => $fileNumber,
                'application_number' => $applicationNumber,
                'application_date_gregorian' => $now->toDateString(),
                'application_date_hijri' => $hijriDate,
                'is_social_security_registered' => filter_var($validated['is_social_security_registered'] ?? false, FILTER_VALIDATE_BOOLEAN),
                'sons_count' => $sonsCount,
                'daughters_count' => $daughtersCount,
                'family_members_count' => $familyCount,
                'monthly_expenses' => $monthlyExpenses,
                'monthly_rent_amount' => $monthlyRent,
                'location_lat' => $lat,
                'location_lng' => $lng,
                'location_map_url' => $locationMapUrl,
                'declaration_accepted' => $declarationAccepted,
                'declaration_accepted_at' => $declarationAccepted ? $now : null,
                'applicant_name' => !empty($validated['applicant_name']) ? trim($validated['applicant_name']) : trim($validated['full_name']),
                'received_at' => $now,
                'card_code' => $cardCode,
                'poverty_line_gap' => $gap,
                'status' => 'active',
                'attachments_json' => count($attachments) > 0 ? $attachments : null,
            ]));

            $dependentsInput = is_array($validated['dependents'] ?? null) ? $validated['dependents'] : [];
            $depIdDocs = $request->file('dependent_id_docs', []);
            foreach ($dependentsInput as $idx => $depRow) {
                if (empty(trim((string) ($depRow['full_name'] ?? '')))) {
                    continue;
                }
                $relRaw = mb_strtolower(trim((string) ($depRow['relationship'] ?? 'other')));
                $relEnum = match (true) {
                    in_array($relRaw, ['son', 'ابن'], true) => 'son',
                    in_array($relRaw, ['daughter', 'ابنة', 'بنت'], true) => 'daughter',
                    str_contains($relRaw, 'زوج') || in_array($relRaw, ['spouse', 'wife', 'husband'], true) => 'spouse',
                    in_array($relRaw, ['father', 'أب', 'والد'], true) => 'father',
                    in_array($relRaw, ['mother', 'أم', 'والدة'], true) => 'mother',
                    in_array($relRaw, ['parent'], true) => 'parent',
                    str_contains($relRaw, 'أخ') || str_contains($relRaw, 'أخت') || in_array($relRaw, ['sibling'], true) => 'sibling',
                    default => 'other',
                };
                $depDocUrl = null;
                $depDocName = null;
                $uploadedDepDoc = is_array($depIdDocs) ? ($depIdDocs[$idx] ?? null) : null;
                if ($uploadedDepDoc && $uploadedDepDoc->isValid()) {
                    $storedDepPath = $uploadedDepDoc->store("tenants/{$tenantId}/beneficiaries/dependents", 'public');
                    $depDocUrl = $hostBase . '/storage/' . $storedDepPath;
                    $depDocName = $uploadedDepDoc->getClientOriginalName();
                }
                \App\Models\BeneficiaryDependent::create([
                    'beneficiary_id' => $beneficiary->id,
                    'dependent_name' => trim((string) $depRow['full_name']),
                    'relationship' => $relEnum,
                    'national_id' => !empty($depRow['national_id']) ? trim((string) $depRow['national_id']) : null,
                    'birth_date' => !empty($depRow['birth_date']) ? $depRow['birth_date'] : null,
                    'id_document_url' => $depDocUrl,
                    'id_document_name' => $depDocName,
                ]);
            }

            if (!empty($validated['requested_aid_type'])) {
                $aidMap = [
                    'food_basket' => 'food_basket',
                    'financial_cash' => 'financial_cash',
                    'rent_relief' => 'rent_relief',
                    'medical_support' => 'medical_support',
                    'educational' => 'educational',
                    'emergency' => 'emergency',
                    'other' => 'financial_cash',
                ];
                $mappedAid = $aidMap[$validated['requested_aid_type']] ?? 'food_basket';
                $aidSeq = AidRequest::where('tenant_id', $tenantId)->count() + 1;
                do {
                    $aidNo = 'AID-' . date('Y') . '-' . str_pad((string) $aidSeq, 4, '0', STR_PAD_LEFT);
                    $aidSeq++;
                } while (AidRequest::where('tenant_id', $tenantId)->where('request_number', $aidNo)->exists());

                AidRequest::create([
                    'tenant_id' => $tenantId,
                    'beneficiary_id' => $beneficiary->id,
                    'request_number' => $aidNo,
                    'aid_type' => $mappedAid,
                    'requested_amount' => $mappedAid === 'rent_relief' && $monthlyRent > 0 ? $monthlyRent : 0,
                    'recommended_amount' => 0,
                    'disbursed_amount' => 0,
                    'status' => 'committee_review',
                    'research_report' => $validated['requested_aid_type'] === 'other' && !empty($validated['requested_aid_other_details'])
                        ? "طلب مساعدة (أخرى: {$validated['requested_aid_other_details']}) — طلب رقم {$applicationNumber}"
                        : "طلب مساعدة مرتبط بتسجيل المستفيد رقم {$applicationNumber}",
                ]);
            }

            return $beneficiary;
        });

        return response()->json([
            'success' => true,
            'message' => "تم تسجيل ملف العائلة ({$fileNumber}) وطلب رقم ({$applicationNumber}) بنجاح.",
            'data' => $beneficiary->load('dependents'),
        ], 201);
    }

    /**
     * Delete a family file — Manager/Admin ONLY, blocked if any non-reversed deliveries exist (Item 3).
     */
    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $isManager = in_array($user->user_type, ['admin', 'super_admin', 'director'], true)
            || (method_exists($user, 'hasAnyRole') && $user->hasAnyRole(['admin', 'super_admin', 'director']));

        if (!$isManager) {
            return response()->json([
                'success' => false,
                'message' => 'حذف ملف العائلة متاح لمدير الجمعية فقط.',
            ], 403);
        }

        $tenantId = (int) $user->tenant_id;
        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($id);

        $activeDistCount = \App\Models\DistributionDelivery::where('tenant_id', $tenantId)
            ->where('beneficiary_id', $beneficiary->id)
            ->where('status', 'delivered')
            ->count();

        $activeLegacyCount = \App\Models\BeneficiaryEntitlement::where('tenant_id', $tenantId)
            ->where('beneficiary_id', $beneficiary->id)
            ->where('status', 'delivered')
            ->count();

        $totalActiveDeliveries = $activeDistCount + $activeLegacyCount;
        if ($totalActiveDeliveries > 0) {
            return response()->json([
                'success' => false,
                'error_code' => 'HAS_ACTIVE_DELIVERIES',
                'active_deliveries_count' => $totalActiveDeliveries,
                'message' => "لا يمكن حذف ملف العائلة ({$beneficiary->file_number}) لوجود {$totalActiveDeliveries} تسليم غير معكوس. يرجى عكس التسليمات من قسم التوزيع والتسليم أولاً.",
            ], 422);
        }

        $fileNo = $beneficiary->file_number;
        $fullName = $beneficiary->full_name;

        DB::transaction(function () use ($tenantId, $beneficiary) {
            \App\Models\DistributionBlockedAttempt::where('tenant_id', $tenantId)->where('beneficiary_id', $beneficiary->id)->delete();
            \App\Models\DistributionDelivery::where('tenant_id', $tenantId)->where('beneficiary_id', $beneficiary->id)->delete();
            \App\Models\BeneficiaryDependent::where('beneficiary_id', $beneficiary->id)->delete();
            \App\Models\BeneficiaryEntitlement::where('tenant_id', $tenantId)->where('beneficiary_id', $beneficiary->id)->delete();
            \App\Models\BeneficiaryStatusLog::where('tenant_id', $tenantId)->where('beneficiary_id', $beneficiary->id)->delete();
            if (\Illuminate\Support\Facades\Schema::hasTable('beneficiary_profile_requests')) {
                DB::table('beneficiary_profile_requests')->where('tenant_id', $tenantId)->where('beneficiary_id', $beneficiary->id)->delete();
            }
            foreach (AidRequest::where('tenant_id', $tenantId)->where('beneficiary_id', $beneficiary->id)->get() as $aid) {
                $aid->decisions()->delete();
                $aid->disbursements()->delete();
                $aid->delete();
            }
            $beneficiary->delete();
        });

        try {
            ActivityLog::record(
                $tenantId,
                'beneficiaries',
                'delete',
                "حذف ملف العائلة {$fileNo} ({$fullName}) بواسطة {$user->name}",
                ['file_number' => $fileNo, 'deleted_by' => $user->name]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم حذف ملف العائلة ({$fileNo}) بنجاح.",
        ]);
    }

    /**
     * Update an existing beneficiary record.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'email' => 'nullable|email|max:180',
            'phone' => 'required|string|max:25',
            'city' => 'nullable|string|max:100',
            'housing_type' => 'nullable|in:owned,rented,charity,other',
            'marital_status' => 'required|in:married,single,widowed,divorced',
            'family_members_count' => 'required|integer|min:1',
            'monthly_income' => 'required|numeric|min:0',
            'monthly_expenses' => 'required|numeric|min:0',
            'social_status_category' => 'required|in:orphans,widows,special_needs,impoverished,chronic_illness',
            'status' => 'nullable|in:pending_verification,active,missing_documents,rejected,suspended,archived',
            'iban' => 'nullable|string|max:34',
            'bank_name' => 'nullable|string|max:100',
        ]);

        $gap = max(0, $validated['monthly_expenses'] - $validated['monthly_income']);

        $beneficiary->update(array_merge($validated, [
            'poverty_line_gap' => $gap,
        ]));

        return response()->json([
            'success' => true,
            'message' => 'Beneficiary updated successfully.',
            'data' => $beneficiary,
        ]);
    }


    /**
     * Submit a new aid request for a beneficiary.
     */
    public function storeAidRequest(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'beneficiary_id' => 'required|exists:beneficiaries,id',
            'aid_type' => 'required|in:financial_cash,rent_relief,medical_support,educational,food_basket,emergency',
            'requested_amount' => 'required|numeric|min:1',
            'research_report' => 'nullable|string',
        ]);

        $requestNumber = 'REQ-' . date('Y') . '-' . str_pad((AidRequest::where('tenant_id', $tenantId)->count() + 1), 4, '0', STR_PAD_LEFT);

        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($validated['beneficiary_id']);
        $familyPovertyLine = 4000 + (max(0, ((int) $beneficiary->family_members_count) - 1) * 1000);
        $gap = max(0, $familyPovertyLine - (float) $beneficiary->monthly_income);
        $deficit = max(0, (float) $beneficiary->monthly_expenses - (float) $beneficiary->monthly_income);
        $gapRatio = $familyPovertyLine > 0 ? min(1, $gap / $familyPovertyLine) : 0;
        $needScore = (int) min(100, max(10, round(($gapRatio * 65) + min(25, ($deficit / 200)) + ($beneficiary->family_members_count >= 5 ? 10 : 0))));

        $aidRequest = AidRequest::create([
            'tenant_id' => $tenantId,
            'beneficiary_id' => $validated['beneficiary_id'],
            'request_number' => $requestNumber,
            'aid_type' => $validated['aid_type'],
            'requested_amount' => $validated['requested_amount'],
            'researcher_id' => $request->user()->id,
            'research_report' => $validated['research_report'] ?? null,
            'recommended_amount' => $validated['requested_amount'],
            'need_score' => $needScore,
            'installments_count' => 1,
            'disbursed_amount' => 0.00,
            'status' => 'committee_review',
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'beneficiaries',
                'create',
                "إنشاء طلب مساعدة داخلي ({$requestNumber}) للمستفيد {$beneficiary->full_name} بمبلغ {$validated['requested_amount']} ر.س",
                ['aid_request_id' => $aidRequest->id, 'need_score' => $needScore]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل طلب المساعدة وحساب درجة الاحتياج بنجاح.',
            'data' => $aidRequest->load(['beneficiary', 'researcher', 'disbursements']),
        ], 201);
    }

    /**
     * Record aid committee decision (full approval, partial approval, rejection, deferred).
     */
    public function decision(Request $request, $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $aidRequest = AidRequest::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'decision_type' => 'required|in:full_approval,partial_approval,rejection,deferred',
            'approved_amount' => 'required|numeric|min:0',
            'installments_count' => 'nullable|integer|min:1|max:12',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'notes' => 'nullable|string',
            'decision_date' => 'nullable|date',
        ]);

        $decisionDate = $validated['decision_date'] ?? now()->toDateString();
        $installmentsCount = max(1, min(12, (int) ($validated['installments_count'] ?? 1)));

        return DB::transaction(function () use ($tenantId, $aidRequest, $validated, $decisionDate, $installmentsCount) {
            $decision = \App\Models\CommitteeDecision::create([
                'aid_request_id' => $aidRequest->id,
                'decision_type' => $validated['decision_type'],
                'approved_amount' => $validated['approved_amount'],
                'notes' => $validated['notes'] ?? null,
                'decision_date' => $decisionDate,
            ]);

            try {
                \App\Models\ActivityLog::record(
                    $tenantId,
                    'beneficiaries',
                    'approve',
                    "قرار لجنة المساعدات على الطلب {$aidRequest->request_number}: {$validated['decision_type']} بمبلغ {$validated['approved_amount']} ر.س ({$installmentsCount} دفعات)",
                    ['aid_request_id' => $aidRequest->id, 'decision_type' => $validated['decision_type'], 'approved_amount' => $validated['approved_amount']]
                );
            } catch (\Throwable) {}

            if (in_array($validated['decision_type'], ['full_approval', 'partial_approval'])) {
                $aidRequest->update([
                    'status' => 'approved',
                    'recommended_amount' => $validated['approved_amount'],
                    'installments_count' => $installmentsCount,
                    'cost_center_id' => $validated['cost_center_id'] ?? $aidRequest->cost_center_id,
                ]);

                // Generate installment disbursement schedule (only if not yet disbursed)
                if ($aidRequest->disbursements()->count() === 0 && (float) $validated['approved_amount'] > 0) {
                    $total = round((float) $validated['approved_amount'], 2);
                    $base = round($total / $installmentsCount, 2);
                    for ($i = 1; $i <= $installmentsCount; $i++) {
                        $amt = $i === $installmentsCount
                            ? round($total - ($base * ($installmentsCount - 1)), 2)
                            : $base;
                        AidDisbursement::create([
                            'tenant_id' => $tenantId,
                            'aid_request_id' => $aidRequest->id,
                            'beneficiary_id' => $aidRequest->beneficiary_id,
                            'installment_number' => $i,
                            'amount' => $amt,
                            'due_date' => Carbon::parse($decisionDate)->addMonths($i - 1)->toDateString(),
                            'status' => 'scheduled',
                        ]);
                    }
                }
            } elseif ($validated['decision_type'] === 'rejection') {
                $aidRequest->update([
                    'status' => 'rejected',
                    'recommended_amount' => 0.00,
                ]);
            } else {
                $aidRequest->update([
                    'status' => 'committee_review',
                ]);
            }

            return response()->json([
                'success' => true,
                'message' => 'تم اعتماد قرار اللجنة وجدولة دفعات الصرف بنجاح.',
                'data' => [
                    'aid_request' => $aidRequest->fresh(['beneficiary', 'researcher', 'decisions', 'disbursements.journalEntry:id,entry_number']),
                    'decision' => $decision,
                ],
            ]);
        });
    }

    /**
     * Re-plan the disbursement schedule of an approved request (allowed only while nothing is disbursed yet).
     */
    public function replanDisbursements(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $aidRequest = AidRequest::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'installments_count' => 'required|integer|min:1|max:12',
        ]);

        if ($aidRequest->status !== 'approved' && $aidRequest->status !== 'disbursed') {
            return response()->json(['success' => false, 'message' => 'يجب اعتماد الطلب أولاً قبل جدولة الدفعات.'], 422);
        }
        if ($aidRequest->disbursements()->where('status', 'disbursed')->exists()) {
            return response()->json(['success' => false, 'message' => 'لا يمكن تغيير خطة الصرف بعد تنفيذ دفعة واحدة على الأقل.'], 422);
        }

        $count = (int) $validated['installments_count'];
        $total = round((float) $aidRequest->recommended_amount, 2);

        DB::transaction(function () use ($aidRequest, $tenantId, $count, $total) {
            $aidRequest->disbursements()->delete();
            $base = round($total / $count, 2);
            for ($i = 1; $i <= $count; $i++) {
                $amt = $i === $count ? round($total - ($base * ($count - 1)), 2) : $base;
                AidDisbursement::create([
                    'tenant_id' => $tenantId,
                    'aid_request_id' => $aidRequest->id,
                    'beneficiary_id' => $aidRequest->beneficiary_id,
                    'installment_number' => $i,
                    'amount' => $amt,
                    'due_date' => Carbon::now()->addMonths($i - 1)->toDateString(),
                    'status' => 'scheduled',
                ]);
            }
            $aidRequest->update(['installments_count' => $count]);
        });

        return response()->json([
            'success' => true,
            'message' => "تم تحديث خطة الصرف إلى {$count} دفعات.",
            'data' => $aidRequest->fresh(['beneficiary', 'disbursements.journalEntry:id,entry_number']),
        ]);
    }

    /**
     * Execute disbursement of a scheduled aid installment and auto-post balanced accounting entry.
     */
    public function disburseInstallment(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $disbursement = AidDisbursement::where('tenant_id', $tenantId)->findOrFail($id);

        if ($disbursement->status === 'disbursed') {
            return response()->json([
                'success' => false,
                'message' => 'هذه الدفعة مصروفة مسبقاً.',
            ], 422);
        }

        $validated = $request->validate([
            'payment_method' => 'nullable|in:bank_transfer,sarie,cash,cheque',
            'reference_number' => 'nullable|string|max:120',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
        ]);

        return DB::transaction(function () use ($disbursement, $validated, $request) {
            $aidRequest = AidRequest::with('beneficiary')->findOrFail($disbursement->aid_request_id);

            $disbursement->update([
                'payment_method' => $validated['payment_method'] ?? 'bank_transfer',
                'reference_number' => $validated['reference_number'] ?? ('AID-PAY-' . date('Ymd') . '-' . $disbursement->id),
                'status' => 'disbursed',
                'disbursed_at' => now(),
                'disbursed_by' => $request->user()->id,
            ]);

            // Auto-post Dr Cash Aid Expense (5101) / Cr Bank (1102)
            $entry = AccountingPostingService::postAidDisbursement(
                $disbursement,
                $aidRequest,
                $validated['cost_center_id'] ?? $aidRequest->cost_center_id,
                $request->user()->id
            );

            $totalDisbursed = (float) $aidRequest->disbursements()->where('status', 'disbursed')->sum('amount');
            $allDisbursed = $aidRequest->disbursements()->where('status', '!=', 'disbursed')->count() === 0;

            $aidRequest->update([
                'disbursed_amount' => round($totalDisbursed, 2),
                'status' => $allDisbursed ? 'disbursed' : 'approved',
            ]);

            return response()->json([
                'success' => true,
                'message' => "تم صرف الدفعة #{$disbursement->installment_number} بمبلغ {$disbursement->amount} ر.س وترحيل القيد ({$entry?->entry_number}).",
                'data' => [
                    'disbursement' => $disbursement->fresh('journalEntry:id,entry_number'),
                    'aid_request' => $aidRequest->fresh(['beneficiary', 'disbursements.journalEntry:id,entry_number']),
                    'journal_entry_number' => $entry?->entry_number,
                ],
            ]);
        });
    }

    /**
     * Export official Saudi banking Sarie / WPS batch disbursement file for approved aid requests.
     */
    public function exportSariePayouts(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = $request->user()->tenant;

        $approvedRequests = AidRequest::with('beneficiary')
            ->where('tenant_id', $tenantId)
            ->where('status', 'approved')
            ->orderBy('id', 'desc')
            ->get();

        $records = [];
        $totalAmount = 0.0;
        $sarieLines = [];

        $today = now()->format('Y-m-d');
        $orgCode = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $tenant ? $tenant->domain_subdomain : 'YUMNAN'));

        foreach ($approvedRequests as $idx => $req) {
            $ben = $req->beneficiary;
            $amount = (float) $req->recommended_amount;
            $totalAmount += $amount;

            $iban = $ben && $ben->iban ? $ben->iban : 'SA0000000000000000000000';
            $bank = $ben && $ben->bank_name ? $ben->bank_name : 'Saudi Bank';
            $nationalId = $ben ? $ben->national_id : '0000000000';
            $name = $ben ? $ben->full_name : 'Unknown';

            $records[] = [
                'sequence' => $idx + 1,
                'request_number' => $req->request_number,
                'beneficiary_name' => $name,
                'national_id' => $nationalId,
                'iban' => $iban,
                'bank_name' => $bank,
                'amount' => $amount,
                'purpose_code' => 'AID_RELIEF',
            ];

            // Detail line in Sarie WPS standard comma/pipe delimited format
            $sarieLines[] = sprintf(
                "DET,%s,%s,%s,%0.2f,SAR,%s,%s,%s",
                $nationalId,
                $name,
                $iban,
                $amount,
                'AID_RELIEF',
                $req->request_number,
                $today
            );
        }

        $headerLine = sprintf("HDR,YUMNAN-SARIE,%s,%s,SAR,%0.2f,%d", $orgCode, $today, $totalAmount, count($records));
        $trailerLine = sprintf("TRL,%d,%0.2f", count($records), $totalAmount);

        $fileContent = implode("\r\n", array_merge([$headerLine], $sarieLines, [$trailerLine]));

        return response()->json([
            'success' => true,
            'data' => [
                'batch_reference' => 'SARIE-' . date('Ymd') . '-' . strtoupper(Str::random(4)),
                'generation_date' => $today,
                'tenant_name' => $tenant ? $tenant->ngo_name : 'Yumnan NGO',
                'summary' => [
                    'total_beneficiaries' => count($records),
                    'total_amount' => $totalAmount,
                    'currency' => 'SAR',
                ],
                'records' => $records,
                'sarie_file_content' => $fileContent,
                'filename' => 'SARIE_PAYOUTS_' . date('Ymd_His') . '.txt',
            ],
        ]);
    }

    /**
     * Live Saudi National ID validation & duplicate detection while typing.
     */
    public function checkNationalId(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $id = preg_replace('/\D+/', '', (string) $request->query('national_id', ''));
        $excludeId = (int) $request->query('exclude_id', 0);

        $validFormat = (bool) preg_match('/^[12]\d{9}$/', $id);
        $validChecksum = false;
        if ($validFormat) {
            $sum = 0;
            for ($i = 0; $i < 10; $i++) {
                $digit = (int) $id[$i];
                if ($i % 2 === 0) {
                    $doubled = str_pad((string) ($digit * 2), 2, '0', STR_PAD_LEFT);
                    $sum += (int) $doubled[0] + (int) $doubled[1];
                } else {
                    $sum += $digit;
                }
            }
            $validChecksum = ($sum % 10 === 0);
        }

        $dupQuery = Beneficiary::where('tenant_id', $tenantId)->where('national_id', $id);
        if ($excludeId > 0) {
            $dupQuery->where('id', '!=', $excludeId);
        }
        $duplicate = $id !== '' ? $dupQuery->first(['id', 'full_name', 'file_number', 'phone']) : null;

        return response()->json([
            'success' => true,
            'valid_format' => $validFormat,
            'valid_checksum' => $validChecksum,
            'is_duplicate' => (bool) $duplicate,
            'duplicate' => $duplicate,
        ]);
    }

    /**
     * Upload a real attachment document to a beneficiary file.
     */
    public function uploadAttachment(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $beneficiary = Beneficiary::where('tenant_id', $tenantId)->findOrFail($id);

        $request->validate([
            'file' => 'required|file|mimes:pdf,jpg,jpeg,png,webp,doc,docx|max:10240',
            'label' => 'nullable|string|max:120',
        ]);

        $file = $request->file('file');
        $dir = public_path('uploads/beneficiaries');
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        $filename = 'ben-' . $tenantId . '-' . $beneficiary->id . '-' . time() . '.' . strtolower($file->getClientOriginalExtension() ?: 'pdf');
        $file->move($dir, $filename);
        $url = rtrim($request->getSchemeAndHttpHost(), '/') . '/uploads/beneficiaries/' . $filename;

        $attachments = is_array($beneficiary->attachments_json) ? $beneficiary->attachments_json : [];
        $attachments[] = [
            'label' => $request->input('label') ?: $file->getClientOriginalName(),
            'url' => $url,
            'uploaded_at' => now()->toDateTimeString(),
            'uploaded_by' => $request->user()?->name,
        ];
        $beneficiary->update(['attachments_json' => $attachments]);

        return response()->json([
            'success' => true,
            'message' => 'تم رفع المرفق وحفظه في ملف المستفيد بنجاح.',
            'data' => $beneficiary->fresh(),
        ], 201);
    }

    /**
     * Get chronological timeline of real events for a beneficiary.
     */
    public function timeline(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $beneficiary = Beneficiary::with(['dependents', 'aidRequests.decisions', 'aidRequests.disbursements'])
            ->where('tenant_id', $tenantId)
            ->findOrFail($id);

        $events = [];
        $events[] = [
            'date' => optional($beneficiary->created_at)->toDateTimeString(),
            'type' => 'registration',
            'title' => 'فتح ملف المستفيد',
            'details' => "رقم الملف {$beneficiary->file_number} — المدينة: " . ($beneficiary->city ?: 'غير محدد'),
        ];

        $aidStatusLabels = [
            'submitted' => 'مقدّم',
            'pending' => 'قيد الانتظار',
            'under_study' => 'قيد البحث الاجتماعي',
            'committee_review' => 'مراجعة اللجنة',
            'approved' => 'معتمد',
            'partially_approved' => 'اعتماد جزئي',
            'rejected' => 'مرفوض',
            'disbursed' => 'تم الصرف',
            'cancelled' => 'ملغي',
            'canceled' => 'ملغي',
            'completed' => 'مكتمل',
        ];
        $decisionLabels = [
            'full_approval' => 'اعتماد كامل',
            'partial_approval' => 'اعتماد جزئي',
            'approved' => 'معتمد',
            'rejected' => 'مرفوض',
            'deferred' => 'مؤجل',
            'needs_more_info' => 'بانتظار استكمال البيانات',
        ];

        foreach ($beneficiary->aidRequests as $req) {
            $statusKey = strtolower(trim((string) $req->status));
            $statusAr = $aidStatusLabels[$statusKey] ?? $req->status;
            $events[] = [
                'date' => optional($req->created_at)->toDateTimeString(),
                'type' => 'aid_request',
                'title' => "طلب مساعدة ({$req->request_number})",
                'details' => "المبلغ المطلوب: " . number_format((float) $req->requested_amount, 2) . " ر.س — الحالة: {$statusAr}",
            ];
            foreach ($req->decisions as $dec) {
                $decKey = strtolower(trim((string) $dec->decision));
                $decAr = $decisionLabels[$decKey] ?? $dec->decision;
                $events[] = [
                    'date' => optional($dec->created_at)->toDateTimeString(),
                    'type' => 'decision',
                    'title' => 'قرار لجنة المساعدات',
                    'details' => "القرار: {$decAr} — المبلغ المعتمد: " . number_format((float) $dec->approved_amount, 2) . ' ر.س',
                ];
            }
            foreach ($req->disbursements as $disb) {
                if ($disb->status === 'paid') {
                    $events[] = [
                        'date' => $disb->paid_at ? (string) $disb->paid_at : optional($disb->updated_at)->toDateTimeString(),
                        'type' => 'disbursement',
                        'title' => "صرف دفعة مساعدة (#{$disb->installment_number})",
                        'details' => "المبلغ المصروف: " . number_format((float) $disb->amount, 2) . ' ر.س',
                    ];
                }
            }
        }

        // Include Basket & Household Distribution Deliveries + Reversals in Family Timeline (Item 2)
        if (\Illuminate\Support\Facades\Schema::hasTable('distribution_deliveries')) {
            $distDeliveries = \App\Models\DistributionDelivery::with(['warehouse:id,name', 'program:id,name'])
                ->where('tenant_id', $tenantId)
                ->where('beneficiary_id', $beneficiary->id)
                ->orderByDesc('delivered_at')
                ->get();
            foreach ($distDeliveries as $dd) {
                $whName = $dd->warehouse?->name ?: 'المستودع الرئيسي';
                $progName = $dd->program?->name ?: 'توزيع السلال';
                $events[] = [
                    'date' => optional($dd->delivered_at)->toDateTimeString(),
                    'type' => 'basket_delivery',
                    'title' => "تسليم {$dd->quantity} سلة ({$progName})",
                    'details' => "رقم العائلة: {$beneficiary->file_number} — المستلم: {$dd->recipient_name} ({$dd->recipient_relation}) — المستودع: {$whName} — الكود: {$dd->pickup_code} — المنفذ: {$dd->delivered_by_name}",
                ];
                if ($dd->status === 'reversed') {
                    $events[] = [
                        'date' => optional($dd->reversed_at)->toDateTimeString(),
                        'type' => 'delivery_reversal',
                        'title' => "عكس تسليم سلة ({$dd->pickup_code})",
                        'details' => "السبب: {$dd->reversal_reason} — بواسطة: {$dd->reversed_by_name}",
                    ];
                }
            }
        }

        // Also include legacy BeneficiaryEntitlement deliveries
        foreach ($beneficiary->entitlements()->where('status', 'delivered')->get() as $ent) {
            $events[] = [
                'date' => optional($ent->delivered_at ?: $ent->updated_at)->toDateTimeString(),
                'type' => 'entitlement_delivery',
                'title' => "استلام مستحق: {$ent->title}",
                'details' => "الكمية: {$ent->quantity} — الكود: {$ent->pickup_code} — المنفذ: " . ($ent->delivered_by_name ?: 'موظف التسليم'),
            ];
        }

        usort($events, fn ($a, $b) => strcmp((string) $b['date'], (string) $a['date']));

        $benPayload = $this->isDistributorContext($request)
            ? $this->sanitizeForDistributor($beneficiary)
            : $beneficiary;

        $activeDeliveriesCount = 0;
        if (\Illuminate\Support\Facades\Schema::hasTable('distribution_deliveries')) {
            $activeDeliveriesCount += \App\Models\DistributionDelivery::where('tenant_id', $tenantId)
                ->where('beneficiary_id', $beneficiary->id)
                ->where('status', 'delivered')
                ->count();
        }
        $activeDeliveriesCount += $beneficiary->entitlements()->where('status', 'delivered')->count();

        return response()->json([
            'success' => true,
            'data' => [
                'beneficiary' => $benPayload,
                'events' => $events,
                'active_deliveries_count' => $activeDeliveriesCount,
            ],
        ]);
    }
}
