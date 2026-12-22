<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaasPaymentReceipt extends Model
{
    protected $fillable = [
        'receipt_number',
        'tenant_id',
        'contract_id',
        'installment_id',
        'invoice_id',
        'receipt_type',
        'reversed_receipt_id',
        'reversal_reason',
        'amount_sar',
        'payment_date',
        'payment_method',
        'reference_number',
        'notes',
        'recorded_by',
    ];

    protected $casts = [
        'amount_sar' => 'float',
        'payment_date' => 'date',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function contract()
    {
        return $this->belongsTo(SaasContract::class, 'contract_id');
    }

    public function installment()
    {
        return $this->belongsTo(SaasContractInstallment::class, 'installment_id');
    }

    public function invoice()
    {
        return $this->belongsTo(SubscriptionInvoice::class, 'invoice_id');
    }

    public function recorder()
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }
}
