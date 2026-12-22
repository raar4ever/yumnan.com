<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubscriptionInvoice extends Model
{
    protected $fillable = [
        'invoice_number',
        'tenant_id',
        'plan_id',
        'contract_id',
        'installment_id',
        'subtotal_sar',
        'discount_sar',
        'vat_sar',
        'total_sar',
        'coupon_code',
        'payment_method',
        'status',
        'issued_at',
        'due_date',
        'paid_at',
        'notes',
    ];

    protected $casts = [
        'subtotal_sar' => 'float',
        'discount_sar' => 'float',
        'vat_sar' => 'float',
        'total_sar' => 'float',
        'issued_at' => 'datetime',
        'paid_at' => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function plan()
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }
}
