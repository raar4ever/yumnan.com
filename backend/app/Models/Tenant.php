<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Tenant extends Model
{
    use HasFactory;

    protected $fillable = [
        'ngo_name',
        'ngo_name_en',
        'license_number',
        'domain_subdomain',
        'national_address',
        'location_map_url',
        'portal_bio',
        'portal_logo_url',
        'working_hours',
        'contact_phone',
        'contact_email',
        'contact_whatsapp',
        'whatsapp_sender_number',
        'whatsapp_provider',
        'whatsapp_phone_number_id',
        'whatsapp_access_token',
        'whatsapp_api_url',
        'whatsapp_enabled',
        'beneficiary_registration_open',
        'tax_number',
        'plan_id',
        'agreed_amount_sar',
        'subscription_status',
        'subscription_start_at',
        'subscription_end_at',
        'is_activated',
        'is_demo',
        'activated_by',
        'fiscal_lock_date',
        'fiscal_year_start',
        'fiscal_year_end',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'subscription_start_at' => 'date',
            'subscription_end_at' => 'date',
            'is_activated' => 'boolean',
            'is_demo' => 'boolean',
            'beneficiary_registration_open' => 'boolean',
            'agreed_amount_sar' => 'float',
        ];
    }

    public function plan()
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }

    public function contracts()
    {
        return $this->hasMany(SaasContract::class)->orderByDesc('created_at');
    }

    public function users()
    {
        return $this->hasMany(User::class);
    }

    public function subscriptionLogs()
    {
        return $this->hasMany(TenantSubscriptionLog::class)->orderBy('created_at', 'desc');
    }

    public function chartOfAccounts()
    {
        return $this->hasMany(ChartOfAccount::class);
    }

    public function costCenters()
    {
        return $this->hasMany(CostCenter::class);
    }

    public function beneficiaries()
    {
        return $this->hasMany(Beneficiary::class);
    }

    public function aidRequests()
    {
        return $this->hasMany(AidRequest::class);
    }

    public function governanceMeetings()
    {
        return $this->hasMany(GovernanceMeeting::class);
    }

    public function complianceTrackers()
    {
        return $this->hasMany(NcnpComplianceTracker::class);
    }

    /**
     * Check if the tenant subscription is valid and active.
     */
    public function isSubscriptionActive(): bool
    {
        if (!$this->is_activated || $this->subscription_status !== 'active') {
            return false;
        }

        if ($this->subscription_end_at && Carbon::parse($this->subscription_end_at)->isPast()) {
            return false;
        }

        return true;
    }

    /**
     * Calculate days left before subscription ends.
     */
    public function getDaysRemainingAttribute(): int
    {
        if (!$this->subscription_end_at) {
            return 0;
        }

        $endDate = Carbon::parse($this->subscription_end_at)->startOfDay();
        $today = Carbon::today();
        if ($endDate->lt($today)) {
            return 0;
        }

        return (int) $today->diffInDays($endDate);
    }
}
