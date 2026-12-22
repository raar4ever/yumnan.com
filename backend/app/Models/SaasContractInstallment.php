<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SaasContractInstallment extends Model
{
    protected $fillable = [
        'contract_id',
        'tenant_id',
        'installment_number',
        'due_date',
        'amount_sar',
        'paid_amount_sar',
        'status',
    ];

    protected $casts = [
        'installment_number' => 'integer',
        'due_date' => 'date',
        'amount_sar' => 'float',
        'paid_amount_sar' => 'float',
    ];

    public function contract()
    {
        return $this->belongsTo(SaasContract::class, 'contract_id');
    }

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
