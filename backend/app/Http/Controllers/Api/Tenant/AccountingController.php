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

        return response()->json([
            'success' => true,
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

        $entryNumber = \App\Services\AccountingPostingService::nextEntryNumber($tenantId);

        $entry = \Illuminate\Support\Facades\DB::transaction(function () use ($tenantId, $validated, $entryNumber, $request, $totalDebit) {
            $journalEntry = JournalEntry::create([
                'tenant_id' => $tenantId,
                'entry_number' => $entryNumber,
                'entry_date' => $validated['entry_date'],
                'entry_type' => $validated['entry_type'] ?? 'manual',
                'source_module' => 'manual',
                'description' => $validated['description'],
                'status' => 'posted',
                'posted_by' => $request->user()->id,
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
                    "قيد محاسبي يدوي ({$entryNumber}) بمبلغ {$totalDebit} ر.س — {$validated['description']}",
                    ['entry_id' => $journalEntry->id, 'amount' => $totalDebit]
                );
            } catch (\Throwable) {}

            return $journalEntry;
        });

        return response()->json([
            'success' => true,
            'message' => 'Journal entry created and posted successfully.',
            'data' => $entry->load(['lines.account', 'lines.costCenter', 'poster']),
        ], 201);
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
        ]);

        $tenant->update([
            'fiscal_lock_date' => $validated['fiscal_lock_date'] ?? null,
        ]);

        return response()->json([
            'success' => true,
            'message' => $tenant->fiscal_lock_date
                ? "تم إقفال الفترة المالية حتى تاريخ {$tenant->fiscal_lock_date}."
                : 'تم فتح الفترة المالية.',
            'data' => ['fiscal_lock_date' => $tenant->fiscal_lock_date],
        ]);
    }
}

