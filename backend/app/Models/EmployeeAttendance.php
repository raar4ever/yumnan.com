<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class EmployeeAttendance extends Model
{
    use HasFactory;

    protected $table = 'employee_attendance';

    protected $fillable = [
        'tenant_id',
        'employee_id',
        'attendance_date',
        'check_in',
        'check_out',
        'geo_lat',
        'geo_lng',
        'status',
    ];

    protected $casts = [
        'attendance_date' => 'date',
        'geo_lat' => 'float',
        'geo_lng' => 'float',
    ];

    public function employee()
    {
        return $this->belongsTo(Employee::class);
    }
}
