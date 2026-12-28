<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class VolunteerOpportunity extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'title',
        'location_id',
        'target_volunteers',
        'allocated_hours',
        'start_date',
        'end_date',
        'economic_value_per_hour',
        'status',
    ];

    protected $casts = [
        'target_volunteers' => 'integer',
        'allocated_hours' => 'integer',
        'economic_value_per_hour' => 'float',
        'start_date' => 'date',
        'end_date' => 'date',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function getTotalEconomicImpactAttribute(): float
    {
        return (float) ($this->target_volunteers * $this->allocated_hours * $this->economic_value_per_hour);
    }
}
