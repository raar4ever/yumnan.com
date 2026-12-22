<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GeneralAssemblyMember extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'member_code',
        'full_name',
        'national_id',
        'membership_type',
        'annual_fee',
        'fee_status',
        'voting_eligible',
        'join_date',
        'fee_paid_date',
        'phone',
        'email',
        'status',
        'notes',
    ];

    protected $casts = [
        'annual_fee' => 'decimal:2',
        'voting_eligible' => 'boolean',
        'join_date' => 'date',
        'fee_paid_date' => 'date',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }
}
