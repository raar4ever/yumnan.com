<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BeneficiaryProfileRequest extends Model
{
    protected $fillable = [
        'tenant_id',
        'beneficiary_id',
        'requested_changes_json',
        'reason',
        'status',
        'reviewed_by',
        'review_notes',
        'reviewed_at',
    ];

    protected $casts = [
        'requested_changes_json' => 'array',
        'reviewed_at' => 'datetime',
    ];

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }
}
