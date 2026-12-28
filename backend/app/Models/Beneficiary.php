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
        'application_number',
        'application_date_gregorian',
        'application_date_hijri',
        'full_name',
        'birth_date',
        'nationality',
        'is_social_security_registered',
        'national_id',
        'phone',
        'email',
        'secondary_phone',
        'city',
        'district',
        'street',
        'building_number',
        'nearby_landmark',
        'location_lat',
        'location_lng',
        'location_map_url',
        'housing_type',
        'housing_other_details',
        'iban',
        'bank_name',
        'marital_status',
        'family_members_count',
        'sons_count',
        'daughters_count',
        'monthly_income',
        'monthly_expenses',
        'monthly_rent_amount',
        'poverty_line_gap',
        'social_status_category',
        'requested_aid_type',
        'requested_aid_other_details',
        'status',
        'declaration_accepted',
        'declaration_accepted_at',
        'applicant_name',
        'applicant_signature',
        'received_at',
        'rejection_reason',
        'rejected_at',
        'correction_instructions',
        'card_code',
        'attachments_json',
    ];

    protected $casts = [
        'monthly_income' => 'float',
        'monthly_expenses' => 'float',
        'monthly_rent_amount' => 'float',
        'poverty_line_gap' => 'float',
        'family_members_count' => 'integer',
        'sons_count' => 'integer',
        'daughters_count' => 'integer',
        'is_social_security_registered' => 'boolean',
        'declaration_accepted' => 'boolean',
        'location_lat' => 'float',
        'location_lng' => 'float',
        'attachments_json' => 'array',
        'application_date_gregorian' => 'date:Y-m-d',
        'birth_date' => 'date:Y-m-d',
        'declaration_accepted_at' => 'datetime',
        'received_at' => 'datetime',
        'rejected_at' => 'datetime',
    ];

    /**
     * Always normalize relative `/storage/...` attachment URLs into full API URLs
     * so NGO dashboard & beneficiary portal never hit frontend 404s.
     */
    public function getAttachmentsJsonAttribute($value): ?array
    {
        if ($value === null) {
            return null;
        }
        $items = is_string($value) ? json_decode($value, true) : $value;
        if (!is_array($items)) {
            return [];
        }
        $baseUrl = rtrim((string) config('app.url', ''), '/');
        return array_map(function ($item) use ($baseUrl) {
            if (is_array($item) && !empty($item['url']) && is_string($item['url'])) {
                $u = $item['url'];
                if (str_starts_with($u, '/storage/') || str_starts_with($u, '/uploads/')) {
                    $item['url'] = $baseUrl ? ($baseUrl . $u) : $u;
                }
            }
            return $item;
        }, $items);
    }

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
