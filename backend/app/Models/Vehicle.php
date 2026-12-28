<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Vehicle extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'plate_number',
        'vehicle_type',
        'brand',
        'vehicle_model',
        'make_model',
        'year',
        'vin_number',
        'assigned_driver_id',
        'driver_employee_id',
        'driver_name',
        'current_odometer',
        'registration_expiry',
        'insurance_expiry',
        'inspection_expiry',
        'status',
        'notes',
    ];

    protected $casts = [
        'year' => 'integer',
        'current_odometer' => 'integer',
        'registration_expiry' => 'date:Y-m-d',
        'insurance_expiry' => 'date:Y-m-d',
        'inspection_expiry' => 'date:Y-m-d',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function assignedDriver()
    {
        return $this->belongsTo(Employee::class, 'assigned_driver_id');
    }

    public function trips()
    {
        return $this->hasMany(VehicleTrip::class);
    }

    public function maintenances()
    {
        return $this->hasMany(VehicleMaintenance::class);
    }
}
