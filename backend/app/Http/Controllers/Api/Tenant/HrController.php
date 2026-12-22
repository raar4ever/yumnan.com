<?php

namespace App\Http\Controllers\Api\Tenant;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\EmployeeAttendance;
use App\Models\EmployeeCustody;
use App\Models\EmployeeLeaveRequest;
use App\Models\JournalEntry;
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

        $employees = Employee::where('tenant_id', $tenantId)
            ->with(['attendance' => function ($q) {
                $q->orderBy('attendance_date', 'desc')->limit(5);
            }])
            ->orderBy('created_at', 'desc')
            ->get();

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
            'employee_code' => 'required|string|max:50',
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
            'iban' => 'nullable|string|max:34',
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
        ]);

        $hireDate = $validated['hire_date'] ?? $validated['join_date'] ?? now()->toDateString();

        $employee = Employee::create([
            'tenant_id' => $tenantId,
            'employee_code' => $validated['employee_code'],
            'full_name' => $validated['full_name'],
            'national_id' => $validated['national_id'],
            'job_title' => $validated['job_title'],
            'department' => $validated['department'],
            'basic_salary' => $validated['basic_salary'],
            'housing_allowance' => $validated['housing_allowance'] ?? 0,
            'transport_allowance' => $validated['transport_allowance'] ?? 0,
            'gosi_number' => $validated['gosi_number'] ?? ('GOSI-' . rand(1000000, 9999999)),
            'iban' => $validated['iban'] ?? 'SA0000000000000000000000',
            'phone' => $validated['phone'] ?? null,
            'email' => $validated['email'] ?? null,
            'hire_date' => $hireDate,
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
            'iban' => 'nullable|string|max:34',
            'phone' => 'nullable|string|max:25',
            'email' => 'nullable|email|max:255',
            'status' => 'nullable|in:active,on_leave,terminated',
        ]);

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

        foreach ($employees as $emp) {
            $basic = (float) $emp->basic_salary;
            $housing = (float) $emp->housing_allowance;
            $transport = (float) $emp->transport_allowance;
            $deductions = (float) $emp->gosi_deduction;
            $net = $basic + $housing + $transport - $deductions;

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
                'iban' => $emp->iban ?: 'SA0000000000000000000000',
                'basic_salary' => $basic,
                'housing_allowance' => $housing,
                'transport_allowance' => $transport,
                'gosi_deduction' => $deductions,
                'net_salary' => $net,
                'status' => 'ready',
            ];
            $csvRecords[] = $record;

            // WPS standard record line
            $lines[] = sprintf(
                "DET,%s,%s,%s,%.2f,%.2f,%.2f,%.2f,SAR,SALARY-%s",
                $emp->national_id,
                $emp->employee_code,
                $emp->iban ?: 'SA0000000000000000000000',
                $basic,
                $housing,
                $deductions,
                $net,
                $month
            );
        }

        $headerLine = sprintf(
            "HDR,%s,%s,MUDAD-WPS,%s,%.2f,%d,SAR",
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
                'summary' => [
                    'employees_count' => count($employees),
                    'total_basic' => $totalBasic,
                    'total_housing' => $totalHousing,
                    'total_transport' => $totalTransport,
                    'total_deductions' => $totalDeductions,
                    'total_net' => $totalNet,
                ],
                'employees' => $csvRecords,
                'raw_wps_file' => $fileContent,
                'filename' => sprintf("WPS_MUDAD_%s_%s.txt", $estId, str_replace('-', '', $month)),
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

        $leave->update([
            'status' => $validated['status'],
            'approved_by' => $request->user()->id,
            'rejection_reason' => $validated['status'] === 'rejected' ? ($validated['rejection_reason'] ?? null) : null,
        ]);

        if ($validated['status'] === 'approved' && $leave->start_date <= now()->toDateString() && $leave->end_date >= now()->toDateString()) {
            $leave->employee()->update(['status' => 'on_leave']);
        }

        return response()->json([
            'success' => true,
            'message' => 'Leave status updated successfully',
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
