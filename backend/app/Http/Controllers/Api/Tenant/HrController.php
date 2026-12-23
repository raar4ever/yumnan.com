<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EmployeeCustody;
use App\Models\EmployeeLeaveRequest;
use App\Models\JournalEntry;
use App\Models\PayrollRun;
use App\Services\AccountingPostingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class HrController extends Controller
{
    /**
     * Get employees roster, attendance, and payroll metrics.
     */
    public function index(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $currentMonthPrefix = now()->format('Y-m');
        $absentCounts = EmployeeAttendance::where('tenant_id', $tenantId)
            ->where('status', 'absent')
            ->where('attendance_date', 'like', $currentMonthPrefix . '%')
            ->selectRaw('employee_id, COUNT(*) as cnt')
            ->groupBy('employee_id')
            ->pluck('cnt', 'employee_id');

        $unpaidLeaveCounts = EmployeeLeaveRequest::where('tenant_id', $tenantId)
            ->where('status', 'approved')
            ->where('leave_type', 'unpaid')
            ->where(function ($q) use ($currentMonthPrefix) {
                $q->where('start_date', 'like', $currentMonthPrefix . '%')
                  ->orWhere('end_date', 'like', $currentMonthPrefix . '%');
            })
            ->selectRaw('employee_id, SUM(days_count) as total_days')
            ->groupBy('employee_id')
            ->pluck('total_days', 'employee_id');

        $employees = Employee::where('tenant_id', $tenantId)
            ->with(['attendance' => function ($q) {
                $q->orderBy('attendance_date', 'desc')->limit(5);
            }])
            ->orderBy('created_at', 'desc')
            ->get()
            ->map(function ($emp) use ($absentCounts, $unpaidLeaveCounts) {
                $absDays = (int) ($absentCounts[$emp->id] ?? 0) + (int) ($unpaidLeaveCounts[$emp->id] ?? 0);
                $monthly = (float) $emp->basic_salary + (float) $emp->housing_allowance + (float) $emp->transport_allowance;
                $emp->setAttribute('absent_days_this_month', $absDays);
                $emp->setAttribute('absence_deduction_this_month', $absDays > 0 ? round(($monthly / 30) * $absDays, 2) : 0.0);
                return $emp;
            });

        $todayAttendance = EmployeeAttendance::where('tenant_id', $tenantId)
            ->whereDate('attendance_date', now()->toDateString())
            ->with('employee')
            ->get();

        $leaves = EmployeeLeaveRequest::where('tenant_id', $tenantId)
            ->with('employee')
            ->orderBy('created_at', 'desc')
            ->get();

        $custodies = EmployeeCustody::where('tenant_id', $tenantId)
            ->with('employee')
            ->orderBy('created_at', 'desc')
            ->get();

        $totalEmployees = $employees->count();
        $activeEmployees = $employees->where('status', 'active')->count();
        $onLeaveEmployees = $employees->where('status', 'on_leave')->count();

        // Calculate total monthly payroll
        $totalPayroll = $employees->where('status', 'active')->sum(function ($emp) {
            return (float) $emp->basic_salary + (float) $emp->housing_allowance + (float) $emp->transport_allowance - (float) $emp->gosi_deduction;
        });

        $totalCustodiesValue = $custodies->where('status', 'active')->sum('estimated_value');
        $activeCustodiesCount = $custodies->where('status', 'active')->count();
        $pendingLeavesCount = $leaves->where('status', 'pending')->count();

        return response()->json([
            'success' => true,
            'data' => [
                'employees' => $employees,
                'today_attendance' => $todayAttendance,
                'leaves' => $leaves,
                'custodies' => $custodies,
                'metrics' => [
                    'total_employees' => $totalEmployees,
                    'active_count' => $activeEmployees,
                    'on_leave_count' => $onLeaveEmployees,
                    'total_monthly_payroll' => (float) $totalPayroll,
                    'total_custodies_value' => (float) $totalCustodiesValue,
                    'active_custodies_count' => $activeCustodiesCount,
                    'pending_leaves_count' => $pendingLeavesCount,
                ],
            ],
        ]);
    }

    /**
     * Register a new employee.
     */
    public function storeEmployee(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'employee_code' => 'nullable|string|max:50',
            'full_name' => 'required|string|max:255',
            'national_id' => 'required|string|max:20',
            'job_title' => 'required|string|max:150',
            'department' => 'required|string|max:100',
            'employment_type' => 'nullable|in:full_time,part_time,contract',
            'join_date' => 'nullable|date',
            'hire_date' => 'nullable|date',
            'basic_salary' => 'required|numeric|min:0',
            'housing_allowance' => 'nullable|numeric|min:0',
            'transport_allowance' => 'nullable|numeric|min:0',
            'gosi_number' => 'nullable|string|max:50',
            'iban' => ['nullable', 'string', 'max:34', 'regex:/^SA\d{22}$/i'],
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
            'qiwa_contract_number' => 'nullable|string|max:80',
            'contract_end_date' => 'nullable|date',
            'id_expiry_date' => 'nullable|date',
        ], [
            'iban.regex' => 'صيغة الآيبان السعودي يجب أن تبدأ بـ SA متبوعة بـ 22 رقماً.',
        ]);

        if (!empty($validated['iban']) && !\App\Support\SaudiValidators::isValidSaudiIban($validated['iban'])) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الآيبان السعودي للموظف غير صالح حسابياً (فشل التحقق القياسي MOD-97).',
            ], 422);
        }

        $hireDate = $validated['hire_date'] ?? $validated['join_date'] ?? now()->toDateString();
        $empSeq = Employee::where('tenant_id', $tenantId)->count() + 1;
        $empCode = !empty($validated['employee_code'])
            ? $validated['employee_code']
            : ('EMP-' . str_pad((string) $empSeq, 4, '0', STR_PAD_LEFT));

        $basic = (float) $validated['basic_salary'];
        $housing = (float) ($validated['housing_allowance'] ?? 0);
        $autoGosi = round(($basic + $housing) * 0.0975, 2);

        $employee = Employee::create([
            'tenant_id' => $tenantId,
            'employee_code' => $empCode,
            'full_name' => $validated['full_name'],
            'national_id' => $validated['national_id'],
            'job_title' => $validated['job_title'],
            'department' => $validated['department'],
            'basic_salary' => $basic,
            'housing_allowance' => $housing,
            'transport_allowance' => (float) ($validated['transport_allowance'] ?? 0),
            'gosi_deduction' => $autoGosi,
            'gosi_number' => $validated['gosi_number'] ?? '',
            'iban' => !empty($validated['iban']) ? strtoupper($validated['iban']) : '',
            'phone' => $validated['phone'] ?? null,
            'email' => $validated['email'] ?? null,
            'hire_date' => $hireDate,
            'qiwa_contract_number' => $validated['qiwa_contract_number'] ?? null,
            'contract_end_date' => $validated['contract_end_date'] ?? null,
            'id_expiry_date' => $validated['id_expiry_date'] ?? null,
            'status' => 'active',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Employee registered successfully',
            'data' => $employee,
        ], 201);
    }

    /**
     * Update employee details and payroll parameters.
     */
    public function updateEmployee(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $employee = Employee::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'full_name' => 'required|string|max:255',
            'job_title' => 'required|string|max:150',
            'department' => 'required|string|max:100',
            'employment_type' => 'nullable|in:full_time,part_time,contract',
            'basic_salary' => 'required|numeric|min:0',
            'housing_allowance' => 'nullable|numeric|min:0',
            'transport_allowance' => 'nullable|numeric|min:0',
            'gosi_number' => 'nullable|string|max:50',
            'iban' => ['nullable', 'string', 'max:34', 'regex:/^SA\d{22}$/i'],
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
            'qiwa_contract_number' => 'nullable|string|max:80',
            'contract_end_date' => 'nullable|date',
            'id_expiry_date' => 'nullable|date',
            'status' => 'nullable|in:active,on_leave,terminated',
        ], [
            'iban.regex' => 'صيغة الآيبان السعودي يجب أن تبدأ بـ SA متبوعة بـ 22 رقماً.',
        ]);

        if (!empty($validated['iban']) && !\App\Support\SaudiValidators::isValidSaudiIban($validated['iban'])) {
            return response()->json([
                'success' => false,
                'message' => 'رقم الآيبان السعودي للموظف غير صالح حسابياً (فشل التحقق القياسي ISO 13616 MOD-97).',
            ], 422);
        }

        if (!empty($validated['iban'])) {
            $validated['iban'] = strtoupper($validated['iban']);
        }

        $employee->update($validated);

        return response()->json([
            'success' => true,
            'message' => 'Employee updated successfully',
            'data' => $employee,
        ]);
    }


    /**
     * Record attendance.
     */
    public function recordAttendance(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'attendance_date' => 'nullable|date',
            'date' => 'nullable|date',
            'status' => 'required|in:present,late,absent,leave,excused',
            'check_in' => 'nullable',
            'clock_in' => 'nullable',
            'check_out' => 'nullable',
            'clock_out' => 'nullable',
            'notes' => 'nullable|string|max:500',
        ]);

        $attDate = $validated['attendance_date'] ?? $validated['date'] ?? now()->toDateString();
        $status = $validated['status'] === 'leave' ? 'excused' : $validated['status'];

        $attendance = EmployeeAttendance::updateOrCreate(
            [
                'tenant_id' => $tenantId,
                'employee_id' => $validated['employee_id'],
                'attendance_date' => $attDate,
            ],
            [
                'status' => $status,
                'check_in' => $validated['check_in'] ?? $validated['clock_in'] ?? null,
                'check_out' => $validated['check_out'] ?? $validated['clock_out'] ?? null,
            ]
        );

        return response()->json([
            'success' => true,
            'message' => 'Attendance logged successfully',
            'data' => $attendance,
        ]);
    }

    /**
     * Post monthly payroll run to Accounting (Dr Salaries + Employer GOSI / Cr Accrued Salaries + Accrued GOSI).
     * Prevents duplicate posting for the same month.
     */
    public function postPayrollRun(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $validated = $request->validate([
            'month' => 'required|regex:/^\d{4}-\d{2}$/',
            'cost_center_id' => 'nullable|exists:cost_centers,id',
        ]);

        $month = $validated['month'];

        $alreadyPosted = JournalEntry::where('tenant_id', $tenantId)
            ->where('source_module', 'salary')
            ->where('description', 'like', "%{$month}%")
            ->first();

        if ($alreadyPosted) {
            return response()->json([
                'success' => false,
                'message' => "تم ترحيل مسير رواتب شهر {$month} مسبقاً بالقيد رقم ({$alreadyPosted->entry_number}).",
            ], 422);
        }

        $employees = Employee::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->get();

        if ($employees->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'لا يوجد موظفون نشطون لترحيل مسير الرواتب.',
            ], 422);
        }

        $grossSalaries = 0.0;
        $employeeGosi = 0.0;
        $employerGosi = 0.0;

        foreach ($employees as $emp) {
            $basic = (float) $emp->basic_salary;
            $housing = (float) $emp->housing_allowance;
            $transport = (float) $emp->transport_allowance;
            $gosiBase = $basic + $housing;
            $empDed = (float) $emp->gosi_deduction > 0 ? (float) $emp->gosi_deduction : round($gosiBase * 0.0975, 2);
            $erShare = round($gosiBase * 0.1175, 2);

            $grossSalaries += ($basic + $housing + $transport);
            $employeeGosi += $empDed;
            $employerGosi += $erShare;
        }

        $entry = AccountingPostingService::postPayrollRun(
            $tenantId,
            $month,
            $grossSalaries,
            $employeeGosi,
            $employerGosi,
            $validated['cost_center_id'] ?? null,
            $request->user()->id
        );

        return response()->json([
            'success' => true,
            'message' => "تم اعتماد وترحيل مسير رواتب شهر {$month} بالقيد المحاسبي ({$entry?->entry_number}).",
            'data' => [
                'month' => $month,
                'employees_count' => $employees->count(),
                'gross_salaries' => round($grossSalaries, 2),
                'employee_gosi' => round($employeeGosi, 2),
                'employer_gosi' => round($employerGosi, 2),
                'net_salaries' => round($grossSalaries - $employeeGosi, 2),
                'journal_entry_number' => $entry?->entry_number,
                'journal_entry' => $entry,
            ],
        ], 201);
    }

    /**
     * Automatically sync a Draft Payroll Run's absence & unpaid-leave deductions.
     */
    protected function syncDraftPayrollRun(PayrollRun $run): void
    {
        if ($run->status !== 'draft') {
            return;
        }
        $tenantId = (int) $run->tenant_id;
        $month = $run->payroll_month;
        $employees = Employee::where('tenant_id', $tenantId)->where('status', 'active')->get();
        if ($employees->isEmpty()) {
            return;
        }
        $prevMonth = \Carbon\Carbon::createFromFormat('Y-m', $month)->subMonth()->format('Y-m');
        $prevPaidRun = PayrollRun::where('tenant_id', $tenantId)
            ->where('payroll_month', $prevMonth)
            ->where('status', 'paid')
            ->first();

        $gross = 0.0;
        $empGosi = 0.0;
        $erGosi = 0.0;
        $eosb = 0.0;
        $absenceDeductions = 0.0;

        foreach ($employees as $emp) {
            $totalMonthly = (float) $emp->basic_salary + (float) $emp->housing_allowance + (float) $emp->transport_allowance;
            $gosiBase = (float) $emp->basic_salary + (float) $emp->housing_allowance;
            $eDed = round($gosiBase * 0.0975, 2);
            $rShare = round($gosiBase * 0.1175, 2);
            $years = $emp->hire_date ? now()->diffInYears(\Carbon\Carbon::parse($emp->hire_date)) : 0;
            $monthlyEosb = round($years >= 5 ? ($totalMonthly / 12) : ($totalMonthly / 24), 2);

            $absentDays = EmployeeAttendance::where('tenant_id', $tenantId)
                ->where('employee_id', $emp->id)
                ->where('status', 'absent')
                ->where('attendance_date', 'like', $month . '%')
                ->count();
            $unpaidLeaveDays = (int) EmployeeLeaveRequest::where('tenant_id', $tenantId)
                ->where('employee_id', $emp->id)
                ->where('status', 'approved')
                ->where('leave_type', 'unpaid')
                ->where(function ($q) use ($month) {
                    $q->where('start_date', 'like', $month . '%')
                      ->orWhere('end_date', 'like', $month . '%');
                })
                ->sum('days_count');
            $carryOverUnpaid = 0;
            if ($prevPaidRun && (float) ($prevPaidRun->absence_deductions ?? 0) <= 0.009) {
                $carryOverUnpaid = (int) EmployeeLeaveRequest::where('tenant_id', $tenantId)
                    ->where('employee_id', $emp->id)
                    ->where('status', 'approved')
                    ->where('leave_type', 'unpaid')
                    ->where(function ($q) use ($prevMonth) {
                        $q->where('start_date', 'like', $prevMonth . '%')
                          ->orWhere('end_date', 'like', $prevMonth . '%');
                    })
                    ->sum('days_count');
            }
            $totalDeductDays = $absentDays + $unpaidLeaveDays + $carryOverUnpaid;
            $absDed = $totalDeductDays > 0 ? round(($totalMonthly / 30) * $totalDeductDays, 2) : 0.0;

            $gross += $totalMonthly;
            $empGosi += $eDed;
            $erGosi += $rShare;
            $eosb += $monthlyEosb;
            $absenceDeductions += $absDed;
        }

        $run->update([
            'employees_count' => $employees->count(),
            'gross_salaries' => round($gross, 2),
            'employee_gosi' => round($empGosi, 2),
            'employer_gosi' => round($erGosi, 2),
            'eosb_provision' => round($eosb, 2),
            'absence_deductions' => round($absenceDeductions, 2),
            'net_salaries' => round(max(0, $gross - $empGosi - $absenceDeductions), 2),
        ]);
    }

    /**
     * List monthly payroll runs with lifecycle status (draft -> approved -> paid) and EOSB provision.
     * Automatically keeps draft runs synchronized with newly approved unpaid leaves and absences.
     */
    public function listPayrollRuns(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $drafts = PayrollRun::where('tenant_id', $tenantId)->where('status', 'draft')->get();
        foreach ($drafts as $draft) {
            $this->syncDraftPayrollRun($draft);
        }

        $runs = PayrollRun::with(['journalEntry:id,entry_number', 'approver:id,name'])
            ->where('tenant_id', $tenantId)
            ->orderByDesc('payroll_month')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $runs,
        ]);
    }

    /**
     * Create a Draft Payroll Run for a month (prevents duplicate months; computes GOSI + EOSB).
     */
    public function createPayrollDraft(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $validated = $request->validate([
            'month' => 'required|regex:/^\d{4}-\d{2}$/',
        ]);
        $month = $validated['month'];

        if (PayrollRun::where('tenant_id', $tenantId)->where('payroll_month', $month)->exists()) {
            return response()->json([
                'success' => false,
                'message' => "يوجد مسير رواتب مسجل مسبقاً لشهر {$month}. لا يمكن تكرار نفس الشهر.",
            ], 422);
        }

        $employees = Employee::where('tenant_id', $tenantId)->where('status', 'active')->get();
        if ($employees->isEmpty()) {
            return response()->json([
                'success' => false,
                'message' => 'لا يوجد موظفون نشطون لإنشاء مسير الرواتب.',
            ], 422);
        }

        $gross = 0.0;
        $empGosi = 0.0;
        $erGosi = 0.0;
        $eosb = 0.0;
        $absenceDeductions = 0.0;

        foreach ($employees as $emp) {
            $basic = (float) $emp->basic_salary;
            $housing = (float) $emp->housing_allowance;
            $transport = (float) $emp->transport_allowance;
            $totalMonthly = $basic + $housing + $transport;
            $gosiBase = $basic + $housing;
            $eDed = round($gosiBase * 0.0975, 2);
            $rShare = round($gosiBase * 0.1175, 2);
            // Saudi Labor Law EOSB monthly provision (1/2 month per year for first 5 years = totalMonthly / 24)
            $years = $emp->hire_date ? now()->diffInYears(\Carbon\Carbon::parse($emp->hire_date)) : 0;
            $monthlyEosb = round($years >= 5 ? ($totalMonthly / 12) : ($totalMonthly / 24), 2);

            // Real absence + approved unpaid leave deduction for this month
            // PLUS carry-over unpaid leaves from the immediately preceding month approved AFTER that month's payroll was already paid
            $prevMonthCarbon = \Carbon\Carbon::createFromFormat('Y-m', $month)->subMonth();
            $prevMonth = $prevMonthCarbon->format('Y-m');
            $prevPaidRun = PayrollRun::where('tenant_id', $tenantId)
                ->where('payroll_month', $prevMonth)
                ->where('status', 'paid')
                ->first();

            $absentDays = EmployeeAttendance::where('tenant_id', $tenantId)
                ->where('employee_id', $emp->id)
                ->where('status', 'absent')
                ->where('attendance_date', 'like', $month . '%')
                ->count();
            $unpaidLeaveDays = (int) EmployeeLeaveRequest::where('tenant_id', $tenantId)
                ->where('employee_id', $emp->id)
                ->where('status', 'approved')
                ->where('leave_type', 'unpaid')
                ->where(function ($q) use ($month) {
                    $q->where('start_date', 'like', $month . '%')
                      ->orWhere('end_date', 'like', $month . '%');
                })
                ->sum('days_count');

            $carryOverUnpaid = 0;
            if ($prevPaidRun && (float) ($prevPaidRun->absence_deductions ?? 0) <= 0.009) {
                $carryOverUnpaid = (int) EmployeeLeaveRequest::where('tenant_id', $tenantId)
                    ->where('employee_id', $emp->id)
                    ->where('status', 'approved')
                    ->where('leave_type', 'unpaid')
                    ->where(function ($q) use ($prevMonth) {
                        $q->where('start_date', 'like', $prevMonth . '%')
                          ->orWhere('end_date', 'like', $prevMonth . '%');
                    })
                    ->when($prevPaidRun->paid_at, fn ($q) => $q->where('updated_at', '>=', $prevPaidRun->paid_at))
                    ->sum('days_count');
            }

            $totalDeductDays = $absentDays + $unpaidLeaveDays + $carryOverUnpaid;
            $absDed = $totalDeductDays > 0 ? round(($totalMonthly / 30) * $totalDeductDays, 2) : 0.0;

            $gross += $totalMonthly;
            $empGosi += $eDed;
            $erGosi += $rShare;
            $eosb += $monthlyEosb;
            $absenceDeductions += $absDed;
        }

        $run = PayrollRun::create([
            'tenant_id' => $tenantId,
            'payroll_month' => $month,
            'status' => 'draft',
            'employees_count' => $employees->count(),
            'gross_salaries' => round($gross, 2),
            'employee_gosi' => round($empGosi, 2),
            'employer_gosi' => round($erGosi, 2),
            'eosb_provision' => round($eosb, 2),
            'absence_deductions' => round($absenceDeductions, 2),
            'net_salaries' => round(max(0, $gross - $empGosi - $absenceDeductions), 2),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'hr',
                'create',
                "إنشاء مسودة مسير رواتب لشهر {$month} ({$employees->count()} موظف، صافي {$run->net_salaries} ر.س)",
                ['payroll_run_id' => $run->id, 'month' => $month]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم إنشاء مسودة مسير رواتب شهر {$month} بنجاح.",
            'data' => $run,
        ], 201);
    }

    /**
     * Recalculate a Draft Payroll Run (picks up newly approved unpaid leaves / absences).
     */
    public function recalculatePayrollRun(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $run = PayrollRun::where('tenant_id', $tenantId)->findOrFail($id);
        if ($run->status !== 'draft') {
            return response()->json([
                'success' => false,
                'message' => 'لا يمكن إعادة احتساب مسير معتمد أو مدفوع.',
            ], 422);
        }

        $month = $run->payroll_month;
        $employees = Employee::where('tenant_id', $tenantId)->where('status', 'active')->get();
        $prevMonth = \Carbon\Carbon::createFromFormat('Y-m', $month)->subMonth()->format('Y-m');
        $prevPaidRun = PayrollRun::where('tenant_id', $tenantId)
            ->where('payroll_month', $prevMonth)
            ->where('status', 'paid')
            ->first();

        $gross = 0.0;
        $empGosi = 0.0;
        $erGosi = 0.0;
        $eosb = 0.0;
        $absenceDeductions = 0.0;

        foreach ($employees as $emp) {
            $totalMonthly = (float) $emp->basic_salary + (float) $emp->housing_allowance + (float) $emp->transport_allowance;
            $gosiBase = (float) $emp->basic_salary + (float) $emp->housing_allowance;
            $eDed = round($gosiBase * 0.0975, 2);
            $rShare = round($gosiBase * 0.1175, 2);
            $years = $emp->hire_date ? now()->diffInYears(\Carbon\Carbon::parse($emp->hire_date)) : 0;
            $monthlyEosb = round($years >= 5 ? ($totalMonthly / 12) : ($totalMonthly / 24), 2);

            $absentDays = EmployeeAttendance::where('tenant_id', $tenantId)
                ->where('employee_id', $emp->id)
                ->where('status', 'absent')
                ->where('attendance_date', 'like', $month . '%')
                ->count();
            $unpaidLeaveDays = (int) EmployeeLeaveRequest::where('tenant_id', $tenantId)
                ->where('employee_id', $emp->id)
                ->where('status', 'approved')
                ->where('leave_type', 'unpaid')
                ->where(function ($q) use ($month) {
                    $q->where('start_date', 'like', $month . '%')
                      ->orWhere('end_date', 'like', $month . '%');
                })
                ->sum('days_count');
            $carryOverUnpaid = 0;
            if ($prevPaidRun && (float) ($prevPaidRun->absence_deductions ?? 0) <= 0.009) {
                $carryOverUnpaid = (int) EmployeeLeaveRequest::where('tenant_id', $tenantId)
                    ->where('employee_id', $emp->id)
                    ->where('status', 'approved')
                    ->where('leave_type', 'unpaid')
                    ->where(function ($q) use ($prevMonth) {
                        $q->where('start_date', 'like', $prevMonth . '%')
                          ->orWhere('end_date', 'like', $prevMonth . '%');
                    })
                    ->sum('days_count');
            }
            $totalDeductDays = $absentDays + $unpaidLeaveDays + $carryOverUnpaid;
            $absDed = $totalDeductDays > 0 ? round(($totalMonthly / 30) * $totalDeductDays, 2) : 0.0;

            $gross += $totalMonthly;
            $empGosi += $eDed;
            $erGosi += $rShare;
            $eosb += $monthlyEosb;
            $absenceDeductions += $absDed;
        }

        $run->update([
            'employees_count' => $employees->count(),
            'gross_salaries' => round($gross, 2),
            'employee_gosi' => round($empGosi, 2),
            'employer_gosi' => round($erGosi, 2),
            'eosb_provision' => round($eosb, 2),
            'absence_deductions' => round($absenceDeductions, 2),
            'net_salaries' => round(max(0, $gross - $empGosi - $absenceDeductions), 2),
        ]);

        return response()->json([
            'success' => true,
            'message' => "تمت إعادة احتساب مسودة مسير {$month} بنجاح (خصم الغياب والإجازات: " . number_format($absenceDeductions, 2) . " ر.س).",
            'data' => $run->fresh(),
        ]);
    }

    /**
     * Approve a Draft Payroll Run -> locks it & auto-posts balanced Journal Entry.
     */
    public function approvePayrollRun(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $run = PayrollRun::where('tenant_id', $tenantId)->findOrFail($id);

        if ($run->status !== 'draft') {
            return response()->json([
                'success' => false,
                'message' => 'المسير معتمد أو مدفوع مسبقاً ولا يمكن تعديله.',
            ], 422);
        }

        $adminCcId = $request->input('cost_center_id')
            ?: (\App\Models\CostCenter::where('tenant_id', $tenantId)->whereIn('category', ['admin', 'administrative'])->value('id')
                ?? \App\Models\CostCenter::where('tenant_id', $tenantId)->where('is_active', true)->value('id'));

        $entry = AccountingPostingService::postPayrollRun(
            $tenantId,
            $run->payroll_month,
            $run->gross_salaries,
            $run->employee_gosi,
            $run->employer_gosi,
            $adminCcId,
            $request->user()->id
        );

        $run->update([
            'status' => 'approved',
            'journal_entry_id' => $entry?->id,
            'approved_by' => $request->user()->id,
            'approved_at' => now(),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'hr',
                'approve',
                "اعتماد مسير رواتب شهر {$run->payroll_month} وترحيل القيد ({$entry?->entry_number})",
                ['payroll_run_id' => $run->id, 'journal_entry' => $entry?->entry_number, 'cost_center_id' => $adminCcId]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => "تم اعتماد مسير {$run->payroll_month} وترحيل القيد ({$entry?->entry_number}).",
            'data' => $run->fresh(['journalEntry:id,entry_number', 'approver:id,name']),
        ]);
    }

    /**
     * Mark an Approved Payroll Run as Paid with banking/WPS payment reference.
     */
    public function markPayrollPaid(Request $request, int $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $run = PayrollRun::where('tenant_id', $tenantId)->findOrFail($id);

        if ($run->status !== 'approved') {
            return response()->json([
                'success' => false,
                'message' => 'يجب اعتماد المسير أولاً قبل تسجيل الصرف.',
            ], 422);
        }

        $validated = $request->validate([
            'payment_method' => 'nullable|in:wps,bank_transfer,cash',
            'payment_reference' => 'required|string|max:120',
        ]);

        $methodLabels = [
            'wps' => 'حماية الأجور (مُدد)',
            'bank_transfer' => 'تحويل بنكي',
            'cash' => 'نقدي',
        ];
        $methodText = isset($validated['payment_method']) ? ($methodLabels[$validated['payment_method']] ?? '') : '';
        $fullRef = $methodText ? "{$methodText} — {$validated['payment_reference']}" : $validated['payment_reference'];

        $adminCcId = \App\Models\CostCenter::where('tenant_id', $tenantId)->whereIn('category', ['admin', 'administrative'])->value('id')
            ?? \App\Models\CostCenter::where('tenant_id', $tenantId)->where('is_active', true)->value('id');

        $payEntry = AccountingPostingService::postPayrollPayment(
            $tenantId,
            $run->payroll_month,
            (float) $run->net_salaries,
            $validated['payment_method'] ?? 'wps',
            $fullRef,
            $adminCcId,
            $request->user()->id
        );

        $run->update([
            'status' => 'paid',
            'payment_reference' => $fullRef,
            'paid_at' => now(),
        ]);

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'hr',
                'approve',
                "توثيق سداد مسير رواتب شهر {$run->payroll_month} ({$fullRef}) — قيد السداد {$payEntry?->entry_number}",
                ['payroll_run_id' => $run->id, 'payment_reference' => $fullRef, 'payment_journal_entry' => $payEntry?->entry_number]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $payEntry
                ? "تم توثيق صرف مسير {$run->payroll_month} وترحيل قيد السداد ({$payEntry->entry_number}) بنجاح."
                : "تم توثيق صرف مسير {$run->payroll_month} بمرجع ({$run->payment_reference}).",
            'data' => $run->fresh(['journalEntry:id,entry_number']),
        ]);
    }

    /**
     * Generate Saudi Wage Protection System (Mudad / WPS) Payroll File
     */
    public function exportWpsPayroll(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $tenant = $request->user()->tenant ?: \App\Models\Tenant::find($tenantId);

        $employees = Employee::where('tenant_id', $tenantId)
            ->where('status', 'active')
            ->get();

        $month = $request->input('month', now()->format('Y-m'));
        $payrollDate = now()->toDateString();
        $estId = $tenant ? $tenant->license_number : 'NCNP-1024';
        
        $totalBasic = 0;
        $totalHousing = 0;
        $totalTransport = 0;
        $totalDeductions = 0;
        $totalNet = 0;

        $lines = [];
        $csvRecords = [];
        $validationErrors = [];

        // 1) Establishment / License ID validation
        if (empty($tenant?->license_number) || str_contains(strtoupper((string) $tenant->license_number), 'DEMO-0000')) {
            $validationErrors[] = [
                'employee_id' => 0,
                'employee_code' => 'ORG-EST',
                'full_name' => 'بيانات المنشأة (الترخيص)',
                'reason' => 'رقم ترخيص المنشأة / رقم المنشأة في حماية الأجور غير مكتمل.',
            ];
        }

        // 2) Organization Bank Account IBAN validation
        $orgBank = \App\Models\ChartOfAccount::where('tenant_id', $tenantId)
            ->where('level', '>=', 3)
            ->where('account_code', 'like', '1102%')
            ->whereNotNull('iban')
            ->where('iban', '!=', '')
            ->get()
            ->first(fn ($b) => \App\Support\SaudiValidators::isValidSaudiIban($b->iban));

        if (!$orgBank) {
            $validationErrors[] = [
                'employee_id' => -1,
                'employee_code' => 'ORG-BANK',
                'full_name' => 'الحساب البنكي للجمعية',
                'reason' => 'لا يوجد حساب بنكي للجمعية بآيبان سعودي صالح (MOD-97) لإصدار ملف حماية الأجور.',
            ];
        }

        foreach ($employees as $emp) {
            $basic = (float) $emp->basic_salary;
            $housing = (float) $emp->housing_allowance;
            $transport = (float) $emp->transport_allowance;
            $deductions = (float) $emp->gosi_deduction;
            $net = $basic + $housing + $transport - $deductions;

            $ibanClean = strtoupper(trim((string) $emp->iban));
            $ibanValid = \App\Support\SaudiValidators::isValidSaudiIban($ibanClean);
            if (!$ibanValid) {
                $validationErrors[] = [
                    'employee_id' => $emp->id,
                    'employee_code' => $emp->employee_code,
                    'full_name' => $emp->full_name,
                    'reason' => empty($ibanClean)
                        ? 'رقم الآيبان غير مسجّل للموظف'
                        : "رقم الآيبان غير صالح ({$ibanClean}) — فشل التحقق القياسي السعودي (SA + 22 رقماً + MOD-97)",
                ];
            }

            $totalBasic += $basic;
            $totalHousing += $housing;
            $totalTransport += $transport;
            $totalDeductions += $deductions;
            $totalNet += $net;

            $record = [
                'employee_id' => $emp->id,
                'employee_code' => $emp->employee_code,
                'full_name' => $emp->full_name,
                'national_id' => $emp->national_id,
                'job_title' => $emp->job_title,
                'department' => $emp->department,
                'iban' => $ibanValid ? $ibanClean : '',
                'iban_valid' => $ibanValid,
                'basic_salary' => $basic,
                'housing_allowance' => $housing,
                'transport_allowance' => $transport,
                'gosi_deduction' => $deductions,
                'net_salary' => $net,
                'status' => $ibanValid ? 'ready' : 'invalid_iban',
            ];
            $csvRecords[] = $record;

            // WPS standard SIF record line (only include valid IBANs or mark explicitly in test preview)
            $lines[] = sprintf(
                "EDR,%s,%s,%s,%.2f,%.2f,%.2f,%.2f,SAR,SALARY-%s",
                $emp->national_id,
                $emp->employee_code,
                $ibanValid ? $ibanClean : 'MISSING-IBAN',
                $basic,
                $housing,
                $deductions,
                $net,
                $month
            );
        }

        $headerLine = sprintf(
            "SCR,%s,%s,MUDAD-WPS,%s,%.2f,%d,SAR",
            $estId,
            substr($tenant ? $tenant->ngo_name : 'YUMNAN-NGO', 0, 30),
            $payrollDate,
            $totalNet,
            count($employees)
        );

        $trailerLine = sprintf("TRL,%d,%.2f", count($employees), $totalNet);

        $fileContent = implode("\r\n", array_merge([$headerLine], $lines, [$trailerLine]));

        return response()->json([
            'success' => true,
            'data' => [
                'month' => $month,
                'generated_at' => now()->toIso8601String(),
                'establishment_id' => $estId,
                'organization_name' => $tenant ? $tenant->ngo_name : 'Yumnan NGO',
                'is_valid' => count($validationErrors) === 0,
                'is_test_mode' => (bool) ($tenant?->is_demo ?? false),
                'validation_errors' => $validationErrors,
                'summary' => [
                    'employees_count' => count($employees),
                    'valid_iban_count' => count($employees) - count($validationErrors),
                    'total_basic' => $totalBasic,
                    'total_housing' => $totalHousing,
                    'total_transport' => $totalTransport,
                    'total_deductions' => $totalDeductions,
                    'total_net' => $totalNet,
                ],
                'employees' => $csvRecords,
                'raw_wps_file' => $fileContent,
                'filename' => sprintf("WPS_MUDAD_%s_%s.sif", $estId, str_replace('-', '', $month)),
            ],
        ]);
    }

    /**
     * List all leave requests.
     */
    public function listLeaves(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $leaves = EmployeeLeaveRequest::where('tenant_id', $tenantId)
            ->with(['employee', 'approver'])
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $leaves,
        ]);
    }

    /**
     * Store new leave request.
     */
    public function storeLeave(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'leave_type' => 'required|in:annual,emergency,sick,unpaid,permission',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'days_count' => 'required|numeric|min:0.5',
            'reason' => 'required|string|max:1000',
        ]);

        $leave = EmployeeLeaveRequest::create([
            'tenant_id' => $tenantId,
            'employee_id' => $validated['employee_id'],
            'leave_type' => $validated['leave_type'],
            'start_date' => $validated['start_date'],
            'end_date' => $validated['end_date'],
            'days_count' => $validated['days_count'],
            'reason' => $validated['reason'],
            'status' => 'pending',
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Leave request submitted successfully',
            'data' => $leave->load('employee'),
        ], 201);
    }

    /**
     * Approve or reject leave request.
     */
    public function actionLeave(Request $request, $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $leave = EmployeeLeaveRequest::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|in:approved,rejected',
            'rejection_reason' => 'nullable|string|max:255',
        ]);

        $wasAlreadyApproved = $leave->status === 'approved';
        if ($validated['status'] === 'approved' && !$wasAlreadyApproved && $leave->leave_type === 'annual') {
            $emp = $leave->employee;
            if ($emp && $emp->remaining_leave_balance < $leave->days_count) {
                return response()->json([
                    'success' => false,
                    'message' => "رصيد الإجازات المتبقي للموظف ({$emp->remaining_leave_balance} يوم) لا يكفي لطلب ({$leave->days_count} يوم).",
                ], 422);
            }
            if ($emp) {
                $emp->increment('used_leave_days', (float) $leave->days_count);
            }
        }

        $leave->update([
            'status' => $validated['status'],
            'approved_by' => $request->user()->id,
            'rejection_reason' => $validated['status'] === 'rejected' ? ($validated['rejection_reason'] ?? null) : null,
        ]);

        if ($validated['status'] === 'approved' && $leave->start_date <= now()->toDateString() && $leave->end_date >= now()->toDateString()) {
            $leave->employee()->update(['status' => 'on_leave']);
        }

        try {
            \App\Models\ActivityLog::record(
                $tenantId,
                'hr',
                $validated['status'] === 'approved' ? 'approve' : 'update',
                ($validated['status'] === 'approved' ? 'اعتماد' : 'رفض') . " طلب إجازة ({$leave->days_count} أيام) للموظف " . ($leave->employee?->full_name ?? ''),
                ['leave_id' => $leave->id, 'status' => $validated['status']]
            );
        } catch (\Throwable) {}

        return response()->json([
            'success' => true,
            'message' => $validated['status'] === 'approved'
                ? 'تم اعتماد الإجازة وخصمها من رصيد الموظف بنجاح.'
                : 'تم رفض طلب الإجازة بنجاح.',
            'data' => $leave->load(['employee', 'approver']),
        ]);
    }

    /**
     * List all employee custodies.
     */
    public function listCustodies(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;
        $custodies = EmployeeCustody::where('tenant_id', $tenantId)
            ->with('employee')
            ->orderBy('created_at', 'desc')
            ->get();

        return response()->json([
            'success' => true,
            'data' => $custodies,
        ]);
    }

    /**
     * Assign new custody to an employee.
     */
    public function storeCustody(Request $request): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $validated = $request->validate([
            'employee_id' => 'required|exists:employees,id',
            'custody_code' => 'required|string|max:50',
            'custody_type' => 'required|in:laptop,vehicle,official_seal,mobile_device,office_key,financial_cash,other',
            'item_name' => 'required|string|max:255',
            'serial_number' => 'nullable|string|max:100',
            'estimated_value' => 'required|numeric|min:0',
            'handed_over_at' => 'required|date',
            'condition_on_handover' => 'required|string|max:100',
            'notes' => 'nullable|string|max:500',
        ]);

        $custody = EmployeeCustody::create([
            'tenant_id' => $tenantId,
            'employee_id' => $validated['employee_id'],
            'custody_code' => $validated['custody_code'],
            'custody_type' => $validated['custody_type'],
            'item_name' => $validated['item_name'],
            'serial_number' => $validated['serial_number'] ?? null,
            'estimated_value' => $validated['estimated_value'],
            'handed_over_at' => $validated['handed_over_at'],
            'condition_on_handover' => $validated['condition_on_handover'],
            'status' => 'active',
            'notes' => $validated['notes'] ?? null,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Custody assigned successfully',
            'data' => $custody->load('employee'),
        ], 201);
    }

    /**
     * Return or release custody.
     */
    public function returnCustody(Request $request, $id): JsonResponse
    {
        $tenantId = $request->user()->tenant_id;

        $custody = EmployeeCustody::where('tenant_id', $tenantId)->findOrFail($id);

        $validated = $request->validate([
            'status' => 'required|in:returned,damaged,lost',
            'returned_at' => 'required|date',
            'condition_on_return' => 'required|string|max:100',
            'notes' => 'nullable|string|max:500',
        ]);

        $custody->update([
            'status' => $validated['status'],
            'returned_at' => $validated['returned_at'],
            'condition_on_return' => $validated['condition_on_return'],
            'notes' => $validated['notes'] ?? $custody->notes,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Custody return processed successfully',
            'data' => $custody->load('employee'),
        ]);
    }
}
