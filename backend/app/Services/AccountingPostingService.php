<?php

namespace App\Services;

use App\Models\AidDisbursement;
use App\Models\AidRequest;
use App\Models\ChartOfAccount;
use App\Models\CostCenter;
use App\Models\InventoryItem;
use App\Models\InventoryTransaction;
use App\Models\JournalEntry;
use App\Models\JournalEntryLine;
use App\Models\ReceiptVoucher;
use App\Models\WaqfLeaseInstallment;
use Illuminate\Support\Facades\DB;

/**
 * Central Accounting Auto-Posting Engine (P0-2).
 * Guarantees every operational financial event posts a balanced double-entry JournalEntry
 * linked to its source module, source record ID, cost center, and bank account.
 */
class AccountingPostingService
{
    /**
     * Find or auto-create a required standard NCNP account for the tenant.
     */
    public static function ensureAccount(
        int $tenantId,
        string $code,
        string $name,
        string $type,
        string $restriction = 'unrestricted',
        int $level = 3
    ): ChartOfAccount {
        $existing = ChartOfAccount::where('tenant_id', $tenantId)
            ->where('account_code', $code)
            ->first();

        if ($existing) {
            return $existing;
        }

        return ChartOfAccount::create([
            'tenant_id' => $tenantId,
            'account_code' => $code,
            'account_name' => $name,
            'account_type' => $type,
            'restriction_type' => $restriction,
            'level' => $level,
            'is_active' => true,
        ]);
    }

    /**
     * Generate a strictly monotonic, never-reused sequential Journal Entry number for the tenant.
     */
    public static function nextEntryNumber(int $tenantId): string
    {
        $prefix = 'JE-' . date('Y') . '-';
        $existingNumbers = JournalEntry::where('tenant_id', $tenantId)
            ->where('entry_number', 'like', $prefix . '%')
            ->pluck('entry_number');

        $maxSeq = 0;
        foreach ($existingNumbers as $en) {
            $suffix = (int) substr((string) $en, strlen($prefix));
            if ($suffix > $maxSeq) {
                $maxSeq = $suffix;
            }
        }

        $seq = $maxSeq + 1;
        $num = $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
        while (JournalEntry::where('tenant_id', $tenantId)->where('entry_number', $num)->exists()) {
            $seq++;
            $num = $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
        }
        return $num;
    }

    /**
     * Generate a globally unique, monotonic Receipt Voucher number for the tenant (prevents duplicate collisions).
     */
    public static function nextVoucherNumber(int $tenantId, string $code = 'RV'): string
    {
        $prefix = $code . '-' . date('Y') . '-';
        $existingNumbers = ReceiptVoucher::where('voucher_number', 'like', $prefix . '%')
            ->pluck('voucher_number');

        $maxSeq = 0;
        foreach ($existingNumbers as $vn) {
            $suffix = (int) substr((string) $vn, strlen($prefix));
            if ($suffix > $maxSeq) {
                $maxSeq = $suffix;
            }
        }

        $seq = $maxSeq + 1;
        $num = $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
        while (ReceiptVoucher::where('voucher_number', $num)->exists()) {
            $seq++;
            $num = $prefix . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
        }
        return $num;
    }

    /**
     * Core balanced entry poster. Throws if total debit != total credit.
     *
     * @param array<int, array{account_id:int, debit:float, credit:float, cost_center_id?:?int, memo?:string}> $lines
     */
    public static function postBalancedEntry(
        int $tenantId,
        string $entryDate,
        string $sourceModule,
        ?int $sourceId,
        string $description,
        array $lines,
        ?int $postedBy = null
    ): JournalEntry {
        $totalDebit = round(array_sum(array_column($lines, 'debit')), 2);
        $totalCredit = round(array_sum(array_column($lines, 'credit')), 2);

        if ($totalDebit <= 0 || abs($totalDebit - $totalCredit) >= 0.01) {
            throw new \RuntimeException("Unbalanced auto-journal entry ({$totalDebit} != {$totalCredit})");
        }

        // Enforce fiscal period lock across all automated postings too
        $tenant = \App\Models\Tenant::find($tenantId);
        if ($tenant && !empty($tenant->fiscal_lock_date) && \Carbon\Carbon::parse($entryDate)->lte(\Carbon\Carbon::parse($tenant->fiscal_lock_date))) {
            abort(422, "الفترة المالية مقفلة حتى تاريخ {$tenant->fiscal_lock_date}. لا يمكن الترحيل في هذا التاريخ.");
        }

        return DB::transaction(function () use ($tenantId, $entryDate, $sourceModule, $sourceId, $description, $lines, $postedBy, $totalDebit) {
            $entry = JournalEntry::create([
                'tenant_id' => $tenantId,
                'entry_number' => self::nextEntryNumber($tenantId),
                'entry_date' => $entryDate,
                'entry_type' => 'automated',
                'source_module' => $sourceModule,
                'source_id' => $sourceId,
                'description' => $description,
                'status' => 'posted',
                'posted_by' => $postedBy,
            ]);

            foreach ($lines as $line) {
                JournalEntryLine::create([
                    'journal_entry_id' => $entry->id,
                    'account_id' => $line['account_id'],
                    'cost_center_id' => $line['cost_center_id'] ?? null,
                    'debit' => round((float) ($line['debit'] ?? 0), 2),
                    'credit' => round((float) ($line['credit'] ?? 0), 2),
                    'memo' => $line['memo'] ?? $description,
                ]);
            }

            try {
                \App\Models\ActivityLog::record(
                    $tenantId,
                    'financial',
                    'create',
                    "ترحيل قيد {$entry->entry_number} ({$sourceModule}) بمبلغ {$totalDebit} ر.س — {$description}",
                    ['entry_id' => $entry->id, 'source_module' => $sourceModule, 'source_id' => $sourceId, 'amount' => $totalDebit]
                );
            } catch (\Throwable) {
                // audit failure must never block accounting
            }

            return $entry->load('lines.account');
        });
    }
    /**
     * 1) Donation Receipt Voucher: Dr Bank / Cr Donation Revenue (Restricted or Unrestricted).
     */
    public static function postDonationReceipt(ReceiptVoucher $voucher, ?int $userId = null): ?JournalEntry
    {
        $amount = round((float) $voucher->amount, 2);
        if ($amount <= 0) {
            return null;
        }

        $tenantId = (int) $voucher->tenant_id;
        $isRestricted = in_array($voucher->restriction_type, ['temporarily_restricted', 'permanently_restricted'], true);

        $bankAccount = !empty($voucher->bank_account_id)
            ? ChartOfAccount::where('tenant_id', $tenantId)->where('level', '>=', 3)->find($voucher->bank_account_id)
            : null;

        if (!$bankAccount) {
            $bankAccount = $voucher->payment_method === 'cash'
                ? self::ensureAccount($tenantId, '1101', 'صندوق النثرية والمقر الرئيسي', 'asset')
                : self::ensureAccount($tenantId, '1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset');
        }

        $donationCat = (string) ($voucher->donation_category ?? 'sadaqah');
        if ($donationCat === 'zakat') {
            $revenueAccount = self::ensureAccount($tenantId, '4105', 'إيرادات الزكاة المقيدة شرعاً', 'revenue', 'temporarily_restricted', 2);
        } elseif ($donationCat === 'waqf') {
            $revenueAccount = self::ensureAccount($tenantId, '4103', 'ريع وإيرادات الأوقاف الخيرية', 'revenue', 'permanently_restricted', 2);
        } else {
            $revenueAccount = $isRestricted
                ? self::ensureAccount($tenantId, '4102', 'إيرادات التبرعات والزكاة المقيدة', 'revenue', 'temporarily_restricted', 2)
                : self::ensureAccount($tenantId, '4101', 'إيرادات التبرعات العامة والصدقات', 'revenue', 'unrestricted', 2);
        }

        // Campaign-restricted donations post to a dedicated restricted revenue account per campaign
        if (!empty($voucher->campaign_id)) {
            $campaign = \App\Models\Campaign::find($voucher->campaign_id);
            if ($campaign) {
                $revenueAccount = self::ensureAccount(
                    $tenantId,
                    '4200' . $campaign->id,
                    'إيرادات حملة مقيدة: ' . $campaign->title,
                    'revenue',
                    $isRestricted ? $voucher->restriction_type : 'temporarily_restricted',
                    3
                );
            }
        }

        $desc = "سند قبض تبرع {$voucher->voucher_number} — {$voucher->donor_name}";
        $entry = self::postBalancedEntry(
            $tenantId,
            $voucher->voucher_date ? (string) $voucher->voucher_date : now()->toDateString(),
            'donation',
            $voucher->id,
            $desc,
            [
                ['account_id' => $bankAccount->id, 'debit' => $amount, 'credit' => 0, 'cost_center_id' => $voucher->cost_center_id, 'memo' => $desc],
                ['account_id' => $revenueAccount->id, 'debit' => 0, 'credit' => $amount, 'cost_center_id' => $voucher->cost_center_id, 'memo' => $desc],
            ],
            $userId
        );

        $voucher->journal_entry_id = $entry->id;
        $voucher->save();

        return $entry;
    }

    /**
     * 2) Waqf Rent Collection: Dr Bank / Cr Waqf Revenue (4103).
     */
    public static function postWaqfRentCollection(
        ReceiptVoucher $voucher,
        WaqfLeaseInstallment $installment,
        ?int $userId = null
    ): ?JournalEntry {
        $amount = round((float) $voucher->amount, 2);
        if ($amount <= 0) {
            return null;
        }

        $tenantId = (int) $voucher->tenant_id;
        $bankAccount = $voucher->payment_method === 'cash'
            ? self::ensureAccount($tenantId, '1101', 'صندوق النثرية والمقر الرئيسي', 'asset')
            : self::ensureAccount($tenantId, '1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset');

        $waqfRevAccount = self::ensureAccount($tenantId, '4103', 'ريع الأوقاف والاستثمار الخيري', 'revenue', 'permanently_restricted', 2);

        $ccId = $voucher->cost_center_id
            ?? $installment->lease?->waqf?->cost_center_id
            ?? CostCenter::where('tenant_id', $tenantId)->where('center_code', 'like', 'CC-WQF%')->value('id')
            ?? CostCenter::where('tenant_id', $tenantId)->where('center_code', 'like', 'CC-FND%')->value('id')
            ?? CostCenter::where('tenant_id', $tenantId)->where('is_active', true)->value('id');

        $desc = "تحصيل إيجار وقف — سند {$voucher->voucher_number} (قسط #{$installment->installment_number})";
        $entry = self::postBalancedEntry(
            $tenantId,
            $voucher->voucher_date ? (string) $voucher->voucher_date : now()->toDateString(),
            'donation',
            $installment->id,
            $desc,
            [
                ['account_id' => $bankAccount->id, 'debit' => $amount, 'credit' => 0, 'cost_center_id' => $ccId, 'memo' => $desc],
                ['account_id' => $waqfRevAccount->id, 'debit' => 0, 'credit' => $amount, 'cost_center_id' => $ccId, 'memo' => $desc],
            ],
            $userId
        );

        $voucher->journal_entry_id = $entry->id;
        $voucher->save();

        $installment->journal_entry_id = $entry->id;
        $installment->save();

        return $entry;
    }

    /**
     * 3) Payroll Run: Dr Salaries Expense + Dr Employer GOSI / Cr Accrued Salaries + Cr Accrued GOSI.
     */
    public static function postPayrollRun(
        int $tenantId,
        string $month,
        float $grossSalaries,
        float $employeeGosi,
        float $employerGosi,
        ?int $costCenterId = null,
        ?int $userId = null
    ): ?JournalEntry {
        $gross = round($grossSalaries, 2);
        $empGosi = round($employeeGosi, 2);
        $erGosi = round($employerGosi, 2);
        $netSalaries = round($gross - $empGosi, 2);
        $totalGosi = round($empGosi + $erGosi, 2);

        if ($gross <= 0) {
            return null;
        }

        $salExp = self::ensureAccount($tenantId, '5201', 'الرواتب والأجور والبدلات (الموارد البشرية)', 'expense', 'unrestricted', 2);
        $gosiExp = self::ensureAccount($tenantId, '5203', 'حصة صاحب العمل في التأمينات الاجتماعية (GOSI)', 'expense', 'unrestricted', 2);
        $accruedSal = self::ensureAccount($tenantId, '2101', 'رواتب وأجور مستحقة الدفع', 'liability', 'unrestricted', 2);
        $accruedGosi = self::ensureAccount($tenantId, '2102', 'مستحقات التأمينات الاجتماعية (GOSI)', 'liability', 'unrestricted', 2);

        $desc = "إثبات مسير الرواتب لشهر {$month}";
        $lines = [
            ['account_id' => $salExp->id, 'debit' => $gross, 'credit' => 0, 'cost_center_id' => $costCenterId, 'memo' => "مصروف رواتب شهر {$month}"],
            ['account_id' => $accruedSal->id, 'debit' => 0, 'credit' => $netSalaries, 'cost_center_id' => $costCenterId, 'memo' => "صافي رواتب مستحقة لشهر {$month}"],
        ];
        if ($erGosi > 0) {
            $lines[] = ['account_id' => $gosiExp->id, 'debit' => $erGosi, 'credit' => 0, 'cost_center_id' => $costCenterId, 'memo' => "تأمينات حصة صاحب العمل لشهر {$month}"];
        }
        if ($totalGosi > 0) {
            $lines[] = ['account_id' => $accruedGosi->id, 'debit' => 0, 'credit' => $totalGosi, 'cost_center_id' => $costCenterId, 'memo' => "مستحقات التأمينات الاجتماعية لشهر {$month}"];
        }

        return self::postBalancedEntry($tenantId, now()->toDateString(), 'salary', null, $desc, $lines, $userId);
    }

    /**
     * 3b) Payroll Payment Settlement: Dr Accrued Salaries (2101) / Cr Bank (1102) or Cash (1101).
     */
    public static function postPayrollPayment(
        int $tenantId,
        string $month,
        float $netSalaries,
        string $paymentMethod = 'wps',
        string $reference = '',
        ?int $costCenterId = null,
        ?int $userId = null
    ): ?JournalEntry {
        $net = round($netSalaries, 2);
        if ($net <= 0) {
            return null;
        }

        $accruedSal = self::ensureAccount($tenantId, '2101', 'رواتب وأجور مستحقة الدفع', 'liability', 'unrestricted', 2);
        $bank = $paymentMethod === 'cash'
            ? self::ensureAccount($tenantId, '1101', 'صندوق النثرية والمقر الرئيسي', 'asset')
            : self::ensureAccount($tenantId, '1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset');

        $refSuffix = $reference !== '' ? " ({$reference})" : '';
        $desc = "سداد صافي مسير الرواتب لشهر {$month}{$refSuffix}";

        return self::postBalancedEntry(
            $tenantId,
            now()->toDateString(),
            'salary',
            null,
            $desc,
            [
                ['account_id' => $accruedSal->id, 'debit' => $net, 'credit' => 0, 'cost_center_id' => $costCenterId, 'memo' => $desc],
                ['account_id' => $bank->id, 'debit' => 0, 'credit' => $net, 'cost_center_id' => $costCenterId, 'memo' => $desc],
            ],
            $userId
        );
    }

    /**
     * 4) Inventory In-Kind Donation & Dispatch:
     *    - in_donation: Dr Inventory (1104) / Cr In-Kind Revenue (4104)
     *    - in_purchase: Dr Inventory (1104) / Cr Bank (1102)
     *    - out_aid / out_damage: Dr In-Kind Aid Expense (5102) / Cr Inventory (1104)
     */
    public static function postInventoryTransaction(
        InventoryTransaction $tx,
        InventoryItem $item,
        float $unitCost,
        ?int $costCenterId = null,
        ?int $userId = null
    ): ?JournalEntry {
        $totalValue = round($tx->quantity * $unitCost, 2);
        if ($totalValue <= 0) {
            return null;
        }

        $tenantId = (int) $tx->tenant_id;
        $invAsset = self::ensureAccount($tenantId, '1104', 'مخزون المواد والتبرعات العينية', 'asset', 'unrestricted', 3);

        if ($tx->transaction_type === 'in_donation') {
            $inKindRev = self::ensureAccount($tenantId, '4104', 'إيرادات التبرعات العينية', 'revenue', 'temporarily_restricted', 2);
            $desc = "إثبات تبرع عيني للمستودع — {$item->item_name} ({$tx->quantity} {$item->unit_of_measure})";
            $lines = [
                ['account_id' => $invAsset->id, 'debit' => $totalValue, 'credit' => 0, 'cost_center_id' => $costCenterId, 'memo' => $desc],
                ['account_id' => $inKindRev->id, 'debit' => 0, 'credit' => $totalValue, 'cost_center_id' => $costCenterId, 'memo' => $desc],
            ];
        } elseif ($tx->transaction_type === 'in_purchase') {
            $bank = self::ensureAccount($tenantId, '1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset');
            $desc = "شراء أصناف للمستودع — {$item->item_name} ({$tx->quantity} {$item->unit_of_measure})";
            $lines = [
                ['account_id' => $invAsset->id, 'debit' => $totalValue, 'credit' => 0, 'cost_center_id' => $costCenterId, 'memo' => $desc],
                ['account_id' => $bank->id, 'debit' => 0, 'credit' => $totalValue, 'cost_center_id' => $costCenterId, 'memo' => $desc],
            ];
        } elseif (in_array($tx->transaction_type, ['out_aid', 'out_damage'], true)) {
            $inKindExp = self::ensureAccount($tenantId, '5102', 'مصروفات المساعدات العينية والسلال الغذائية', 'expense', 'unrestricted', 2);
            $desc = "صرف عيني من المستودع — {$item->item_name} ({$tx->quantity} {$item->unit_of_measure})";
            $lines = [
                ['account_id' => $inKindExp->id, 'debit' => $totalValue, 'credit' => 0, 'cost_center_id' => $costCenterId, 'memo' => $desc],
                ['account_id' => $invAsset->id, 'debit' => 0, 'credit' => $totalValue, 'cost_center_id' => $costCenterId, 'memo' => $desc],
            ];
        } else {
            return null;
        }

        $sourceMod = in_array($tx->transaction_type, ['out_aid', 'out_damage'], true) ? 'aid_payout' : 'donation';
        $entry = self::postBalancedEntry($tenantId, now()->toDateString(), $sourceMod, $tx->id, $desc, $lines, $userId);
        $tx->journal_entry_id = $entry->id;
        $tx->save();

        return $entry;
    }

    /**
     * 5) Aid Disbursement: Dr Cash Aid Expense (5101) / Cr Bank (1102).
     */
    public static function postAidDisbursement(
        AidDisbursement $disbursement,
        AidRequest $aidRequest,
        ?int $costCenterId = null,
        ?int $userId = null
    ): ?JournalEntry {
        $amount = round((float) $disbursement->amount, 2);
        if ($amount <= 0) {
            return null;
        }

        $tenantId = (int) $disbursement->tenant_id;
        $aidExp = self::ensureAccount($tenantId, '5101', 'مصروفات المساعدات النقدية للأسر', 'expense', 'unrestricted', 2);
        $bank = $disbursement->payment_method === 'cash'
            ? self::ensureAccount($tenantId, '1101', 'صندوق النثرية والمقر الرئيسي', 'asset')
            : self::ensureAccount($tenantId, '1102', 'الحساب البنكي الرئيسي - مصرف الراجحي', 'asset');

        $benName = $aidRequest->beneficiary?->full_name ?? 'مستفيد';
        $refSuffix = !empty($disbursement->reference_number) ? " — مرجع: {$disbursement->reference_number}" : '';
        $desc = "صرف مساعدة {$aidRequest->request_number} (دفعة #{$disbursement->installment_number}) — {$benName}{$refSuffix}";

        $ccId = $costCenterId ?? $aidRequest->cost_center_id ?? CostCenter::where('tenant_id', $tenantId)->where('category', 'program')->value('id');
        $entryDate = $disbursement->disbursed_at
            ? \Carbon\Carbon::parse($disbursement->disbursed_at)->toDateString()
            : now()->toDateString();

        $entry = self::postBalancedEntry(
            $tenantId,
            $entryDate,
            'aid_payout',
            $disbursement->id,
            $desc,
            [
                ['account_id' => $aidExp->id, 'debit' => $amount, 'credit' => 0, 'cost_center_id' => $ccId, 'memo' => $desc],
                ['account_id' => $bank->id, 'debit' => 0, 'credit' => $amount, 'cost_center_id' => $ccId, 'memo' => $desc],
            ],
            $userId
        );

        $disbursement->journal_entry_id = $entry->id;
        $disbursement->save();

        if (!$aidRequest->journal_entry_id) {
            $aidRequest->journal_entry_id = $entry->id;
            $aidRequest->save();
        }

        return $entry;
    }
}
