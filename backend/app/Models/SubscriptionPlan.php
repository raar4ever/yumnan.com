<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SubscriptionPlan extends Model
{
    protected $fillable = [
        'name',
        'code',
        'description',
        'price_sar',
        'billing_cycle',
        'trial_days',
        'max_users',
        'features_json',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'price_sar' => 'float',
        'trial_days' => 'integer',
        'max_users' => 'integer',
        'features_json' => 'array',
        'is_active' => 'boolean',
    ];
}
