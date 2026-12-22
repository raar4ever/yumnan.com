<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class CommitteeDecision extends Model
{
    use HasFactory;

    protected $fillable = [
        'aid_request_id',
        'decision_type',
        'approved_amount',
        'payment_voucher_id',
        'notes',
        'decision_date',
    ];

    protected $casts = [
        'approved_amount' => 'float',
        'decision_date' => 'date',
    ];

    public function aidRequest()
    {
        return $this->belongsTo(AidRequest::class);
    }

    public function paymentVoucher()
    {
        return $this->belongsTo(PaymentVoucher::class);
    }
}
