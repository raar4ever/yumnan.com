<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ReceiptVoucher extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'donor_id',
        'voucher_number',
        'voucher_date',
        'amount',
        'donor_name',
        'donor_phone',
        'payment_method',
        'transfer_reference',
        'cost_center_id',
        'campaign_id',
        'bank_account_id',
        'donation_category',
        'restriction_type',
        'journal_entry_id',
        'notes',
        'status',
    ];

    protected $casts = [
        'voucher_date' => 'date',
        'amount' => 'float',
    ];

    public function donor()
    {
        return $this->belongsTo(Donor::class);
    }

    public function campaign()
    {
        return $this->belongsTo(Campaign::class);
    }

    public function bankAccount()
    {
        return $this->belongsTo(ChartOfAccount::class, 'bank_account_id');
    }

    public function costCenter()
    {
        return $this->belongsTo(CostCenter::class);
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }
}
