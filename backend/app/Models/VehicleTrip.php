<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class VehicleTrip extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'vehicle_id',
        'driver_employee_id',
        'driver_name',
        'purpose_id',
        'purpose',
        'destination',
        'odometer_start',
        'odometer_end',
        'distance_km',
        'start_time',
        'end_time',
        'status',
        'notes',
    ];

    protected $casts = [
        'odometer_start' => 'integer',
        'odometer_end' => 'integer',
        'distance_km' => 'integer',
        'start_time' => 'datetime',
        'end_time' => 'datetime',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function vehicle()
    {
        return $this->belongsTo(Vehicle::class);
    }
}
