<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class WaqfLeaseInstallment extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'waqf_lease_id',
        'installment_number',
        'due_date',
        'amount',
        'paid_amount',
        'paid_at',
        'payment_method',
        'receipt_voucher_number',
        'journal_entry_id',
        'status',
        'notes',
    ];

    protected $casts = [
        'amount' => 'float',
        'paid_amount' => 'float',
        'due_date' => 'date',
        'paid_at' => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function lease()
    {
        return $this->belongsTo(WaqfLease::class, 'waqf_lease_id');
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }
}
