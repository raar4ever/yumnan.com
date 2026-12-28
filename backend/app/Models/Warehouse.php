<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Warehouse extends Model
{
    protected $fillable = [
        'tenant_id',
        'code',
        'name',
        'city',
        'location',
        'manager_employee_id',
        'status',
    ];

    public function manager()
    {
        return $this->belongsTo(Employee::class, 'manager_employee_id');
    }
}
