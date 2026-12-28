<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\ActivityLog;
use App\Models\Beneficiary;
use App\Models\BeneficiaryDependent;
use App\Models\BeneficiaryStatusLog;
use App\Models\CostCenter;
use App\Models\DistributionBlockedAttempt;
use App\Models\DistributionDelivery;
use App\Models\DistributionProgram;
use App\Models\InventoryItem;
use App\Models\InventoryTransaction;
use App\Models\Warehouse;
use App\Services\AccountingPostingService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DistributionProgramController extends Controller
{
    private function maskId(?string $raw): ?string
    {
        if (!$raw) {
            return null;
        }
        $clean = trim($raw);
        if (strlen($clean) <= 4) {
            return str_repeat('*', strlen($clean));
        }
        return substr($clean, 0, 2) . str_repeat('*', max(4, strlen($clean) - 4)) . substr($clean, -2);
    }

    private function normalizeDigits(string $raw): string
    {
        return strtr(trim($raw), ['٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9']);
    }

    private function relationLabel(?string $rel): string
    {
        return match (strtolower((string) $rel)) {
            'spouse' => 'زوج / زوجة',
            'son' => 'ابن',
            'daughter' => 'ابنة',
            'parent' => 'والد / والدة',
            'head' => 'رب الأسرة',
            default => 'فرد أسرة',
        };
    }

    /**
     * Compute period bounds and period_key for a program + beneficiary.
     */
    private function checkEligibility(DistributionProgram $program, Beneficiary $beneficiary): array
    {
        $now = now();
        $entitledQty = ((int) $beneficiary->family_members_count > (int) $program->double_basket_threshold) ? 2 : 1;

        if ($beneficiary->status !== 'active') {
            return [
                'eligible' => false,
                'reason' => 'inactive_family',
                'status_label' => 'ملف العائلة غير مفعّل (' . ($beneficiary->status === 'pending_verification' ? 'قيد التحقق' : $beneficiary->status) . ')',
                'entitled_quantity' => $entitledQty,
                'last_delivery' => null,
                'next_eligible_at' => null,
                'period_key' => $now->format('Y-m'),
            ];
        }

        $lastDelivery = DistributionDelivery::with('warehouse:id,name')
            ->where('tenant_id', $program->tenant_id)
            ->where('program_id', $program->id)
            ->where('beneficiary_id', $beneficiary->id)
            ->where('status', 'delivered')
            ->orderByDesc('delivered_at')
            ->first();

        if ($program->period_mode === 'fixed_cycle' && $program->cycle_start_date && $program->cycle_end_date) {
            $start = Carbon::parse($program->cycle_start_date)->startOfDay();
            $end = Carbon::parse($program->cycle_end_date)->endOfDay();
            $periodKey = $start->toDateString() . '_' . $end->toDateString();

            $deliveredInCycle = DistributionDelivery::with('warehouse:id,name')
                ->where('tenant_id', $program->tenant_id)
                ->where('program_id', $program->id)
                ->where('beneficiary_id', $beneficiary->id)
                ->where('status', 'delivered')
                ->whereBetween('delivered_at', [$start, $end])
                ->orderByDesc('delivered_at')
                ->first();

            if ($deliveredInCycle) {
                $nextEligible = $end->copy()->addDay()->toDateString();
                return [
                    'eligible' => false,
                    'reason' => 'already_delivered_in_period',
                    'status_label' => 'استلم هذه الفترة',
                    'entitled_quantity' => $entitledQty,
                    'last_delivery' => $deliveredInCycle,
                    'next_eligible_at' => $nextEligible,
                    'period_key' => $periodKey,
                ];
            }

            return [
                'eligible' => true,
                'reason' => null,
                'status_label' => 'يستحق الآن',
                'entitled_quantity' => $entitledQty,
                'last_delivery' => $lastDelivery,
                'next_eligible_at' => $end->copy()->addDay()->toDateString(),
                'period_key' => $periodKey,
            ];
        }

        // Rolling from last delivery (period_days)
        $periodDays = max(1, (int) $program->period_days);
        $periodKey = $now->format('Y-m-d');

        if ($lastDelivery) {
            $nextEligibleDate = Carbon::parse($lastDelivery->delivered_at)->addDays($periodDays);
            if ($now->lt($nextEligibleDate)) {
                return [
                    'eligible' => false,
                    'reason' => 'already_delivered_in_period',
                    'status_label' => 'استلم هذه الفترة',
                    'entitled_quantity' => $entitledQty,
                    'last_delivery' => $lastDelivery,
                    'next_eligible_at' => $nextEligibleDate->toDateString(),
                    'period_key' => $periodKey,
                ];
            }
        }

        return [
            'eligible' => true,
            'reason' => null,
            'status_label' => 'يستحق الآن',
            'entitled_quantity' => $entitledQty,
            'last_delivery' => $lastDelivery,
            'next_eligible_at' => $now->copy()->addDays($periodDays)->toDateString(),
            'period_key' => $periodKey,
        ];
    }

    /**
     * List all distribution programs for the tenant + current staff's today delivery count (Items 2, 7).
     */
    public function programs(Request $request): JsonResponse
    {
        $user = $request->user();
        $tenantId = (int) $user->tenant_id;
        $programs = DistributionProgram::with([
            'inventoryItem:id,item_code,item_name,current_stock,unit_of_measure,estimated_unit_value,warehouse_id',
            'warehouse:id,code,name,city',
        ])
            ->where('tenant_id', $tenantId)
            ->orderByDesc('is_default')
            ->orderByDesc('is_active')
            ->orderBy('id')
            ->get();

        $myTodayCount = DistributionDelivery::where('tenant_id', $tenantId)
            ->where('delivered_by_user_id', $user->id)
            ->where('status', 'delivered')
            ->whereDate('delivered_at', now()->toDateString())
            ->count();

        return response()->json([
            'success' => true,
            'data' => $programs,
            'my_delivered_today_count' => $myTodayCount,
        ]);
    }

    /**
     * Create a new distribution program (Item 2, 10 & 11).
     */
    public function storeProgram(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $validated = $request->validate([
            'name' => 'required|string|max:180',
            'inventory_item_id' => 'required|exists:inventory_items,id',
            'warehouse_id' => 'required|exists:warehouses,id',
            'period_days' => 'required|integer|min:1|max:365',
            'period_mode' => 'required|in:rolling_from_last,fixed_cycle',
            'cycle_start_date' => 'nullable|date',
            'cycle_end_date' => 'nullable|date|after_or_equal:cycle_start_date',
            'double_basket_threshold' => 'required|integer|min:1|max:30',
            'low_stock_alert_threshold' => 'nullable|integer|min:0|max:10000',
            'is_active' => 'nullable|boolean',
            'is_default' => 'nullable|boolean',
        ]);

        $setDefault = (bool) ($validated['is_default'] ?? false);
        if (!$setDefault && !DistributionProgram::where('tenant_id', $tenantId)->where('is_default', true)->exists()) {
            $setDefault = true;
        }
        if ($setDefault) {
            DistributionProgram::where('tenant_id', $tenantId)->update(['is_default' => false]);
        }

        $program = DistributionProgram::create([
            'tenant_id' => $tenantId,
            'name' => trim($validated['name']),
            'inventory_item_id' => (int) $validated['inventory_item_id'],
            'warehouse_id' => (int) $validated['warehouse_id'],
            'period_days' => (int) $validated['period_days'],
            'period_mode' => $validated['period_mode'],
            'cycle_start_date' => $validated['cycle_start_date'] ?? null,
            'cycle_end_date' => $validated['cycle_end_date'] ?? null,
            'double_basket_threshold' => (int) $validated['double_basket_threshold'],
            'low_stock_alert_threshold' => (int) ($validated['low_stock_alert_threshold'] ?? 20),
            'is_active' => $setDefault ? true : ($validated['is_active'] ?? true),
            'is_default' => $setDefault,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم حفظ برنامج التوزيع بنجاح.',
            'data' => $program->load(['inventoryItem:id,item_code,item_name,current_stock', 'warehouse:id,name']),
        ], 201);
    }

    /**
     * Update an existing distribution program.
     */
    public function updateProgram(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $program = DistributionProgram::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'name' => 'required|string|max:180',
            'inventory_item_id' => 'required|exists:inventory_items,id',
            'warehouse_id' => 'required|exists:warehouses,id',
            'period_days' => 'required|integer|min:1|max:365',
            'period_mode' => 'required|in:rolling_from_last,fixed_cycle',
            'cycle_start_date' => 'nullable|date',
            'cycle_end_date' => 'nullable|date|after_or_equal:cycle_start_date',
            'double_basket_threshold' => 'required|integer|min:1|max:30',
            'low_stock_alert_threshold' => 'nullable|integer|min:0|max:10000',
            'is_active' => 'nullable|boolean',
            'is_default' => 'nullable|boolean',
        ]);

        if (!empty($validated['is_default'])) {
            DistributionProgram::where('tenant_id', $tenantId)->where('id', '!=', $program->id)->update(['is_default' => false]);
            $validated['is_active'] = true;
        }

        $program->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث برنامج التوزيع بنجاح.',
            'data' => $program->fresh(['inventoryItem:id,item_code,item_name,current_stock', 'warehouse:id,name']),
        ]);
    }

    /**
     * Set a distribution program as the active default program for delivery (Item 2).
     */
    public function setDefaultProgram(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $program = DistributionProgram::where('tenant_id', $tenantId)->findOrFail($id);

        DB::transaction(function () use ($tenantId, $program) {
            DistributionProgram::where('tenant_id', $tenantId)->update(['is_default' => false]);
            $program->update(['is_default' => true, 'is_active' => true]);
        });

        return response()->json([
            'success' => true,
            'message' => "تم تفعيل البرنامج «{$program->name}» كبرنامج التوزيع الافتراضي ({$program->period_days} يومًا).",
            'data' => $program->fresh(['inventoryItem:id,item_code,item_name,current_stock', 'warehouse:id,name']),
        ]);
    }

    /**
     * Toggle active/inactive status of a distribution program (Item 2).
     */
    public function toggleProgram(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $program = DistributionProgram::where('tenant_id', $tenantId)->findOrFail($id);

        $newActive = !$program->is_active;
        $program->update([
            'is_active' => $newActive,
            'is_default' => $newActive ? $program->is_default : false,
        ]);

        if (!$newActive && !DistributionProgram::where('tenant_id', $tenantId)->where('is_default', true)->exists()) {
            $next = DistributionProgram::where('tenant_id', $tenantId)->where('is_active', true)->orderBy('id')->first();
            if ($next) {
                $next->update(['is_default' => true]);
            }
        }

        return response()->json([
            'success' => true,
            'message' => $newActive ? "تم تفعيل البرنامج «{$program->name}»." : "تم تعطيل البرنامج «{$program->name}».",
            'data' => $program->fresh(['inventoryItem:id,item_code,item_name,current_stock', 'warehouse:id,name']),
        ]);
    }

    /**
     * Delete a distribution program — blocked if it has non-reversed deliveries (Item 2).
     */
    public function deleteProgram(Request $request, int $id): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $program = DistributionProgram::where('tenant_id', $tenantId)->findOrFail($id);

        $hasActiveDeliveries = DistributionDelivery::where('tenant_id', $tenantId)
            ->where('program_id', $program->id)
            ->where('status', 'delivered')
            ->exists();

        if ($hasActiveDeliveries) {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن حذف برنامج لديه تسليمات غير معكوسة. يمكنك تعطيله أو عكس تسليماته أولاً.',
            ], 422);
        }

        $name = $program->name;
        DB::transaction(function () use ($tenantId, $program) {
            DistributionBlockedAttempt::where('tenant_id', $tenantId)->where('program_id', $program->id)->delete();
            DistributionDelivery::where('tenant_id', $tenantId)->where('program_id', $program->id)->delete();
            $program->delete();

            if (!DistributionProgram::where('tenant_id', $tenantId)->where('is_default', true)->exists()) {
                $next = DistributionProgram::where('tenant_id', $tenantId)->where('is_active', true)->orderBy('id')->first();
                if ($next) {
                    $next->update(['is_default' => true]);
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => "تم حذف برنامج التوزيع «{$name}» بنجاح.",
        ]);
    }

    /**
     * STEP 1 of 2-Step Delivery: Verify Family by Head ID, Dependent ID, BEN File Number, or Card Code (Items 6, 7, 9, 11, 12).
     */
    public function verify(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $rawQuery = trim((string) $request->input('query', $request->query('query', '')));
        if ($rawQuery === '') {
            return response()->json(['success' => false, 'message' => 'يرجى مسح الباركود أو إدخال رقم الهوية أو رقم العائلة (BEN).'], 422);
        }

        $programId = $request->input('program_id') ?: $request->query('program_id');
        $program = $programId
            ? DistributionProgram::with(['inventoryItem', 'warehouse'])->where('tenant_id', $tenantId)->find($programId)
            : DistributionProgram::with(['inventoryItem', 'warehouse'])->where('tenant_id', $tenantId)->where('is_active', true)->orderByDesc('is_default')->orderBy('id')->first();

        if (!$program) {
            return response()->json(['success' => false, 'message' => 'لا يوجد برنامج توزيع مفعّل. يرجى إعداد برنامج توزيع أولاً.'], 422);
        }

        $normalized = $this->normalizeDigits($rawQuery);
        $upper = strtoupper($rawQuery);

        $beneficiary = null;
        $matchedRecipient = null;
        $matchMethod = 'file_number';

        // 1. Match by Card Code or BEN File Number
        $beneficiary = Beneficiary::with('dependents')
            ->where('tenant_id', $tenantId)
            ->where(function ($q) use ($upper, $rawQuery) {
                $q->where('file_number', $upper)
                    ->orWhere('file_number', $rawQuery)
                    ->orWhere('card_code', $upper)
                    ->orWhere('card_code', $rawQuery);
            })
            ->first();

        if ($beneficiary) {
            $matchMethod = str_starts_with($upper, 'YMN-CRD') ? 'family_card' : 'file_number';
            $matchedRecipient = [
                'name' => $beneficiary->full_name,
                'relation' => 'رب الأسرة',
                'national_id_masked' => $this->maskId($beneficiary->national_id),
                'is_registered_member' => true,
            ];
        }

        // 2. Match by Head of Household National ID
        if (!$beneficiary && preg_match('/^\d{8,15}$/', $normalized)) {
            $beneficiary = Beneficiary::with('dependents')
                ->where('tenant_id', $tenantId)
                ->where('national_id', $normalized)
                ->first();
            if ($beneficiary) {
                $matchMethod = 'head_national_id';
                $matchedRecipient = [
                    'name' => $beneficiary->full_name,
                    'relation' => 'رب الأسرة',
                    'national_id_masked' => $this->maskId($beneficiary->national_id),
                    'is_registered_member' => true,
                ];
            }
        }

        // 3. Match by ANY Registered Family Dependent National ID (Item 9!)
        if (!$beneficiary && preg_match('/^\d{8,15}$/', $normalized)) {
            $dep = BeneficiaryDependent::where('national_id', $normalized)
                ->whereHas('beneficiary', fn ($q) => $q->where('tenant_id', $tenantId))
                ->with('beneficiary.dependents')
                ->first();
            if ($dep && $dep->beneficiary) {
                $beneficiary = $dep->beneficiary;
                $matchMethod = 'dependent_national_id';
                $matchedRecipient = [
                    'name' => $dep->dependent_name,
                    'relation' => $this->relationLabel($dep->relationship),
                    'national_id_masked' => $this->maskId($dep->national_id),
                    'is_registered_member' => true,
                ];
            }
        }

        if (!$beneficiary) {
            return response()->json([
                'success' => false,
                'message' => 'لم يُعثر على عائلة مسجلة بهذا الرقم أو الباركود في سجلات الجمعية.',
            ], 404);
        }

        $elig = $this->checkEligibility($program, $beneficiary);

        // Log rejected duplicate attempt immediately if already delivered in period (Item 12 & 18)
        if (!$elig['eligible'] && $elig['reason'] === 'already_delivered_in_period') {
            DistributionBlockedAttempt::create([
                'tenant_id' => $tenantId,
                'program_id' => $program->id,
                'beneficiary_id' => $beneficiary->id,
                'attempted_query' => Str::limit($rawQuery, 110),
                'reason' => 'already_delivered_in_period',
                'attempted_by_user_id' => $request->user()->id,
                'attempted_by_name' => $request->user()->name,
                'attempted_at' => now(),
            ]);
        }

        $todayCount = DistributionDelivery::where('tenant_id', $tenantId)
            ->where('delivered_by_user_id', $request->user()->id)
            ->where('status', 'delivered')
            ->whereDate('delivered_at', now()->toDateString())
            ->count();

        $availableStock = (int) ($program->inventoryItem?->current_stock ?? 0);

        return response()->json([
            'success' => true,
            'data' => [
                'match_method' => $matchMethod,
                'family' => [
                    'id' => $beneficiary->id,
                    'file_number' => $beneficiary->file_number,
                    'card_code' => $beneficiary->card_code,
                    'full_name' => $beneficiary->full_name,
                    'family_members_count' => (int) $beneficiary->family_members_count,
                    'status' => $beneficiary->status,
                    'dependents' => $beneficiary->dependents->map(fn ($d) => [
                        'id' => $d->id,
                        'name' => $d->dependent_name,
                        'relation' => $this->relationLabel($d->relationship),
                        'national_id_masked' => $this->maskId($d->national_id),
                    ])->values(),
                ],
                'recipient' => $matchedRecipient,
                'program' => [
                    'id' => $program->id,
                    'name' => $program->name,
                    'warehouse_name' => $program->warehouse?->name ?: 'المستودع الرئيسي',
                    'item_name' => $program->inventoryItem?->item_name ?: 'سلة غذائية',
                    'available_stock' => $availableStock,
                    'double_basket_threshold' => (int) $program->double_basket_threshold,
                    'period_days' => (int) $program->period_days,
                ],
                'entitled_quantity' => $elig['entitled_quantity'],
                'entitled_label' => $elig['entitled_quantity'] >= 2 ? 'سلتان (2)' : 'سلة واحدة (1)',
                'eligible' => $elig['eligible'] && $availableStock >= $elig['entitled_quantity'],
                'insufficient_stock' => $availableStock < $elig['entitled_quantity'],
                'status_label' => $availableStock < $elig['entitled_quantity'] && $elig['eligible']
                    ? 'المخزون غير كافٍ في المستودع'
                    : $elig['status_label'],
                'reason' => $elig['reason'],
                'next_eligible_at' => $elig['next_eligible_at'],
                'last_delivery' => $elig['last_delivery'] ? [
                    'id' => $elig['last_delivery']->id,
                    'pickup_code' => $elig['last_delivery']->pickup_code,
                    'delivered_at' => optional($elig['last_delivery']->delivered_at)->toIso8601String(),
                    'recipient_name' => $elig['last_delivery']->recipient_name,
                    'recipient_relation' => $elig['last_delivery']->recipient_relation,
                    'quantity' => $elig['last_delivery']->quantity,
                    'warehouse_name' => $elig['last_delivery']->warehouse?->name ?: '—',
                    'delivered_by_name' => $elig['last_delivery']->delivered_by_name,
                ] : null,
                'delivered_today_count' => $todayCount,
            ],
        ]);
    }

    /**
     * STEP 2 of 2-Step Delivery: One-Click Atomic Delivery (Items 5, 6, 8, 9, 11, 12).
     */
    public function deliver(Request $request): JsonResponse
    {
        $user = $request->user();
        $tenantId = (int) $user->tenant_id;

        $validated = $request->validate([
            'beneficiary_id' => 'required|exists:beneficiaries,id',
            'program_id' => 'nullable|exists:distribution_programs,id',
            'recipient_name' => 'nullable|string|max:180',
            'recipient_relation' => 'nullable|string|max:80',
            'recipient_national_id_masked' => 'nullable|string|max:30',
            'is_supervisor_override' => 'nullable|boolean',
            'override_reason' => 'nullable|string|max:400',
        ]);

        $isOverride = (bool) ($validated['is_supervisor_override'] ?? false);
        if ($isOverride) {
            $isSupervisor = in_array($user->user_type, ['admin', 'super_admin'], true) || $user->hasRole('admin');
            if (!$isSupervisor) {
                return response()->json([
                    'success' => false,
                    'message' => 'استثناء التسليم لغير المسجلين في العائلة يتطلب صلاحية مشرف فقط.',
                ], 403);
            }
            if (trim((string) ($validated['override_reason'] ?? '')) === '' || trim((string) ($validated['recipient_name'] ?? '')) === '') {
                return response()->json([
                    'success' => false,
                    'message' => 'يرجى كتابة اسم المستلم وسبب استثناء المشرف.',
                ], 422);
            }
        }

        return DB::transaction(function () use ($tenantId, $user, $validated, $isOverride) {
            // Lock beneficiary row centrally across ALL warehouses & points of delivery!
            $beneficiary = Beneficiary::where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->findOrFail($validated['beneficiary_id']);

            $program = !empty($validated['program_id'])
                ? DistributionProgram::where('tenant_id', $tenantId)->findOrFail($validated['program_id'])
                : DistributionProgram::where('tenant_id', $tenantId)->where('is_active', true)->orderByDesc('is_default')->orderBy('id')->first();

            if (!$program || !$program->inventory_item_id) {
                return response()->json(['success' => false, 'message' => 'برنامج التوزيع غير مكتمل الإعداد.'], 422);
            }

            $elig = $this->checkEligibility($program, $beneficiary);
            if (!$elig['eligible']) {
                DistributionBlockedAttempt::create([
                    'tenant_id' => $tenantId,
                    'program_id' => $program->id,
                    'beneficiary_id' => $beneficiary->id,
                    'attempted_query' => $beneficiary->file_number,
                    'reason' => $elig['reason'] ?: 'already_delivered_in_period',
                    'attempted_by_user_id' => $user->id,
                    'attempted_by_name' => $user->name,
                    'attempted_at' => now(),
                ]);
                return response()->json([
                    'success' => false,
                    'message' => $elig['status_label'] . ($elig['next_eligible_at'] ? " — الاستحقاق التالي: {$elig['next_eligible_at']}" : ''),
                ], 422);
            }

            $qty = (int) $elig['entitled_quantity'];

            // Lock inventory item row atomically
            $item = InventoryItem::where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->findOrFail($program->inventory_item_id);

            if ((int) $item->current_stock < $qty) {
                return response()->json([
                    'success' => false,
                    'message' => "المخزون المتاح ({$item->current_stock}) غير كافٍ لصرف ({$qty}) سلة.",
                ], 422);
            }

            $item->current_stock = (int) $item->current_stock - $qty;
            $item->save();

            do {
                $pickupCode = 'DLV-' . strtoupper(Str::random(4)) . '-' . strtoupper(Str::random(4));
            } while (DistributionDelivery::where('pickup_code', $pickupCode)->exists());

            $recipientName = trim((string) ($validated['recipient_name'] ?? '')) ?: $beneficiary->full_name;
            $recipientRelation = $isOverride
                ? 'استثناء مشرف'
                : (trim((string) ($validated['recipient_relation'] ?? '')) ?: 'رب الأسرة');
            $recipientIdMasked = $validated['recipient_national_id_masked'] ?? $this->maskId($beneficiary->national_id);

            $unitCost = (float) ($item->estimated_unit_value ?? 0);
            $totalCost = round($unitCost * $qty, 2);

            // Single inventory transaction for full quantity (1 or 2) linked to BEN, recipient & pickup code!
            $tx = InventoryTransaction::create([
                'tenant_id' => $tenantId,
                'item_id' => $item->id,
                'beneficiary_id' => $beneficiary->id,
                'source_warehouse_id' => $program->warehouse_id ?: $item->warehouse_id,
                'pickup_code' => $pickupCode,
                'recipient_name' => $recipientName,
                'transaction_type' => 'out_aid',
                'quantity' => $qty,
                'unit_cost' => $unitCost,
                'notes' => "تسليم {$qty} سلة للعائلة {$beneficiary->file_number} ({$beneficiary->full_name}) — المستلم: {$recipientName} ({$recipientRelation}) — كود: {$pickupCode}",
                'created_by' => $user->id,
            ]);

            $costCenterId = CostCenter::where('tenant_id', $tenantId)->where('category', 'program')->value('id')
                ?? CostCenter::where('tenant_id', $tenantId)->where('is_active', true)->value('id');

            $je = $unitCost > 0
                ? AccountingPostingService::postInventoryTransaction($tx, $item, $unitCost, $costCenterId, $user->id)
                : null;

            $delivery = DistributionDelivery::create([
                'tenant_id' => $tenantId,
                'program_id' => $program->id,
                'beneficiary_id' => $beneficiary->id,
                'warehouse_id' => $program->warehouse_id ?: $item->warehouse_id,
                'inventory_item_id' => $item->id,
                'inventory_transaction_id' => $tx->id,
                'journal_entry_id' => $je?->id,
                'pickup_code' => $pickupCode,
                'quantity' => $qty,
                'unit_cost' => $unitCost,
                'total_cost' => $totalCost,
                'recipient_name' => $recipientName,
                'recipient_relation' => $recipientRelation,
                'recipient_national_id_masked' => $recipientIdMasked,
                'is_supervisor_override' => $isOverride,
                'override_reason' => $isOverride ? trim((string) $validated['override_reason']) : null,
                'override_by_user_id' => $isOverride ? $user->id : null,
                'delivered_by_user_id' => $user->id,
                'delivered_by_name' => $user->name,
                'delivered_at' => now(),
                'period_key' => $elig['period_key'],
                'next_eligible_at' => $elig['next_eligible_at'],
                'status' => 'delivered',
            ]);

            BeneficiaryStatusLog::create([
                'tenant_id' => $tenantId,
                'beneficiary_id' => $beneficiary->id,
                'event_type' => 'basket_delivered',
                'title' => "تسليم {$qty} سلة ({$program->name})",
                'notes' => "المستلم: {$recipientName} ({$recipientRelation}) — الكود: {$pickupCode} — المنفذ: {$user->name}",
                'actor_name' => $user->name,
                'is_read' => false,
            ]);

            try {
                ActivityLog::record(
                    $tenantId,
                    'distribution',
                    'approve',
                    "تسليم {$qty} سلة للعائلة {$beneficiary->file_number} ({$beneficiary->full_name}) — المستلم: {$recipientName} — الكود: {$pickupCode} — المنفذ: {$user->name}",
                    ['delivery_id' => $delivery->id, 'beneficiary_id' => $beneficiary->id, 'quantity' => $qty, 'journal_entry' => $je?->entry_number]
                );
            } catch (\Throwable) {}

            $todayCount = DistributionDelivery::where('tenant_id', $tenantId)
                ->where('delivered_by_user_id', $user->id)
                ->where('status', 'delivered')
                ->whereDate('delivered_at', now()->toDateString())
                ->count();

            return response()->json([
                'success' => true,
                'message' => "تم تسليم {$qty} سلة للعائلة {$beneficiary->file_number} بنجاح.",
                'data' => [
                    'delivery' => $delivery->load(['beneficiary:id,file_number,full_name', 'warehouse:id,name', 'journalEntry:id,entry_number']),
                    'remaining_stock' => $item->current_stock,
                    'delivered_today_count' => $todayCount,
                    'journal_entry_number' => $je?->entry_number,
                ],
            ], 201);
        });
    }

    /**
     * Reverse / Undo an erroneous delivery — Supervisor/Admin ONLY with mandatory reason (Item 3).
     */
    public function reverse(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $tenantId = (int) $user->tenant_id;

        $isSupervisor = in_array($user->user_type, ['admin', 'super_admin'], true) || $user->hasRole('admin');
        if (!$isSupervisor) {
            return response()->json([
                'success' => false,
                'message' => 'تراجع/عكس التسليم الخاطئ مقتصر على صلاحية المشرف فقط.',
            ], 403);
        }

        $validated = $request->validate([
            'reason' => 'required|string|min:5|max:400',
        ]);

        return DB::transaction(function () use ($tenantId, $user, $id, $validated) {
            $delivery = DistributionDelivery::where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->findOrFail($id);

            if ($delivery->status === 'reversed') {
                return response()->json(['success' => false, 'message' => 'تم عكس هذا التسليم مسبقاً.'], 422);
            }

            // 1. Restore warehouse stock
            $item = InventoryItem::where('tenant_id', $tenantId)->lockForUpdate()->find($delivery->inventory_item_id);
            if ($item) {
                $item->current_stock = (int) $item->current_stock + (int) $delivery->quantity;
                $item->save();

                InventoryTransaction::create([
                    'tenant_id' => $tenantId,
                    'item_id' => $item->id,
                    'beneficiary_id' => $delivery->beneficiary_id,
                    'destination_warehouse_id' => $delivery->warehouse_id,
                    'pickup_code' => $delivery->pickup_code,
                    'recipient_name' => $delivery->recipient_name,
                    'transaction_type' => 'in_donation',
                    'quantity' => (int) $delivery->quantity,
                    'unit_cost' => (float) $delivery->unit_cost,
                    'notes' => "عكس تسليم خاطئ ({$delivery->pickup_code}) — السبب: {$validated['reason']}",
                    'created_by' => $user->id,
                ]);
            }

            // 2. Reverse Journal Entry if posted
            $revJe = null;
            if ($delivery->journal_entry_id) {
                $origJe = \App\Models\JournalEntry::with('lines')->where('tenant_id', $tenantId)->find($delivery->journal_entry_id);
                if ($origJe && $origJe->lines->isNotEmpty()) {
                    $revJe = \App\Models\JournalEntry::create([
                        'tenant_id' => $tenantId,
                        'entry_number' => 'JE-REV-' . date('Y') . '-' . str_pad((string) (\App\Models\JournalEntry::where('tenant_id', $tenantId)->count() + 1), 4, '0', STR_PAD_LEFT),
                        'entry_date' => now()->toDateString(),
                        'description' => "عكس قيد تسليم سلة ({$delivery->pickup_code}) — السبب: {$validated['reason']}",
                        'reference_type' => 'distribution_delivery_reversal',
                        'reference_id' => $delivery->id,
                        'status' => 'posted',
                        'created_by' => $user->id,
                    ]);
                    foreach ($origJe->lines as $line) {
                        \App\Models\JournalEntryLine::create([
                            'journal_entry_id' => $revJe->id,
                            'account_id' => $line->account_id,
                            'cost_center_id' => $line->cost_center_id,
                            'debit' => $line->credit,
                            'credit' => $line->debit,
                            'memo' => "عكس تسليم ({$delivery->pickup_code})",
                        ]);
                    }
                }
            }

            // 3. Mark delivery reversed (never silent delete!)
            $delivery->update([
                'status' => 'reversed',
                'reversed_at' => now(),
                'reversed_by_user_id' => $user->id,
                'reversed_by_name' => $user->name,
                'reversal_reason' => trim($validated['reason']),
                'reversal_journal_entry_id' => $revJe?->id,
            ]);

            BeneficiaryStatusLog::create([
                'tenant_id' => $tenantId,
                'beneficiary_id' => $delivery->beneficiary_id,
                'event_type' => 'delivery_reversed',
                'title' => "عكس تسليم ({$delivery->pickup_code})",
                'notes' => "تم عكس تسليم {$delivery->quantity} سلة وإعادة الاستحقاق. السبب: {$validated['reason']} — بواسطة: {$user->name}",
                'actor_name' => $user->name,
                'is_read' => false,
            ]);

            try {
                ActivityLog::record(
                    $tenantId,
                    'distribution',
                    'reverse',
                    "عكس تسليم خاطئ ({$delivery->pickup_code}) بكمية {$delivery->quantity} — السبب: {$validated['reason']} — بواسطة: {$user->name}",
                    ['delivery_id' => $delivery->id, 'reversal_je' => $revJe?->entry_number]
                );
            } catch (\Throwable) {}

            $myTodayCount = DistributionDelivery::where('tenant_id', $tenantId)
                ->where('delivered_by_user_id', $user->id)
                ->where('status', 'delivered')
                ->whereDate('delivered_at', now()->toDateString())
                ->count();

            return response()->json([
                'success' => true,
                'message' => 'تم عكس التسليم وإعادة المخزون والقيد والاستحقاق بنجاح.',
                'data' => $delivery->fresh(),
                'my_delivered_today_count' => $myTodayCount,
            ]);
        });
    }

    /**
     * Live Distribution Operations Dashboard (Items 14–19).
     */
    public function dashboard(Request $request): JsonResponse
    {
        $tenantId = (int) $request->user()->tenant_id;
        $programId = $request->query('program_id');
        $warehouseId = $request->query('warehouse_id');
        $period = (string) $request->query('period', 'month'); // today | week | month | all

        $programs = DistributionProgram::with(['inventoryItem', 'warehouse'])
            ->where('tenant_id', $tenantId)
            ->orderByDesc('is_default')
            ->orderByDesc('is_active')
            ->orderBy('id')
            ->get();

        $activeProgram = $programId
            ? $programs->firstWhere('id', (int) $programId)
            : $programs->firstWhere('is_active', true) ?? $programs->first();

        $threshold = (int) ($activeProgram?->double_basket_threshold ?? 5);
        $lowStockThreshold = (int) ($activeProgram?->low_stock_alert_threshold ?? 20);

        // 14. Registered Families
        $allFamilies = Beneficiary::where('tenant_id', $tenantId)
            ->get(['id', 'file_number', 'full_name', 'status', 'family_members_count', 'city', 'phone']);
        $activeFamilies = $allFamilies->where('status', 'active')->values();
        $pendingFamilies = $allFamilies->where('status', 'pending_verification')->values();
        $totalIndividuals = (int) $allFamilies->sum('family_members_count');

        // 15. Ready Baskets per Warehouse (actually available current_stock > 0)
        $warehouses = Warehouse::where('tenant_id', $tenantId)->where('status', 'active')->orderBy('name')->get();
        $itemsQuery = InventoryItem::where('tenant_id', $tenantId);
        if ($warehouseId) {
            $itemsQuery->where('warehouse_id', (int) $warehouseId);
        }
        $items = $itemsQuery->get(['id', 'warehouse_id', 'item_name', 'current_stock', 'reorder_level']);

        $perWarehouseBaskets = $warehouses->map(function ($wh) use ($items, $lowStockThreshold) {
            $ready = (int) $items->where('warehouse_id', $wh->id)->sum(fn ($i) => max(0, (int) $i->current_stock));
            return [
                'warehouse_id' => $wh->id,
                'warehouse_name' => $wh->name,
                'ready_baskets' => $ready,
                'low_stock_threshold' => $lowStockThreshold,
                'is_low_stock' => $ready <= $lowStockThreshold,
            ];
        })->values();

        $totalReadyBaskets = (int) $items->sum(fn ($i) => max(0, (int) $i->current_stock));

        // 16. Delivery Monitoring (filtered by period, program, warehouse)
        $delivQuery = DistributionDelivery::with([
            'beneficiary:id,file_number,full_name,family_members_count',
            'warehouse:id,name',
            'program:id,name',
            'journalEntry:id,entry_number',
        ])
            ->where('tenant_id', $tenantId)
            ->where('status', 'delivered');

        if ($activeProgram && $programId) {
            $delivQuery->where('program_id', $activeProgram->id);
        }
        if ($warehouseId) {
            $delivQuery->where('warehouse_id', (int) $warehouseId);
        }
        if ($period === 'today') {
            $delivQuery->whereDate('delivered_at', now()->toDateString());
        } elseif ($period === 'week') {
            $delivQuery->where('delivered_at', '>=', now()->subDays(7));
        } elseif ($period === 'month') {
            $delivQuery->where('delivered_at', '>=', now()->subDays(30));
        }

        $deliveries = $delivQuery->orderByDesc('delivered_at')->limit(100)->get();

        // Determine delivered family IDs in current program period
        $deliveredFamilyIdsInPeriod = [];
        if ($activeProgram) {
            $periodQuery = DistributionDelivery::where('tenant_id', $tenantId)
                ->where('program_id', $activeProgram->id)
                ->where('status', 'delivered');
            if ($activeProgram->period_mode === 'fixed_cycle' && $activeProgram->cycle_start_date && $activeProgram->cycle_end_date) {
                $periodQuery->whereBetween('delivered_at', [
                    Carbon::parse($activeProgram->cycle_start_date)->startOfDay(),
                    Carbon::parse($activeProgram->cycle_end_date)->endOfDay(),
                ]);
            } else {
                $periodQuery->where('delivered_at', '>=', now()->subDays(max(1, (int) $activeProgram->period_days)));
            }
            $deliveredFamilyIdsInPeriod = $periodQuery->pluck('beneficiary_id')->unique()->all();
        }

        $eligibleCount = $activeFamilies->count();
        $deliveredInPeriodCount = $activeFamilies->whereIn('id', $deliveredFamilyIdsInPeriod)->count();
        $remainingFamilies = $activeFamilies->whereNotIn('id', $deliveredFamilyIdsInPeriod)->values();
        $remainingCount = $remainingFamilies->count();
        $completionRate = $eligibleCount > 0 ? round(($deliveredInPeriodCount / $eligibleCount) * 100, 1) : 0;

        // 17. Coverage Indicator (1 basket <= threshold, 2 baskets > threshold)
        $remainingNeedBaskets = (int) $remainingFamilies->sum(
            fn ($f) => ((int) $f->family_members_count > $threshold) ? 2 : 1
        );
        $remainingOneBasketCount = $remainingFamilies->filter(fn ($f) => (int) $f->family_members_count <= $threshold)->count();
        $remainingTwoBasketCount = $remainingFamilies->filter(fn ($f) => (int) $f->family_members_count > $threshold)->count();
        $surplusOrDeficit = $totalReadyBaskets - $remainingNeedBaskets;

        // Breakdowns today
        $todayDeliveries = DistributionDelivery::with(['warehouse:id,name', 'program:id,name'])
            ->where('tenant_id', $tenantId)
            ->where('status', 'delivered')
            ->whereDate('delivered_at', now()->toDateString())
            ->get();

        $byWarehouse = $todayDeliveries->groupBy('warehouse_id')->map(fn ($rows) => [
            'warehouse_name' => $rows->first()->warehouse?->name ?: 'المستودع الرئيسي',
            'deliveries_count' => $rows->count(),
            'baskets_count' => (int) $rows->sum('quantity'),
        ])->values();

        $byProgram = $todayDeliveries->groupBy('program_id')->map(fn ($rows) => [
            'program_name' => $rows->first()->program?->name ?: '—',
            'deliveries_count' => $rows->count(),
            'baskets_count' => (int) $rows->sum('quantity'),
        ])->values();

        $byStaffToday = $todayDeliveries->groupBy('delivered_by_name')->map(fn ($rows, $staffName) => [
            'staff_name' => $staffName ?: '—',
            'deliveries_count' => $rows->count(),
            'baskets_count' => (int) $rows->sum('quantity'),
        ])->values();

        // 18. Alerts
        $blockedAttempts = DistributionBlockedAttempt::with(['beneficiary:id,file_number,full_name', 'program:id,name'])
            ->where('tenant_id', $tenantId)
            ->orderByDesc('attempted_at')
            ->limit(20)
            ->get();

        $supervisorOverrides = DistributionDelivery::with(['beneficiary:id,file_number,full_name', 'warehouse:id,name'])
            ->where('tenant_id', $tenantId)
            ->where('is_supervisor_override', true)
            ->orderByDesc('delivered_at')
            ->limit(20)
            ->get();

        $cycleEndingSoonCount = 0;
        if ($activeProgram && $activeProgram->period_mode === 'fixed_cycle' && $activeProgram->cycle_end_date) {
            $daysLeft = now()->diffInDays(Carbon::parse($activeProgram->cycle_end_date), false);
            if ($daysLeft >= 0 && $daysLeft <= 5) {
                $cycleEndingSoonCount = $remainingCount;
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'programs' => $programs,
                'active_program' => $activeProgram,
                'warehouses' => $warehouses,
                'families' => [
                    'total' => $allFamilies->count(),
                    'active' => $activeFamilies->count(),
                    'pending_verification' => $pendingFamilies->count(),
                    'total_individuals' => $totalIndividuals,
                    'active_list' => $activeFamilies->take(50)->values(),
                    'pending_list' => $pendingFamilies->take(50)->values(),
                    'remaining_list' => $remainingFamilies->map(fn ($f) => [
                        'id' => $f->id,
                        'file_number' => $f->file_number,
                        'full_name' => $f->full_name,
                        'family_members_count' => (int) $f->family_members_count,
                        'entitled_baskets' => ((int) $f->family_members_count > $threshold) ? 2 : 1,
                        'city' => $f->city,
                    ])->take(50)->values(),
                ],
                'baskets' => [
                    'total_ready' => $totalReadyBaskets,
                    'low_stock_threshold' => $lowStockThreshold,
                    'per_warehouse' => $perWarehouseBaskets,
                ],
                'monitoring' => [
                    'eligible_count' => $eligibleCount,
                    'delivered_count' => $deliveredInPeriodCount,
                    'remaining_count' => $remainingCount,
                    'completion_rate' => $completionRate,
                    'recent_deliveries' => $deliveries->take(30)->values(),
                    'by_warehouse_today' => $byWarehouse,
                    'by_program_today' => $byProgram,
                    'by_staff_today' => $byStaffToday,
                ],
                'coverage' => [
                    'ready_baskets' => $totalReadyBaskets,
                    'remaining_need_baskets' => $remainingNeedBaskets,
                    'remaining_one_basket_families' => $remainingOneBasketCount,
                    'remaining_two_basket_families' => $remainingTwoBasketCount,
                    'double_basket_threshold' => $threshold,
                    'surplus_or_deficit' => $surplusOrDeficit,
                    'has_deficit' => $surplusOrDeficit < 0,
                ],
                'alerts' => [
                    'insufficient_stock' => $surplusOrDeficit < 0,
                    'deficit_amount' => $surplusOrDeficit < 0 ? abs($surplusOrDeficit) : 0,
                    'cycle_ending_soon_families' => $cycleEndingSoonCount,
                    'blocked_attempts_count' => $blockedAttempts->count(),
                    'blocked_attempts' => $blockedAttempts,
                    'supervisor_overrides_count' => $supervisorOverrides->count(),
                    'supervisor_overrides' => $supervisorOverrides,
                ],
            ],
        ]);
    }
}
