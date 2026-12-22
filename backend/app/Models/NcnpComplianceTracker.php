<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class NcnpComplianceTracker extends Model
{
    use HasFactory;

    protected $table = 'ncnp_compliance_tracker';

    protected $fillable = [
        'tenant_id',
        'standard_code',
        'standard_name',
        'dimension',
        'target_score',
        'achieved_score',
        'status',
        'due_date',
        'evidence_path',
    ];

    protected $casts = [
        'target_score' => 'float',
        'achieved_score' => 'float',
        'due_date' => 'date',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }
}
