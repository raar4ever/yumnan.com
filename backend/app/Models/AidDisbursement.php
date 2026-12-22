<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AidDisbursement extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'aid_request_id',
        'beneficiary_id',
        'installment_number',
        'amount',
        'due_date',
        'disbursed_at',
        'payment_method',
        'reference_number',
        'journal_entry_id',
        'status',
        'disbursed_by',
    ];

    protected $casts = [
        'amount' => 'float',
        'due_date' => 'date:Y-m-d',
        'disbursed_at' => 'datetime',
    ];

    public function aidRequest()
    {
        return $this->belongsTo(AidRequest::class);
    }

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }
}
