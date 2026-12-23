<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\ChartOfAccount;
use App\Models\CostCenter;
use App\Models\Donor;
use App\Models\JournalEntry;
use App\Models\PaymentVoucher;
use App\Models\ReceiptVoucher;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountingController extends Controller
{
    /**
     * Get chart of accounts tree.
     */
    public function chartOfAccounts(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $accounts = ChartOfAccount::where('tenant_id', $tenantId)
            ->whereNull('parent_id')
            ->with(['children.children'])
            ->orderBy('account_code', 'asc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $accounts,
        ]);
    }

    /**
     * Get cost centers and project budgets.
     */
    public function costCenters(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $costCenters = CostCenter::where('tenant_id', $tenantId)
            ->orderBy('id', 'asc')
            ->get()
            ->map(function ($cc) {
                $spent = (float) \App\Models\JournalEntryLine::join('chart_of_accounts', 'chart_of_accounts.id', '=', 'journal_entry_lines.account_id')
                    ->where('journal_entry_lines.cost_center_id', $cc->id)
                    ->where('chart_of_accounts.account_type', 'expense')
                    ->selectRaw('COALESCE(SUM(journal_entry_lines.debit - journal_entry_lines.credit),0) as s')
                    ->value('s');
                $revenue = (float) \App\Models\JournalEntryLine::join('chart_of_accounts', 'chart_of_accounts.id', '=', 'journal_entry_lines.account_id')
                    ->where('journal_entry_lines.cost_center_id', $cc->id)
                    ->where('chart_of_accounts.account_type', 'revenue')
                    ->selectRaw('COALESCE(SUM(journal_entry_lines.credit - journal_entry_lines.debit),0) as r')
                    ->value('r');
                $row = $cc->toArray();
                $row['spent_amount'] = round($spent, 2);
                $row['revenue_amount'] = round($revenue, 2);
                return $row;
            });

        return response()->json([
            'success' => true,
            'data' => $costCenters,
        ]);
    }

    /**
     * Get journal entries and their balanced lines.
     */
    public function journalEntries(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $entries = JournalEntry::with(['lines.account', 'lines.costCenter', 'poster'])
            ->where('tenant_id', $tenantId)
            ->orderBy('entry_date', 'desc')
            ->get()
            ->map(function ($entry) {
                return [
                    'id' => $entry->id,
                    'entry_number' => $entry->entry_number,
                    'entry_date' => $entry->entry_date->toDateString(),
                    'entry_type' => $entry->entry_type,
                    'source_module' => $entry->source_module,
                    'description' => $entry->description,
                    'status' => $entry->status,
                    'posted_by_name' => $entry->poster ? $entry->poster->name : null,
                    'total_debit' => $entry->total_debit,
                    'total_credit' => $entry->total_credit,
                    'lines' => $entry->lines->map(fn($line) => [
                        'id' => $line->id,
                        'account_code' => $line->account ? $line->account->account_code : null,
                        'account_name' => $line->account ? $line->account->account_name : null,
                        'cost_center_name' => $line->costCenter ? $line->costCenter->center_name : null,
                        'debit' => $line->debit,
                        'credit' => $line->credit,
                        'memo' => $line->memo,
                    ]),
                ];
            });

        $tenant = \App\Models\Tenant::find($tenantId);

        return response()->json([
            'success' => true,
            'fiscal_lock_date' => $tenant?->fiscal_lock_date
                ? \Carbon\Carbon::parse($tenant->fiscal_lock_date)->toDateString()
                : null,
            'data' => $entries,
        ]);
    }

    /**
     * Create a new balanced journal entry with lines.
     */
    public function storeJournalEntry(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'entry_date' => 'required|date',
            'description' => 'required|string|max:500',
            'entry_type' => 'nullable|in:automated,manual,closing,reversing',
            'status' => 'nullable|in:draft,posted',
            'lines' => 'required|array|min:2',
            'lines.*.account_id' => 'required|exists:chart_of_accounts,id',
            'lines.*.cost_center_id' => 'nullable|exists:cost_centers,id',
            'lines.*.debit' => 'required|numeric|min:0',
            'lines.*.credit' => 'required|numeric|min:0',
            'lines.*.memo' => 'nullable|string|max:255',
        ]);

        $tenant = \App\Models\Tenant::find($tenantId);
        if ($tenant && $tenant->fiscal_lock_date && \Carbon\Carbon::parse($validated['entry_date'])->lte(\Carbon\Carbon::parse($tenant->fiscal_lock_date))) {
            return response()->json([
                'success' => false,
                'message' => "الفترة المالية مقفلة حتى تاريخ {$tenant->fiscal_lock_date}. لا يمكن الترحيل في هذا التاريخ.",
            ], 422);
        }

        // Validate leaf-only accounts & mandatory cost center for revenue/expense lines
        foreach ($validated['lines'] as $lineData) {
            $acc = ChartOfAccount::where('tenant_id', $tenantId)->find($lineData['account_id']);
            if (!$acc) {
                return response()->json(['success' => false, 'message' => 'حساب غير صالح في بنود القيد.'], 422);
            }
            if ($acc->children()->exists() || $acc->level < 2) {
                return response()->json([
                    'success' => false,
                    'message' => "لا يمكن الترحيل على حساب رئيسي ({$acc->account_code} — {$acc->account_name})؛ يرجى اختيار حساب فرعي.",
                ], 422);
            }
            if (in_array($acc->account_type, ['revenue', 'expense'], true) && empty($lineData['cost_center_id'])) {
                return response()->json([
                    'success' => false,
                    'message' => "مركز التكلفة إلزامي لبنود الإيرادات والمصروفات ({$acc->account_code} — {$acc->account_name}).",
                ], 422);
            }
        }

        $totalDebit = collect($validated['lines'])->sum('debit');
        $totalCredit = collect($validated['lines'])->sum('credit');

        if (abs($totalDebit - $totalCredit) > 0.01) {
            return response()->json([
                'success' => false,
                'message' => 'القيد غير متوازن. يجب أن يتساوى إجمالي المدين مع إجمالي الدائن.',
                'total_debit' => $totalDebit,
                'total_credit' => $totalCredit,
            ], 422);
        }

        $entryStatus = $validated['status'] ?? 'draft';
        $entryNumber = \App\Services\AccountingPostingService::nextEntryNumber($tenantId);

        $entry = \Illuminate\Support\Facades\DB::transaction(function () use ($tenantId, $validated, $entryNumber, $entryStatus, $request, $totalDebit) {
            $journalEntry = JournalEntry::create([
                'tenant_id' => $tenantId,
                'entry_number' => $entryNumber,
                'entry_date' => $validated['entry_date'],
                'entry_type' => $validated['entry_type'] ?? 'manual',
                'source_module' => 'manual',
                'description' => $validated['description'],
                'status' => $entryStatus,
                'posted_by' => $entryStatus === 'posted' ? $request->user()->id : null,
            ]);

            foreach ($validated['lines'] as $lineData) {
                \App\Models\JournalEntryLine::create([
                    'journal_entry_id' => $journalEntry->id,
                    'account_id' => $lineData['account_id'],
                    'cost_center_id' => $lineData['cost_center_id'] ?? null,
                    'debit' => $lineData['debit'],
                    'credit' => $lineData['credit'],
                    'memo' => $lineData['memo'] ?? null,
                ]);
            }

            try {
                \App\Models\ActivityLog::record(
                    $tenantId,
                    'financial',
                    'create',
                    ($entryStatus === 'draft' ? "إنشاء مسودة قيد يدوي" : "قيد محاسبي يدوي مرحّل") . " ({$entryNumber}) بمبلغ {$totalDebit} ر.س — {$validated['description']}",
                    ['entry_id' => $journalEntry->id, 'status' => $entryStatus, 'amount' => $totalDebit]
                );
            } catch (\Throwable) {}

            return $journalEntry;
        });

        return response()->json([
            'success' => true,
            'message' => $entryStatus === 'draft'
                ? "تم حفظ مسودة القيد ({$entryNumber}). يرجى اعتماده ثم ترحيله."
                : "تم ترحيل القيد المحاسبي ({$entryNumber}) بنجاح.",
            'data' => $entry->load(['lines.account', 'lines.costCenter', 'poster']),
        ], 201);
    }

    /**
     * Approve a Draft Journal Entry (Draft -> Approved).
     */
    public function approveJournalEntry(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $entry = JournalEntry::where('tenant_id', $tenantId)->findOrFail($id);

        if ($entry->status !== 'draft') {
            return response()->json(['success' => false, 'message' => 'القيد ليس في حالة مسودة.'], 422);
        }

        $entry->update([
            'status' => 'approved',
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'financial',
                'approve',
                "اعتماد القيد المحاسبي ({$entry->entry_number}) تمهيداً للترحيل",
                ['entry_id' => $entry->id]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم اعتماد القيد ({$entry->entry_number}) بنجاح. يمكنك الآن ترحيله للدفاتر.",
            'data' => $entry->fresh(),
        ]);
    }

    /**
     * Post an Approved (or Draft by Admin) Journal Entry to the General Ledger (Approved -> Posted).
     */
    public function postJournalEntry(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $entry = JournalEntry::with('lines.account')->where('tenant_id', $tenantId)->findOrFail($id);

        if ($entry->status === 'posted') {
            return response()->json(['success' => false, 'message' => 'القيد مرحّل مسبقاً.'], 422);
        }
        if ($entry->status !== 'approved') {
            return response()->json(['success' => false, 'message' => 'يجب اعتماد القيد أولاً قبل ترحيله للدفاتر.'], 422);
        }

        $tenant = \App\Models\Tenant::find($tenantId);
        if ($tenant && $tenant->fiscal_lock_date && \Carbon\Carbon::parse($entry->entry_date)->lte(\Carbon\Carbon::parse($tenant->fiscal_lock_date))) {
            return response()->json([
                'success' => false,
                'message' => "الفترة المالية مقفلة حتى تاريخ {$tenant->fiscal_lock_date}.",
            ], 422);
        }

        $entry->update([
            'status' => 'posted',
            'posted_by' => $request->user()->id,
        ]);

        // Check if any credited leaf cash/bank account now has a negative balance
        $negativeWarning = null;
        foreach ($entry->lines as $line) {
            $acc = $line->account;
            if (
                $acc &&
                $acc->account_type === 'asset' &&
                $acc->level >= 3 &&
                (str_starts_with($acc->account_code, '1101') || str_starts_with($acc->account_code, '1102') || str_starts_with($acc->account_code, '1103'))
            ) {
                $bal = (float) \App\Models\JournalEntryLine::join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
                    ->where('journal_entries.tenant_id', $tenantId)
                    ->where('journal_entries.status', 'posted')
                    ->where('journal_entry_lines.account_id', $acc->id)
                    ->selectRaw('COALESCE(SUM(journal_entry_lines.debit - journal_entry_lines.credit),0) as b')
                    ->value('b');
                if ($bal < -0.009) {
                    $negativeWarning = "تنبيه مالي: رصيد الحساب البنكي ({$acc->account_code} — {$acc->account_name}) أصبح سالباً (" . number_format($bal, 2) . " ر.س)!";
                    break;
                }
            }
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'financial',
                'approve',
                "ترحيل القيد المحاسبي المعتمد ({$entry->entry_number}) إلى دفتر الأستاذ" . ($negativeWarning ? " — {$negativeWarning}" : ''),
                ['entry_id' => $entry->id, 'negative_bank_warning' => $negativeWarning]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $negativeWarning
                ? "تم ترحيل القيد ({$entry->entry_number}) مع {$negativeWarning}"
                : "تم ترحيل القيد ({$entry->entry_number}) إلى دفتر الأستاذ بنجاح.",
            'negative_bank_warning' => $negativeWarning,
            'data' => $entry->fresh(),
        ]);
    }

    /**
     * List bank & cash leaf accounts with IBAN, opening balance, live GL balance, and negative balance warning.
     */
    public function bankAccounts(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $accounts = ChartOfAccount::where('tenant_id', $tenantId)
            ->where('account_type', 'asset')
            ->where('level', '>=', 3)
            ->where(function ($q) {
                $q->where('account_code', 'like', '1101%')
                  ->orWhere('account_code', 'like', '1102%')
                  ->orWhere('account_code', 'like', '1103%');
            })
            ->orderBy('account_code')
            ->get()
            ->map(function ($acc) use ($tenantId) {
                $bal = (float) \App\Models\JournalEntryLine::join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
                    ->where('journal_entries.tenant_id', $tenantId)
                    ->where('journal_entries.status', 'posted')
                    ->where('journal_entry_lines.account_id', $acc->id)
                    ->selectRaw('COALESCE(SUM(journal_entry_lines.debit - journal_entry_lines.credit),0) as b')
                    ->value('b');
                return [
                    'id' => $acc->id,
                    'account_code' => $acc->account_code,
                    'account_name' => $acc->account_name,
                    'bank_name' => $acc->bank_name,
                    'iban' => $acc->iban,
                    'opening_balance' => (float) ($acc->opening_balance ?? 0),
                    'current_balance' => round($bal, 2),
                    'is_negative' => $bal < -0.009,
                ];
            });

        return response()->json([
            'success' => true,
            'data' => $accounts,
            'has_negative_balance' => $accounts->contains(fn ($a) => $a['is_negative']),
        ]);
    }

    /**
     * Create a new Bank Account (leaf under 1100) with IBAN validation and optional opening balance JE.
     */
    public function storeBankAccount(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'account_name' => 'required|string|max:255',
            'bank_name' => 'required|string|max:120',
            'iban' => ['required', 'string', 'regex:/^SA\d{22}$/i'],
            'opening_balance' => 'nullable|numeric|min:0',
        ], [
            'iban.regex' => 'صيغة الآيبان السعودي غير صحيحة (يجب أن يبدأ بـ SA متبوعاً بـ 22 رقماً).',
        ]);

        if (!\App\Support\SaudiValidators::isValidSaudiIban($validated['iban'])) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الآيبان السعودي غير صالح حسابياً (فشل التحقق القياسي ISO 13616 MOD-97). يرجى التأكد من رقم الآيبان الصحيح.',
            ], 422);
        }

        $parent = ChartOfAccount::where('tenant_id', $tenantId)->where('account_code', '1100')->first();
        $existingCodes = ChartOfAccount::where('tenant_id', $tenantId)->where('account_code', 'like', '1102%')->pluck('account_code');
        $seq = 1;
        $code = '1102' . $seq;
        while ($existingCodes->contains($code) || ChartOfAccount::where('tenant_id', $tenantId)->where('account_code', $code)->exists()) {
            $seq++;
            $code = '1102' . $seq;
        }

        $opening = round((float) ($validated['opening_balance'] ?? 0), 2);
        $account = ChartOfAccount::create([
            'tenant_id' => $tenantId,
            'parent_id' => $parent?->id,
            'account_code' => $code,
            'account_name' => $validated['account_name'],
            'account_type' => 'asset',
            'restriction_type' => 'unrestricted',
            'level' => 3,
            'is_active' => true,
            'bank_name' => $validated['bank_name'],
            'iban' => strtoupper($validated['iban']),
            'opening_balance' => $opening,
        ]);

        $openingJe = null;
        if ($opening > 0) {
            $netAssets = \App\Services\AccountingPostingService::ensureAccount($tenantId, '3101', 'صافي الأصول غير المقيدة (رصيد افتتاحي)', 'net_asset', 'unrestricted', 2);
            $openingJe = \App\Services\AccountingPostingService::postBalancedEntry(
                $tenantId,
                now()->toDateString(),
                'manual',
                $account->id,
                "إثبات الرصيد الافتتاحي للحساب البنكي {$account->account_name} ({$account->iban})",
                [
                    ['account_id' => $account->id, 'debit' => $opening, 'credit' => 0, 'memo' => "رصيد افتتاحي بنكي ({$account->bank_name})"],
                    ['account_id' => $netAssets->id, 'debit' => 0, 'credit' => $opening, 'memo' => "مقابل رصيد افتتاحي بنكي"],
                ],
                $request->user()->id
            );
        }

        return response()->json([
            'success' => true,
            'message' => $openingJe
                ? "تم إضافة الحساب البنكي ({$code}) وإثبات الرصيد الافتتاحي بقيد ({$openingJe->entry_number})."
                : "تم إضافة الحساب البنكي ({$code}) بنجاح.",
            'data' => $account,
        ], 201);
    }

    /**
     * Update an existing Bank Account's bank_name and IBAN.
     */
    public function updateBankAccount(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $account = ChartOfAccount::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'account_name' => 'required|string|max:255',
            'bank_name' => 'nullable|string|max:120',
            'iban' => ['nullable', 'string', 'regex:/^SA\d{22}$/i'],
        ], [
            'iban.regex' => 'صيغة الآيبان السعودي غير صحيحة (يجب أن يبدأ بـ SA متبوعاً بـ 22 رقماً).',
        ]);

        if (!empty($validated['iban']) && !\App\Support\SaudiValidators::isValidSaudiIban($validated['iban'])) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الآيبان السعودي غير صالح حسابياً (فشل التحقق القياسي ISO 13616 MOD-97).',
            ], 422);
        }

        $account->update([
            'account_name' => $validated['account_name'],
            'bank_name' => $validated['bank_name'] ?? $account->bank_name,
            'iban' => !empty($validated['iban']) ? strtoupper($validated['iban']) : $account->iban,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'تم تحديث بيانات الحساب البنكي بنجاح.',
            'data' => $account->fresh(),
        ]);
    }

    /**
     * Get regulatory financial statements: Trial Balance, Statement of Activities, and Statement of Financial Position.
     */
    public function financialStatements(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $accounts = ChartOfAccount::where('tenant_id', $tenantId)
            ->with(['journalEntryLines' => function ($q) use ($tenantId) {
                $q->whereHas('journalEntry', function ($je) use ($tenantId) {
                    $je->where('tenant_id', $tenantId)->where('status', 'posted');
                });
            }])
            ->orderBy('account_code', 'asc')
            ->get();

        $trialBalance = [];
        $totalDebit = 0;
        $totalCredit = 0;

        $assetsTotal = 0;
        $liabilitiesTotal = 0;
        $netAssetsTotal = 0;
        $revenueTotal = 0;
        $expenseTotal = 0;

        foreach ($accounts as $account) {
            $debit = (float) $account->journalEntryLines->sum('debit');
            $credit = (float) $account->journalEntryLines->sum('credit');

            $totalDebit += $debit;
            $totalCredit += $credit;

            // Normal balance calculation
            $balance = in_array($account->account_type, ['asset', 'expense']) 
                ? ($debit - $credit) 
                : ($credit - $debit);

            if ($debit > 0 || $credit > 0 || $balance != 0) {
                $trialBalance[] = [
                    'account_id' => $account->id,
                    'account_code' => $account->account_code,
                    'account_name' => $account->account_name,
                    'account_type' => $account->account_type,
                    'debit' => $debit,
                    'credit' => $credit,
                    'balance' => $balance,
                ];
            }

            // Categorize into financial statements
            switch ($account->account_type) {
                case 'asset':
                    $assetsTotal += $balance;
                    break;
                case 'liability':
                    $liabilitiesTotal += $balance;
                    break;
                case 'equity':
                case 'net_asset':
                    $netAssetsTotal += $balance;
                    break;
                case 'revenue':
                    $revenueTotal += $balance;
                    break;
                case 'expense':
                    $expenseTotal += $balance;
                    break;
            }
        }

        $surplusDeficit = $revenueTotal - $expenseTotal;

        return response()->json([
            'success' => true,
            'data' => [
                'trial_balance' => [
                    'accounts' => $trialBalance,
                    'total_debit' => $totalDebit,
                    'total_credit' => $totalCredit,
                    'is_balanced' => abs($totalDebit - $totalCredit) < 0.01,
                ],
                'statement_of_activities' => [
                    'total_revenues' => $revenueTotal,
                    'total_expenses' => $expenseTotal,
                    'net_surplus_deficit' => $surplusDeficit,
                ],
                'statement_of_financial_position' => [
                    'total_assets' => $assetsTotal,
                    'total_liabilities' => $liabilitiesTotal,
                    'net_assets' => $netAssetsTotal + $surplusDeficit,
                ],
            ],
        ]);
    }

    /**
     * Get all receipt and payment vouchers with their metadata.
     */
    public function vouchers(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $receiptVouchers = ReceiptVoucher::with(['costCenter', 'journalEntry:id,entry_number'])
            ->where('tenant_id', $tenantId)
            ->orderBy('voucher_date', 'desc')
            ->get();

        $paymentVouchers = PaymentVoucher::with(['beneficiary', 'costCenter', 'approver'])
            ->where('tenant_id', $tenantId)
            ->orderBy('voucher_date', 'desc')
            ->get();

        $totalReceipts = $receiptVouchers->where('status', 'confirmed')->sum('amount');
        $totalPayments = $paymentVouchers->where('status', 'approved')->sum('amount');
        $unpostedReceiptsCount = $receiptVouchers->whereNull('journal_entry_id')->count();

        return response()->json([
            'success' => true,
            'data' => [
                'receipt_vouchers' => $receiptVouchers,
                'payment_vouchers' => $paymentVouchers,
                'stats' => [
                    'total_receipts_amount' => (float) $totalReceipts,
                    'total_payments_amount' => (float) $totalPayments,
                    'receipts_count' => $receiptVouchers->count(),
                    'payments_count' => $paymentVouchers->count(),
                    'unposted_receipts_count' => $unpostedReceiptsCount,
                ],
            ],
        ]);
    }

    /**
     * Issue and register a new official Receipt Voucher.
     */
    public function storeReceiptVoucher(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'donor_name' => 'required|string|max:255',
            'donor_phone' => 'nullable|string|max:25',
            'amount' => 'required|numeric|min:1',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
            'payment_method' => 'required|in:bank_transfer,cash,check,online,pos',
            'restriction_type' => 'required|in:unrestricted,temporarily_restricted,permanently_restricted',
            'notes' => 'nullable|string|max:500',
        ]);

        $voucherNumber = \App\Services\AccountingPostingService::nextVoucherNumber($tenantId, 'RV');

        $voucher = ReceiptVoucher::create([
            'tenant_id' => $tenantId,
            'voucher_number' => $voucherNumber,
            'voucher_date' => Carbon::now()->toDateString(),
            'amount' => $validated['amount'],
            'donor_name' => $validated['donor_name'],
            'donor_phone' => $validated['donor_phone'] ?? null,
            'payment_method' => $validated['payment_method'],
            'cost_center_id' => $validated['cost_center_id'] ?? null,
            'restriction_type' => $validated['restriction_type'],
            'notes' => $validated['notes'] ?? null,
            'status' => 'confirmed',
        ]);

        // Register donor in CRM if phone provided
        if (!empty($validated['donor_phone'])) {
            $donor = Donor::firstOrNew([
                'tenant_id' => $tenantId,
                'phone' => $validated['donor_phone'],
            ]);
            if (!$donor->exists) {
                $donor->name = $validated['donor_name'];
                $donor->donor_type = 'individual';
                $donor->donor_tier = 'regular';
                $donor->total_contributions = 0;
            }
            $donor->total_contributions = ((float) $donor->total_contributions) + (float) $validated['amount'];
            $donor->save();
        }

        // Auto-post balanced double-entry Journal Entry
        $journalEntry = \App\Services\AccountingPostingService::postDonationReceipt($voucher, $request->user()->id);

        return response()->json([
            'success' => true,
            'message' => $journalEntry
                ? "تم إصدار سند القبض ({$voucher->voucher_number}) وترحيل القيد ({$journalEntry->entry_number}) بنجاح."
                : 'Receipt voucher issued successfully.',
            'data' => $voucher->fresh(['costCenter', 'journalEntry:id,entry_number']),
        ], 201);
    }

    /**
     * Create a new Chart of Accounts record.
     */
    public function storeAccount(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'account_code' => 'required|string|max:50',
            'account_name' => 'required|string|max:255',
            'account_type' => 'required|in:asset,liability,equity,net_asset,revenue,expense',
            'restriction_type' => 'nullable|in:unrestricted,temporarily_restricted,permanently_restricted',
            'parent_id' => 'nullable|exists:chart_of_accounts,id',
            'level' => 'nullable|integer|min:1',
        ]);

        $accountType = $validated['account_type'] === 'equity' ? 'net_asset' : $validated['account_type'];

        $account = ChartOfAccount::create([
            'tenant_id' => $tenantId,
            'account_code' => $validated['account_code'],
            'account_name' => $validated['account_name'],
            'account_type' => $accountType,
            'restriction_type' => $validated['restriction_type'] ?? 'unrestricted',
            'parent_id' => $validated['parent_id'] ?? null,
            'level' => $validated['level'] ?? 1,
            'is_active' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Account created successfully',
            'data' => $account,
        ], 201);
    }

    /**
     * Update an existing Chart of Accounts record.
     */
    public function updateAccount(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $account = ChartOfAccount::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'account_name' => 'required|string|max:255',
            'account_type' => 'required|in:asset,liability,equity,net_asset,revenue,expense',
            'restriction_type' => 'nullable|in:unrestricted,temporarily_restricted,permanently_restricted',
            'is_active' => 'nullable|boolean',
        ]);

        if ($validated['account_type'] === 'equity') {
            $validated['account_type'] = 'net_asset';
        }

        $account->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Account updated successfully',
            'data' => $account,
        ]);
    }

    /**
     * Create a new Cost Center / Project budget.
     */
    public function storeCostCenter(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'center_code' => 'required|string|max:50',
            'center_name' => 'required|string|max:255',
            'category' => 'required|string|max:100',
            'allocated_budget' => 'required|numeric|min:0',
        ]);

        $costCenter = CostCenter::create([
            'tenant_id' => $tenantId,
            'center_code' => $validated['center_code'],
            'center_name' => $validated['center_name'],
            'category' => $validated['category'],
            'allocated_budget' => $validated['allocated_budget'],
            'is_active' => true,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Cost center created successfully',
            'data' => $costCenter,
        ], 201);
    }

    /**
     * Update an existing Cost Center.
     */
    public function updateCostCenter(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $costCenter = CostCenter::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'center_name' => 'required|string|max:255',
            'category' => 'required|string|max:100',
            'allocated_budget' => 'required|numeric|min:0',
            'is_active' => 'nullable|boolean',
        ]);

        $costCenter->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Cost center updated successfully',
            'data' => $costCenter,
        ]);
    }

    /**
     * Post an unposted legacy Receipt Voucher into the ledger (never duplicates).
     */
    public function postReceiptVoucher(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $voucher = ReceiptVoucher::where('tenant_id', $tenantId)->findOrFail($id);

        if ($voucher->journal_entry_id) {
            return response()->json(['success' => false, 'message' => 'هذا السند مرحّل مسبقاً.'], 422);
        }

        $entry = $this->postVoucherEntry($voucher, $request->user()->id);

        return response()->json([
            'success' => true,
            'message' => "تم ترحيل السند {$voucher->voucher_number} بالقيد ({$entry?->entry_number}).",
            'data' => $voucher->fresh('journalEntry:id,entry_number'),
        ]);
    }

    /**
     * Post all unposted confirmed Receipt Vouchers at once.
     */
    public function postAllReceiptVouchers(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $vouchers = ReceiptVoucher::where('tenant_id', $tenantId)
            ->where('status', 'confirmed')
            ->whereNull('journal_entry_id')
            ->get();

        $count = 0;
        foreach ($vouchers as $v) {
            if ($this->postVoucherEntry($v, $request->user()->id)) {
                $count++;
            }
        }

        return response()->json([
            'success' => true,
            'message' => "تم ترحيل {$count} سند قبض غير مرحّل إلى الدفاتر.",
            'data' => ['posted_count' => $count],
        ]);
    }

    private function postVoucherEntry(ReceiptVoucher $voucher, int $userId)
    {
        if (str_starts_with((string) $voucher->voucher_number, 'RV-WQF')) {
            $installment = \App\Models\WaqfLeaseInstallment::where('tenant_id', $voucher->tenant_id)
                ->where('receipt_voucher_number', $voucher->voucher_number)
                ->first();
            if ($installment) {
                return \App\Services\AccountingPostingService::postWaqfRentCollection($voucher, $installment, $userId);
            }
        }
        return \App\Services\AccountingPostingService::postDonationReceipt($voucher, $userId);
    }

    /**
     * Reverse a posted Journal Entry by issuing a linked reversing entry (immutable audit trail — never delete).
     */
    public function reverseJournalEntry(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $original = JournalEntry::with('lines')->where('tenant_id', $tenantId)->findOrFail($id);

        if ($original->entry_type === 'reversing') {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن عكس قيد عكسي.',
            ], 422);
        }

        $validated = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $lines = $original->lines->map(fn ($l) => [
            'account_id' => $l->account_id,
            'cost_center_id' => $l->cost_center_id,
            'debit' => (float) $l->credit,
            'credit' => (float) $l->debit,
            'memo' => "عكس قيد {$original->entry_number}: {$validated['reason']}",
        ])->toArray();

        $revEntry = \App\Services\AccountingPostingService::postBalancedEntry(
            $tenantId,
            now()->toDateString(),
            'manual',
            $original->id,
            "قيد عكسي للقيد {$original->entry_number} — السبب: {$validated['reason']}",
            $lines,
            $request->user()->id
        );
        $revEntry->update(['entry_type' => 'reversing']);

        \App\Models\ActivityLog::record(
            $tenantId,
            'financial',
            'reverse',
            "عكس القيد {$original->entry_number} بالقيد {$revEntry->entry_number} بواسطة {$request->user()->name} — السبب: {$validated['reason']}",
            ['original_entry_id' => $original->id, 'reversal_entry_id' => $revEntry->id]
        );

        return response()->json([
            'success' => true,
            'message' => "تم إصدار القيد العكسي ({$revEntry->entry_number}) بنجاح.",
            'data' => $revEntry->fresh('lines.account'),
        ], 201);
    }

    /**
     * Set or clear the Fiscal Period Lock Date for the organization.
     */
    public function updateFiscalLock(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = \App\Models\Tenant::findOrFail($tenantId);

        $validated = $request->validate([
            'fiscal_lock_date' => 'nullable|date',
            'fiscal_year_start' => 'nullable|date',
            'fiscal_year_end' => 'nullable|date|after_or_equal:fiscal_year_start',
        ]);

        $updateData = ['fiscal_lock_date' => $validated['fiscal_lock_date'] ?? null];
        if ($request->has('fiscal_year_start')) {
            $updateData['fiscal_year_start'] = $validated['fiscal_year_start'];
        }
        if ($request->has('fiscal_year_end')) {
            $updateData['fiscal_year_end'] = $validated['fiscal_year_end'];
        }
        $tenant->update($updateData);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'financial',
                'update',
                !empty($validated['fiscal_lock_date'])
                    ? "إقفال الفترة المالية حتى تاريخ {$validated['fiscal_lock_date']}"
                    : 'إعادة فتح الفترة المالية للسماح بالترحيل',
                $updateData
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $tenant->fiscal_lock_date
                ? "تم إقفال الفترة المالية حتى تاريخ {$tenant->fiscal_lock_date}."
                : 'تم فتح الفترة المالية.',
            'data' => [
                'fiscal_lock_date' => $tenant->fiscal_lock_date,
                'fiscal_year_start' => $tenant->fiscal_year_start,
                'fiscal_year_end' => $tenant->fiscal_year_end,
            ],
        ]);
    }

    /**
     * Apply / ensure the standard NCNP Chart of Accounts template for a new charity.
     */
    public function applyNcnpTemplate(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $template = [
            ['1101', 'صندوق النثرية والمقر الرئيسي', 'asset', 'unrestricted', 3],
            ['1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset', 'unrestricted', 3],
            ['1104', 'مخزون المواد والتبرعات العينية', 'asset', 'unrestricted', 3],
            ['2101', 'رواتب وأجور مستحقة الدفع', 'liability', 'unrestricted', 2],
            ['2102', 'مستحقات التأمينات الاجتماعية (GOSI)', 'liability', 'unrestricted', 2],
            ['3101', 'صافي الأصول غير المقيدة', 'net_asset', 'unrestricted', 2],
            ['4101', 'إيرادات التبرعات العامة والصدقات', 'revenue', 'unrestricted', 2],
            ['4102', 'إيرادات التبرعات المقيدة', 'revenue', 'temporarily_restricted', 2],
            ['4103', 'ريع وإيرادات الأوقاف الخيرية', 'revenue', 'permanently_restricted', 2],
            ['4104', 'إيرادات التبرعات العينية', 'revenue', 'temporarily_restricted', 2],
            ['4105', 'إيرادات الزكاة المقيدة شرعاً', 'revenue', 'temporarily_restricted', 2],
            ['5101', 'مصروفات المساعدات النقدية للأسر', 'expense', 'unrestricted', 2],
            ['5102', 'مصروفات المساعدات العينية والسلال الغذائية', 'expense', 'unrestricted', 2],
            ['5201', 'الرواتب والأجور والبدلات (الموارد البشرية)', 'expense', 'unrestricted', 2],
            ['5203', 'حصة صاحب العمل في التأمينات الاجتماعية (GOSI)', 'expense', 'unrestricted', 2],
        ];

        $created = 0;
        foreach ($template as [$code, $name, $type, $restriction, $level]) {
            if (!ChartOfAccount::where('tenant_id', $tenantId)->where('account_code', $code)->exists()) {
                \App\Services\AccountingPostingService::ensureAccount($tenantId, $code, $name, $type, $restriction, $level);
                $created++;
            }
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'financial',
                'create',
                "تطبيق قالب دليل الحسابات القياسي للمركز الوطني (NCNP) — أُضيف {$created} حساب جديد",
                ['created_count' => $created]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $created > 0
                ? "تم تطبيق قالب دليل الحسابات (NCNP) وإضافة ({$created}) حساب قياسي بنجاح."
                : 'جميع حسابات قالب المركز الوطني (NCNP) مهيأة ومكتملة مسبقاً.',
            'data' => ['created_count' => $created],
        ]);
    }
}

