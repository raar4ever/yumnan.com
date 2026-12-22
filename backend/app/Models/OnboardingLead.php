<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class OnboardingLead extends Model
{
    protected $fillable = [
        'org_type',
        'organization_name',
        'license_number',
        'contact_name',
        'phone',
        'email',
        'status',
        'notes',
        'converted_tenant_id',
        'utm_source',
    ];
}
