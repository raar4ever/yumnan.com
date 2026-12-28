<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DistributionBlockedAttempt extends Model
{
    protected $fillable = [
        'tenant_id',
        'program_id',
        'beneficiary_id',
        'attempted_query',
        'reason',
        'attempted_by_user_id',
        'attempted_by_name',
        'attempted_at',
    ];

    protected $casts = [
        'attempted_at' => 'datetime',
    ];

    public function program()
    {
        return $this->belongsTo(DistributionProgram::class, 'program_id');
    }

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }
}
