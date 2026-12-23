<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class PayrollRun extends Model
{
    use HasFactory;

    protected $fillable = [
        'tenant_id',
        'payroll_month',
        'status',
        'employees_count',
        'gross_salaries',
        'employee_gosi',
        'employer_gosi',
        'eosb_provision',
        'absence_deductions',
        'net_salaries',
        'payment_reference',
        'journal_entry_id',
        'approved_by',
        'approved_at',
        'paid_at',
    ];

    protected $casts = [
        'gross_salaries' => 'float',
        'employee_gosi' => 'float',
        'employer_gosi' => 'float',
        'eosb_provision' => 'float',
        'net_salaries' => 'float',
        'approved_at' => 'datetime',
        'paid_at' => 'datetime',
    ];

    public function journalEntry()
    {
        return $this->belongsTo(JournalEntry::class);
    }

    public function approver()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }
}
