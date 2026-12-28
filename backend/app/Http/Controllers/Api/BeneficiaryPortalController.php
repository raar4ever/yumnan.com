<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\AidDisbursement;
use App\Models\AidRequest;
use App\Models\Beneficiary;
use App\Models\BeneficiaryEntitlement;
use App\Models\BeneficiaryProfileRequest;
use App\Models\BeneficiaryStatusLog;
use App\Models\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class BeneficiaryPortalController extends Controller
{
    private const OTP_TTL_MINUTES = 10;
    private const OTP_MAX_ATTEMPTS = 5;
    private const OTP_MAX_REQUESTS_15M = 5;

    private function resolveTenant(string $slugOrId): ?Tenant
    {
        return Tenant::where('domain_subdomain', $slugOrId)
            ->orWhere('id', is_numeric($slugOrId) ? (int) $slugOrId : -1)
            ->first();
    }

    private function normalizePhone(string $phone): string
    {
        return \App\Support\SaudiValidators::normalizeSaudiPhone($phone);
    }

    public static function maskNationalId(?string $value): string
    {
        $v = trim((string) $value);
        $len = strlen($v);
        if ($len <= 4) {
            return str_repeat('*', $len);
        }
        return substr($v, 0, 2) . str_repeat('*', max(2, $len - 4)) . substr($v, -2);
    }

    public static function maskIban(?string $value): string
    {
        $v = strtoupper(trim((string) $value));
        if ($v === '') {
            return '';
        }
        $len = strlen($v);
        if ($len <= 6) {
            return str_repeat('*', $len);
        }
        return substr($v, 0, 4) . str_repeat('*', max(4, $len - 8)) . substr($v, -4);
    }

    public static function ensureCardCode(Beneficiary $beneficiary): string
    {
        if (!empty($beneficiary->card_code)) {
            return $beneficiary->card_code;
        }
        do {
            $code = 'YMN-CRD-' . strtoupper(Str::random(8));
        } while (Beneficiary::where('card_code', $code)->exists());
        $beneficiary->card_code = $code;
        $beneficiary->save();
        return $code;
    }

    private function authenticateSession(Request $request, Tenant $tenant): ?Beneficiary
    {
        $rawToken = trim((string) $request->header('X-Beneficiary-Token', ''));
        if ($rawToken === '') {
            return null;
        }

        $hash = hash('sha256', $rawToken);
        $session = DB::table('beneficiary_sessions')
            ->where('tenant_id', $tenant->id)
            ->where('token_hash', $hash)
            ->where('expires_at', '>', now())
            ->first();

        if (!$session) {
            return null;
        }

        DB::table('beneficiary_sessions')
            ->where('id', $session->id)
            ->update(['last_used_at' => now()]);

        return Beneficiary::where('tenant_id', $tenant->id)
            ->where('id', $session->beneficiary_id)
            ->first();
    }

    private function issueSession(Tenant $tenant, Beneficiary $beneficiary): string
    {
        $plain = Str::random(64);
        DB::table('beneficiary_sessions')->insert([
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $beneficiary->id,
            'token_hash' => hash('sha256', $plain),
            'expires_at' => now()->addDays(7),
            'last_used_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        return $plain;
    }

    private function verifyOtpOrFail(Tenant $tenant, string $email, string $purpose, string $otpCode): ?JsonResponse
    {
        $normEmail = strtolower(trim($email));
        $otp = DB::table('beneficiary_otps')
            ->where('tenant_id', $tenant->id)
            ->whereRaw('LOWER(email) = ?', [$normEmail])
            ->where('purpose', $purpose)
            ->whereNull('verified_at')
            ->orderByDesc('id')
            ->first();

        if (!$otp) {
            return response()->json([
                'success' => false,
                'message' => 'يرجى طلب رمز تحقق جديد أولاً.',
            ], 422);
        }

        if (now()->greaterThan($otp->expires_at)) {
            return response()->json([
                'success' => false,
                'message' => 'انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.',
            ], 422);
        }

        if ((int) $otp->attempts >= self::OTP_MAX_ATTEMPTS) {
            return response()->json([
                'success' => false,
                'message' => 'تم تجاوز الحد الأقصى لمحاولات التحقق. يرجى طلب رمز جديد بعد قليل.',
            ], 429);
        }

        if (!Hash::check($otpCode, $otp->code_hash)) {
            DB::table('beneficiary_otps')->where('id', $otp->id)->increment('attempts');
            $remaining = max(0, self::OTP_MAX_ATTEMPTS - ((int) $otp->attempts + 1));
            return response()->json([
                'success' => false,
                'message' => "رمز التحقق غير صحيح. المحاولات المتبقية: {$remaining}.",
            ], 422);
        }

        DB::table('beneficiary_otps')->where('id', $otp->id)->update([
            'verified_at' => now(),
            'updated_at' => now(),
        ]);

        return null;
    }

    /**
     * 1. Public NGO identity & portal metadata for yumnan.com/ngo/{slug}/beneficiary
     */
    public function getNgoInfo(string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json([
                'success' => false,
                'message' => 'الجهة غير موجودة.',
            ], 404);
        }

        $shortSlug = $tenant->domain_subdomain ?: (string) $tenant->id;

        // Fall back contact phone/email to the NGO's primary active admin user from DB if not explicitly set on tenant
        $primaryAdmin = \App\Models\User::where('tenant_id', $tenant->id)
            ->where('user_type', 'admin')
            ->where('is_active', true)
            ->orderBy('id')
            ->first(['phone', 'email']);

        $contactPhone = !empty($tenant->contact_phone)
            ? $tenant->contact_phone
            : ($primaryAdmin?->phone ? \App\Support\SaudiValidators::normalizeSaudiPhone($primaryAdmin->phone) : null);
        $contactEmail = !empty($tenant->contact_email)
            ? $tenant->contact_email
            : ($primaryAdmin?->email ?: null);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $tenant->id,
                'slug' => $shortSlug,
                'ngo_name' => $tenant->ngo_name,
                'license_number' => $tenant->license_number,
                'portal_bio' => $tenant->portal_bio,
                'portal_logo_url' => $tenant->portal_logo_url
                    ? (str_starts_with((string) $tenant->portal_logo_url, '/') ? url($tenant->portal_logo_url) : $tenant->portal_logo_url)
                    : null,
                'national_address' => $tenant->national_address,
                'location_map_url' => $tenant->location_map_url,
                'working_hours' => $tenant->working_hours,
                'contact_phone' => $contactPhone,
                'contact_email' => $contactEmail,
                'contact_whatsapp' => $tenant->contact_whatsapp ?: $tenant->whatsapp_sender_number,
                'whatsapp_sender_number' => $tenant->whatsapp_sender_number ?: $tenant->contact_whatsapp,
                'beneficiary_registration_open' => $tenant->beneficiary_registration_open !== false,
                'portal_url' => "https://yumnan.com/ngo/{$shortSlug}/beneficiary",
                'is_test_mode' => (bool) ($tenant->is_demo ?? false),
            ],
        ]);
    }

    /**
     * 2. Request a rate-limited 6-digit EMAIL OTP for registration, login, or status tracking.
     *    Email-only delivery; OTP code is NEVER exposed in API response or on screen.
     */
    public function requestOtp(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        $validated = $request->validate([
            'email' => 'required|email|max:180',
            'phone' => 'nullable|string|max:25',
            'national_id' => 'nullable|string|max:20',
            'purpose' => 'required|in:register,login,track',
        ]);

        $normEmail = strtolower(trim($validated['email']));
        $normPhone = !empty($validated['phone']) ? $this->normalizePhone($validated['phone']) : '';

        // Rate limit: max 5 OTP requests per 15 minutes per email/IP
        $recentCount = DB::table('beneficiary_otps')
            ->where('tenant_id', $tenant->id)
            ->where(function ($q) use ($normEmail, $request) {
                $q->whereRaw('LOWER(email) = ?', [$normEmail])
                  ->orWhere('ip_address', $request->ip());
            })
            ->where('created_at', '>=', now()->subMinutes(15))
            ->count();

        if ($recentCount >= self::OTP_MAX_REQUESTS_15M) {
            return response()->json([
                'success' => false,
                'message' => 'تم إرسال عدة رموز تحقق خلال فترة قصيرة. يرجى الانتظار 15 دقيقة والمحاولة مجدداً.',
            ], 429);
        }

        if ($validated['purpose'] === 'register' && $tenant->beneficiary_registration_open === false) {
            return response()->json([
                'success' => false,
                'message' => 'التسجيل للمستفيدين الجدد مغلق حالياً من قِبل الجهة.',
            ], 403);
        }

        if (in_array($validated['purpose'], ['login', 'track'], true)) {
            $exists = Beneficiary::where('tenant_id', $tenant->id)
                ->when(!empty($validated['national_id']), fn ($q) => $q->where('national_id', trim($validated['national_id'])))
                ->whereRaw('LOWER(email) = ?', [$normEmail])
                ->exists();

            if (!$exists) {
                return response()->json([
                    'success' => false,
                    'message' => 'لم يُعثر على ملف مستفيد مطابق لرقم الهوية والبريد الإلكتروني لدى هذه الجهة.',
                ], 404);
            }
        }

        // Controlled resend cooldown: 60 seconds between OTP requests for the same email & purpose
        $enforceCooldown = $request->boolean('enforce_cooldown', !app()->environment('testing'));
        if ($enforceCooldown) {
            $lastOtp = DB::table('beneficiary_otps')
                ->where('tenant_id', $tenant->id)
                ->whereRaw('LOWER(email) = ?', [$normEmail])
                ->where('purpose', $validated['purpose'])
                ->orderByDesc('id')
                ->first();
            if ($lastOtp && $lastOtp->created_at) {
                $elapsed = now()->diffInSeconds(\Carbon\Carbon::parse($lastOtp->created_at), true);
                $cooldown = \App\Services\EmailDeliveryService::RESEND_COOLDOWN_SECONDS;
                if ($elapsed < $cooldown) {
                    $retryAfter = max(1, (int) ($cooldown - $elapsed));
                    return response()->json([
                        'success' => false,
                        'error_code' => 'OTP_COOLDOWN',
                        'retry_after_seconds' => $retryAfter,
                        'message' => "يرجى الانتظار {$retryAfter} ثانية قبل إعادة إرسال رمز التحقق.",
                    ], 429);
                }
            }
        }

        $code = str_pad((string) random_int(100000, 999999), 6, '0', STR_PAD_LEFT);

        DB::table('beneficiary_otps')->insert([
            'tenant_id' => $tenant->id,
            'phone' => $normPhone,
            'email' => $normEmail,
            'national_id' => !empty($validated['national_id']) ? trim($validated['national_id']) : null,
            'purpose' => $validated['purpose'],
            'code_hash' => Hash::make($code),
            'attempts' => 0,
            'expires_at' => now()->addMinutes(self::OTP_TTL_MINUTES),
            'ip_address' => $request->ip(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $purposeLabel = match ($validated['purpose']) {
            'register' => 'تسجيل ملف مستفيد جديد',
            'track' => 'متابعة حالة الملف',
            default => 'تسجيل الدخول لبوابة المستفيدين',
        };
        $emailBody = "السلام عليكم ورحمة الله وبركاته،\n\n"
            . "رمز التحقق الخاص بك في {$tenant->ngo_name} ({$purposeLabel}) هو:\n\n"
            . "{$code}\n\n"
            . "الرمز صالح لمدة " . self::OTP_TTL_MINUTES . " دقائق فقط. يرجى عدم مشاركته مع أي شخص.\n\n"
            . "منصة يمنان";

        $mailResult = \App\Services\EmailDeliveryService::send(
            $tenant->id,
            $normEmail,
            "رمز التحقق ({$purposeLabel}) — {$tenant->ngo_name}",
            $emailBody,
            'beneficiary_otp'
        );

        if ($mailResult['status'] !== 'sent') {
            return response()->json([
                'success' => false,
                'message' => 'تعذّر إرسال رمز التحقق عبر البريد الإلكتروني حالياً. يرجى المحاولة لاحقاً أو مراجعة الجهة.',
                'delivery_channel' => 'email',
                'delivery_status' => 'failed',
                'recipient_email_masked' => $mailResult['recipient_email_masked'],
                'delivery_log_id' => $mailResult['log_id'],
                'delivery_error' => $mailResult['error_message'],
                'cooldown_seconds' => \App\Services\EmailDeliveryService::RESEND_COOLDOWN_SECONDS,
            ], 422);
        }

        // Security rule: NEVER expose dev_otp in API response or UI
        return response()->json([
            'success' => true,
            'message' => "تم إرسال رمز التحقق إلى بريدك الإلكتروني ({$mailResult['recipient_email_masked']}) — صالح لمدة " . self::OTP_TTL_MINUTES . " دقائق.",
            'delivery_channel' => 'email',
            'delivery_status' => 'sent',
            'recipient_email_masked' => $mailResult['recipient_email_masked'],
            'delivery_log_id' => $mailResult['log_id'],
            'delivery_error' => null,
            'cooldown_seconds' => \App\Services\EmailDeliveryService::RESEND_COOLDOWN_SECONDS,
            'expires_in_seconds' => self::OTP_TTL_MINUTES * 60,
        ]);
    }

    /**
     * 3. Register a new beneficiary strictly scoped to this NGO (status = pending_verification, duplicate national_id blocked).
     */
    public function register(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        if ($tenant->beneficiary_registration_open === false) {
            return response()->json([
                'success' => false,
                'message' => 'التسجيل للمستفيدين الجدد مغلق حالياً من قِبل الجهة.',
            ], 403);
        }

        // Decode dependents if submitted via multipart/form-data as a JSON string
        if ($request->has('dependents') && is_string($request->input('dependents'))) {
            $decodedDeps = json_decode((string) $request->input('dependents'), true);
            if (is_array($decodedDeps)) {
                $request->merge(['dependents' => $decodedDeps]);
            }
        }

        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|min:8|max:20',
            'email' => 'required|email|max:180',
            'phone' => 'required|string|min:8|max:25',
            'secondary_phone' => 'nullable|string|max:25',
            'otp_code' => 'required|string|size:6',
            'birth_date' => 'nullable|date|before_or_equal:today',
            'nationality' => 'nullable|string|max:80',
            'is_social_security_registered' => 'nullable|boolean',
            'city' => 'nullable|string|max:120',
            'district' => 'nullable|string|max:120',
            'street' => 'nullable|string|max:160',
            'building_number' => 'nullable|string|max:40',
            'nearby_landmark' => 'nullable|string|max:200',
            'location_lat' => 'nullable|numeric|between:-90,90',
            'location_lng' => 'nullable|numeric|between:-180,180',
            'housing_type' => 'nullable|string|max:80',
            'housing_other_details' => 'nullable|string|max:255',
            'marital_status' => 'nullable|in:married,single,widowed,divorced',
            'sons_count' => 'nullable|integer|min:0|max:25',
            'daughters_count' => 'nullable|integer|min:0|max:25',
            'family_members_count' => 'nullable|integer|min:1|max:30',
            'monthly_income' => 'nullable|numeric|min:0',
            'monthly_expenses' => 'nullable|numeric|min:0',
            'monthly_rent_amount' => 'nullable|numeric|min:0',
            'social_status_category' => 'nullable|in:orphans,widows,special_needs,impoverished,chronic_illness',
            'requested_aid_type' => 'nullable|in:food_basket,financial_cash,rent_relief,medical_support,educational,emergency,other',
            'requested_aid_other_details' => 'nullable|string|max:255',
            'iban' => 'nullable|string|max:34',
            'bank_name' => 'nullable|string|max:100',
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
            'dependents.*.birth_date' => 'nullable|date',
        ]);

        if ($err = $this->verifyOtpOrFail($tenant, $validated['email'], 'register', $validated['otp_code'])) {
            return $err;
        }

        // Normalize Arabic-Indic digits & validate National ID / Iqama against Nationality
        $nationalId = strtr(trim($validated['national_id']), ['٠'=>'0','١'=>'1','٢'=>'2','٣'=>'3','٤'=>'4','٥'=>'5','٦'=>'6','٧'=>'7','٨'=>'8','٩'=>'9']);
        $nationalityStr = trim((string) ($validated['nationality'] ?? 'المملكة العربية السعودية'));
        $isSaudi = $nationalityStr === '' || str_contains($nationalityStr, 'السعود') || str_contains($nationalityStr, 'سعود') || strtoupper($nationalityStr) === 'SA';

        if (!preg_match('/^\d{10}$/', $nationalId)) {
            return response()->json([
                'success' => false,
                'message' => $isSaudi
                    ? 'رقم الهوية الوطنية يجب أن يتكون من 10 أرقام إنجليزية بالضبط.'
                    : 'رقم الإقامة يجب أن يتكون من 10 أرقام إنجليزية بالضبط.',
            ], 422);
        }
        if ($isSaudi && !str_starts_with($nationalId, '1')) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الهوية الوطنية للمواطن السعودي يجب أن يبدأ بالرقم 1.',
            ], 422);
        }
        if (!$isSaudi && !str_starts_with($nationalId, '2')) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الإقامة للمقيم غير السعودي يجب أن يبدأ بالرقم 2.',
            ], 422);
        }
        $checksumSum = 0;
        for ($ci = 0; $ci < 10; $ci++) {
            $d = (int) $nationalId[$ci];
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
                'message' => 'رقم الهوية / الإقامة غير صحيح (فشل التحقق الرقمي القياسي). يرجى التأكد من الرقم.',
            ], 422);
        }
        $duplicate = Beneficiary::where('tenant_id', $tenant->id)
            ->where('national_id', $nationalId)
            ->first();

        if ($duplicate) {
            return response()->json([
                'success' => false,
                'error_code' => 'DUPLICATE_NATIONAL_ID',
                'message' => 'رقم الهوية مسجل مسبقاً لدى هذه الجهة. يرجى استخدام خيار «دخول المستفيد» أو «متابعة حالة ملفي».',
            ], 422);
        }

        $dependentsInput = is_array($validated['dependents'] ?? null) ? $validated['dependents'] : [];
        $sonsCount = (int) ($validated['sons_count'] ?? 0);
        $daughtersCount = (int) ($validated['daughters_count'] ?? 0);
        $maritalStatus = $validated['marital_status'] ?? 'married';
        $expectedDependents = $sonsCount + $daughtersCount + ($maritalStatus === 'married' ? 1 : 0);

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
        $familyCount = max((int) ($validated['family_members_count'] ?? 1), $computedFamily, count($dependentsInput) + 1);
        $monthlyIncome = (float) ($validated['monthly_income'] ?? 0);
        $monthlyRent = (float) ($validated['monthly_rent_amount'] ?? 0);
        $monthlyExpenses = (float) ($validated['monthly_expenses'] ?? $monthlyRent);
        $povertyLine = 4000 + (max(0, $familyCount - 1) * 1000);
        $gap = max(0, $povertyLine - $monthlyIncome);

        $bfSeq = Beneficiary::where('tenant_id', $tenant->id)->count() + 1;
        do {
            $fileNumber = 'BF-' . date('Y') . '-' . str_pad((string) $bfSeq, 4, '0', STR_PAD_LEFT);
            $bfSeq++;
        } while (Beneficiary::where('tenant_id', $tenant->id)->where('file_number', $fileNumber)->exists());

        $appSeq = Beneficiary::where('tenant_id', $tenant->id)->whereNotNull('application_number')->count() + 1;
        do {
            $applicationNumber = 'APP-' . date('Y') . '-' . str_pad((string) $appSeq, 4, '0', STR_PAD_LEFT);
            $appSeq++;
        } while (Beneficiary::where('tenant_id', $tenant->id)->where('application_number', $applicationNumber)->exists());

        do {
            $cardCode = 'YMN-CRD-' . strtoupper(Str::random(8));
        } while (Beneficiary::where('card_code', $cardCode)->exists());

        $now = now();
        $hijriDate = $this->formatHijriDate($now);

        $lat = isset($validated['location_lat']) ? round((float) $validated['location_lat'], 7) : null;
        $lng = isset($validated['location_lng']) ? round((float) $validated['location_lng'], 7) : null;
        $locationMapUrl = ($lat !== null && $lng !== null)
            ? "https://www.google.com/maps?q={$lat},{$lng}"
            : null;

        // Categorized registration documents (supports single OR multiple files per category)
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
                    $storedPath = $uploaded->store("tenants/{$tenant->id}/beneficiaries/registration", 'public');
                    $suffix = count($filesList) > 1 ? ' (' . ($idx + 1) . ')' : '';
                    $attachments[] = [
                        'id' => (string) Str::uuid(),
                        'category' => $meta['category'],
                        'label' => $meta['label'] . $suffix,
                        'file_name' => $uploaded->getClientOriginalName(),
                        'url' => $hostBase . '/storage/' . $storedPath,
                        'uploaded_at' => $now->toIso8601String(),
                        'uploaded_by' => trim($validated['full_name']),
                        'review_status' => 'pending',
                    ];
                }
            }
        }

        $declarationAccepted = filter_var($validated['declaration_accepted'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $beneficiary = Beneficiary::create([
            'tenant_id' => $tenant->id,
            'file_number' => $fileNumber,
            'application_number' => $applicationNumber,
            'application_date_gregorian' => $now->toDateString(),
            'application_date_hijri' => $hijriDate,
            'full_name' => trim($validated['full_name']),
            'birth_date' => $validated['birth_date'] ?? null,
            'nationality' => $validated['nationality'] ?? null,
            'is_social_security_registered' => filter_var($validated['is_social_security_registered'] ?? false, FILTER_VALIDATE_BOOLEAN),
            'national_id' => $nationalId,
            'email' => strtolower(trim($validated['email'])),
            'phone' => trim($validated['phone']),
            'secondary_phone' => !empty($validated['secondary_phone']) ? trim($validated['secondary_phone']) : null,
            'city' => $validated['city'] ?? null,
            'district' => $validated['district'] ?? null,
            'street' => $validated['street'] ?? null,
            'building_number' => $validated['building_number'] ?? null,
            'nearby_landmark' => $validated['nearby_landmark'] ?? null,
            'location_lat' => $lat,
            'location_lng' => $lng,
            'location_map_url' => $locationMapUrl,
            'housing_type' => $validated['housing_type'] ?? null,
            'housing_other_details' => $validated['housing_other_details'] ?? null,
            'iban' => !empty($validated['iban']) ? strtoupper(trim($validated['iban'])) : null,
            'bank_name' => $validated['bank_name'] ?? null,
            'marital_status' => $maritalStatus,
            'family_members_count' => $familyCount,
            'sons_count' => $sonsCount,
            'daughters_count' => $daughtersCount,
            'monthly_income' => $monthlyIncome,
            'monthly_expenses' => $monthlyExpenses,
            'monthly_rent_amount' => $monthlyRent,
            'poverty_line_gap' => $gap,
            'social_status_category' => $validated['social_status_category'] ?? 'impoverished',
            'requested_aid_type' => $validated['requested_aid_type'] ?? null,
            'requested_aid_other_details' => $validated['requested_aid_other_details'] ?? null,
            'status' => 'pending_verification',
            'declaration_accepted' => $declarationAccepted,
            'declaration_accepted_at' => $declarationAccepted ? $now : null,
            'applicant_name' => !empty($validated['applicant_name']) ? trim($validated['applicant_name']) : trim($validated['full_name']),
            'applicant_signature' => $validated['applicant_signature'] ?? null,
            'received_at' => $now,
            'card_code' => $cardCode,
            'attachments_json' => count($attachments) > 0 ? $attachments : null,
        ]);

        // Auto-create linked AidRequest if requested_aid_type was selected during registration
        $linkedAidNumber = null;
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
            $mappedAidType = $aidMap[$validated['requested_aid_type']] ?? 'food_basket';
            $aidSeq = AidRequest::where('tenant_id', $tenant->id)->count() + 1;
            do {
                $linkedAidNumber = 'AID-' . date('Y') . '-' . str_pad((string) $aidSeq, 4, '0', STR_PAD_LEFT);
                $aidSeq++;
            } while (AidRequest::where('tenant_id', $tenant->id)->where('request_number', $linkedAidNumber)->exists());

            $aidNotes = $validated['requested_aid_type'] === 'other' && !empty($validated['requested_aid_other_details'])
                ? "طلب مساعدة (أخرى: {$validated['requested_aid_other_details']}) — مرتبط بطلب التسجيل {$applicationNumber}"
                : "طلب مساعدة مرتبط بطلب التسجيل رقم {$applicationNumber}";

            AidRequest::create([
                'tenant_id' => $tenant->id,
                'beneficiary_id' => $beneficiary->id,
                'request_number' => $linkedAidNumber,
                'aid_type' => $mappedAidType,
                'requested_amount' => $mappedAidType === 'rent_relief' && $monthlyRent > 0 ? $monthlyRent : 0,
                'recommended_amount' => 0,
                'disbursed_amount' => 0,
                'status' => 'committee_review',
                'research_report' => $aidNotes,
            ]);
        }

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
                $storedDepPath = $uploadedDepDoc->store("tenants/{$tenant->id}/beneficiaries/dependents", 'public');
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

        BeneficiaryStatusLog::create([
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'registered',
            'from_status' => null,
            'to_status' => 'pending_verification',
            'title' => 'تم تسجيل الملف وإحالته للتحقق',
            'notes' => "تم استلام طلب تسجيلك رقم {$applicationNumber} لدى {$tenant->ngo_name} وحالة الملف الآن «قيد التحقق».",
            'actor_name' => 'بوابة المستفيدين',
            'is_read' => false,
        ]);

        try {
            ActivityLog::record(
                $tenant->id,
                'beneficiaries',
                'create',
                "تسجيل مستفيد جديد عبر رابط/QR البوابة ({$fileNumber} / طلب {$applicationNumber}): {$beneficiary->full_name} — قيد التحقق",
                [
                    'beneficiary_id' => $beneficiary->id,
                    'file_number' => $fileNumber,
                    'application_number' => $applicationNumber,
                    'linked_aid_request' => $linkedAidNumber,
                    'source' => 'beneficiary_portal',
                ]
            );
        } catch (\Throwable) {}

        $token = $this->issueSession($tenant, $beneficiary);

        return response()->json([
            'success' => true,
            'message' => "تم استلام طلبك رقم ({$beneficiary->application_number}) بنجاح وهو الآن قيد التحقق لدى الجهة.",
            'data' => [
                'token' => $token,
                'file_number' => $beneficiary->file_number,
                'application_number' => $beneficiary->application_number,
                'application_date_gregorian' => $beneficiary->application_date_gregorian?->toDateString(),
                'application_date_hijri' => $beneficiary->application_date_hijri,
                'received_at' => $beneficiary->received_at?->toIso8601String(),
                'aid_request_number' => $linkedAidNumber,
                'status' => $beneficiary->status,
                'card_code' => $beneficiary->card_code,
            ],
        ], 201);
    }

    private function formatHijriDate(\Carbon\CarbonInterface $date): string
    {
        return \App\Support\HijriDate::format($date);
    }

    /**
     * 4. OTP-protected Beneficiary Login (strictly scoped to this NGO).
     */
    public function login(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        $validated = $request->validate([
            'national_id' => 'required|string|max:20',
            'email' => 'required|email|max:180',
            'otp_code' => 'required|string|size:6',
        ]);

        if ($err = $this->verifyOtpOrFail($tenant, $validated['email'], 'login', $validated['otp_code'])) {
            return $err;
        }

        $normEmail = strtolower(trim($validated['email']));
        $beneficiary = Beneficiary::where('tenant_id', $tenant->id)
            ->where('national_id', trim($validated['national_id']))
            ->whereRaw('LOWER(email) = ?', [$normEmail])
            ->first();

        if (!$beneficiary) {
            return response()->json([
                'success' => false,
                'message' => 'بيانات الدخول غير مطابقة لأي ملف لدى هذه الجهة.',
            ], 404);
        }

        self::ensureCardCode($beneficiary);
        $token = $this->issueSession($tenant, $beneficiary);

        return response()->json([
            'success' => true,
            'message' => 'تم تسجيل الدخول بنجاح.',
            'data' => [
                'token' => $token,
                'file_number' => $beneficiary->file_number,
                'status' => $beneficiary->status,
            ],
        ]);
    }

    /**
     * 5. Track beneficiary file status + rejection details + timeline via OTP.
     */
    public function trackStatus(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        $validated = $request->validate([
            'national_id' => 'required|string|max:20',
            'email' => 'required|email|max:180',
            'otp_code' => 'required|string|size:6',
        ]);

        if ($err = $this->verifyOtpOrFail($tenant, $validated['email'], 'track', $validated['otp_code'])) {
            return $err;
        }

        $normEmail = strtolower(trim($validated['email']));
        $beneficiary = Beneficiary::where('tenant_id', $tenant->id)
            ->where('national_id', trim($validated['national_id']))
            ->whereRaw('LOWER(email) = ?', [$normEmail])
            ->first();

        if (!$beneficiary) {
            return response()->json([
                'success' => false,
                'message' => 'لم يُعثر على ملف مطابق لدى هذه الجهة.',
            ], 404);
        }

        $timeline = BeneficiaryStatusLog::where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->orderByDesc('created_at')
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'file_number' => $beneficiary->file_number,
                'full_name' => $beneficiary->full_name,
                'national_id_masked' => self::maskNationalId($beneficiary->national_id),
                'status' => $beneficiary->status,
                'rejection_reason' => $beneficiary->rejection_reason,
                'rejected_at' => $beneficiary->rejected_at?->toIso8601String(),
                'correction_instructions' => $beneficiary->correction_instructions,
                'timeline' => $timeline,
            ],
        ]);
    }

    /**
     * 6. Full authenticated Beneficiary Dashboard payload (strictly isolated to own record).
     */
    public function me(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        $beneficiary = $this->authenticateSession($request, $tenant);
        if (!$beneficiary) {
            return response()->json(['success' => false, 'message' => 'انتهت الجلسة، يرجى تسجيل الدخول مجدداً.'], 401);
        }

        $cardCode = self::ensureCardCode($beneficiary);

        $relLabels = [
            'son' => 'ابن',
            'daughter' => 'ابنة',
            'spouse' => 'زوج / زوجة',
            'parent' => 'والد / والدة',
            'other' => 'تابع',
        ];
        $dependents = $beneficiary->dependents()->orderBy('id')->get()->map(function ($d) use ($relLabels) {
            return [
                'id' => $d->id,
                'full_name' => $d->dependent_name ?? $d->full_name ?? '—',
                'relationship' => $relLabels[$d->relationship] ?? ($d->relationship ?? '—'),
                'national_id_masked' => !empty($d->national_id) ? self::maskNationalId($d->national_id) : null,
                'birth_date' => $d->birth_date ? $d->birth_date->toDateString() : null,
                'has_disability' => (bool) ($d->has_disability ?? false),
            ];
        });

        $aidRequests = AidRequest::with(['disbursements' => fn ($q) => $q->orderBy('installment_number')])
            ->where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->orderByDesc('created_at')
            ->get()
            ->map(function (AidRequest $r) {
                $approved = (float) ($r->recommended_amount > 0 ? $r->recommended_amount : 0);
                $disbursed = (float) $r->disbursed_amount;
                return [
                    'id' => $r->id,
                    'request_number' => $r->request_number,
                    'aid_type' => $r->aid_type,
                    'status' => $r->status,
                    'requested_amount' => (float) $r->requested_amount,
                    'approved_amount' => $approved,
                    'disbursed_amount' => $disbursed,
                    'remaining_amount' => max(0, round($approved - $disbursed, 2)),
                    'installments_count' => (int) $r->installments_count,
                    'created_at' => $r->created_at?->toIso8601String(),
                    'disbursements' => $r->disbursements->map(fn ($d) => [
                        'id' => $d->id,
                        'installment_number' => $d->installment_number,
                        'amount' => (float) $d->amount,
                        'scheduled_date' => $d->due_date?->toDateString(),
                        'disbursed_at' => $d->disbursed_at?->toIso8601String(),
                        'status' => $d->status,
                        'voucher_number' => $d->reference_number,
                    ]),
                ];
            });

        $entitlements = BeneficiaryEntitlement::with(['inventoryItem:id,item_name,unit_of_measure'])
            ->where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->orderByDesc('created_at')
            ->get();

        $readyEntitlements = $entitlements->where('status', 'ready')->values()->map(fn ($e) => [
            'id' => $e->id,
            'entitlement_type' => $e->entitlement_type,
            'title' => $e->title,
            'quantity' => (float) $e->quantity,
            'unit' => $e->inventoryItem?->unit_of_measure,
            'amount' => (float) $e->amount,
            'pickup_code' => $e->pickup_code,
            'pickup_date' => $e->pickup_date?->toDateString(),
            'pickup_time_window' => $e->pickup_time_window,
            'pickup_location' => $e->pickup_location,
            'status' => $e->status,
            'notes' => $e->notes,
        ]);

        // Receipts history: delivered entitlements + directly disbursed cash installments not duplicated in entitlements
        $deliveredEntDisbIds = $entitlements->where('status', 'delivered')->pluck('aid_disbursement_id')->filter()->all();
        $receiptsFromEnt = $entitlements->where('status', 'delivered')->map(fn ($e) => [
            'id' => 'ent-' . $e->id,
            'type' => $e->entitlement_type,
            'title' => $e->title,
            'quantity' => (float) $e->quantity,
            'amount' => (float) $e->amount,
            'pickup_code' => $e->pickup_code,
            'delivered_at' => $e->delivered_at?->toIso8601String(),
            'delivered_by' => $e->delivered_by_name,
            'voucher_number' => $e->voucher_number,
            'pickup_location' => $e->pickup_location,
        ]);

        $directDisbursements = AidDisbursement::where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->where('status', 'disbursed')
            ->when(!empty($deliveredEntDisbIds), fn ($q) => $q->whereNotIn('id', $deliveredEntDisbIds))
            ->orderByDesc('disbursed_at')
            ->get()
            ->map(fn ($d) => [
                'id' => 'disb-' . $d->id,
                'type' => 'cash_disbursement',
                'title' => "دفعة مساعدة نقدية #{$d->installment_number}",
                'quantity' => 1,
                'amount' => (float) $d->amount,
                'pickup_code' => null,
                'delivered_at' => ($d->disbursed_at ?? $d->updated_at)?->toIso8601String(),
                'delivered_by' => 'الإدارة المالية',
                'voucher_number' => $d->reference_number,
                'pickup_location' => 'تحويل بنكي / صرف مباشر',
            ]);

        $receiptsHistory = $receiptsFromEnt->concat($directDisbursements)
            ->sortByDesc('delivered_at')
            ->values();

        // Upcoming appointments: scheduled installments + ready pickups
        $upcomingInstallments = AidDisbursement::where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->where('status', 'scheduled')
            ->orderBy('due_date')
            ->get()
            ->map(fn ($d) => [
                'id' => 'sched-' . $d->id,
                'kind' => 'cash_installment',
                'title' => "دفعة مساعدة مجدولة #{$d->installment_number}",
                'date' => $d->due_date?->toDateString(),
                'time_window' => null,
                'location' => 'تحويل بنكي / مقر الجمعية',
                'amount' => (float) $d->amount,
                'pickup_code' => null,
            ]);

        $upcomingPickups = $readyEntitlements->map(fn ($e) => [
            'id' => 'pick-' . $e['id'],
            'kind' => $e['entitlement_type'],
            'title' => $e['title'],
            'date' => $e['pickup_date'],
            'time_window' => $e['pickup_time_window'],
            'location' => $e['pickup_location'],
            'amount' => $e['amount'],
            'pickup_code' => $e['pickup_code'],
        ]);

        $upcomingAppointments = $upcomingPickups->concat($upcomingInstallments)->values();

        $logs = BeneficiaryStatusLog::where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->orderByDesc('created_at')
            ->limit(50)
            ->get();

        $profileRequests = BeneficiaryProfileRequest::where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->orderByDesc('created_at')
            ->limit(20)
            ->get();

        return response()->json([
            'success' => true,
            'data' => [
                'profile' => [
                    'id' => $beneficiary->id,
                    'file_number' => $beneficiary->file_number,
                    'email' => $beneficiary->email,
                    'card_code' => $cardCode,
                    'full_name' => $beneficiary->full_name,
                    'national_id_masked' => self::maskNationalId($beneficiary->national_id),
                    'phone' => $beneficiary->phone,
                    'city' => $beneficiary->city,
                    'housing_type' => $beneficiary->housing_type,
                    'iban_masked' => self::maskIban($beneficiary->iban),
                    'bank_name' => $beneficiary->bank_name,
                    'marital_status' => $beneficiary->marital_status,
                    'family_members_count' => (int) $beneficiary->family_members_count,
                    'monthly_income' => (float) $beneficiary->monthly_income,
                    'monthly_expenses' => (float) $beneficiary->monthly_expenses,
                    'social_status_category' => $beneficiary->social_status_category,
                    'status' => $beneficiary->status,
                    'rejection_reason' => $beneficiary->rejection_reason,
                    'rejected_at' => $beneficiary->rejected_at?->toIso8601String(),
                    'correction_instructions' => $beneficiary->correction_instructions,
                    'created_at' => $beneficiary->created_at?->toIso8601String(),
                ],
                'dependents' => $dependents,
                'aid_requests' => $aidRequests,
                'ready_entitlements' => $readyEntitlements,
                'receipts_history' => $receiptsHistory,
                'upcoming_appointments' => $upcomingAppointments,
                'timeline' => $logs,
                'unread_notifications_count' => $logs->where('is_read', false)->count(),
                'documents' => $beneficiary->attachments_json ?? [],
                'profile_requests' => $profileRequests,
            ],
        ]);
    }

    /**
     * 7. Submit a new aid request from inside the authenticated Beneficiary Dashboard.
     */
    public function submitAidRequest(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        $beneficiary = $this->authenticateSession($request, $tenant);
        if (!$beneficiary) {
            return response()->json(['success' => false, 'message' => 'يرجى تسجيل الدخول أولاً.'], 401);
        }

        $validated = $request->validate([
            'aid_type' => 'required|in:financial_cash,rent_relief,medical_support,educational,food_basket,emergency',
            'requested_amount' => 'required|numeric|min:1',
            'notes' => 'nullable|string|max:1000',
        ]);

        $reqSeq = AidRequest::where('tenant_id', $tenant->id)->count() + 1;
        do {
            $requestNumber = 'REQ-' . date('Y') . '-' . str_pad((string) $reqSeq, 4, '0', STR_PAD_LEFT);
            $reqSeq++;
        } while (AidRequest::where('tenant_id', $tenant->id)->where('request_number', $requestNumber)->exists());

        $familyPovertyLine = 4000 + (max(0, ((int) $beneficiary->family_members_count) - 1) * 1000);
        $gap = max(0, $familyPovertyLine - (float) $beneficiary->monthly_income);
        $deficit = max(0, (float) $beneficiary->monthly_expenses - (float) $beneficiary->monthly_income);
        $gapRatio = $familyPovertyLine > 0 ? min(1, $gap / $familyPovertyLine) : 0;
        $needScore = (int) min(100, max(10, round(($gapRatio * 65) + min(25, ($deficit / 200)) + ($beneficiary->family_members_count >= 5 ? 10 : 0))));

        $aidRequest = AidRequest::create([
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $beneficiary->id,
            'request_number' => $requestNumber,
            'aid_type' => $validated['aid_type'],
            'requested_amount' => (float) $validated['requested_amount'],
            'recommended_amount' => 0.00,
            'need_score' => $needScore,
            'installments_count' => 1,
            'disbursed_amount' => 0.00,
            'status' => 'committee_review',
            'research_report' => 'طلب من لوحة المستفيد' . (!empty($validated['notes']) ? ' — ' . $validated['notes'] : ''),
        ]);

        BeneficiaryStatusLog::create([
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'aid_requested',
            'title' => "تقديم طلب مساعدة جديد ({$requestNumber})",
            'notes' => "المبلغ المطلوب: {$validated['requested_amount']} ر.س — قيد دراسة اللجنة.",
            'actor_name' => $beneficiary->full_name,
            'is_read' => true,
        ]);

        try {
            ActivityLog::record(
                $tenant->id,
                'beneficiaries',
                'create',
                "تقديم طلب مساعدة ({$requestNumber}) من لوحة المستفيد {$beneficiary->full_name} بمبلغ {$validated['requested_amount']} ر.س",
                ['aid_request_id' => $aidRequest->id, 'beneficiary_id' => $beneficiary->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم تسجيل طلب المساعدة ({$requestNumber}) وإحالته للجنة بنجاح.",
            'data' => $aidRequest,
        ], 201);
    }

    /**
     * 8. Upload supporting document from Beneficiary Dashboard.
     */
    public function uploadDocument(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        $beneficiary = $this->authenticateSession($request, $tenant);
        if (!$beneficiary) {
            return response()->json(['success' => false, 'message' => 'يرجى تسجيل الدخول أولاً.'], 401);
        }

        $validated = $request->validate([
            'document_label' => 'required|string|max:120',
            'file' => 'required|file|mimes:pdf,jpg,jpeg,png|max:5120',
        ]);

        $path = $request->file('file')->store("beneficiary-docs/{$tenant->id}/{$beneficiary->id}", 'public');
        $hostBase = rtrim($request->getSchemeAndHttpHost() ?: (string) config('app.url'), '/');
        $attachments = is_array($beneficiary->attachments_json) ? $beneficiary->attachments_json : [];
        $item = [
            'id' => Str::uuid()->toString(),
            'label' => trim($validated['document_label']),
            'file_name' => $request->file('file')->getClientOriginalName(),
            'url' => $hostBase . '/storage/' . $path,
            'uploaded_at' => now()->toIso8601String(),
            'uploaded_by' => 'beneficiary',
            'review_status' => 'pending',
            'review_notes' => null,
            'reviewed_at' => null,
            'reviewed_by' => null,
        ];
        $attachments[] = $item;
        $beneficiary->attachments_json = $attachments;
        $beneficiary->save();

        BeneficiaryStatusLog::create([
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'document_uploaded',
            'title' => "رفع مستند: {$item['label']}",
            'notes' => "تم إرفاق الملف ({$item['file_name']}) بنجاح.",
            'actor_name' => $beneficiary->full_name,
            'is_read' => true,
        ]);

        try {
            ActivityLog::record(
                $tenant->id,
                'beneficiaries',
                'update',
                "رفع مستند ({$item['label']}) من قِبل المستفيد {$beneficiary->full_name}",
                ['beneficiary_id' => $beneficiary->id, 'file_name' => $item['file_name']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم رفع المستند وإرفاقه بملفك بنجاح.',
            'data' => $item,
        ], 201);
    }

    /**
     * 9. Submit a profile update request (reviewed by NGO staff before applying).
     */
    public function submitProfileRequest(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }

        $beneficiary = $this->authenticateSession($request, $tenant);
        if (!$beneficiary) {
            return response()->json(['success' => false, 'message' => 'يرجى تسجيل الدخول أولاً.'], 401);
        }

        $validated = $request->validate([
            'changes' => 'required|array|min:1',
            'changes.email' => 'nullable|email|max:180',
            'changes.phone' => 'nullable|string|max:25',
            'changes.city' => 'nullable|string|max:120',
            'changes.housing_type' => 'nullable|string|max:80',
            'changes.marital_status' => 'nullable|in:married,single,widowed,divorced',
            'changes.family_members_count' => 'nullable|integer|min:1|max:30',
            'changes.monthly_income' => 'nullable|numeric|min:0',
            'changes.monthly_expenses' => 'nullable|numeric|min:0',
            'changes.iban' => 'nullable|string|max:34',
            'changes.bank_name' => 'nullable|string|max:100',
            'reason' => 'nullable|string|max:500',
        ]);

        $cleanChanges = array_filter($validated['changes'], fn ($v) => $v !== null && $v !== '');
        if (empty($cleanChanges)) {
            return response()->json(['success' => false, 'message' => 'يرجى إدخال حقل واحد على الأقل للتعديل.'], 422);
        }

        $req = BeneficiaryProfileRequest::create([
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $beneficiary->id,
            'requested_changes_json' => $cleanChanges,
            'reason' => $validated['reason'] ?? null,
            'status' => 'pending',
        ]);

        BeneficiaryStatusLog::create([
            'tenant_id' => $tenant->id,
            'beneficiary_id' => $beneficiary->id,
            'event_type' => 'profile_update_requested',
            'title' => 'طلب تعديل بيانات الملف',
            'notes' => 'تم إرسال طلب التعديل وهو بانتظار مراجعة موظف الجمعية.',
            'actor_name' => $beneficiary->full_name,
            'is_read' => true,
        ]);

        try {
            ActivityLog::record(
                $tenant->id,
                'beneficiaries',
                'create',
                "طلب تعديل بيانات من المستفيد {$beneficiary->full_name} (#{$beneficiary->file_number})",
                ['profile_request_id' => $req->id, 'beneficiary_id' => $beneficiary->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => 'تم إرسال طلب تعديل البيانات لمراجعة موظف الجهة.',
            'data' => $req,
        ], 201);
    }

    public function markNotificationsRead(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        if (!$tenant) {
            return response()->json(['success' => false, 'message' => 'الجهة غير موجودة.'], 404);
        }
        $beneficiary = $this->authenticateSession($request, $tenant);
        if (!$beneficiary) {
            return response()->json(['success' => false, 'message' => 'غير مصرح.'], 401);
        }

        BeneficiaryStatusLog::where('tenant_id', $tenant->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->where('is_read', false)
            ->update(['is_read' => true]);

        return response()->json(['success' => true]);
    }

    public function logout(Request $request, string $slug): JsonResponse
    {
        $tenant = $this->resolveTenant($slug);
        $rawToken = trim((string) $request->header('X-Beneficiary-Token', ''));
        if ($tenant && $rawToken !== '') {
            DB::table('beneficiary_sessions')
                ->where('tenant_id', $tenant->id)
                ->where('token_hash', hash('sha256', $rawToken))
                ->delete();
        }
        return response()->json(['success' => true]);
    }
}
