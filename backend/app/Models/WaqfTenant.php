<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WaqfTenant extends Model
{
    protected $fillable = [
        'tenant_id',
        'name',
        'id_or_cr',
        'phone',
        'email',
        'notes',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];
}
