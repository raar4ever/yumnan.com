<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EmployeeCustody extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'employee_id',
        'custody_code',
        'custody_type',
        'item_name',
        'serial_number',
        'estimated_value',
        'handed_over_at',
        'returned_at',
        'condition_on_handover',
        'condition_on_return',
        'status',
        'notes',
    ];

    protected $casts = [
        'handed_over_at' => 'date',
        'returned_at' => 'date',
        'estimated_value' => 'float',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }
}
