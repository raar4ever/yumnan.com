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
        'annual_leave_balance',
        'used_leave_days',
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
        'annual_leave_balance' => 'float',
        'used_leave_days' => 'float',
        'contract_end_date' => 'date',
        'id_expiry_date' => 'date',
    ];

    protected $appends = [
        'total_salary',
        'gosi_deduction',
        'remaining_leave_balance',
        'eosb_accrued',
    ];

    public function getRemainingLeaveBalanceAttribute(): float
    {
        $annual = (float) ($this->annual_leave_balance ?? 21);
        $used = (float) ($this->used_leave_days ?? 0);
        return round(max(0, $annual - $used), 2);
    }

    /**
     * Saudi Labor Law End-of-Service Benefit (EOSB):
     * 0.5 month salary per year for first 5 years + 1 full month salary per year after 5 years.
     */
    public function getEosbAccruedAttribute(): float
    {
        if (!$this->hire_date) {
            return 0.0;
        }
        $days = max(0, $this->hire_date->diffInDays(now(), false));
        if ($days <= 0) {
            return 0.0;
        }
        $years = $days / 365.25;
        $monthlyWage = (float) $this->basic_salary + (float) $this->housing_allowance + (float) $this->transport_allowance;
        $first5 = min($years, 5.0) * ($monthlyWage * 0.5);
        $after5 = max(0.0, $years - 5.0) * $monthlyWage;
        return round($first5 + $after5, 2);
    }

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
