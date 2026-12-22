<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Employee extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'user_id',
        'employee_code',
        'full_name',
        'national_id',
        'phone',
        'email',
        'job_title',
        'department',
        'basic_salary',
        'housing_allowance',
        'transport_allowance',
        'gosi_number',
        'iban',
        'hire_date',
        'qiwa_contract_number',
        'contract_end_date',
        'id_expiry_date',
        'status',
    ];

    protected $casts = [
        'basic_salary' => 'float',
        'housing_allowance' => 'float',
        'transport_allowance' => 'float',
        'hire_date' => 'date',
        'contract_end_date' => 'date',
        'id_expiry_date' => 'date',
    ];

    protected $appends = [
        'total_salary',
        'gosi_deduction',
    ];

    public function tenant()
    {
        return $this->belongsTo(Tenant::class);
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function attendances()
    {
        return $this->hasMany(EmployeeAttendance::class);
    }

    public function attendance()
    {
        return $this->hasMany(EmployeeAttendance::class);
    }

    public function leaveRequests()
    {
        return $this->hasMany(EmployeeLeaveRequest::class);
    }

    public function custodies()
    {
        return $this->hasMany(EmployeeCustody::class);
    }

    public function getTotalSalaryAttribute(): float
    {
        return (float) ($this->basic_salary + $this->housing_allowance + $this->transport_allowance);
    }

    public function getGosiDeductionAttribute(): float
    {
        return round(($this->basic_salary + $this->housing_allowance) * 0.0975, 2);
    }
}
