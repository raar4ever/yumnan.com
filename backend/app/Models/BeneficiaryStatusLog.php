<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BeneficiaryStatusLog extends Model
{
    protected $fillable = [
        'tenant_id',
        'beneficiary_id',
        'event_type',
        'from_status',
        'to_status',
        'title',
        'notes',
        'actor_name',
        'is_read',
    ];

    protected $casts = [
        'is_read' => 'boolean',
    ];

    public function beneficiary()
    {
        return $this->belongsTo(Beneficiary::class);
    }
}
