<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class AidRequest extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'beneficiary_id',
        'request_number',
        'aid_type',
        'requested_amount',
        'researcher_id',
        'research_report',
        'recommended_amount',
        'status',
    ];

    protected $casts = [
        'requested_amount' => 'float',
        'recommended_amount' => 'float',
    ];

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }

    public function researcher()
    {
        return $this->belongsTo(User::class, 'researcher_id');
    }

    public function decisions()
    {
        return $this->hasMany(CommitteeDecision::class);
    }
}
