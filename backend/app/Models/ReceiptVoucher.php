<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class ReceiptVoucher extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'voucher_number',
        'voucher_date',
        'amount',
        'donor_name',
        'donor_phone',
        'payment_method',
        'cost_center_id',
        'restriction_type',
        'journal_entry_id',
        'notes',
        'status',
    ];

    protected $casts = [
        'voucher_date' => 'date',
        'amount' => 'float',
    ];

    public function costCenter()
    {
        return $this->belongsTo(CostCenter::class);
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }
}
