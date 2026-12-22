<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaasContract extends Model
{
    protected $fillable = [
        'contract_number',
        'tenant_id',
        'plan_id',
        'parent_contract_id',
        'contract_type',
        'agreed_amount_sar',
        'vat_sar',
        'total_amount_sar',
        'duration_months',
        'start_date',
        'end_date',
        'payment_schedule',
        'installments_count',
        'status',
        'signed_by_name',
        'signed_at',
        'signed_document_url',
        'terms_snapshot',
        'created_by',
        'approved_by',
        'notes',
    ];

    protected $casts = [
        'agreed_amount_sar' => 'float',
        'vat_sar' => 'float',
        'total_amount_sar' => 'float',
        'duration_months' => 'integer',
        'installments_count' => 'integer',
        'start_date' => 'date',
        'end_date' => 'date',
        'signed_at' => 'datetime',
        'terms_snapshot' => 'array',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function plan()
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }

    public function installments()
    {
        return $this->hasMany(SaasContractInstallment::class, 'contract_id')->orderBy('installment_number');
    }

    public function invoices()
    {
        return $this->hasMany(SubscriptionInvoice::class, 'contract_id');
    }

    public function receipts()
    {
        return $this->hasMany(SaasPaymentReceipt::class, 'contract_id')->orderByDesc('created_at');
    }

    public function addendums()
    {
        return $this->hasMany(SaasContract::class, 'parent_contract_id');
    }
}
