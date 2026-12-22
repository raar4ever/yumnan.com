<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PaymentVoucher extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'voucher_number',
        'voucher_date',
        'amount',
        'payee_name',
        'beneficiary_id',
        'cost_center_id',
        'payment_method',
        'journal_entry_id',
        'status',
        'approved_by',
    ];

    protected $casts = [
        'voucher_date' => 'date',
        'amount' => 'float',
    ];

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }

    public function costCenter()
    {
        return $this->belongsTo(CostCenter::class);
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }

    public function approver()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
