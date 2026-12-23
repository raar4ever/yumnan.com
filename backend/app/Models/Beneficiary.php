<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Beneficiary extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'file_number',
        'full_name',
        'national_id',
        'phone',
        'city',
        'housing_type',
        'iban',
        'bank_name',
        'marital_status',
        'family_members_count',
        'monthly_income',
        'monthly_expenses',
        'poverty_line_gap',
        'social_status_category',
        'status',
        'rejection_reason',
        'rejected_at',
        'correction_instructions',
        'card_code',
        'attachments_json',
    ];

    protected $casts = [
        'monthly_income' => 'float',
        'monthly_expenses' => 'float',
        'poverty_line_gap' => 'float',
        'family_members_count' => 'integer',
        'attachments_json' => 'array',
        'rejected_at' => 'datetime',
    ];

    public function entitlements()
    {
        return $this->hasMany(BeneficiaryEntitlement::class)->orderByDesc('created_at');
    }

    public function statusLogs()
    {
        return $this->hasMany(BeneficiaryStatusLog::class)->orderByDesc('created_at');
    }

    public function profileRequests()
    {
        return $this->hasMany(BeneficiaryProfileRequest::class)->orderByDesc('created_at');
    }

    public function dependents()
    {
        return $this->hasMany(BeneficiaryDependent::class);
    }

    public function aidRequests()
    {
        return $this->hasMany(AidRequest::class);
    }
}
