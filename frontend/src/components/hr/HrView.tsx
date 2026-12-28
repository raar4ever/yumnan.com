"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { formatArabicDate, nowRiyadhMonth, toRiyadhIsoDate, todayRiyadhIso } from "../../lib/formatDate";
import { SarAmount } from "../../lib/formatMoney";
import { DataTable, type DataTableColumn } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs, type TabItem } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { PayrollRunsPanel } from "./PayrollRunsPanel";
import {
  Users,
  UserCheck,
  CalendarOff,
  CreditCard,
  RefreshCw,
  Plus,
  Search,
  X,
  Clock,
  Briefcase,
  Building2,
  CheckCircle2,
  AlertCircle,
  Download,
  Copy,
  Printer,
  QrCode,
  FileSpreadsheet,
  FileCheck,
  Check,
  Laptop,
  CalendarCheck,
  ArrowRightLeft,
  CheckCircle,
  XCircle,
  Pencil,
} from "lucide-react";

type EmploymentType = "full_time" | "part_time" | "contract";
type EmployeeStatus = "active" | "on_leave" | "resigned" | "terminated";
type AttendanceStatus = "present" | "late" | "absent" | "leave" | "excused";
type CustodyType =
  | "laptop"
  | "vehicle"
  | "official_seal"
  | "mobile_device"
  | "office_key"
  | "financial_cash"
  | "other";
type CustodyStatus = "active" | "returned" | "damaged" | "lost";
type ReturnCustodyStatus = "returned" | "damaged" | "lost";
type LeaveType = "annual" | "emergency" | "sick" | "unpaid" | "permission";
type LeaveStatus = "pending" | "approved" | "rejected";
type HrTab = "employees" | "attendance" | "payroll" | "custodies" | "leaves";
type BadgeTone = NonNullable<BadgeProps["tone"]>;

interface ApiResponse<T> {
  success?: boolean;
  data: T;
  message?: string;
}

interface AttendanceRecord {
  id: number;
  date: string;
  status: AttendanceStatus;
  clock_in: string | null;
  clock_out: string | null;
  notes: string | null;
  employee?: {
    id: number;
    full_name: string;
    job_title: string;
    department: string;
  };
}

interface EmployeeItem {
  id: number;
  employee_code: string;
  full_name: string;
  national_id: string;
  job_title: string;
  department: string;
  employment_type?: EmploymentType;
  status: EmployeeStatus;
  hire_date?: string;
  join_date?: string;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  gosi_deduction?: number;
  gosi_number?: string | null;
  iban: string | null;
  phone: string | null;
  email: string | null;
  attendance?: AttendanceRecord[];
}

interface EmployeeCustodyItem {
  id: number;
  tenant_id: number;
  employee_id: number;
  custody_code: string;
  custody_type: CustodyType;
  item_name: string;
  serial_number: string | null;
  estimated_value: number;
  handed_over_at: string;
  returned_at: string | null;
  condition_on_handover: string;
  condition_on_return: string | null;
  status: CustodyStatus;
  notes: string | null;
  employee?: EmployeeItem;
}

interface EmployeeLeaveItem {
  id: number;
  tenant_id: number;
  employee_id: number;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string | null;
  status: LeaveStatus;
  approved_by?: number | null;
  rejection_reason?: string | null;
  employee?: EmployeeItem;
}

interface HrDataResponse {
  employees: EmployeeItem[];
  today_attendance: AttendanceRecord[];
  leaves?: EmployeeLeaveItem[];
  custodies?: EmployeeCustodyItem[];
  metrics: {
    total_employees: number;
    active_count: number;
    on_leave_count: number;
    total_monthly_payroll: number;
    total_custodies_value?: number;
    active_custodies_count?: number;
    pending_leaves_count?: number;
  };
}

interface WpsPayrollSummary {
  employees_count: number;
  total_basic: number;
  total_housing: number;
  total_transport: number;
  total_deductions: number;
  total_net: number;
}

interface WpsPayrollData {
  filename: string;
  raw_wps_file: string;
  is_valid?: boolean;
  is_test_mode?: boolean;
  validation_errors?: Array<{
    employee_id: number;
    employee_code: string;
    full_name: string;
    reason: string;
  }>;
  summary: WpsPayrollSummary;
}

interface EmpFormState {
  employee_code: string;
  full_name: string;
  national_id: string;
  job_title: string;
  department: string;
  employment_type: EmploymentType;
  join_date: string;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  gosi_deduction: number;
  iban: string;
  phone: string;
  email: string;
  qiwa_contract_number: string;
  contract_end_date: string;
  id_expiry_date: string;
}

interface EditEmpFormState {
  full_name: string;
  job_title: string;
  department: string;
  employment_type: EmploymentType;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  gosi_number: string;
  iban: string;
  phone: string;
  email: string;
  status: EmployeeStatus;
}

interface AttFormState {
  employee_id: string;
  date: string;
  status: AttendanceStatus;
  clock_in: string;
  clock_out: string;
  notes: string;
}

interface CustodyFormState {
  employee_id: string;
  custody_code: string;
  custody_type: CustodyType;
  item_name: string;
  serial_number: string;
  estimated_value: number;
  handed_over_at: string;
  condition_on_handover: string;
  notes: string;
}

interface ReturnCustodyFormState {
  status: ReturnCustodyStatus;
  returned_at: string;
  condition_on_return: string;
  notes: string;
}

interface LeaveFormState {
  employee_id: string;
  leave_type: LeaveType;
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
}

const EMP_CREATE_FORM_ID = "hr-create-employee-form";
const EMP_EDIT_FORM_ID = "hr-edit-employee-form";
const ATT_FORM_ID = "hr-log-attendance-form";
const CUSTODY_ASSIGN_FORM_ID = "hr-assign-custody-form";
const CUSTODY_RETURN_FORM_ID = "hr-return-custody-form";
const LEAVE_CREATE_FORM_ID = "hr-create-leave-form";

function getTodayIso(): string {
  return todayRiyadhIso();
}

function getOffsetIso(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return toRiyadhIsoDate(d);
}

function createEmployeeCode(): string {
  return `EMP-${Math.floor(1000 + Math.random() * 9000)}`;
}

function createCustodyCode(): string {
  return `CUST-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
}

function createInitialEmpForm(): EmpFormState {
  return {
    employee_code: "",
    full_name: "",
    national_id: "",
    job_title: "",
    department: "الإدارة التنفيذية",
    employment_type: "full_time",
    join_date: getTodayIso(),
    basic_salary: 0,
    housing_allowance: 0,
    transport_allowance: 0,
    gosi_deduction: 0,
    iban: "",
    phone: "",
    email: "",
    qiwa_contract_number: "",
    contract_end_date: "",
    id_expiry_date: "",
  };
}

function createInitialAttForm(employeeId = ""): AttFormState {
  return {
    employee_id: employeeId,
    date: getTodayIso(),
    status: "present",
    clock_in: "08:00",
    clock_out: "16:00",
    notes: "",
  };
}

function createInitialCustodyForm(employeeId = ""): CustodyFormState {
  return {
    employee_id: employeeId,
    custody_code: createCustodyCode(),
    custody_type: "laptop",
    item_name: "",
    serial_number: "",
    estimated_value: 3500,
    handed_over_at: getTodayIso(),
    condition_on_handover: "ممتازة - جديد",
    notes: "",
  };
}

function createInitialReturnForm(): ReturnCustodyFormState {
  return {
    status: "returned",
    returned_at: getTodayIso(),
    condition_on_return: "سليمة وجيدة بعد الاستخدام",
    notes: "",
  };
}

function createInitialLeaveForm(employeeId = ""): LeaveFormState {
  return {
    employee_id: employeeId,
    leave_type: "annual",
    start_date: getTodayIso(),
    end_date: getOffsetIso(5),
    days_count: 5,
    reason: "",
  };
}

export function HrView() {
  const { t, locale } = useLanguage();
  const { getReferenceOptions, quickCreateReference } = useMasterData();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const currency = t("common.sar") || tr("ر.س", "SAR");

  const [activeTab, setActiveTab] = useState<HrTab>("employees");
  const [data, setData] = useState<HrDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");

  // WPS Payroll State
  const [wpsData, setWpsData] = useState<WpsPayrollData | null>(null);
  const [loadingWps, setLoadingWps] = useState(false);
  const [postingPayroll, setPostingPayroll] = useState(false);
  const [payrollPostFeedback, setPayrollPostFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [showWpsModal, setShowWpsModal] = useState(false);
  const [selectedEmpForPayslip, setSelectedEmpForPayslip] = useState<EmployeeItem | null>(null);
  const [showPayslipModal, setShowPayslipModal] = useState(false);
  const [wpsCopied, setWpsCopied] = useState(false);

  // Salary Verification Letter State
  const [selectedEmpForSalaryLetter, setSelectedEmpForSalaryLetter] = useState<EmployeeItem | null>(null);
  const [showSalaryLetterModal, setShowSalaryLetterModal] = useState(false);
  const [addressedTo, setAddressedTo] = useState("إلى من يهمه الأمر / البنوك والجهات الرسمية بالمملكة");

  // New Employee Drawer
  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [submittingEmp, setSubmittingEmp] = useState(false);
  const [empError, setEmpError] = useState<string | null>(null);
  const [editEmpError, setEditEmpError] = useState<string | null>(null);
  const [empForm, setEmpForm] = useState<EmpFormState>(createInitialEmpForm);

  // Edit Employee Drawer
  const [editingEmployee, setEditingEmployee] = useState<EmployeeItem | null>(null);
  const [submittingEditEmp, setSubmittingEditEmp] = useState(false);
  const [editEmpForm, setEditEmpForm] = useState<EditEmpFormState>({
    full_name: "",
    job_title: "",
    department: "الإدارة التنفيذية",
    employment_type: "full_time",
    basic_salary: 8000,
    housing_allowance: 2000,
    transport_allowance: 1000,
    gosi_number: "",
    iban: "",
    phone: "",
    email: "",
    status: "active",
  });

  // Log Attendance Drawer
  const [isAttModalOpen, setIsAttModalOpen] = useState(false);
  const [submittingAtt, setSubmittingAtt] = useState(false);
  const [attForm, setAttForm] = useState<AttFormState>(() => createInitialAttForm());

  // Custody State
  const [selectedCustodyForVoucher, setSelectedCustodyForVoucher] = useState<EmployeeCustodyItem | null>(null);
  const [showCustodyVoucherModal, setShowCustodyVoucherModal] = useState(false);
  const [isAssignCustodyModalOpen, setIsAssignCustodyModalOpen] = useState(false);
  const [submittingCustody, setSubmittingCustody] = useState(false);
  const [custodyForm, setCustodyForm] = useState<CustodyFormState>(() => createInitialCustodyForm());

  const [selectedCustodyForReturn, setSelectedCustodyForReturn] = useState<EmployeeCustodyItem | null>(null);
  const [showReturnCustodyModal, setShowReturnCustodyModal] = useState(false);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnForm, setReturnForm] = useState<ReturnCustodyFormState>(createInitialReturnForm);

  // Leave Requests State
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveForm, setLeaveForm] = useState<LeaveFormState>(() => createInitialLeaveForm());
  const [processingLeaveId, setProcessingLeaveId] = useState<number | null>(null);

  const syncDefaultEmployeeId = useCallback((employees: EmployeeItem[] | undefined) => {
    if (!employees || employees.length === 0) return;
    const firstId = String(employees[0].id);
    setAttForm((prev) => (prev.employee_id ? prev : { ...prev, employee_id: firstId }));
    setCustodyForm((prev) => (prev.employee_id ? prev : { ...prev, employee_id: firstId }));
    setLeaveForm((prev) => (prev.employee_id ? prev : { ...prev, employee_id: firstId }));
  }, []);

  const fetchWpsPayroll = useCallback(async () => {
    try {
      setLoadingWps(true);
      const res = await apiRequest<ApiResponse<WpsPayrollData>>("/tenant/hr/wps-payroll");
      if (res.success) {
        setWpsData(res.data);
      }
    } catch (err: unknown) {
      console.error("Failed to load WPS payroll", err);
    } finally {
      setLoadingWps(false);
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest<ApiResponse<HrDataResponse>>("/tenant/hr");
      if (res && res.data) {
        setData(res.data);
        syncDefaultEmployeeId(res.data.employees);
      }
    } catch (err: unknown) {
      console.error("Failed to load HR data:", err);
    } finally {
      setLoading(false);
    }
  }, [syncDefaultEmployeeId]);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await apiRequest<ApiResponse<HrDataResponse>>("/tenant/hr");
        if (!active) return;
        if (res && res.data) {
          setData(res.data);
          syncDefaultEmployeeId(res.data.employees);
        }
      } catch (err: unknown) {
        console.error("Failed to load HR data:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, [syncDefaultEmployeeId]);

  const handleOpenEditEmployee = (emp: EmployeeItem) => {
    setEditingEmployee(emp);
    setEditEmpError(null);
    setEditEmpForm({
      full_name: emp.full_name,
      job_title: emp.job_title,
      department: emp.department,
      employment_type: emp.employment_type || "full_time",
      basic_salary: Number(emp.basic_salary) || 0,
      housing_allowance: Number(emp.housing_allowance) || 0,
      transport_allowance: Number(emp.transport_allowance) || 0,
      gosi_number: emp.gosi_number || "",
      iban: emp.iban || "",
      phone: emp.phone || "",
      email: emp.email || "",
      status: emp.status || "active",
    });
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setSubmittingEditEmp(true);
    setEditEmpError(null);
    try {
      const res = await apiRequest<ApiResponse<EmployeeItem>>(`/tenant/hr/employees/${editingEmployee.id}`, {
        method: "PUT",
        body: JSON.stringify(editEmpForm),
      });
      if (res.success) {
        setEditingEmployee(null);
        await fetchData();
      }
    } catch (err: unknown) {
      setEditEmpError(err instanceof Error ? err.message : tr("تعذّر تحديث بيانات الموظف", "Failed to update employee"));
    } finally {
      setSubmittingEditEmp(false);
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmpError(null);
    try {
      setSubmittingEmp(true);
      await apiRequest<ApiResponse<EmployeeItem>>("/tenant/hr/employees", {
        method: "POST",
        body: JSON.stringify(empForm),
      });
      setIsEmpModalOpen(false);
      setEmpForm(createInitialEmpForm());
      await fetchData();
    } catch (err: unknown) {
      setEmpError(err instanceof Error ? err.message : tr("تعذّر تسجيل الموظف. تحقق من صحة رقم الآيبان والبيانات.", "Failed to create employee"));
    } finally {
      setSubmittingEmp(false);
    }
  };

  const handleRecordAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingAtt(true);
      await apiRequest<ApiResponse<AttendanceRecord>>("/tenant/hr/attendance", {
        method: "POST",
        body: JSON.stringify(attForm),
      });
      setIsAttModalOpen(false);
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to record attendance:", err);
    } finally {
      setSubmittingAtt(false);
    }
  };

  const handleAssignCustody = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingCustody(true);
      await apiRequest<ApiResponse<EmployeeCustodyItem>>("/tenant/hr/custodies", {
        method: "POST",
        body: JSON.stringify(custodyForm),
      });
      setIsAssignCustodyModalOpen(false);
      const firstId = data?.employees?.[0]?.id ? String(data.employees[0].id) : "";
      setCustodyForm(createInitialCustodyForm(firstId));
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to assign custody:", err);
    } finally {
      setSubmittingCustody(false);
    }
  };

  const handleReturnCustody = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustodyForReturn) return;
    try {
      setSubmittingReturn(true);
      await apiRequest<ApiResponse<EmployeeCustodyItem>>(
        `/tenant/hr/custodies/${selectedCustodyForReturn.id}/return`,
        {
          method: "POST",
          body: JSON.stringify(returnForm),
        }
      );
      setShowReturnCustodyModal(false);
      setSelectedCustodyForReturn(null);
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to return custody:", err);
    } finally {
      setSubmittingReturn(false);
    }
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingLeave(true);
      await apiRequest<ApiResponse<EmployeeLeaveItem>>("/tenant/hr/leaves", {
        method: "POST",
        body: JSON.stringify(leaveForm),
      });
      setIsLeaveModalOpen(false);
      const firstId = data?.employees?.[0]?.id ? String(data.employees[0].id) : "";
      setLeaveForm(createInitialLeaveForm(firstId));
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to create leave request:", err);
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleLeaveAction = async (leaveId: number, status: "approved" | "rejected") => {
    try {
      setProcessingLeaveId(leaveId);
      await apiRequest<ApiResponse<EmployeeLeaveItem>>(`/tenant/hr/leaves/${leaveId}/action`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to update leave action:", err);
    } finally {
      setProcessingLeaveId(null);
    }
  };

  const handleTabChange = (tab: HrTab) => {
    setActiveTab(tab);
    if (tab === "payroll") {
      void fetchWpsPayroll();
    }
  };

  const filteredEmployees = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return (data?.employees || []).filter((emp) => {
      const matchesSearch =
        !query ||
        emp.full_name.toLowerCase().includes(query) ||
        emp.employee_code.toLowerCase().includes(query) ||
        emp.job_title.toLowerCase().includes(query);
      const matchesDept = selectedDept === "all" || emp.department === selectedDept;
      return matchesSearch && matchesDept;
    });
  }, [data?.employees, searchQuery, selectedDept]);

  const departments = useMemo(
    () => Array.from(new Set((data?.employees || []).map((e) => e.department))),
    [data?.employees]
  );

  // Enum / Status label & tone mappers (zero raw English enum leaks)
  const getEmployeeStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    switch (status) {
      case "active":
        return { label: t("hr.status_active") || tr("على رأس العمل", "Active"), tone: "success" };
      case "on_leave":
        return { label: t("hr.status_on_leave") || tr("في إجازة", "On leave"), tone: "warning" };
      case "resigned":
        return { label: tr("مستقيل", "Resigned"), tone: "neutral" };
      case "terminated":
        return { label: tr("منتهي الخدمة", "Terminated"), tone: "danger" };
      default:
        return { label: tr("غير محدد", "Unspecified"), tone: "neutral" };
    }
  };

  const getEmploymentTypeLabel = (type?: string): string => {
    switch (type) {
      case "part_time":
        return t("hr.type_part_time") || tr("دوام جزئي", "Part-time");
      case "contract":
        return t("hr.type_contract") || tr("عقد مؤقت", "Contract");
      case "full_time":
      default:
        return t("hr.type_full_time") || tr("دوام كامل", "Full-time");
    }
  };

  const getAttendanceBadge = (status: string) => {
    switch (status) {
      case "present":
        return (
          <Badge tone="success">
            <CheckCircle2 className="w-3 h-3" />
            <span>{t("hr.attendance_present") || tr("حاضر", "Present")}</span>
          </Badge>
        );
      case "late":
        return (
          <Badge tone="warning">
            <Clock className="w-3 h-3" />
            <span>{t("hr.attendance_late") || tr("متأخر", "Late")}</span>
          </Badge>
        );
      case "absent":
        return (
          <Badge tone="danger">
            <AlertCircle className="w-3 h-3" />
            <span>{t("hr.attendance_absent") || tr("غائب", "Absent")}</span>
          </Badge>
        );
      case "leave":
        return (
          <Badge tone="info">
            <CalendarOff className="w-3 h-3" />
            <span>{t("hr.attendance_leave") || tr("إجازة", "Leave")}</span>
          </Badge>
        );
      case "excused":
        return <Badge tone="neutral">{t("hr.attendance_excused") || tr("بعذر", "Excused")}</Badge>;
      default:
        return <Badge tone="neutral">{tr("غير محدد", "Unspecified")}</Badge>;
    }
  };

  const getCustodyTypeLabel = (type: string): string => {
    const map: Record<string, string> = {
      laptop: t("hr.type_laptop") || tr("حاسب محمول", "Laptop"),
      vehicle: t("hr.type_vehicle") || tr("مركبة", "Vehicle"),
      official_seal: t("hr.type_official_seal") || tr("ختم رسمي", "Official seal"),
      mobile_device: t("hr.type_mobile_device") || tr("جهاز جوال", "Mobile device"),
      office_key: t("hr.type_office_key") || tr("مفتاح مكتب", "Office key"),
      financial_cash: t("hr.type_financial_cash") || tr("عهدة مالية", "Cash custody"),
      other: t("hr.type_other") || tr("أخرى", "Other"),
    };
    return map[type] ?? tr("أخرى", "Other");
  };

  const getCustodyTypeBadge = (type: string) => (
    <Badge tone="neutral">
      <Laptop className="w-3 h-3 text-info" />
      <span>{getCustodyTypeLabel(type)}</span>
    </Badge>
  );

  const getCustodyStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge tone="success">{t("hr.custody_active") || tr("نشطة", "Active")}</Badge>;
      case "returned":
        return <Badge tone="info">{t("hr.custody_returned") || tr("مسترجعة", "Returned")}</Badge>;
      case "damaged":
        return <Badge tone="danger">{t("hr.custody_damaged") || tr("تالفة", "Damaged")}</Badge>;
      case "lost":
        return <Badge tone="warning">{t("hr.custody_lost") || tr("مفقودة", "Lost")}</Badge>;
      default:
        return <Badge tone="neutral">{tr("غير محدد", "Unspecified")}</Badge>;
    }
  };

  const getLeaveTypeLabel = (type: string): string => {
    const map: Record<string, string> = {
      annual: t("hr.leave_annual") || tr("سنوية", "Annual"),
      emergency: t("hr.leave_emergency") || tr("اضطرارية", "Emergency"),
      sick: t("hr.leave_sick") || tr("مرضية", "Sick"),
      unpaid: t("hr.leave_unpaid") || tr("بدون راتب", "Unpaid"),
      permission: t("hr.leave_permission") || tr("استئذان", "Permission"),
    };
    return map[type] ?? tr("إجازة", "Leave");
  };

  const getLeaveStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return (
          <Badge tone="success">
            <CheckCircle className="w-3 h-3" />
            <span>{t("hr.leave_approved") || tr("معتمدة", "Approved")}</span>
          </Badge>
        );
      case "pending":
        return (
          <Badge tone="warning">
            <Clock className="w-3 h-3" />
            <span>{t("hr.leave_pending") || tr("قيد المراجعة", "Pending")}</span>
          </Badge>
        );
      case "rejected":
        return (
          <Badge tone="danger">
            <XCircle className="w-3 h-3" />
            <span>{t("hr.leave_rejected") || tr("مرفوضة", "Rejected")}</span>
          </Badge>
        );
      default:
        return <Badge tone="neutral">{tr("غير محدد", "Unspecified")}</Badge>;
    }
  };

  const tabItems: TabItem<HrTab>[] = [
    {
      id: "employees",
      label: t("hr.tab_employees"),
      icon: Briefcase,
      count: data?.employees.length ?? 0,
    },
    {
      id: "attendance",
      label: t("hr.tab_attendance"),
      icon: Clock,
      count: data?.today_attendance.length ?? 0,
    },
    {
      id: "payroll",
      label: t("hr.tab_payroll"),
      icon: CreditCard,
    },
    {
      id: "custodies",
      label: t("hr.tab_custodies"),
      icon: Laptop,
      count: data?.custodies?.length ?? 0,
    },
    {
      id: "leaves",
      label: t("hr.tab_leaves"),
      icon: CalendarCheck,
      count: data?.leaves?.length ?? 0,
    },
  ];

  const totalPayrollEarnings =
    (wpsData?.summary?.total_basic || 0) +
    (wpsData?.summary?.total_housing || 0) +
    (wpsData?.summary?.total_transport || 0);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <PageHeader
        title={t("hr.title")}
        subtitle={t("hr.subtitle")}
        icon={<Users className="w-5 h-5" />}
        actions={
          <>
            <Button variant="primary" onClick={() => setIsEmpModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>{t("hr.add_employee")}</span>
            </Button>
            <Button variant="secondary" onClick={() => setIsAttModalOpen(true)}>
              <Clock className="w-4 h-4" />
              <span>{t("hr.log_attendance")}</span>
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchData}
              aria-label={t("common.refresh") || tr("تحديث", "Refresh")}
              title={t("common.refresh") || tr("تحديث", "Refresh")}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <KpiCard
          label={t("hr.metric_total_employees")}
          value={data?.metrics.total_employees ?? 0}
          icon={<Users className="w-5 h-5" />}
          tone="sky"
        />
        <KpiCard
          label={t("hr.metric_active_employees")}
          value={data?.metrics.active_count ?? 0}
          icon={<UserCheck className="w-5 h-5" />}
          tone="emerald"
        />
        <KpiCard
          label={t("hr.metric_on_leave")}
          value={data?.metrics.on_leave_count ?? 0}
          icon={<CalendarOff className="w-5 h-5" />}
          tone="amber"
        />
        <KpiCard
          label={t("hr.metric_monthly_payroll")}
          value={Number(data?.metrics.total_monthly_payroll ?? 0).toLocaleString()}
          unit={currency}
          icon={<CreditCard className="w-5 h-5" />}
          tone="navy"
        />
        <KpiCard
          label={t("hr.metric_custodies_value")}
          value={Number(data?.metrics.total_custodies_value ?? 0).toLocaleString()}
          unit={currency}
          icon={<Laptop className="w-5 h-5" />}
          tone="sky"
        />
        <KpiCard
          label={t("hr.metric_pending_leaves")}
          value={data?.metrics.pending_leaves_count ?? 0}
          icon={<CalendarCheck className="w-5 h-5" />}
          tone="rose"
        />
      </div>

      {/* Navigation Tabs */}
      <Tabs<HrTab> items={tabItems} value={activeTab} onChange={handleTabChange} />

      {/* Tab 1: Employees Roster */}
      {activeTab === "employees" && (
        <div className="space-y-4">
          <SurfaceCard className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <Field label={t("common.search")} className="sm:col-span-8 lg:col-span-5">
                <div className="relative">
                  <Search className="w-4 h-4 text-ink-muted absolute start-3 top-3 pointer-events-none" />
                  <Input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={tr("الاسم أو الرقم الوظيفي أو المسمى", "Name, code, or title")}
                    className="ps-9"
                  />
                </div>
              </Field>

              <Field label={t("hr.department")} className="sm:col-span-4 lg:col-span-3">
                <Select value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
                  <option value="all">{tr("جميع الإدارات", "All departments")}</option>
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </SurfaceCard>

          {loading ? (
            <SurfaceCard className="py-12 text-center text-ink-muted">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <span className="text-sm">{t("common.loading")}</span>
            </SurfaceCard>
          ) : filteredEmployees.length === 0 ? (
            <EmptyState
              icon={Users}
              title={t("common.empty_state") || tr("لا يوجد موظفون", "No employees found")}
              description={tr("أضف أول موظف أو عدّل معايير البحث", "Add your first employee or adjust filters")}
              action={
                <Button variant="primary" onClick={() => setIsEmpModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("hr.add_employee")}</span>
                </Button>
              }
            />
          ) : (
            <DataTable<EmployeeItem>
              data={filteredEmployees}
              loading={loading}
              getRowId={(emp) => emp.id}
              isAr={isAr}
              searchable
              searchPlaceholder={tr("بحث بالاسم أو الرقم الوظيفي أو المسمى أو القسم...", "Search name, code, title, or department...")}
              searchFilter={(emp, q) =>
                emp.full_name.toLowerCase().includes(q) ||
                (emp.employee_code || "").toLowerCase().includes(q) ||
                (emp.job_title || "").toLowerCase().includes(q) ||
                (emp.department || "").toLowerCase().includes(q)
              }
              defaultSort={{ key: "full_name", dir: "asc" }}
              pageSize={15}
              columns={
                [
                  {
                    key: "full_name",
                    header: t("hr.full_name"),
                    sticky: "start",
                    sortable: true,
                    sortValue: (e) => e.full_name,
                    mobileRole: "title",
                    render: (e) => (
                      <div className="max-w-[200px]">
                        <span className="font-semibold text-ink block truncate" title={e.full_name}>{e.full_name}</span>
                        <span className="font-mono text-[10px] text-ink-muted">{e.employee_code}</span>
                      </div>
                    ),
                  },
                  {
                    key: "job_title",
                    header: t("hr.job_title"),
                    sortable: true,
                    sortValue: (e) => e.job_title,
                    mobileRole: "subtitle",
                    render: (e) => (
                      <span className="text-ink-soft block truncate max-w-[160px]" title={e.job_title}>
                        {e.job_title}
                      </span>
                    ),
                  },
                  {
                    key: "department",
                    header: t("hr.department"),
                    nowrap: true,
                    sortable: true,
                    sortValue: (e) => e.department,
                    mobileRole: "field",
                    render: (e) => <Badge tone="neutral">{e.department}</Badge>,
                  },
                  {
                    key: "net_salary",
                    header: t("hr.net_salary"),
                    align: "end",
                    nowrap: true,
                    sortable: true,
                    sortValue: (e) => {
                      if (typeof (e as any).net_salary === "number") return (e as any).net_salary;
                      return Math.max(
                        0,
                        Number(e.basic_salary) +
                          Number(e.housing_allowance) +
                          Number(e.transport_allowance) -
                          Number(e.gosi_deduction ?? 0) -
                          Number((e as any).absence_deduction_this_month ?? 0)
                      );
                    },
                    mobileRole: "field",
                    render: (e) => {
                      const net =
                        typeof (e as any).net_salary === "number"
                          ? (e as any).net_salary
                          : Math.max(
                              0,
                              Number(e.basic_salary) +
                                Number(e.housing_allowance) +
                                Number(e.transport_allowance) -
                                Number(e.gosi_deduction ?? 0) -
                                Number((e as any).absence_deduction_this_month ?? 0)
                            );
                      return <SarAmount value={net} isAr={isAr} className="font-semibold text-success" />;
                    },
                  },
                  {
                    key: "phone",
                    header: t("hr.phone"),
                    nowrap: true,
                    mobileRole: "field",
                    render: (e) => <bdi dir="ltr" className="font-mono text-ink-soft">{e.phone || "—"}</bdi>,
                  },
                  {
                    key: "status",
                    header: t("common.status"),
                    align: "center",
                    nowrap: true,
                    sortable: true,
                    sortValue: (e) => e.status,
                    mobileRole: "badge",
                    render: (e) => {
                      const statusMeta = getEmployeeStatusMeta(e.status);
                      return <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>;
                    },
                  },
                ] as DataTableColumn<EmployeeItem>[]
              }
              renderRowActions={(emp) => ({
                primary: {
                  id: "edit",
                  label: t("common.edit"),
                  icon: <Pencil className="w-3.5 h-3.5" />,
                  onClick: () => handleOpenEditEmployee(emp),
                },
                secondary: [
                  {
                    id: "salary_cert",
                    label: t("hr.salary_certificate"),
                    icon: <FileCheck className="w-3.5 h-3.5 text-brand" />,
                    onClick: () => {
                      setSelectedEmpForSalaryLetter(emp);
                      setShowSalaryLetterModal(true);
                    },
                  },
                ],
              })}
            />
          )}
        </div>
      )}

      {/* Tab 2: Attendance */}
      {activeTab === "attendance" && (
        loading ? (
          <SurfaceCard className="py-12 text-center text-ink-muted">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
            <span className="text-sm">{t("common.loading")}</span>
          </SurfaceCard>
        ) : (data?.today_attendance || []).length === 0 ? (
          <EmptyState
            icon={Clock}
            title={t("common.empty_state") || tr("لا توجد سجلات حضور اليوم", "No attendance records today")}
            description={tr("سجّل حضور وانصراف الموظفين لليوم", "Log employee attendance for today")}
            action={
              <Button variant="primary" onClick={() => setIsAttModalOpen(true)}>
                <Clock className="w-4 h-4" />
                <span>{t("hr.log_attendance")}</span>
              </Button>
            }
          />
        ) : (
          <SurfaceCard className="p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-muted/50 text-ink-muted font-semibold text-xs">
                    <th className="py-3.5 px-4 text-start">{t("hr.full_name")}</th>
                    <th className="py-3.5 px-4 text-start">{t("common.date")}</th>
                    <th className="py-3.5 px-4 text-start">{t("hr.clock_in")}</th>
                    <th className="py-3.5 px-4 text-start">{t("hr.clock_out")}</th>
                    <th className="py-3.5 px-4 text-start">{t("common.status")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(data?.today_attendance || []).map((att) => (
                    <tr key={att.id} className="hover:bg-surface-muted/60 transition-colors">
                      <td className="py-3.5 px-4 font-semibold text-ink">
                        {att.employee?.full_name || tr(`موظف #${att.id}`, `Employee #${att.id}`)}
                        {att.employee?.job_title && (
                          <div className="text-xs text-ink-muted font-normal">{att.employee.job_title}</div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-ink-soft tabular-nums">{att.date}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-success tabular-nums">
                        {att.clock_in || "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-ink-muted tabular-nums">
                        {att.clock_out || "—"}
                      </td>
                      <td className="py-3.5 px-4">{getAttendanceBadge(att.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        )
      )}

      {/* Tab 3: Payroll & Wage Protection System (WPS) */}
      {activeTab === "payroll" && (
        <div className="space-y-4">
          <SurfaceCard className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-brand" />
                <h3 className="text-base font-bold text-ink">{t("hr.wps_title")}</h3>
                <Badge tone="brand">WPS</Badge>
              </div>
              <p className="text-xs text-ink-muted mt-1 max-w-2xl">{t("hr.wps_desc")}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="accent"
                disabled={postingPayroll}
                onClick={async () => {
                  try {
                    setPostingPayroll(true);
                    setPayrollPostFeedback(null);
                    const month = nowRiyadhMonth();
                    const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/hr/payroll/post", {
                      method: "POST",
                      body: JSON.stringify({ month }),
                    });
                    setPayrollPostFeedback({
                      ok: true,
                      text: res?.message || tr("تم اعتماد وترحيل مسير الرواتب للمحاسبة", "Payroll posted to accounting"),
                    });
                  } catch (err: unknown) {
                    setPayrollPostFeedback({
                      ok: false,
                      text: err instanceof Error ? err.message : tr("تعذّر ترحيل المسير", "Failed to post payroll"),
                    });
                  } finally {
                    setPostingPayroll(false);
                  }
                }}
              >
                <span>{postingPayroll ? t("common.loading") : tr("اعتماد وترحيل للمحاسبة", "Post Payroll to GL")}</span>
              </Button>
              <Button
                variant="primary"
                disabled={loadingWps}
                onClick={async () => {
                  await fetchWpsPayroll();
                  setShowWpsModal(true);
                }}
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>{loadingWps ? t("common.loading") : t("hr.export_wps_btn")}</span>
              </Button>
            </div>
          </SurfaceCard>

          {payrollPostFeedback && (
            <div
              className={`p-3 rounded-control border text-xs font-semibold ${
                payrollPostFeedback.ok
                  ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {payrollPostFeedback.text}
            </div>
          )}

          <PayrollRunsPanel isAr={isAr} currency={currency} />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              label={t("hr.total_earnings")}
              value={totalPayrollEarnings.toLocaleString()}
              unit={currency}
              tone="navy"
            />
            <KpiCard
              label={tr("تأمينات الموظف (9.75%)", "Employee GOSI (9.75%)")}
              value={(wpsData?.summary?.total_deductions || 0).toLocaleString()}
              unit={currency}
              tone="rose"
            />
            <KpiCard
              label={tr("حصة صاحب العمل (11.75%)", "Employer GOSI (11.75%)")}
              value={(
                Math.round(
                  (data?.employees || []).reduce(
                    (sum, e) => sum + (Number(e.basic_salary || 0) + Number(e.housing_allowance || 0)) * 0.1175,
                    0
                  ) * 100
                ) / 100
              ).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              unit={currency}
              tone="amber"
            />
            <KpiCard
              label={t("hr.net_payable")}
              value={(wpsData?.summary?.total_net || 0).toLocaleString()}
              unit={currency}
              tone="emerald"
            />
          </div>

          {!data?.employees || data.employees.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title={t("common.empty_state") || tr("لا توجد رواتب مسجلة", "No payroll records")}
              description={tr("أضف موظفين لإصدار مسير الرواتب", "Add employees to generate payroll")}
              action={
                <Button variant="primary" onClick={() => setIsEmpModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("hr.add_employee")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse">
                  <thead>
                    <tr className="border-b border-line text-xs font-semibold text-ink-muted bg-surface-muted/50">
                      <th className="py-3 px-4 text-start">{t("hr.emp_code")}</th>
                      <th className="py-3 px-4 text-start">{t("hr.full_name")}</th>
                      <th className="py-3 px-4 text-start">{t("hr.job_title")}</th>
                      <th className="py-3 px-4 text-end">{t("hr.basic_salary")}</th>
                      <th className="py-3 px-4 text-end">{t("hr.housing_allowance")}</th>
                      <th className="py-3 px-4 text-end">{t("hr.transport_allowance")}</th>
                      <th className="py-3 px-4 text-end text-danger">{t("hr.gosi_deduction")}</th>
                      <th className="py-3 px-4 text-end text-danger">{tr("خصم الغياب", "Absence Ded.")}</th>
                      <th className="py-3 px-4 text-end font-bold text-success">{t("hr.net_payable")}</th>
                      <th className="py-3 px-4 text-center">{t("common.view")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {data.employees.map((emp) => {
                      const gross =
                        Number(emp.basic_salary) +
                        Number(emp.housing_allowance) +
                        Number(emp.transport_allowance);
                      const deduction = Number(emp.gosi_deduction ?? 0);
                      const absDays = Number((emp as any).absent_days_this_month ?? 0);
                      const absDed = Number((emp as any).absence_deduction_this_month ?? 0);
                      const net = Math.max(0, gross - deduction - absDed);
                      return (
                        <tr key={emp.id} className="hover:bg-surface-muted/60 transition-colors">
                          <td className="py-3.5 px-4 font-mono text-xs text-ink-soft font-bold tabular-nums">
                            {emp.employee_code}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-ink">
                            {emp.full_name}
                            <span className="block text-2xs text-ink-muted font-mono mt-0.5 tabular-nums">
                              {emp.iban || "—"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-ink-soft">
                            {emp.job_title}
                            <span className="block text-2xs text-ink-muted">{emp.department}</span>
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-ink-soft tabular-nums">
                            {Number(emp.basic_salary).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-ink-muted tabular-nums">
                            {Number(emp.housing_allowance).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-ink-muted tabular-nums">
                            {Number(emp.transport_allowance).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-danger tabular-nums">
                            -{deduction.toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-danger tabular-nums">
                            {absDed > 0 ? `-${absDed.toLocaleString()}` : "0"}
                            {absDays > 0 && (
                              <span className="block text-[10px] text-ink-muted">
                                ({absDays} {tr("يوم غياب", "d")})
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-sm font-bold text-success tabular-nums">
                            {net.toLocaleString()} {currency}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setSelectedEmpForPayslip(emp);
                                setShowPayslipModal(true);
                              }}
                            >
                              {t("hr.view_payslip")}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* Tab 4: Administrative & IT Custodies */}
      {activeTab === "custodies" && (
        <div className="space-y-4">
          <SurfaceCard className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-info" />
                <h3 className="text-base font-bold text-ink">{t("hr.tab_custodies")}</h3>
              </div>
              <p className="text-xs text-ink-muted mt-1 max-w-2xl">
                {tr(
                  "حصر العهد الإدارية والتقنية وتوثيق محاضر الاستلام والتسليم.",
                  "Track administrative and IT custodies with handover records."
                )}
              </p>
            </div>

            <Button
              variant="primary"
              onClick={() => setIsAssignCustodyModalOpen(true)}
              className="shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t("hr.assign_custody_btn")}</span>
            </Button>
          </SurfaceCard>

          {loading ? (
            <SurfaceCard className="py-12 text-center text-ink-muted">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <span className="text-sm">{t("common.loading")}</span>
            </SurfaceCard>
          ) : (data?.custodies || []).length === 0 ? (
            <EmptyState
              icon={Laptop}
              title={t("common.empty_state") || tr("لا توجد عهد مسجلة", "No custodies recorded")}
              description={tr("سلّم أول عهدة لموظف لتوثيق محضر الاستلام", "Assign a custody item to an employee")}
              action={
                <Button variant="primary" onClick={() => setIsAssignCustodyModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("hr.assign_custody_btn")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-muted/50 text-ink-muted font-semibold text-xs">
                      <th className="py-3.5 px-4 text-start">{t("hr.custody_code")}</th>
                      <th className="py-3.5 px-4 text-start">{t("hr.full_name")}</th>
                      <th className="py-3.5 px-4 text-start">{t("hr.custody_item_name")}</th>
                      <th className="py-3.5 px-4 text-start">{t("hr.serial_number")}</th>
                      <th className="py-3.5 px-4 text-end">{t("hr.estimated_value")}</th>
                      <th className="py-3.5 px-4 text-center">{t("hr.handed_over_at")}</th>
                      <th className="py-3.5 px-4 text-center">{t("hr.custody_status")}</th>
                      <th className="py-3.5 px-4 text-center">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(data?.custodies || []).map((custody) => (
                      <tr key={custody.id} className="hover:bg-surface-muted/60 transition-colors">
                        <td className="py-3.5 px-4 font-mono text-xs text-info font-semibold tabular-nums">
                          {custody.custody_code}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-ink">
                            {custody.employee?.full_name || tr(`موظف #${custody.employee_id}`, `ID: ${custody.employee_id}`)}
                          </div>
                          {custody.employee && (
                            <div className="text-xs text-ink-muted">
                              {custody.employee.job_title} - {custody.employee.department}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-ink font-medium">{custody.item_name}</div>
                          <div className="mt-1">{getCustodyTypeBadge(custody.custody_type)}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-ink-muted tabular-nums">
                          {custody.serial_number || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-end font-mono text-xs font-bold text-ink tabular-nums">
                          {Number(custody.estimated_value).toLocaleString()} {currency}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs text-ink-muted tabular-nums">
                          {custody.handed_over_at ? toRiyadhIsoDate(custody.handed_over_at) : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {getCustodyStatusBadge(custody.status)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              variant="secondary"
                              size="icon"
                              onClick={() => {
                                setSelectedCustodyForVoucher(custody);
                                setShowCustodyVoucherModal(true);
                              }}
                              title={t("hr.print_custody_voucher")}
                              aria-label={t("hr.print_custody_voucher")}
                            >
                              <Printer className="w-3.5 h-3.5 text-info" />
                            </Button>
                            {custody.status === "active" && (
                              <Button
                                variant="secondary"
                                size="icon"
                                onClick={() => {
                                  setSelectedCustodyForReturn(custody);
                                  setShowReturnCustodyModal(true);
                                }}
                                title={t("hr.return_custody_btn")}
                                aria-label={t("hr.return_custody_btn")}
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5 text-warning" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* Tab 5: Leave & Permission Requests */}
      {activeTab === "leaves" && (
        <div className="space-y-4">
          <SurfaceCard className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-brand" />
                <h3 className="text-base font-bold text-ink">{t("hr.tab_leaves")}</h3>
              </div>
              <p className="text-xs text-ink-muted mt-1 max-w-2xl">
                {tr(
                  "طلبات الإجازات والاستئذان واعتماد مسارات الموافقة.",
                  "Leave and permission requests with approval workflow."
                )}
              </p>
            </div>

            <Button
              variant="primary"
              onClick={() => setIsLeaveModalOpen(true)}
              className="shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t("hr.submit_leave_btn")}</span>
            </Button>
          </SurfaceCard>

          {loading ? (
            <SurfaceCard className="py-12 text-center text-ink-muted">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <span className="text-sm">{t("common.loading")}</span>
            </SurfaceCard>
          ) : (data?.leaves || []).length === 0 ? (
            <EmptyState
              icon={CalendarCheck}
              title={t("common.empty_state") || tr("لا توجد طلبات إجازة", "No leave requests")}
              description={tr("قدّم طلب إجازة أو استئذان جديد", "Submit a new leave or permission request")}
              action={
                <Button variant="primary" onClick={() => setIsLeaveModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("hr.submit_leave_btn")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm">
                  <thead>
                    <tr className="border-b border-line bg-surface-muted/50 text-ink-muted font-semibold text-xs">
                      <th className="py-3.5 px-4 text-start">{t("hr.full_name")}</th>
                      <th className="py-3.5 px-4 text-start">{t("hr.leave_type")}</th>
                      <th className="py-3.5 px-4 text-center">{t("hr.start_date")}</th>
                      <th className="py-3.5 px-4 text-center">{t("hr.end_date")}</th>
                      <th className="py-3.5 px-4 text-center">{t("hr.days_count")}</th>
                      <th className="py-3.5 px-4 text-start">{t("hr.leave_reason")}</th>
                      <th className="py-3.5 px-4 text-center">{t("hr.leave_status")}</th>
                      <th className="py-3.5 px-4 text-center">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(data?.leaves || []).map((leave) => (
                      <tr key={leave.id} className="hover:bg-surface-muted/60 transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-ink">
                            {leave.employee?.full_name || tr(`موظف #${leave.employee_id}`, `ID: ${leave.employee_id}`)}
                          </div>
                          {leave.employee?.department && (
                            <div className="text-xs text-ink-muted">{leave.employee.department}</div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge tone="neutral">{getLeaveTypeLabel(leave.leave_type)}</Badge>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs text-ink-soft tabular-nums">
                          {leave.start_date ? (isAr ? formatArabicDate(leave.start_date) : leave.start_date.split("T")[0]) : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs text-ink-soft tabular-nums">
                          {leave.end_date ? (isAr ? formatArabicDate(leave.end_date) : leave.end_date.split("T")[0]) : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-warning tabular-nums">
                          {leave.days_count}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-ink-muted max-w-xs truncate">
                          {leave.reason || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {getLeaveStatusBadge(leave.status)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {leave.status === "pending" ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => handleLeaveAction(leave.id, "approved")}
                                disabled={processingLeaveId === leave.id}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{t("hr.approve_btn")}</span>
                              </Button>
                              <Button
                                variant="danger-soft"
                                size="sm"
                                onClick={() => handleLeaveAction(leave.id, "rejected")}
                                disabled={processingLeaveId === leave.id}
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>{t("hr.reject_btn")}</span>
                              </Button>
                            </div>
                          ) : (
                            <span className="text-xs text-ink-muted font-mono">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* Drawer 1: Hire Employee */}
      <Drawer
        open={isEmpModalOpen}
        onClose={() => setIsEmpModalOpen(false)}
        title={t("hr.add_employee")}
        className="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsEmpModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={EMP_CREATE_FORM_ID} variant="primary" disabled={submittingEmp}>
              {submittingEmp ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id={EMP_CREATE_FORM_ID} onSubmit={handleCreateEmployee} className="space-y-4">
          {empError && (
            <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {empError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("hr.emp_code")} required>
              <Input
                type="text"
                required
                value={empForm.employee_code}
                onChange={(e) => setEmpForm({ ...empForm, employee_code: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.full_name")} required>
              <Input
                type="text"
                required
                value={empForm.full_name}
                onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
              />
            </Field>

            <Field label={t("hr.national_id")} required>
              <Input
                type="text"
                required
                value={empForm.national_id}
                onChange={(e) => setEmpForm({ ...empForm, national_id: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.job_title")} required>
              <SearchableSelect
                options={getReferenceOptions("job_title", undefined, "name_ar")}
                value={empForm.job_title}
                onChange={(val) => setEmpForm({ ...empForm, job_title: val })}
                placeholder={tr("اختر المسمى الوظيفي...", "Select job title...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("job_title", name, undefined, "name_ar")}
              />
            </Field>

            <Field label={t("hr.department")} required>
              <SearchableSelect
                options={getReferenceOptions("department", undefined, "name_ar")}
                value={empForm.department}
                onChange={(val) => setEmpForm({ ...empForm, department: val })}
                placeholder={tr("اختر القسم / الإدارة...", "Select department...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("department", name, undefined, "name_ar")}
              />
            </Field>

            <Field label={t("hr.employment_type")}>
              <Select
                value={empForm.employment_type}
                onChange={(e) =>
                  setEmpForm({ ...empForm, employment_type: e.target.value as EmploymentType })
                }
              >
                <option value="full_time">{getEmploymentTypeLabel("full_time")}</option>
                <option value="part_time">{getEmploymentTypeLabel("part_time")}</option>
                <option value="contract">{getEmploymentTypeLabel("contract")}</option>
              </Select>
            </Field>

            <Field label={`${t("hr.basic_salary")} (${currency})`} required>
              <Input
                type="number"
                required
                min="0"
                value={empForm.basic_salary}
                onChange={(e) => setEmpForm({ ...empForm, basic_salary: Number(e.target.value) })}
                className="font-mono"
              />
            </Field>

            <Field label={`${t("hr.housing_allowance")} (${currency})`}>
              <Input
                type="number"
                min="0"
                value={empForm.housing_allowance}
                onChange={(e) => setEmpForm({ ...empForm, housing_allowance: Number(e.target.value) })}
                className="font-mono"
              />
            </Field>

            <Field label={`${t("hr.transport_allowance")} (${currency})`}>
              <Input
                type="number"
                min="0"
                value={empForm.transport_allowance}
                onChange={(e) => setEmpForm({ ...empForm, transport_allowance: Number(e.target.value) })}
                className="font-mono"
              />
            </Field>

            <Field label={`${t("hr.gosi_deduction")} (9.75% ${tr("تلقائي", "auto")})`}>
              <Input
                type="text"
                readOnly
                value={(Math.round(((empForm.basic_salary || 0) + (empForm.housing_allowance || 0)) * 0.0975 * 100) / 100).toFixed(2)}
                className="font-mono bg-surface-muted"
              />
            </Field>

            <Field label={t("hr.iban")}>
              <Input
                type="text"
                dir="ltr"
                value={empForm.iban}
                onChange={(e) => setEmpForm({ ...empForm, iban: e.target.value.toUpperCase() })}
                className="font-mono text-start"
              />
            </Field>

            <Field label={t("hr.phone")}>
              <Input
                type="text"
                dir="ltr"
                value={empForm.phone}
                onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                className="font-mono text-start"
              />
            </Field>

            <Field label={tr("رقم عقد قوى (اختياري)", "Qiwa Contract No. (optional)")}>
              <Input
                type="text"
                dir="ltr"
                value={empForm.qiwa_contract_number}
                onChange={(e) => setEmpForm({ ...empForm, qiwa_contract_number: e.target.value })}
                className="font-mono text-start"
              />
            </Field>

            <Field label={tr("تاريخ انتهاء العقد", "Contract Expiry Date")}>
              <Input
                type="date"
                value={empForm.contract_end_date}
                onChange={(e) => setEmpForm({ ...empForm, contract_end_date: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={tr("تاريخ انتهاء الهوية / الإقامة", "ID / Iqama Expiry Date")}>
              <Input
                type="date"
                value={empForm.id_expiry_date}
                onChange={(e) => setEmpForm({ ...empForm, id_expiry_date: e.target.value })}
                className="font-mono"
              />
            </Field>
          </div>
        </form>
      </Drawer>

      {/* Drawer 2: Edit Employee */}
      <Drawer
        open={Boolean(editingEmployee)}
        onClose={() => setEditingEmployee(null)}
        title={t("hr.edit_employee") || tr("تعديل بيانات الموظف", "Edit employee")}
        description={
          editingEmployee ? `${editingEmployee.employee_code} · ${editingEmployee.national_id}` : undefined
        }
        className="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingEmployee(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={EMP_EDIT_FORM_ID} variant="primary" disabled={submittingEditEmp}>
              {submittingEditEmp ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id={EMP_EDIT_FORM_ID} onSubmit={handleUpdateEmployee} className="space-y-4">
          {editEmpError && (
            <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {editEmpError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("hr.full_name")} required>
              <Input
                type="text"
                required
                value={editEmpForm.full_name}
                onChange={(e) => setEditEmpForm({ ...editEmpForm, full_name: e.target.value })}
              />
            </Field>

            <Field label={t("hr.job_title")} required>
              <SearchableSelect
                options={getReferenceOptions("job_title", undefined, "name_ar")}
                value={editEmpForm.job_title}
                onChange={(val) => setEditEmpForm({ ...editEmpForm, job_title: val })}
                placeholder={tr("اختر المسمى الوظيفي...", "Select job title...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("job_title", name, undefined, "name_ar")}
              />
            </Field>

            <Field label={t("hr.department")} required>
              <SearchableSelect
                options={getReferenceOptions("department", undefined, "name_ar")}
                value={editEmpForm.department}
                onChange={(val) => setEditEmpForm({ ...editEmpForm, department: val })}
                placeholder={tr("اختر القسم / الإدارة...", "Select department...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("department", name, undefined, "name_ar")}
              />
            </Field>

            <Field label={t("common.status")}>
              <Select
                value={editEmpForm.status}
                onChange={(e) =>
                  setEditEmpForm({ ...editEmpForm, status: e.target.value as EmployeeStatus })
                }
              >
                <option value="active">{getEmployeeStatusMeta("active").label}</option>
                <option value="on_leave">{getEmployeeStatusMeta("on_leave").label}</option>
                <option value="resigned">{getEmployeeStatusMeta("resigned").label}</option>
                <option value="terminated">{getEmployeeStatusMeta("terminated").label}</option>
              </Select>
            </Field>

            <Field label={`${t("hr.basic_salary")} (${currency})`} required>
              <Input
                type="number"
                min="0"
                required
                value={editEmpForm.basic_salary}
                onChange={(e) => setEditEmpForm({ ...editEmpForm, basic_salary: Number(e.target.value) })}
                className="font-mono"
              />
            </Field>

            <Field label={`${t("hr.housing_allowance")} (${currency})`}>
              <Input
                type="number"
                min="0"
                value={editEmpForm.housing_allowance}
                onChange={(e) =>
                  setEditEmpForm({ ...editEmpForm, housing_allowance: Number(e.target.value) })
                }
                className="font-mono"
              />
            </Field>

            <Field label={`${t("hr.transport_allowance")} (${currency})`}>
              <Input
                type="number"
                min="0"
                value={editEmpForm.transport_allowance}
                onChange={(e) =>
                  setEditEmpForm({ ...editEmpForm, transport_allowance: Number(e.target.value) })
                }
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.iban")}>
              <Input
                type="text"
                value={editEmpForm.iban}
                onChange={(e) => setEditEmpForm({ ...editEmpForm, iban: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.phone")}>
              <Input
                type="text"
                value={editEmpForm.phone}
                onChange={(e) => setEditEmpForm({ ...editEmpForm, phone: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.email") || tr("البريد الإلكتروني", "Email")}>
              <Input
                type="email"
                value={editEmpForm.email}
                onChange={(e) => setEditEmpForm({ ...editEmpForm, email: e.target.value })}
              />
            </Field>
          </div>
        </form>
      </Drawer>

      {/* Drawer 3: Log Attendance */}
      <Drawer
        open={isAttModalOpen}
        onClose={() => setIsAttModalOpen(false)}
        title={t("hr.log_attendance")}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsAttModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={ATT_FORM_ID} variant="primary" disabled={submittingAtt}>
              {submittingAtt ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id={ATT_FORM_ID} onSubmit={handleRecordAttendance} className="space-y-4">
          <Field label={t("hr.full_name")} required>
            <Select
              required
              value={attForm.employee_id}
              onChange={(e) => setAttForm({ ...attForm, employee_id: e.target.value })}
            >
              {(data?.employees || []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.job_title})
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t("common.date")} required>
            <Input
              type="date"
              required
              value={attForm.date}
              onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
            />
          </Field>

          <Field label={t("common.status")}>
            <Select
              value={attForm.status}
              onChange={(e) =>
                setAttForm({ ...attForm, status: e.target.value as AttendanceStatus })
              }
            >
              <option value="present">{t("hr.attendance_present") || tr("حاضر", "Present")}</option>
              <option value="late">{t("hr.attendance_late") || tr("متأخر", "Late")}</option>
              <option value="absent">{t("hr.attendance_absent") || tr("غائب", "Absent")}</option>
              <option value="leave">{t("hr.attendance_leave") || tr("إجازة", "Leave")}</option>
              <option value="excused">{t("hr.attendance_excused") || tr("بعذر", "Excused")}</option>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("hr.clock_in")}>
              <Input
                type="time"
                value={attForm.clock_in}
                onChange={(e) => setAttForm({ ...attForm, clock_in: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field label={t("hr.clock_out")}>
              <Input
                type="time"
                value={attForm.clock_out}
                onChange={(e) => setAttForm({ ...attForm, clock_out: e.target.value })}
                className="font-mono"
              />
            </Field>
          </div>
        </form>
      </Drawer>

      {/* Drawer 4: WPS Mudad SIF File Generator */}
      <Drawer
        open={showWpsModal && Boolean(wpsData)}
        onClose={() => setShowWpsModal(false)}
        title={t("hr.wps_modal_title")}
        className="max-w-xl"
        footer={
          wpsData ? (
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="secondary"
                disabled={wpsData.is_valid === false}
                onClick={() => {
                  navigator.clipboard.writeText(wpsData.raw_wps_file);
                  setWpsCopied(true);
                  setTimeout(() => setWpsCopied(false), 2000);
                }}
              >
                {wpsCopied ? <Check className="w-4 h-4 text-success" /> : <Copy className="w-4 h-4" />}
                <span>{wpsCopied ? t("common.success") : t("hr.copy_wps_text")}</span>
              </Button>
              <Button
                variant="primary"
                disabled={wpsData.is_valid === false}
                onClick={() => {
                  const blob = new Blob([wpsData.raw_wps_file], { type: "text/plain;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = wpsData.filename;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download className="w-4 h-4" />
                <span>{t("hr.download_wps_file")}</span>
              </Button>
            </div>
          ) : undefined
        }
      >
        {wpsData && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 bg-surface-muted rounded-card border border-line text-xs">
              <div>
                <span className="text-ink-muted">{t("hr.metric_total_employees")}</span>
                <p className="font-bold font-mono text-ink mt-0.5 tabular-nums">
                  {wpsData.summary.employees_count}
                </p>
              </div>
              <div>
                <span className="text-ink-muted">{t("hr.net_payable")}</span>
                <p className="font-bold font-mono text-success mt-0.5 tabular-nums">
                  {Number(wpsData.summary.total_net).toLocaleString()} {currency}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="text-ink-muted">{t("common.status")}</span>
                <div className="mt-1">
                  {wpsData.is_valid === false ? (
                    <Badge tone="danger">
                      <AlertCircle className="w-3 h-3" />
                      <span>{tr("بيانات غير مكتملة", "Validation Failed")}</span>
                    </Badge>
                  ) : (
                    <Badge tone="success">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{t("hr.wps_verified")}</span>
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            {wpsData.is_test_mode && (
              <div className="p-3 rounded-control bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                {tr("وضع اختبار معلّم: هذا الملف صادر لجمعية اختبارية ولا يُرفع لنظام مُدد الفعلي.", "Test Mode: Generated for a demo/test organization.")}
              </div>
            )}

            {wpsData.validation_errors && wpsData.validation_errors.length > 0 && (
              <div className="p-3.5 rounded-control bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1.5">
                <p className="font-bold">
                  {tr("لا يمكن تصدير ملف حماية الأجور (.sif) قبل تصحيح الأخطاء التالية:", "Cannot export WPS (.sif) until these errors are fixed:")}
                </p>
                <ul className="list-disc ps-5 space-y-1">
                  {wpsData.validation_errors.map((ve) => (
                    <li key={ve.employee_id}>
                      <strong>{ve.full_name}</strong> ({ve.employee_code}): {ve.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <Field label={tr("بيانات ملف حماية الأجور (SIF / WPS)", "SIF / WPS Raw Data")}>
              <Textarea
                readOnly
                value={wpsData.raw_wps_file}
                rows={12}
                className="font-mono text-xs text-success bg-surface-muted select-all"
              />
            </Field>
          </div>
        )}
      </Drawer>

      {/* Drawer 5: Assign Custody */}
      <Drawer
        open={isAssignCustodyModalOpen}
        onClose={() => setIsAssignCustodyModalOpen(false)}
        title={t("hr.assign_custody_btn")}
        className="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsAssignCustodyModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form={CUSTODY_ASSIGN_FORM_ID}
              variant="primary"
              disabled={submittingCustody}
            >
              {submittingCustody ? t("common.saving") : t("hr.assign_custody_btn")}
            </Button>
          </div>
        }
      >
        <form id={CUSTODY_ASSIGN_FORM_ID} onSubmit={handleAssignCustody} className="space-y-4">
          <Field label={t("hr.select_employee")} required>
            <Select
              required
              value={custodyForm.employee_id}
              onChange={(e) => setCustodyForm({ ...custodyForm, employee_id: e.target.value })}
            >
              {(data?.employees || []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_code}) - {emp.job_title}
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("hr.custody_code")} required>
              <Input
                type="text"
                required
                value={custodyForm.custody_code}
                onChange={(e) => setCustodyForm({ ...custodyForm, custody_code: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.custody_type")}>
              <Select
                value={custodyForm.custody_type}
                onChange={(e) =>
                  setCustodyForm({ ...custodyForm, custody_type: e.target.value as CustodyType })
                }
              >
                <option value="laptop">{getCustodyTypeLabel("laptop")}</option>
                <option value="vehicle">{getCustodyTypeLabel("vehicle")}</option>
                <option value="official_seal">{getCustodyTypeLabel("official_seal")}</option>
                <option value="mobile_device">{getCustodyTypeLabel("mobile_device")}</option>
                <option value="office_key">{getCustodyTypeLabel("office_key")}</option>
                <option value="financial_cash">{getCustodyTypeLabel("financial_cash")}</option>
                <option value="other">{getCustodyTypeLabel("other")}</option>
              </Select>
            </Field>

            <Field label={tr("الأصل الثابت / العهدة", "Fixed Asset / Custody Item")} required className="sm:col-span-2">
              <SearchableSelect
                options={getReferenceOptions("fixed_asset", undefined, "name_ar")}
                value={custodyForm.item_name}
                onChange={(val) => setCustodyForm({ ...custodyForm, item_name: val })}
                placeholder={tr("اختر الأصل من قائمة الأصول الثابتة...", "Select fixed asset...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("fixed_asset", name, undefined, "name_ar")}
              />
            </Field>

            <Field label={t("hr.serial_number")}>
              <Input
                type="text"
                value={custodyForm.serial_number}
                onChange={(e) => setCustodyForm({ ...custodyForm, serial_number: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.estimated_value")} required>
              <Input
                type="number"
                min="0"
                step="50"
                required
                value={custodyForm.estimated_value}
                onChange={(e) =>
                  setCustodyForm({ ...custodyForm, estimated_value: Number(e.target.value) })
                }
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.handed_over_at")} required>
              <Input
                type="date"
                required
                value={custodyForm.handed_over_at}
                onChange={(e) => setCustodyForm({ ...custodyForm, handed_over_at: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.condition_on_handover")} required>
              <SearchableSelect
                options={getReferenceOptions("custody_status", undefined, "name_ar")}
                value={custodyForm.condition_on_handover}
                onChange={(val) =>
                  setCustodyForm({ ...custodyForm, condition_on_handover: val })
                }
                placeholder={tr("اختر حالة العهدة...", "Select condition...")}
                isAr={isAr}
                required
                onQuickCreate={(name) => quickCreateReference("custody_status", name, undefined, "name_ar")}
              />
            </Field>
          </div>

          <Field label={tr("ملاحظات إضافية", "Additional notes")}>
            <Textarea
              rows={2}
              value={custodyForm.notes}
              onChange={(e) => setCustodyForm({ ...custodyForm, notes: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      {/* Drawer 6: Return Custody */}
      <Drawer
        open={showReturnCustodyModal && Boolean(selectedCustodyForReturn)}
        onClose={() => setShowReturnCustodyModal(false)}
        title={t("hr.return_custody_btn")}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setShowReturnCustodyModal(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form={CUSTODY_RETURN_FORM_ID}
              variant="primary"
              disabled={submittingReturn}
            >
              {submittingReturn ? t("common.saving") : t("hr.return_custody_btn")}
            </Button>
          </div>
        }
      >
        {selectedCustodyForReturn && (
          <form id={CUSTODY_RETURN_FORM_ID} onSubmit={handleReturnCustody} className="space-y-4">
            <div className="p-3.5 bg-surface-muted rounded-card border border-line text-xs space-y-0.5">
              <span className="text-ink-muted font-mono block">{selectedCustodyForReturn.custody_code}</span>
              <span className="font-bold text-ink block">{selectedCustodyForReturn.item_name}</span>
              <span className="text-ink-soft block">
                {tr("الموظف:", "Employee:")} {selectedCustodyForReturn.employee?.full_name || "—"}
              </span>
            </div>

            <Field label={t("hr.custody_status")}>
              <Select
                value={returnForm.status}
                onChange={(e) =>
                  setReturnForm({ ...returnForm, status: e.target.value as ReturnCustodyStatus })
                }
              >
                <option value="returned">{t("hr.custody_returned") || tr("مسترجعة", "Returned")}</option>
                <option value="damaged">{t("hr.custody_damaged") || tr("تالفة", "Damaged")}</option>
                <option value="lost">{t("hr.custody_lost") || tr("مفقودة", "Lost")}</option>
              </Select>
            </Field>

            <Field label={t("hr.returned_at")} required>
              <Input
                type="date"
                required
                value={returnForm.returned_at}
                onChange={(e) => setReturnForm({ ...returnForm, returned_at: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.condition_on_return")} required>
              <Input
                type="text"
                required
                value={returnForm.condition_on_return}
                onChange={(e) => setReturnForm({ ...returnForm, condition_on_return: e.target.value })}
              />
            </Field>

            <Field label={tr("ملاحظات الاسترجاع", "Return notes")}>
              <Textarea
                rows={2}
                value={returnForm.notes}
                onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
              />
            </Field>
          </form>
        )}
      </Drawer>

      {/* Drawer 7: Submit Leave Request */}
      <Drawer
        open={isLeaveModalOpen}
        onClose={() => setIsLeaveModalOpen(false)}
        title={t("hr.submit_leave_btn")}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsLeaveModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form={LEAVE_CREATE_FORM_ID}
              variant="primary"
              disabled={submittingLeave}
            >
              {submittingLeave ? t("common.saving") : t("hr.submit_leave_btn")}
            </Button>
          </div>
        }
      >
        <form id={LEAVE_CREATE_FORM_ID} onSubmit={handleCreateLeave} className="space-y-4">
          <Field label={t("hr.select_employee")} required>
            <Select
              required
              value={leaveForm.employee_id}
              onChange={(e) => setLeaveForm({ ...leaveForm, employee_id: e.target.value })}
            >
              {(data?.employees || []).map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.employee_code}) - {emp.department}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t("hr.leave_type")}>
            <Select
              value={leaveForm.leave_type}
              onChange={(e) =>
                setLeaveForm({ ...leaveForm, leave_type: e.target.value as LeaveType })
              }
            >
              <option value="annual">{getLeaveTypeLabel("annual")}</option>
              <option value="emergency">{getLeaveTypeLabel("emergency")}</option>
              <option value="sick">{getLeaveTypeLabel("sick")}</option>
              <option value="unpaid">{getLeaveTypeLabel("unpaid")}</option>
              <option value="permission">{getLeaveTypeLabel("permission")}</option>
            </Select>
          </Field>

          <div className="grid grid-cols-2 gap-3">
            <Field label={t("hr.start_date")} required>
              <Input
                type="date"
                required
                value={leaveForm.start_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("hr.end_date")} required>
              <Input
                type="date"
                required
                value={leaveForm.end_date}
                onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                className="font-mono"
              />
            </Field>
          </div>

          <Field label={t("hr.days_count")} required>
            <Input
              type="number"
              min="0.5"
              step="0.5"
              required
              value={leaveForm.days_count}
              onChange={(e) => setLeaveForm({ ...leaveForm, days_count: Number(e.target.value) })}
              className="font-mono"
            />
          </Field>

          <Field label={t("hr.leave_reason")} required>
            <Textarea
              rows={3}
              required
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      {/* Printable Modal 1: Official Printable Payslip */}
      {showPayslipModal && selectedEmpForPayslip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-night/50 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={t("hr.payslip_title")}
        >
          <div className="bg-surface text-ink rounded-card w-full max-w-2xl p-6 md:p-8 shadow-pop border border-line relative my-8 print:p-0 print:shadow-none print:border-none print:w-full">
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-line print:hidden">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-brand" />
                <h3 className="font-bold text-ink text-base">{t("hr.payslip_title")}</h3>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t("hr.print_payslip")}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPayslipModal(false)}
                  aria-label={t("common.close") || tr("إغلاق", "Close")}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="border border-line-strong rounded-card p-6 bg-surface-muted/40 space-y-6">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-ink">{t("brand.name")}</h2>
                  <p className="text-xs text-ink-soft mt-0.5">{t("hr.payslip_title")}</p>
                  <p className="text-xs text-brand font-bold font-mono mt-0.5 tabular-nums">
                    {t("hr.payslip_month")}: {new Date().toISOString().substring(0, 7)}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-card bg-surface border border-line text-ink flex items-center justify-center font-bold text-xl shadow-card">
                  Y
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-surface rounded-control border border-line text-xs">
                <div>
                  <span className="text-ink-muted font-medium">{t("hr.emp_code")}</span>
                  <p className="font-bold font-mono text-ink mt-0.5 tabular-nums">
                    {selectedEmpForPayslip.employee_code}
                  </p>
                </div>
                <div>
                  <span className="text-ink-muted font-medium">{t("hr.full_name")}</span>
                  <p className="font-bold text-ink mt-0.5">{selectedEmpForPayslip.full_name}</p>
                </div>
                <div>
                  <span className="text-ink-muted font-medium">{t("hr.national_id")}</span>
                  <p className="font-bold font-mono text-ink mt-0.5 tabular-nums">
                    {selectedEmpForPayslip.national_id}
                  </p>
                </div>
                <div>
                  <span className="text-ink-muted font-medium">{t("hr.job_title")}</span>
                  <p className="font-bold text-ink mt-0.5">{selectedEmpForPayslip.job_title}</p>
                </div>
                <div>
                  <span className="text-ink-muted font-medium">{t("hr.department")}</span>
                  <p className="font-semibold text-ink-soft mt-0.5">{selectedEmpForPayslip.department}</p>
                </div>
                <div>
                  <span className="text-ink-muted font-medium">{t("hr.join_date")}</span>
                  <p className="font-mono text-ink-soft mt-0.5 tabular-nums">
                    {selectedEmpForPayslip.join_date || "—"}
                  </p>
                </div>
                <div className="col-span-2">
                  <span className="text-ink-muted font-medium">{t("hr.iban")}</span>
                  <p className="font-mono text-2xs text-ink-soft mt-0.5 tabular-nums">
                    {selectedEmpForPayslip.iban || "—"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-surface p-4 rounded-control border border-line">
                  <h4 className="text-xs font-bold text-ink-soft border-b border-line pb-2 mb-2 flex items-center justify-between">
                    <span>{t("hr.total_earnings")}</span>
                    <span className="text-success font-mono tabular-nums">
                      {(
                        Number(selectedEmpForPayslip.basic_salary) +
                        Number(selectedEmpForPayslip.housing_allowance) +
                        Number(selectedEmpForPayslip.transport_allowance)
                      ).toLocaleString()}{" "}
                      {currency}
                    </span>
                  </h4>
                  <div className="space-y-1.5 text-xs text-ink-soft">
                    <div className="flex justify-between py-1">
                      <span>{t("hr.basic_salary")}</span>
                      <span className="font-mono font-semibold text-ink tabular-nums">
                        {Number(selectedEmpForPayslip.basic_salary).toLocaleString()} {currency}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>{t("hr.housing_allowance")}</span>
                      <span className="font-mono text-ink-soft tabular-nums">
                        {Number(selectedEmpForPayslip.housing_allowance).toLocaleString()} {currency}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>{t("hr.transport_allowance")}</span>
                      <span className="font-mono text-ink-soft tabular-nums">
                        {Number(selectedEmpForPayslip.transport_allowance).toLocaleString()} {currency}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="bg-surface p-4 rounded-control border border-line">
                  <h4 className="text-xs font-bold text-ink-soft border-b border-line pb-2 mb-2 flex items-center justify-between">
                    <span>{t("hr.total_deductions")}</span>
                    <span className="text-danger font-mono tabular-nums">
                      -{(
                        Number(selectedEmpForPayslip.gosi_deduction ?? 0) +
                        Number((selectedEmpForPayslip as any).absence_deduction_this_month ?? 0)
                      ).toLocaleString()} {currency}
                    </span>
                  </h4>
                  <div className="space-y-1.5 text-xs text-ink-soft">
                    <div className="flex justify-between py-1">
                      <span>{t("hr.gosi_deduction")}</span>
                      <span className="font-mono font-semibold text-danger tabular-nums">
                        -{Number(selectedEmpForPayslip.gosi_deduction ?? 0).toLocaleString()} {currency}
                      </span>
                    </div>
                    {Number((selectedEmpForPayslip as any).absence_deduction_this_month ?? 0) > 0 && (
                      <div className="flex justify-between py-1">
                        <span>{tr("خصم الغياب والإجازات بدون راتب", "Absence / unpaid leave deduction")}</span>
                        <span className="font-mono font-semibold text-danger tabular-nums">
                          -{Number((selectedEmpForPayslip as any).absence_deduction_this_month ?? 0).toLocaleString()} {currency}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-card bg-success-soft border border-success/20 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-success">{t("hr.net_payable")}</span>
                  <p className="text-2xl font-semibold font-mono text-success mt-0.5 tabular-nums">
                    {(
                      typeof (selectedEmpForPayslip as any).net_salary === "number"
                        ? (selectedEmpForPayslip as any).net_salary
                        : Math.max(
                            0,
                            Number(selectedEmpForPayslip.basic_salary) +
                              Number(selectedEmpForPayslip.housing_allowance) +
                              Number(selectedEmpForPayslip.transport_allowance) -
                              Number(selectedEmpForPayslip.gosi_deduction ?? 0) -
                              Number((selectedEmpForPayslip as any).absence_deduction_this_month ?? 0)
                          )
                    ).toLocaleString()}{" "}
                    <span className="text-sm font-semibold">{currency}</span>
                  </p>
                </div>
                <Badge tone="success">{t("hr.wps_verified")}</Badge>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-line text-center text-xs text-ink-muted">
                <div>
                  <p className="font-bold text-ink-soft">{t("hr.hr_director")}</p>
                  <div className="h-12 border-b border-dashed border-line-strong mt-2" />
                </div>
                <div>
                  <p className="font-bold text-ink-soft">{t("hr.cfo_signature")}</p>
                  <div className="h-12 border-b border-dashed border-line-strong mt-2" />
                </div>
                <div>
                  <p className="font-bold text-ink-soft">{t("hr.employee_signature")}</p>
                  <div className="h-12 border-b border-dashed border-line-strong mt-2" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Modal 2: Official Salary & Service Verification Certificate */}
      {showSalaryLetterModal && selectedEmpForSalaryLetter && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-night/50 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={t("hr.salary_cert_title")}
        >
          <div className="bg-surface rounded-card shadow-pop border border-line max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none text-ink">
            <div className="flex items-center justify-between pb-3 border-b border-line print:hidden">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-brand" />
                <h3 className="text-sm font-bold text-ink">{t("hr.salary_cert_title")}</h3>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t("hr.print_certificate")}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowSalaryLetterModal(false)}
                  aria-label={t("common.close") || tr("إغلاق", "Close")}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="print:hidden p-3.5 bg-surface-muted border border-line rounded-card">
              <Field
                label={t("hr.addressed_to")}
                hint={tr("يمكن تعديل جهة التوجيه قبل الطباعة", "Editable before printing")}
              >
                <Input
                  type="text"
                  value={addressedTo}
                  onChange={(e) => setAddressedTo(e.target.value)}
                />
              </Field>
            </div>

            <div className="border border-line-strong rounded-card p-7 bg-surface-muted/30 space-y-6">
              <div className="flex items-start justify-between border-b border-line pb-4 text-start">
                <div>
                  <h4 className="text-xs font-bold text-ink">المملكة العربية السعودية</h4>
                  <p className="text-2xs text-ink-muted">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-brand mt-1">{t("brand.name")}</h2>
                  <div className="mt-1.5">
                    <Badge tone="brand">ترخيص رقم: NCNP-LIC-2024-9981</Badge>
                  </div>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-line-strong rounded-control flex items-center justify-center bg-surface ms-auto">
                    <QrCode className="w-12 h-12 text-ink" />
                  </div>
                  <span className="text-2xs font-mono text-ink-muted block mt-1 tabular-nums">
                    REF-SAL-CERT-2026-{selectedEmpForSalaryLetter.id}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-center">
                  <h3 className="text-lg font-semibold text-ink border-b-2 border-ink pb-1 inline-block">
                    {t("hr.salary_cert_title")}
                  </h3>
                </div>
                <div className="font-bold text-xs text-ink pt-2">
                  <span>{addressedTo}</span>
                  <p className="text-ink-muted font-normal mt-0.5">
                    السلام عليكم ورحمة الله وبركاته،، وبعد:
                  </p>
                </div>
              </div>

              <p className="text-xs text-ink-soft leading-relaxed">{t("hr.cert_body_pre")}</p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-surface p-4 rounded-card border border-line text-xs">
                <div>
                  <span className="text-2xs text-ink-muted font-medium block">{t("hr.full_name")}</span>
                  <span className="font-bold text-ink block mt-0.5">
                    {selectedEmpForSalaryLetter.full_name}
                  </span>
                </div>
                <div>
                  <span className="text-2xs text-ink-muted font-medium block">{t("hr.national_id")}</span>
                  <span className="font-mono font-bold text-ink block mt-0.5 tabular-nums">
                    {selectedEmpForSalaryLetter.national_id}
                  </span>
                </div>
                <div>
                  <span className="text-2xs text-ink-muted font-medium block">{t("hr.job_title")}</span>
                  <span className="font-semibold text-ink block mt-0.5">
                    {selectedEmpForSalaryLetter.job_title}
                  </span>
                </div>
                <div>
                  <span className="text-2xs text-ink-muted font-medium block">{t("hr.department")}</span>
                  <span className="font-medium text-ink-soft block mt-0.5">
                    {selectedEmpForSalaryLetter.department}
                  </span>
                </div>
                <div>
                  <span className="text-2xs text-ink-muted font-medium block">تاريخ المباشرة</span>
                  <span className="font-mono text-ink block mt-0.5 tabular-nums">
                    {selectedEmpForSalaryLetter.hire_date
                      ? toRiyadhIsoDate(selectedEmpForSalaryLetter.hire_date)
                      : selectedEmpForSalaryLetter.join_date || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-2xs text-ink-muted font-medium block">
                    {t("hr.employment_type")}
                  </span>
                  <span className="font-medium text-ink-soft block mt-0.5">
                    {getEmploymentTypeLabel(selectedEmpForSalaryLetter.employment_type)}
                  </span>
                </div>
              </div>

              {(() => {
                const certBasic = Number(selectedEmpForSalaryLetter.basic_salary) || 0;
                const certHousing = Number(selectedEmpForSalaryLetter.housing_allowance) || 0;
                const certTransport = Number(selectedEmpForSalaryLetter.transport_allowance) || 0;
                const certGosi =
                  selectedEmpForSalaryLetter.gosi_deduction !== undefined &&
                  selectedEmpForSalaryLetter.gosi_deduction !== null
                    ? Number(selectedEmpForSalaryLetter.gosi_deduction)
                    : Math.round((certBasic + certHousing) * 0.0975);
                const certNet = certBasic + certHousing + certTransport - certGosi;

                return (
                  <div className="overflow-x-auto border border-line rounded-card bg-surface">
                    <table className="w-full text-start text-xs border-collapse">
                      <thead>
                        <tr className="bg-surface-muted/60 border-b border-line text-ink-muted font-semibold text-2xs">
                          <th className="px-3 py-2 text-start">{t("hr.basic_salary")}</th>
                          <th className="px-3 py-2 text-start">{t("hr.housing_allowance")}</th>
                          <th className="px-3 py-2 text-start">{t("hr.transport_allowance")}</th>
                          <th className="px-3 py-2 text-start">{t("hr.gosi_deduction")}</th>
                          <th className="px-3 py-2 text-end">{t("hr.net_salary")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="font-mono tabular-nums">
                          <td className="px-3 py-2.5 text-ink font-semibold">
                            {certBasic.toLocaleString()} {currency}
                          </td>
                          <td className="px-3 py-2.5 text-ink-soft">
                            {certHousing.toLocaleString()} {currency}
                          </td>
                          <td className="px-3 py-2.5 text-ink-soft">
                            {certTransport.toLocaleString()} {currency}
                          </td>
                          <td className="px-3 py-2.5 text-danger">
                            -{certGosi.toLocaleString()} {currency}
                          </td>
                          <td className="px-3 py-2.5 text-end font-bold text-success text-sm">
                            {certNet.toLocaleString()} {currency}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              <div className="p-3 bg-warning-soft border border-warning/20 rounded-card text-warning text-2xs leading-relaxed">
                {t("hr.cert_disclaimer")}
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-line text-center">
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">{t("hr.hr_director")}</span>
                  <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                  <span className="text-2xs text-ink-muted block font-mono">تدقيق الموارد البشرية</span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">{t("hr.ceo_signature")}</span>
                  <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                  <span className="text-2xs text-ink-muted block font-mono">اعتماد ومصادقة</span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">ختم الجمعية المعتمد</span>
                  <div className="w-14 h-14 border border-brand/40 rounded-full mx-auto flex items-center justify-center text-2xs text-brand font-mono bg-brand/10">
                    ختم رسمي
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Modal 3: Official Custody Handover Certificate & Minutes */}
      {showCustodyVoucherModal && selectedCustodyForVoucher && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-night/50 backdrop-blur-xs overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={t("hr.custody_minutes_title")}
        >
          <div className="bg-surface rounded-card shadow-pop border border-line max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none text-ink">
            <div className="flex items-center justify-between pb-3 border-b border-line print:hidden">
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-info" />
                <h3 className="text-sm font-bold text-ink">{t("hr.custody_minutes_title")}</h3>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="primary" size="sm" onClick={() => window.print()}>
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t("hr.print_custody_voucher")}</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowCustodyVoucherModal(false)}
                  aria-label={t("common.close") || tr("إغلاق", "Close")}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            <div className="border border-line-strong rounded-card p-7 bg-surface-muted/30 space-y-6">
              <div className="flex items-start justify-between border-b border-line pb-4 text-start">
                <div>
                  <h4 className="text-xs font-bold text-ink">المملكة العربية السعودية</h4>
                  <p className="text-2xs text-ink-muted">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-brand mt-1">{t("brand.name")}</h2>
                  <div className="mt-1.5">
                    <Badge tone="brand">ترخيص رقم: NCNP-LIC-2024-9981</Badge>
                  </div>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-line-strong rounded-control flex items-center justify-center bg-surface ms-auto">
                    <QrCode className="w-12 h-12 text-ink" />
                  </div>
                  <span className="text-2xs font-mono text-ink-muted block mt-1 tabular-nums">
                    REF-CUSTODY-{selectedCustodyForVoucher.custody_code}
                  </span>
                </div>
              </div>

              <div className="text-center space-y-2">
                <h3 className="text-lg font-semibold text-ink border-b-2 border-ink pb-1 inline-block">
                  {t("hr.custody_minutes_title")}
                </h3>
                <p className="text-xs text-ink-soft">
                  وثيقة إثبات تسليم عهدة عينية وتقنية وفق لوائح نظام العمل السعودي
                </p>
              </div>

              <div className="bg-surface-muted p-4 rounded-card border border-line space-y-2 text-xs">
                <span className="text-2xs font-bold text-ink-soft block border-b border-line pb-1">
                  بيانات الموظف المستلم للعهدة
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <span className="text-2xs text-ink-muted font-medium block">{t("hr.full_name")}</span>
                    <span className="font-bold text-ink block mt-0.5">
                      {selectedCustodyForVoucher.employee?.full_name ||
                        tr(`موظف #${selectedCustodyForVoucher.employee_id}`, `ID: ${selectedCustodyForVoucher.employee_id}`)}
                    </span>
                  </div>
                  <div>
                    <span className="text-2xs text-ink-muted font-medium block">{t("hr.emp_code")}</span>
                    <span className="font-mono font-bold text-ink block mt-0.5 tabular-nums">
                      {selectedCustodyForVoucher.employee?.employee_code || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-2xs text-ink-muted font-medium block">{t("hr.national_id")}</span>
                    <span className="font-mono font-bold text-ink block mt-0.5 tabular-nums">
                      {selectedCustodyForVoucher.employee?.national_id || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-2xs text-ink-muted font-medium block">{t("hr.job_title")}</span>
                    <span className="font-semibold text-ink block mt-0.5">
                      {selectedCustodyForVoucher.employee?.job_title || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-2xs text-ink-muted font-medium block">{t("hr.department")}</span>
                    <span className="font-medium text-ink-soft block mt-0.5">
                      {selectedCustodyForVoucher.employee?.department || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-2xs text-ink-muted font-medium block">رقم الجوال</span>
                    <span className="font-mono text-ink block mt-0.5 tabular-nums">
                      {selectedCustodyForVoucher.employee?.phone || "—"}
                    </span>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto border border-line rounded-card bg-surface">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface-muted/60 border-b border-line text-ink-muted font-semibold text-2xs">
                      <th className="px-3 py-2 text-start">{t("hr.custody_code")}</th>
                      <th className="px-3 py-2 text-start">{t("hr.custody_item_name")}</th>
                      <th className="px-3 py-2 text-start">{t("hr.custody_type")}</th>
                      <th className="px-3 py-2 text-start">{t("hr.serial_number")}</th>
                      <th className="px-3 py-2 text-end">{t("hr.estimated_value")}</th>
                      <th className="px-3 py-2 text-center">{t("hr.handed_over_at")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="font-mono tabular-nums">
                      <td className="px-3 py-2.5 font-bold text-info">
                        {selectedCustodyForVoucher.custody_code}
                      </td>
                      <td className="px-3 py-2.5 font-sans font-bold text-ink">
                        {selectedCustodyForVoucher.item_name}
                      </td>
                      <td className="px-3 py-2.5 font-sans text-ink-soft">
                        {getCustodyTypeLabel(selectedCustodyForVoucher.custody_type)}
                      </td>
                      <td className="px-3 py-2.5 text-ink-muted">
                        {selectedCustodyForVoucher.serial_number || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-end font-bold text-ink">
                        {Number(selectedCustodyForVoucher.estimated_value).toLocaleString()} {currency}
                      </td>
                      <td className="px-3 py-2.5 text-center text-ink-soft">
                        {selectedCustodyForVoucher.handed_over_at
                          ? toRiyadhIsoDate(selectedCustodyForVoucher.handed_over_at)
                          : "—"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-surface p-3.5 rounded-card border border-line">
                <div>
                  <span className="text-2xs text-ink-muted block font-medium">
                    {t("hr.condition_on_handover")}
                  </span>
                  <span className="font-semibold text-ink block mt-0.5">
                    {selectedCustodyForVoucher.condition_on_handover}
                  </span>
                </div>
                <div>
                  <span className="text-2xs text-ink-muted block font-medium">ملاحظات العهدة</span>
                  <span className="text-ink-soft block mt-0.5">
                    {selectedCustodyForVoucher.notes || "لا توجد ملاحظات"}
                  </span>
                </div>
              </div>

              <div className="p-4 bg-warning-soft border border-warning/20 rounded-card text-warning text-xs leading-relaxed space-y-1">
                <span className="font-bold block">الإقرار والتعهد النظامي:</span>
                <p>{t("hr.custody_undertaking")}</p>
              </div>

              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-line text-center">
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("hr.employee_signature")}
                  </span>
                  <div className="border-b border-dashed border-line-strong w-28 mx-auto" />
                  <span className="text-2xs text-ink-muted block font-mono">الإقرار والاستلام</span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("hr.custodian_signature")}
                  </span>
                  <div className="border-b border-dashed border-line-strong w-28 mx-auto" />
                  <span className="text-2xs text-ink-muted block font-mono">مسؤول العهد</span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("hr.hr_director_seal")}
                  </span>
                  <div className="w-14 h-14 border border-info/40 rounded-full mx-auto flex items-center justify-center text-2xs text-info font-mono bg-info-soft">
                    ختم معتمد
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
