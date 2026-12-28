<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class VehicleMaintenance extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'vehicle_id',
        'maintenance_type',
        'description',
        'supplier_id',
        'workshop_name',
        'invoice_number',
        'cost',
        'odometer_at_maintenance',
        'maintenance_date',
        'status',
        'notes',
    ];

    protected $casts = [
        'cost' => 'float',
        'odometer_at_maintenance' => 'integer',
        'maintenance_date' => 'date:Y-m-d',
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
