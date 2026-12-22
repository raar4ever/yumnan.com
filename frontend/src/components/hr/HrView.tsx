"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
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
  Phone, 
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
  ShieldCheck,
  CalendarCheck,
  ArrowRightLeft,
  Send,
  CheckCircle,
  XCircle,
  Pencil
} from "lucide-react";

interface AttendanceRecord {
  id: number;
  date: string;
  status: "present" | "late" | "absent" | "leave" | "excused";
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
  employment_type?: "full_time" | "part_time" | "contract";
  status: "active" | "on_leave" | "resigned" | "terminated";
  hire_date?: string;
  join_date?: string;
  basic_salary: number;
  housing_allowance: number;
  transport_allowance: number;
  gosi_deduction?: number;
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
  custody_type: "laptop" | "vehicle" | "official_seal" | "mobile_device" | "office_key" | "financial_cash" | "other";
  item_name: string;
  serial_number: string | null;
  estimated_value: number;
  handed_over_at: string;
  returned_at: string | null;
  condition_on_handover: string;
  condition_on_return: string | null;
  status: "active" | "returned" | "damaged" | "lost";
  notes: string | null;
  employee?: EmployeeItem;
}

interface EmployeeLeaveItem {
  id: number;
  tenant_id: number;
  employee_id: number;
  leave_type: "annual" | "emergency" | "sick" | "unpaid" | "permission";
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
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

export function HrView() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"employees" | "attendance" | "payroll" | "custodies" | "leaves">("employees");
  const [data, setData] = useState<HrDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDept, setSelectedDept] = useState("all");

  // WPS Payroll State
  const [wpsData, setWpsData] = useState<any>(null);
  const [loadingWps, setLoadingWps] = useState(false);
  const [showWpsModal, setShowWpsModal] = useState(false);
  const [selectedEmpForPayslip, setSelectedEmpForPayslip] = useState<EmployeeItem | null>(null);
  const [showPayslipModal, setShowPayslipModal] = useState(false);
  const [wpsCopied, setWpsCopied] = useState(false);

  // Salary Verification Letter State
  const [selectedEmpForSalaryLetter, setSelectedEmpForSalaryLetter] = useState<EmployeeItem | null>(null);
  const [showSalaryLetterModal, setShowSalaryLetterModal] = useState(false);
  const [addressedTo, setAddressedTo] = useState("إلى من يهمه الأمر / البنوك والجهات الرسمية بالمملكة");

  // New Employee Modal
  const [isEmpModalOpen, setIsEmpModalOpen] = useState(false);
  const [submittingEmp, setSubmittingEmp] = useState(false);
  const [empForm, setEmpForm] = useState({
    employee_code: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
    full_name: "",
    national_id: "",
    job_title: "",
    department: "الإدارة التنفيذية",
    employment_type: "full_time",
    join_date: new Date().toISOString().split("T")[0],
    basic_salary: 8000,
    housing_allowance: 2000,
    transport_allowance: 1000,
    gosi_deduction: 900,
    iban: "SA",
    phone: "+9665",
    email: "",
  });

  // Edit Employee State
  const [editingEmployee, setEditingEmployee] = useState<EmployeeItem | null>(null);
  const [submittingEditEmp, setSubmittingEditEmp] = useState(false);
  const [editEmpForm, setEditEmpForm] = useState({
    full_name: "",
    job_title: "",
    department: "الإدارة التنفيذية",
    employment_type: "full_time" as "full_time" | "part_time" | "contract",
    basic_salary: 8000,
    housing_allowance: 2000,
    transport_allowance: 1000,
    gosi_number: "",
    iban: "SA",
    phone: "",
    email: "",
    status: "active" as "active" | "on_leave" | "resigned" | "terminated",
  });

  const handleOpenEditEmployee = (emp: EmployeeItem) => {
    setEditingEmployee(emp);
    setEditEmpForm({
      full_name: emp.full_name,
      job_title: emp.job_title,
      department: emp.department,
      employment_type: emp.employment_type || "full_time",
      basic_salary: Number(emp.basic_salary) || 0,
      housing_allowance: Number(emp.housing_allowance) || 0,
      transport_allowance: Number(emp.transport_allowance) || 0,
      gosi_number: (emp as any).gosi_number || "",
      iban: emp.iban || "SA",
      phone: emp.phone || "",
      email: emp.email || "",
      status: emp.status || "active",
    });
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;
    setSubmittingEditEmp(true);
    try {
      const res = await apiRequest(`/tenant/hr/employees/${editingEmployee.id}`, {
        method: "PUT",
        body: JSON.stringify(editEmpForm),
      });
      if (res.success) {
        setEditingEmployee(null);
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to update employee", e);
    } finally {
      setSubmittingEditEmp(false);
    }
  };

  // Log Attendance Modal
  const [isAttModalOpen, setIsAttModalOpen] = useState(false);
  const [submittingAtt, setSubmittingAtt] = useState(false);
  const [attForm, setAttForm] = useState({
    employee_id: "",
    date: new Date().toISOString().split("T")[0],
    status: "present",
    clock_in: "08:00",
    clock_out: "16:00",
    notes: "",
  });

  // Custody & Self-Service State
  const [selectedCustodyForVoucher, setSelectedCustodyForVoucher] = useState<EmployeeCustodyItem | null>(null);
  const [showCustodyVoucherModal, setShowCustodyVoucherModal] = useState(false);
  const [isAssignCustodyModalOpen, setIsAssignCustodyModalOpen] = useState(false);
  const [submittingCustody, setSubmittingCustody] = useState(false);
  const [custodyForm, setCustodyForm] = useState({
    employee_id: "",
    custody_code: `CUST-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
    custody_type: "laptop",
    item_name: "",
    serial_number: "",
    estimated_value: 3500,
    handed_over_at: new Date().toISOString().split("T")[0],
    condition_on_handover: "ممتازة - جديد بحالة المصنع",
    notes: "",
  });

  const [selectedCustodyForReturn, setSelectedCustodyForReturn] = useState<EmployeeCustodyItem | null>(null);
  const [showReturnCustodyModal, setShowReturnCustodyModal] = useState(false);
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnForm, setReturnForm] = useState({
    status: "returned" as "returned" | "damaged" | "lost",
    returned_at: new Date().toISOString().split("T")[0],
    condition_on_return: "سليمة وجيدة بعد الاستخدام",
    notes: "",
  });

  // Leave Requests State
  const [isLeaveModalOpen, setIsLeaveModalOpen] = useState(false);
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [leaveForm, setLeaveForm] = useState({
    employee_id: "",
    leave_type: "annual",
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(Date.now() + 5 * 86400000).toISOString().split("T")[0],
    days_count: 5,
    reason: "",
  });
  const [processingLeaveId, setProcessingLeaveId] = useState<number | null>(null);

  const fetchWpsPayroll = async () => {
    try {
      setLoadingWps(true);
      const res = await apiRequest("/tenant/hr/wps-payroll");
      if (res.success) {
        setWpsData(res.data);
      }
    } catch (err) {
      console.error("Failed to load WPS payroll", err);
    } finally {
      setLoadingWps(false);
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/hr");
      if (res && res.data) {
        setData(res.data);
        if (res.data.employees?.length > 0) {
          const firstId = String(res.data.employees[0].id);
          if (!attForm.employee_id) setAttForm((prev) => ({ ...prev, employee_id: firstId }));
          if (!custodyForm.employee_id) setCustodyForm((prev) => ({ ...prev, employee_id: firstId }));
          if (!leaveForm.employee_id) setLeaveForm((prev) => ({ ...prev, employee_id: firstId }));
        }
      }
    } catch (err) {
      console.error("Failed to load HR data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingEmp(true);
      await apiRequest("/tenant/hr/employees", {
        method: "POST",
        body: JSON.stringify(empForm),
      });
      setIsEmpModalOpen(false);
      setEmpForm({
        employee_code: `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
        full_name: "",
        national_id: "",
        job_title: "",
        department: "الإدارة التنفيذية",
        employment_type: "full_time",
        join_date: new Date().toISOString().split("T")[0],
        basic_salary: 8000,
        housing_allowance: 2000,
        transport_allowance: 1000,
        gosi_deduction: 900,
        iban: "SA",
        phone: "+9665",
        email: "",
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to create employee:", err);
    } finally {
      setSubmittingEmp(false);
    }
  };

  const handleRecordAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingAtt(true);
      await apiRequest("/tenant/hr/attendance", {
        method: "POST",
        body: JSON.stringify(attForm),
      });
      setIsAttModalOpen(false);
      await fetchData();
    } catch (err) {
      console.error("Failed to record attendance:", err);
    } finally {
      setSubmittingAtt(false);
    }
  };

  const handleAssignCustody = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingCustody(true);
      await apiRequest("/tenant/hr/custodies", {
        method: "POST",
        body: JSON.stringify(custodyForm),
      });
      setIsAssignCustodyModalOpen(false);
      setCustodyForm({
        employee_id: (data?.employees?.[0]?.id ? String(data.employees[0].id) : ""),
        custody_code: `CUST-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
        custody_type: "laptop",
        item_name: "",
        serial_number: "",
        estimated_value: 3500,
        handed_over_at: new Date().toISOString().split("T")[0],
        condition_on_handover: "ممتازة - جديد بحالة المصنع",
        notes: "",
      });
      await fetchData();
    } catch (err) {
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
      await apiRequest(`/tenant/hr/custodies/${selectedCustodyForReturn.id}/return`, {
        method: "POST",
        body: JSON.stringify(returnForm),
      });
      setShowReturnCustodyModal(false);
      setSelectedCustodyForReturn(null);
      await fetchData();
    } catch (err) {
      console.error("Failed to return custody:", err);
    } finally {
      setSubmittingReturn(false);
    }
  };

  const handleCreateLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingLeave(true);
      await apiRequest("/tenant/hr/leaves", {
        method: "POST",
        body: JSON.stringify(leaveForm),
      });
      setIsLeaveModalOpen(false);
      setLeaveForm({
        employee_id: (data?.employees?.[0]?.id ? String(data.employees[0].id) : ""),
        leave_type: "annual",
        start_date: new Date().toISOString().split("T")[0],
        end_date: new Date(Date.now() + 5 * 86400000).toISOString().split("T")[0],
        days_count: 5,
        reason: "",
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to create leave request:", err);
    } finally {
      setSubmittingLeave(false);
    }
  };

  const handleLeaveAction = async (leaveId: number, status: "approved" | "rejected") => {
    try {
      setProcessingLeaveId(leaveId);
      await apiRequest(`/tenant/hr/leaves/${leaveId}/action`, {
        method: "POST",
        body: JSON.stringify({ status }),
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to update leave action:", err);
    } finally {
      setProcessingLeaveId(null);
    }
  };

  const filteredEmployees = (data?.employees || []).filter((emp) => {
    const matchesSearch =
      emp.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.employee_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.job_title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept = selectedDept === "all" || emp.department === selectedDept;
    return matchesSearch && matchesDept;
  });

  const departments = Array.from(new Set((data?.employees || []).map((e) => e.department)));

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{t("hr.status_active")}</span>;
      case "on_leave":
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">{t("hr.status_on_leave")}</span>;
      default:
        return <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-slate-500/10 text-slate-400 border border-slate-500/20">{status}</span>;
    }
  };

  const getAttendanceBadge = (status: string) => {
    switch (status) {
      case "present":
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-fit"><CheckCircle2 className="w-3 h-3" />{t("hr.attendance_present")}</span>;
      case "late":
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-fit"><Clock className="w-3 h-3" />{t("hr.attendance_late")}</span>;
      case "absent":
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 w-fit"><AlertCircle className="w-3 h-3" />{t("hr.attendance_absent")}</span>;
      default:
        return <span className="px-2 py-0.5 text-xs font-medium rounded bg-slate-500/15 text-slate-400 border border-slate-500/30 w-fit">{status}</span>;
    }
  };

  const getCustodyTypeBadge = (type: string) => {
    return (
      <span className="px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-800/80 text-slate-300 border border-slate-700 flex items-center gap-1.5 w-fit">
        <Laptop className="w-3 h-3 text-cyan-400" />
        {t(`hr.type_${type}`)}
      </span>
    );
  };

  const getCustodyStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">{t("hr.custody_active")}</span>;
      case "returned":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/15 text-blue-400 border border-blue-500/30">{t("hr.custody_returned")}</span>;
      case "damaged":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">{t("hr.custody_damaged")}</span>;
      case "lost":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30">{t("hr.custody_lost")}</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/30">{status}</span>;
    }
  };

  const getLeaveStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1 w-fit"><CheckCircle className="w-3 h-3" />{t("hr.leave_approved")}</span>;
      case "pending":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-fit"><Clock className="w-3 h-3" />{t("hr.leave_pending")}</span>;
      case "rejected":
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 w-fit"><XCircle className="w-3 h-3" />{t("hr.leave_rejected")}</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/30">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800 backdrop-blur-xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Users className="w-7 h-7 text-emerald-400" />
            {t("hr.title")}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t("hr.subtitle")}</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsAttModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium rounded-xl border border-slate-700 transition"
          >
            <Clock className="w-4 h-4 text-amber-400" />
            {t("hr.log_attendance")}
          </button>
          <button
            onClick={() => setIsEmpModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition"
          >
            <Plus className="w-4 h-4" />
            {t("hr.add_employee")}
          </button>
          <button
            onClick={fetchData}
            className="p-2 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-800 rounded-xl border border-slate-700 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400 truncate">{t("hr.metric_total_employees")}</div>
            <div className="text-xl font-bold text-white mt-0.5">{data?.metrics.total_employees ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400 truncate">{t("hr.metric_active_employees")}</div>
            <div className="text-xl font-bold text-white mt-0.5">{data?.metrics.active_count ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
            <CalendarOff className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400 truncate">{t("hr.metric_on_leave")}</div>
            <div className="text-xl font-bold text-white mt-0.5">{data?.metrics.on_leave_count ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400 truncate">{t("hr.metric_monthly_payroll")}</div>
            <div className="text-base font-bold text-white mt-0.5 truncate">
              {Number(data?.metrics.total_monthly_payroll ?? 0).toLocaleString()} <span className="text-[10px] font-normal text-slate-400">{t("common.sar")}</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
            <Laptop className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400 truncate">{t("hr.metric_custodies_value")}</div>
            <div className="text-base font-bold text-cyan-400 mt-0.5 truncate">
              {Number(data?.metrics.total_custodies_value ?? 0).toLocaleString()} <span className="text-[10px] font-normal text-slate-400">{t("common.sar")}</span>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-4 rounded-2xl border border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 shrink-0">
            <CalendarCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-medium text-slate-400 truncate">{t("hr.metric_pending_leaves")}</div>
            <div className="text-xl font-bold text-white mt-0.5">{data?.metrics.pending_leaves_count ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        <button
          onClick={() => setActiveTab("employees")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition cursor-pointer ${
            activeTab === "employees"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <Briefcase className="w-4 h-4" />
          {t("hr.tab_employees")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.employees.length ?? 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("attendance")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition cursor-pointer ${
            activeTab === "attendance"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <Clock className="w-4 h-4" />
          {t("hr.tab_attendance")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.today_attendance.length ?? 0}
          </span>
        </button>

        <button
          onClick={() => {
            setActiveTab("payroll");
            fetchWpsPayroll();
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition cursor-pointer ${
            activeTab === "payroll"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <CreditCard className="w-4 h-4" />
          {t("hr.tab_payroll")}
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 font-mono">
            WPS
          </span>
        </button>

        <button
          onClick={() => setActiveTab("custodies")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition cursor-pointer ${
            activeTab === "custodies"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <Laptop className="w-4 h-4" />
          {t("hr.tab_custodies")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.custodies?.length ?? 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("leaves")}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition cursor-pointer ${
            activeTab === "leaves"
              ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/20"
              : "text-slate-400 hover:text-white hover:bg-slate-800/60"
          }`}
        >
          <CalendarCheck className="w-4 h-4" />
          {t("hr.tab_leaves")}
          <span className="px-2 py-0.5 rounded-full text-xs bg-slate-800 text-slate-300">
            {data?.leaves?.length ?? 0}
          </span>
        </button>
      </div>

      {/* Tab 1: Employees Roster */}
      {activeTab === "employees" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/40 p-3 rounded-2xl border border-slate-800">
            <div className="relative w-full sm:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute start-3 top-3" />
              <input
                type="text"
                placeholder={t("common.search")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900/80 border border-slate-700 rounded-xl ps-9 pe-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                className="bg-slate-900/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-emerald-500"
              >
                <option value="all">{t("common.all")} ({t("hr.department")})</option>
                {departments.map((dept) => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium">
                    <th className="py-3.5 px-4 text-start">{t("hr.emp_code")}</th>
                    <th className="py-3.5 px-4 text-start">{t("hr.full_name")}</th>
                    <th className="py-3.5 px-4 text-start">{t("hr.job_title")}</th>
                    <th className="py-3.5 px-4 text-start">{t("hr.department")}</th>
                    <th className="py-3.5 px-4 text-start">{t("hr.net_salary")}</th>
                    <th className="py-3.5 px-4 text-start">{t("common.status")}</th>
                    <th className="py-3.5 px-4 text-start">{t("hr.phone")}</th>
                    <th className="py-3.5 px-4 text-center">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-400" />
                        {t("common.loading")}
                      </td>
                    </tr>
                  ) : filteredEmployees.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {t("common.empty_state")}
                      </td>
                    </tr>
                  ) : (
                    filteredEmployees.map((emp) => {
                      const net = Number(emp.basic_salary) + Number(emp.housing_allowance) + Number(emp.transport_allowance) - Number(emp.gosi_deduction);
                      return (
                        <tr key={emp.id} className="hover:bg-slate-800/30 transition">
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-400">{emp.employee_code}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-white">{emp.full_name}</div>
                            <div className="text-xs text-slate-400 font-mono">{emp.national_id}</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-300">{emp.job_title}</td>
                          <td className="py-3.5 px-4">
                            <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs text-slate-300 border border-slate-700/60 flex items-center gap-1.5 w-fit">
                              <Building2 className="w-3 h-3 text-slate-400" />
                              {emp.department}
                            </span>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-emerald-400">
                              {net.toLocaleString()} <span className="text-xs font-normal text-slate-400">{t("common.sar")}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {t("hr.basic_salary")}: {Number(emp.basic_salary).toLocaleString()}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">{getStatusBadge(emp.status)}</td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-300">
                            {emp.phone || "—"}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleOpenEditEmployee(emp)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-emerald-500/20 text-xs font-medium text-slate-200 hover:text-emerald-300 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>{t("common.edit")}</span>
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedEmpForSalaryLetter(emp);
                                  setShowSalaryLetterModal(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                              >
                                <FileCheck className="w-3.5 h-3.5 text-emerald-400" />
                                <span>{t("hr.salary_certificate")}</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Attendance */}
      {activeTab === "attendance" && (
        <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-start text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium">
                  <th className="py-3.5 px-4 text-start">{t("hr.full_name")}</th>
                  <th className="py-3.5 px-4 text-start">{t("common.date")}</th>
                  <th className="py-3.5 px-4 text-start">{t("hr.clock_in")}</th>
                  <th className="py-3.5 px-4 text-start">{t("hr.clock_out")}</th>
                  <th className="py-3.5 px-4 text-start">{t("common.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-400" />
                      {t("common.loading")}
                    </td>
                  </tr>
                ) : (data?.today_attendance || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      {t("common.empty_state")}
                    </td>
                  </tr>
                ) : (
                  (data?.today_attendance || []).map((att) => (
                    <tr key={att.id} className="hover:bg-slate-800/30 transition">
                      <td className="py-3.5 px-4 font-semibold text-white">
                        {att.employee?.full_name || `Employee #${att.id}`}
                        <div className="text-xs text-slate-400 font-normal">{att.employee?.job_title}</div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-300">{att.date}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-emerald-400">{att.clock_in || "—"}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-400">{att.clock_out || "—"}</td>
                      <td className="py-3.5 px-4">{getAttendanceBadge(att.status)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Payroll & Wage Protection System (WPS) */}
      {activeTab === "payroll" && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-900/40 p-5 rounded-2xl border border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">{t("hr.wps_title")}</h3>
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">{t("hr.wps_desc")}</p>
            </div>

            <button
              onClick={async () => {
                await fetchWpsPayroll();
                setShowWpsModal(true);
              }}
              disabled={loadingWps}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/25 transition cursor-pointer shrink-0"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>{loadingWps ? t("common.loading") : t("hr.export_wps_btn")}</span>
            </button>
          </div>

          {/* Payroll Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-slate-400 font-medium">{t("hr.total_earnings")}</span>
              <p className="text-xl font-bold font-mono text-white mt-1">
                {(
                  (wpsData?.summary?.total_basic || 0) +
                  (wpsData?.summary?.total_housing || 0) +
                  (wpsData?.summary?.total_transport || 0)
                ).toLocaleString()}{" "}
                <span className="text-xs font-normal text-slate-400">{t("common.sar")}</span>
              </p>
            </div>

            <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-rose-400 font-medium">{t("hr.total_deductions")}</span>
              <p className="text-xl font-bold font-mono text-rose-300 mt-1">
                {(wpsData?.summary?.total_deductions || 0).toLocaleString()}{" "}
                <span className="text-xs font-normal text-slate-400">{t("common.sar")}</span>
              </p>
            </div>

            <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800">
              <span className="text-xs text-emerald-400 font-medium">{t("hr.net_payable")}</span>
              <p className="text-xl font-bold font-mono text-emerald-400 mt-1">
                {(wpsData?.summary?.total_net || 0).toLocaleString()}{" "}
                <span className="text-xs font-normal text-slate-400">{t("common.sar")}</span>
              </p>
            </div>

            <div className="bg-slate-900/40 p-4 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <span className="text-xs text-slate-400 font-medium">{t("hr.wps_verified")}</span>
                <p className="text-xs font-semibold text-emerald-400 mt-1 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>100% {wpsData?.summary?.employees_count || data?.employees?.length || 0} IBAN</span>
                </p>
              </div>
              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                <FileCheck className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Detailed Payroll List */}
          <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400 bg-slate-900/60">
                    <th className="py-3 px-4 text-start">{t("hr.emp_code")}</th>
                    <th className="py-3 px-4 text-start">{t("hr.full_name")}</th>
                    <th className="py-3 px-4 text-start">{t("hr.job_title")}</th>
                    <th className="py-3 px-4 text-end">{t("hr.basic_salary")}</th>
                    <th className="py-3 px-4 text-end">{t("hr.housing_allowance")}</th>
                    <th className="py-3 px-4 text-end">{t("hr.transport_allowance")}</th>
                    <th className="py-3 px-4 text-end text-rose-400">{t("hr.gosi_deduction")}</th>
                    <th className="py-3 px-4 text-end font-bold text-emerald-400">{t("hr.net_payable")}</th>
                    <th className="py-3 px-4 text-center">{t("common.view")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-sm">
                  {(!data?.employees || data.employees.length === 0) ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-slate-500 text-xs">
                        {t("common.empty_state")}
                      </td>
                    </tr>
                  ) : (
                    data.employees.map((emp) => {
                      const gross = Number(emp.basic_salary) + Number(emp.housing_allowance) + Number(emp.transport_allowance);
                      const net = gross - Number(emp.gosi_deduction);
                      return (
                        <tr key={emp.id} className="hover:bg-slate-800/40 transition">
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-300 font-bold">
                            {emp.employee_code}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-white">
                            {emp.full_name}
                            <span className="block text-[11px] text-slate-400 font-mono mt-0.5">{emp.iban || "—"}</span>
                          </td>
                          <td className="py-3.5 px-4 text-xs text-slate-300">
                            {emp.job_title}
                            <span className="block text-[10px] text-slate-500">{emp.department}</span>
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-slate-300">
                            {Number(emp.basic_salary).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-slate-400">
                            {Number(emp.housing_allowance).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-slate-400">
                            {Number(emp.transport_allowance).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-xs text-rose-400">
                            -{Number(emp.gosi_deduction).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 text-end font-mono text-sm font-bold text-emerald-400">
                            {net.toLocaleString()} {t("common.sar")}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              onClick={() => {
                                setSelectedEmpForPayslip(emp);
                                setShowPayslipModal(true);
                              }}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 border border-emerald-500/30 transition cursor-pointer"
                            >
                              {t("hr.view_payslip")}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Administrative & IT Custodies */}
      {activeTab === "custodies" && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-900/40 p-5 rounded-2xl border border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-cyan-400" />
                <h3 className="text-base font-bold text-white">{t("hr.tab_custodies")}</h3>
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                حصر العهد الإدارية والتقنية والسيارات والأختام الرسمية المسلمة لمنسوبي الجمعية وتوثيق محاضر الاستلام والتسليم النظامية
              </p>
            </div>

            <button
              onClick={() => setIsAssignCustodyModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/25 transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t("hr.assign_custody_btn")}</span>
            </button>
          </div>

          {/* Custodies Table */}
          <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium text-xs">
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
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-cyan-400" />
                        {t("common.loading")}
                      </td>
                    </tr>
                  ) : (data?.custodies || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {t("common.empty_state")}
                      </td>
                    </tr>
                  ) : (
                    (data?.custodies || []).map((custody) => (
                      <tr key={custody.id} className="hover:bg-slate-800/30 transition">
                        <td className="py-3.5 px-4 font-mono text-xs text-cyan-300 font-semibold">
                          {custody.custody_code}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">
                            {custody.employee?.full_name || `ID: ${custody.employee_id}`}
                          </div>
                          <div className="text-xs text-slate-500">
                            {custody.employee?.job_title} - {custody.employee?.department}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="text-slate-200 font-medium">{custody.item_name}</div>
                          <div className="mt-1">{getCustodyTypeBadge(custody.custody_type)}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-400">
                          {custody.serial_number || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-end font-mono text-xs font-bold text-slate-200">
                          {Number(custody.estimated_value).toLocaleString()} {t("common.sar")}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs text-slate-400">
                          {custody.handed_over_at ? custody.handed_over_at.split("T")[0] : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {getCustodyStatusBadge(custody.status)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedCustodyForVoucher(custody);
                                setShowCustodyVoucherModal(true);
                              }}
                              title={t("hr.print_custody_voucher")}
                              className="p-1.5 rounded-lg text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5 text-cyan-400" />
                            </button>
                            {custody.status === "active" && (
                              <button
                                onClick={() => {
                                  setSelectedCustodyForReturn(custody);
                                  setShowReturnCustodyModal(true);
                                }}
                                title={t("hr.return_custody_btn")}
                                className="p-1.5 rounded-lg text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition cursor-pointer"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5 text-amber-400" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tab 5: Leave & Permission Requests */}
      {activeTab === "leaves" && (
        <div className="space-y-4">
          {/* Header Card */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-slate-900/40 p-5 rounded-2xl border border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-rose-400" />
                <h3 className="text-base font-bold text-white">{t("hr.tab_leaves")}</h3>
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                بوابة طلبات الإجازات والاستئذان الساعي لمنسوبي الجمعية، واعتماد مسارات الموافقة النظامية
              </p>
            </div>

            <button
              onClick={() => setIsLeaveModalOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/25 transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{t("hr.submit_leave_btn")}</span>
            </button>
          </div>

          {/* Leaves Table */}
          <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium text-xs">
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
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-rose-400" />
                        {t("common.loading")}
                      </td>
                    </tr>
                  ) : (data?.leaves || []).length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-12 text-center text-slate-400">
                        {t("common.empty_state")}
                      </td>
                    </tr>
                  ) : (
                    (data?.leaves || []).map((leave) => (
                      <tr key={leave.id} className="hover:bg-slate-800/30 transition">
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-white">
                            {leave.employee?.full_name || `ID: ${leave.employee_id}`}
                          </div>
                          <div className="text-xs text-slate-500">
                            {leave.employee?.department}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-slate-800 text-slate-200 border border-slate-700">
                            {t(`hr.leave_${leave.leave_type}`)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs text-slate-300">
                          {leave.start_date ? leave.start_date.split("T")[0] : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs text-slate-300">
                          {leave.end_date ? leave.end_date.split("T")[0] : "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono text-xs font-bold text-amber-400">
                          {leave.days_count}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-400 max-w-xs truncate">
                          {leave.reason || "—"}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {getLeaveStatusBadge(leave.status)}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {leave.status === "pending" ? (
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleLeaveAction(leave.id, "approved")}
                                disabled={processingLeaveId === leave.id}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer flex items-center gap-1 shadow-xs disabled:opacity-50"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>{t("hr.approve_btn")}</span>
                              </button>
                              <button
                                onClick={() => handleLeaveAction(leave.id, "rejected")}
                                disabled={processingLeaveId === leave.id}
                                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-600/80 hover:bg-rose-600 text-white transition cursor-pointer flex items-center gap-1 shadow-xs disabled:opacity-50"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>{t("hr.reject_btn")}</span>
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-500 font-mono">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal 1: Hire Employee */}
      {isEmpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                {t("hr.add_employee")}
              </h3>
              <button
                onClick={() => setIsEmpModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateEmployee} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.emp_code")}</label>
                  <input
                    type="text"
                    required
                    value={empForm.employee_code}
                    onChange={(e) => setEmpForm({ ...empForm, employee_code: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.full_name")}</label>
                  <input
                    type="text"
                    required
                    value={empForm.full_name}
                    onChange={(e) => setEmpForm({ ...empForm, full_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.national_id")}</label>
                  <input
                    type="text"
                    required
                    value={empForm.national_id}
                    onChange={(e) => setEmpForm({ ...empForm, national_id: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.job_title")}</label>
                  <input
                    type="text"
                    required
                    value={empForm.job_title}
                    onChange={(e) => setEmpForm({ ...empForm, job_title: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.department")}</label>
                  <input
                    type="text"
                    required
                    value={empForm.department}
                    onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.employment_type")}</label>
                  <select
                    value={empForm.employment_type}
                    onChange={(e) => setEmpForm({ ...empForm, employment_type: e.target.value as any })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="full_time">{t("hr.type_full_time")}</option>
                    <option value="part_time">{t("hr.type_part_time")}</option>
                    <option value="contract">{t("hr.type_contract")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.basic_salary")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={empForm.basic_salary}
                    onChange={(e) => setEmpForm({ ...empForm, basic_salary: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.housing_allowance")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    value={empForm.housing_allowance}
                    onChange={(e) => setEmpForm({ ...empForm, housing_allowance: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.transport_allowance")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    value={empForm.transport_allowance}
                    onChange={(e) => setEmpForm({ ...empForm, transport_allowance: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.gosi_deduction")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    value={empForm.gosi_deduction}
                    onChange={(e) => setEmpForm({ ...empForm, gosi_deduction: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.iban")}</label>
                  <input
                    type="text"
                    value={empForm.iban}
                    onChange={(e) => setEmpForm({ ...empForm, iban: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.phone")}</label>
                  <input
                    type="text"
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEmpModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEmp}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition disabled:opacity-50"
                >
                  {submittingEmp ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 1.5: Edit Employee */}
      {editingEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Pencil className="w-5 h-5 text-emerald-400" />
                  {t("hr.edit_employee") || "تعديل بيانات الموظف والراتب"}
                </h3>
                <span className="text-xs font-mono text-slate-400">{editingEmployee.employee_code} - {editingEmployee.national_id}</span>
              </div>
              <button
                onClick={() => setEditingEmployee(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateEmployee} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.full_name")}</label>
                  <input
                    type="text"
                    required
                    value={editEmpForm.full_name}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, full_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.job_title")}</label>
                  <input
                    type="text"
                    required
                    value={editEmpForm.job_title}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, job_title: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.department")}</label>
                  <input
                    type="text"
                    required
                    value={editEmpForm.department}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, department: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("common.status")}</label>
                  <select
                    value={editEmpForm.status}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, status: e.target.value as any })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="active">Active (على رأس العمل)</option>
                    <option value="on_leave">On Leave (في إجازة)</option>
                    <option value="resigned">Resigned (مستقيل)</option>
                    <option value="terminated">Terminated (منتهي الخدمة)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.basic_salary")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={editEmpForm.basic_salary}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, basic_salary: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.housing_allowance")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    value={editEmpForm.housing_allowance}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, housing_allowance: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.transport_allowance")} ({t("common.sar")})</label>
                  <input
                    type="number"
                    min="0"
                    value={editEmpForm.transport_allowance}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, transport_allowance: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.iban")}</label>
                  <input
                    type="text"
                    value={editEmpForm.iban}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, iban: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.phone")}</label>
                  <input
                    type="text"
                    value={editEmpForm.phone}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, phone: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.email") || "البريد الإلكتروني"}</label>
                  <input
                    type="email"
                    value={editEmpForm.email}
                    onChange={(e) => setEditEmpForm({ ...editEmpForm, email: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditingEmployee(null)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditEmp}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition disabled:opacity-50"
                >
                  {submittingEditEmp ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 2: Log Attendance */}
      {isAttModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Clock className="w-5 h-5 text-amber-400" />
                {t("hr.log_attendance")}
              </h3>
              <button
                onClick={() => setIsAttModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordAttendance} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.full_name")}</label>
                <select
                  value={attForm.employee_id}
                  onChange={(e) => setAttForm({ ...attForm, employee_id: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  {(data?.employees || []).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.job_title})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("common.date")}</label>
                <input
                  type="date"
                  required
                  value={attForm.date}
                  onChange={(e) => setAttForm({ ...attForm, date: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("common.status")}</label>
                <select
                  value={attForm.status}
                  onChange={(e) => setAttForm({ ...attForm, status: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="present">{t("hr.attendance_present")}</option>
                  <option value="late">{t("hr.attendance_late")}</option>
                  <option value="absent">{t("hr.attendance_absent")}</option>
                  <option value="leave">{t("hr.attendance_leave")}</option>
                  <option value="excused">{t("hr.attendance_excused")}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.clock_in")}</label>
                  <input
                    type="time"
                    value={attForm.clock_in}
                    onChange={(e) => setAttForm({ ...attForm, clock_in: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.clock_out")}</label>
                  <input
                    type="time"
                    value={attForm.clock_out}
                    onChange={(e) => setAttForm({ ...attForm, clock_out: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAttModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingAtt}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/25 transition disabled:opacity-50"
                >
                  {submittingAtt ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 3: WPS Mudad SIF File Generator */}
      {showWpsModal && wpsData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-400" />
                <h3 className="text-base font-bold text-white">{t("hr.wps_modal_title")}</h3>
              </div>
              <button
                onClick={() => setShowWpsModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3 bg-slate-950/60 rounded-xl border border-slate-800 text-xs">
              <div>
                <span className="text-slate-400">{t("hr.metric_total_employees")}:</span>
                <p className="font-bold font-mono text-white mt-0.5">{wpsData.summary.employees_count}</p>
              </div>
              <div>
                <span className="text-slate-400">{t("hr.net_payable")}:</span>
                <p className="font-bold font-mono text-emerald-400 mt-0.5">
                  {Number(wpsData.summary.total_net).toLocaleString()} {t("common.sar")}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <span className="text-slate-400">{t("common.status")}:</span>
                <p className="font-mono text-[11px] text-emerald-300 mt-0.5 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t("hr.wps_verified")}</span>
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1.5 font-mono">
                SIF / WPS Raw Data (HDR, DET, TRL)
              </label>
              <textarea
                readOnly
                value={wpsData.raw_wps_file}
                rows={10}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl p-3 text-xs font-mono text-emerald-300 leading-relaxed focus:outline-none select-all"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(wpsData.raw_wps_file);
                  setWpsCopied(true);
                  setTimeout(() => setWpsCopied(false), 2000);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 text-slate-200 hover:bg-slate-700 transition cursor-pointer"
              >
                {wpsCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{wpsCopied ? t("common.success") : t("hr.copy_wps_text")}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([wpsData.raw_wps_file], { type: "text/plain;charset=utf-8" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = wpsData.filename;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition shadow-md cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{t("hr.download_wps_file")}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Official Printable Payslip */}
      {showPayslipModal && selectedEmpForPayslip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl w-full max-w-2xl p-6 md:p-8 shadow-2xl relative my-8 print:p-0 print:shadow-none print:w-full">
            {/* Modal Actions for non-print */}
            <div className="flex items-center justify-between pb-4 mb-6 border-b border-slate-200 print:hidden">
              <div className="flex items-center gap-2">
                <Printer className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-slate-900 text-base">{t("hr.payslip_title")}</h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t("hr.print_payslip")}</span>
                </button>
                <button
                  onClick={() => setShowPayslipModal(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Official Payslip Printable Certificate */}
            <div className="border border-slate-300 rounded-xl p-6 bg-slate-50/50 space-y-6">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900">{t("brand.name")}</h2>
                  <p className="text-xs text-slate-600 mt-0.5">{t("hr.payslip_title")}</p>
                  <p className="text-xs text-emerald-700 font-bold font-mono mt-0.5">
                    {t("hr.payslip_month")}: {new Date().toISOString().substring(0, 7)}
                  </p>
                </div>
                <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center font-bold text-xl shadow-xs">
                  Y
                </div>
              </div>

              {/* Employee Summary Card */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-white rounded-lg border border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 font-medium">{t("hr.emp_code")}</span>
                  <p className="font-bold font-mono text-slate-800 mt-0.5">{selectedEmpForPayslip.employee_code}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">{t("hr.full_name")}</span>
                  <p className="font-bold text-slate-900 mt-0.5">{selectedEmpForPayslip.full_name}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">{t("hr.national_id")}</span>
                  <p className="font-bold font-mono text-slate-800 mt-0.5">{selectedEmpForPayslip.national_id}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">{t("hr.job_title")}</span>
                  <p className="font-bold text-slate-800 mt-0.5">{selectedEmpForPayslip.job_title}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">{t("hr.department")}</span>
                  <p className="font-semibold text-slate-700 mt-0.5">{selectedEmpForPayslip.department}</p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">{t("hr.join_date")}</span>
                  <p className="font-mono text-slate-700 mt-0.5">{selectedEmpForPayslip.join_date}</p>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-400 font-medium">{t("hr.iban")}</span>
                  <p className="font-mono text-[11px] text-slate-700 mt-0.5">{selectedEmpForPayslip.iban || "—"}</p>
                </div>
              </div>

              {/* Two-Column Earnings & Deductions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Earnings */}
                <div className="bg-white p-4 rounded-lg border border-slate-200">
                  <h4 className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-2 mb-2 flex items-center justify-between">
                    <span>{t("hr.total_earnings")}</span>
                    <span className="text-emerald-700 font-mono">
                      {(
                        Number(selectedEmpForPayslip.basic_salary) +
                        Number(selectedEmpForPayslip.housing_allowance) +
                        Number(selectedEmpForPayslip.transport_allowance)
                      ).toLocaleString()} {t("common.sar")}
                    </span>
                  </h4>
                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between py-1">
                      <span>{t("hr.basic_salary")}</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {Number(selectedEmpForPayslip.basic_salary).toLocaleString()} {t("common.sar")}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>{t("hr.housing_allowance")}</span>
                      <span className="font-mono text-slate-700">
                        {Number(selectedEmpForPayslip.housing_allowance).toLocaleString()} {t("common.sar")}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span>{t("hr.transport_allowance")}</span>
                      <span className="font-mono text-slate-700">
                        {Number(selectedEmpForPayslip.transport_allowance).toLocaleString()} {t("common.sar")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Deductions */}
                <div className="bg-white p-4 rounded-lg border border-slate-200">
                  <h4 className="text-xs font-bold text-slate-700 border-b border-slate-100 pb-2 mb-2 flex items-center justify-between">
                    <span>{t("hr.total_deductions")}</span>
                    <span className="text-rose-700 font-mono">
                      -{Number(selectedEmpForPayslip.gosi_deduction).toLocaleString()} {t("common.sar")}
                    </span>
                  </h4>
                  <div className="space-y-1.5 text-xs text-slate-600">
                    <div className="flex justify-between py-1">
                      <span>{t("hr.gosi_deduction")}</span>
                      <span className="font-mono font-semibold text-rose-600">
                        -{Number(selectedEmpForPayslip.gosi_deduction).toLocaleString()} {t("common.sar")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Payable Highlight */}
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold text-emerald-800">{t("hr.net_payable")}</span>
                  <p className="text-2xl font-black font-mono text-emerald-900 mt-0.5">
                    {(
                      Number(selectedEmpForPayslip.basic_salary) +
                      Number(selectedEmpForPayslip.housing_allowance) +
                      Number(selectedEmpForPayslip.transport_allowance) -
                      Number(selectedEmpForPayslip.gosi_deduction)
                    ).toLocaleString()}{" "}
                    <span className="text-sm font-semibold">{t("common.sar")}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                    {t("hr.wps_verified")}
                  </span>
                </div>
              </div>

              {/* Signatures & QR Block */}
              <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200 text-center text-xs text-slate-500">
                <div>
                  <p className="font-bold text-slate-700">{t("hr.hr_director")}</p>
                  <div className="h-12 border-b border-dashed border-slate-300 mt-2"></div>
                </div>
                <div>
                  <p className="font-bold text-slate-700">{t("hr.cfo_signature")}</p>
                  <div className="h-12 border-b border-dashed border-slate-300 mt-2"></div>
                </div>
                <div>
                  <p className="font-bold text-slate-700">{t("hr.employee_signature")}</p>
                  <div className="h-12 border-b border-dashed border-slate-300 mt-2"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Printable Official Salary & Service Verification Certificate */}
      {showSalaryLetterModal && selectedEmpForSalaryLetter && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none text-slate-800">
            {/* Header / Actions Bar (Hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:hidden">
              <div className="flex items-center gap-2">
                <FileCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {t("hr.salary_cert_title")}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{t("hr.print_certificate")}</span>
                </button>
                <button
                  onClick={() => setShowSalaryLetterModal(false)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Editable Recipient Input (Hidden in print) */}
            <div className="print:hidden p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1">
              <label className="text-[11px] font-medium text-slate-600 block">
                {t("hr.addressed_to")} (يمكن تعديل جهة التوجيه قبل الطباعة):
              </label>
              <input
                type="text"
                value={addressedTo}
                onChange={(e) => setAddressedTo(e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-800 focus:outline-none"
              />
            </div>

            {/* Official Letter Document */}
            <div className="border border-slate-200/90 rounded-2xl p-7 bg-slate-50/20 space-y-6">
              {/* Document Letterhead */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-4 text-start">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">المملكة العربية السعودية</h4>
                  <p className="text-[10px] text-slate-500">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-emerald-800 mt-1">{t("brand.name")}</h2>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                    ترخيص رقم: NCNP-LIC-2024-9981
                  </span>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-slate-300 rounded-lg flex items-center justify-center bg-white shadow-xs ms-auto">
                    <QrCode className="w-12 h-12 text-slate-800" />
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 block mt-1">
                    REF-SAL-CERT-2026-{selectedEmpForSalaryLetter.id}
                  </span>
                </div>
              </div>

              {/* Title & Addressed To */}
              <div className="space-y-3">
                <div className="text-center">
                  <h3 className="text-lg font-black text-slate-900 border-b-2 border-slate-900 pb-1 inline-block">
                    {t("hr.salary_cert_title")}
                  </h3>
                </div>
                <div className="font-bold text-xs text-slate-800 pt-2">
                  <span>{addressedTo}</span>
                  <p className="text-slate-500 font-normal mt-0.5">السلام عليكم ورحمة الله وبركاته،، وبعد:</p>
                </div>
              </div>

              {/* Body */}
              <p className="text-xs text-slate-700 leading-relaxed">
                {t("hr.cert_body_pre")}
              </p>

              {/* Employee Information Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">{t("hr.full_name")}</span>
                  <span className="font-bold text-slate-900 block mt-0.5">{selectedEmpForSalaryLetter.full_name}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">{t("hr.national_id")}</span>
                  <span className="font-mono font-bold text-slate-800 block mt-0.5">{selectedEmpForSalaryLetter.national_id}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">{t("hr.job_title")}</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{selectedEmpForSalaryLetter.job_title}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">{t("hr.department")}</span>
                  <span className="font-medium text-slate-700 block mt-0.5">{selectedEmpForSalaryLetter.department}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">تاريخ المباشرة</span>
                  <span className="font-mono text-slate-800 block mt-0.5">
                    {selectedEmpForSalaryLetter.hire_date
                      ? selectedEmpForSalaryLetter.hire_date.split("T")[0]
                      : selectedEmpForSalaryLetter.join_date || "—"}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 font-medium block">{t("hr.employment_type")}</span>
                  <span className="font-medium text-slate-700 block mt-0.5">
                    {t(`hr.type_${selectedEmpForSalaryLetter.employment_type || "full_time"}`)}
                  </span>
                </div>
              </div>

              {/* Detailed Salary Breakdown Table */}
              {(() => {
                const certBasic = Number(selectedEmpForSalaryLetter.basic_salary) || 0;
                const certHousing = Number(selectedEmpForSalaryLetter.housing_allowance) || 0;
                const certTransport = Number(selectedEmpForSalaryLetter.transport_allowance) || 0;
                const certGosi = selectedEmpForSalaryLetter.gosi_deduction !== undefined && selectedEmpForSalaryLetter.gosi_deduction !== null
                  ? Number(selectedEmpForSalaryLetter.gosi_deduction)
                  : Math.round((certBasic + certHousing) * 0.0975);
                const certNet = certBasic + certHousing + certTransport - certGosi;

                return (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-xs">
                    <table className="w-full text-start text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                          <th className="px-3 py-2 text-start">{t("hr.basic_salary")}</th>
                          <th className="px-3 py-2 text-start">{t("hr.housing_allowance")}</th>
                          <th className="px-3 py-2 text-start">{t("hr.transport_allowance")}</th>
                          <th className="px-3 py-2 text-start">{t("hr.gosi_deduction")}</th>
                          <th className="px-3 py-2 text-end">{t("hr.net_salary")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="font-mono">
                          <td className="px-3 py-2.5 text-slate-800 font-semibold">{certBasic.toLocaleString()} {t("common.sar")}</td>
                          <td className="px-3 py-2.5 text-slate-700">{certHousing.toLocaleString()} {t("common.sar")}</td>
                          <td className="px-3 py-2.5 text-slate-700">{certTransport.toLocaleString()} {t("common.sar")}</td>
                          <td className="px-3 py-2.5 text-rose-600">-{certGosi.toLocaleString()} {t("common.sar")}</td>
                          <td className="px-3 py-2.5 text-end font-bold text-emerald-700 text-sm">
                            {certNet.toLocaleString()} {t("common.sar")}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                );
              })()}

              {/* Disclaimer */}
              <div className="p-3 bg-amber-50/60 border border-amber-200 rounded-xl text-amber-900 text-[11px] leading-relaxed">
                {t("hr.cert_disclaimer")}
              </div>

              {/* Signatures & Seal Block */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200 text-center">
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("hr.hr_director")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-24 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">تدقيق الموارد البشرية</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("hr.ceo_signature")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-24 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">اعتماد ومصادقة</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    ختم الجمعية المعتمد
                  </span>
                  <div className="w-14 h-14 border border-emerald-300 rounded-full mx-auto flex items-center justify-center text-[9px] text-emerald-700 font-mono bg-emerald-50/50">
                    ختم رسمي
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 6: Official Custody Handover Certificate & Minutes */}
      {showCustodyVoucherModal && selectedCustodyForVoucher && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none text-slate-800">
            {/* Header / Actions Bar (Hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 print:hidden">
              <div className="flex items-center gap-2">
                <Laptop className="w-5 h-5 text-cyan-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  {t("hr.custody_minutes_title")}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shadow-sm"
                >
                  <Printer className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t("hr.print_custody_voucher")}</span>
                </button>
                <button
                  onClick={() => setShowCustodyVoucherModal(false)}
                  className="text-slate-400 hover:text-slate-600 cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Official Minutes Document */}
            <div className="border border-slate-200/90 rounded-2xl p-7 bg-slate-50/20 space-y-6">
              {/* Document Letterhead */}
              <div className="flex items-start justify-between border-b border-slate-200 pb-4 text-start">
                <div>
                  <h4 className="text-xs font-bold text-slate-800">المملكة العربية السعودية</h4>
                  <p className="text-[10px] text-slate-500">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-emerald-800 mt-1">{t("brand.name")}</h2>
                  <span className="inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200">
                    ترخيص رقم: NCNP-LIC-2024-9981
                  </span>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-slate-300 rounded-lg flex items-center justify-center bg-white shadow-xs ms-auto">
                    <QrCode className="w-12 h-12 text-slate-800" />
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 block mt-1">
                    REF-CUSTODY-{selectedCustodyForVoucher.custody_code}
                  </span>
                </div>
              </div>

              {/* Title & Document Info */}
              <div className="text-center space-y-2">
                <h3 className="text-lg font-black text-slate-900 border-b-2 border-slate-900 pb-1 inline-block">
                  {t("hr.custody_minutes_title")}
                </h3>
                <p className="text-xs text-slate-600">
                  وثيقة إثبات تسليم عهدة عينية وتقنية وفق متطلبات الحوكمة والامتثال ولوائح نظام العمل السعودي
                </p>
              </div>

              {/* Employee Meta Grid */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
                <span className="text-[11px] font-bold text-slate-700 block border-b border-slate-200 pb-1">
                  بيانات الموظف المستلم للعهدة
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium block">{t("hr.full_name")}</span>
                    <span className="font-bold text-slate-900 block mt-0.5">
                      {selectedCustodyForVoucher.employee?.full_name || `ID: ${selectedCustodyForVoucher.employee_id}`}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium block">{t("hr.emp_code")}</span>
                    <span className="font-mono font-bold text-slate-800 block mt-0.5">
                      {selectedCustodyForVoucher.employee?.employee_code || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium block">{t("hr.national_id")}</span>
                    <span className="font-mono font-bold text-slate-800 block mt-0.5">
                      {selectedCustodyForVoucher.employee?.national_id || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium block">{t("hr.job_title")}</span>
                    <span className="font-semibold text-slate-800 block mt-0.5">
                      {selectedCustodyForVoucher.employee?.job_title || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium block">{t("hr.department")}</span>
                    <span className="font-medium text-slate-700 block mt-0.5">
                      {selectedCustodyForVoucher.employee?.department || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 font-medium block">رقم الجوال</span>
                    <span className="font-mono text-slate-800 block mt-0.5">
                      {selectedCustodyForVoucher.employee?.phone || "—"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Custody Asset Specification Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white shadow-xs">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold text-[11px]">
                      <th className="px-3 py-2 text-start">{t("hr.custody_code")}</th>
                      <th className="px-3 py-2 text-start">{t("hr.custody_item_name")}</th>
                      <th className="px-3 py-2 text-start">{t("hr.custody_type")}</th>
                      <th className="px-3 py-2 text-start">{t("hr.serial_number")}</th>
                      <th className="px-3 py-2 text-end">{t("hr.estimated_value")}</th>
                      <th className="px-3 py-2 text-center">{t("hr.handed_over_at")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="font-mono">
                      <td className="px-3 py-2.5 font-bold text-cyan-700">{selectedCustodyForVoucher.custody_code}</td>
                      <td className="px-3 py-2.5 font-sans font-bold text-slate-900">{selectedCustodyForVoucher.item_name}</td>
                      <td className="px-3 py-2.5 font-sans text-slate-700">{t(`hr.type_${selectedCustodyForVoucher.custody_type}`)}</td>
                      <td className="px-3 py-2.5 text-slate-600">{selectedCustodyForVoucher.serial_number || "—"}</td>
                      <td className="px-3 py-2.5 text-end font-bold text-slate-900">
                        {Number(selectedCustodyForVoucher.estimated_value).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-3 py-2.5 text-center text-slate-700">
                        {selectedCustodyForVoucher.handed_over_at ? selectedCustodyForVoucher.handed_over_at.split("T")[0] : "—"}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Condition & Notes Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-white p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] text-slate-400 block font-medium">{t("hr.condition_on_handover")}</span>
                  <span className="font-semibold text-slate-800 block mt-0.5">{selectedCustodyForVoucher.condition_on_handover}</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block font-medium">ملاحظات العهدة والتخصيص</span>
                  <span className="text-slate-700 block mt-0.5">{selectedCustodyForVoucher.notes || "لا توجد ملاحظات إضافية"}</span>
                </div>
              </div>

              {/* Legal Undertaking */}
              <div className="p-4 bg-amber-50/70 border border-amber-200 rounded-xl text-amber-950 text-xs leading-relaxed space-y-1">
                <span className="font-bold block text-amber-900">الإقرار والتعهد العدلي والنظامي:</span>
                <p>{t("hr.custody_undertaking")}</p>
              </div>

              {/* Triple Signatures */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-200 text-center">
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("hr.employee_signature")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-28 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">الإقرار والاستلام</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("hr.custodian_signature")}
                  </span>
                  <div className="border-b border-dashed border-slate-300 w-28 mx-auto" />
                  <span className="text-[10px] text-slate-400 block font-mono">مسؤول العهد والمستودع</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-slate-700 block">
                    {t("hr.hr_director_seal")}
                  </span>
                  <div className="w-14 h-14 border border-cyan-400 rounded-full mx-auto flex items-center justify-center text-[9px] text-cyan-800 font-mono bg-cyan-50/50">
                    ختم معتمد
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal 7: Assign Custody */}
      {isAssignCustodyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Laptop className="w-5 h-5 text-cyan-400" />
                {t("hr.assign_custody_btn")}
              </h3>
              <button
                onClick={() => setIsAssignCustodyModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignCustody} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.select_employee")}</label>
                <select
                  required
                  value={custodyForm.employee_id}
                  onChange={(e) => setCustodyForm({ ...custodyForm, employee_id: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                >
                  {(data?.employees || []).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.employee_code}) - {emp.job_title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.custody_code")}</label>
                  <input
                    type="text"
                    required
                    value={custodyForm.custody_code}
                    onChange={(e) => setCustodyForm({ ...custodyForm, custody_code: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.custody_type")}</label>
                  <select
                    value={custodyForm.custody_type}
                    onChange={(e) => setCustodyForm({ ...custodyForm, custody_type: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  >
                    <option value="laptop">{t("hr.type_laptop")}</option>
                    <option value="vehicle">{t("hr.type_vehicle")}</option>
                    <option value="official_seal">{t("hr.type_official_seal")}</option>
                    <option value="mobile_device">{t("hr.type_mobile_device")}</option>
                    <option value="office_key">{t("hr.type_office_key")}</option>
                    <option value="financial_cash">{t("hr.type_financial_cash")}</option>
                    <option value="other">{t("hr.type_other")}</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.custody_item_name")}</label>
                  <input
                    type="text"
                    required
                    value={custodyForm.item_name}
                    onChange={(e) => setCustodyForm({ ...custodyForm, item_name: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.serial_number")}</label>
                  <input
                    type="text"
                    value={custodyForm.serial_number}
                    onChange={(e) => setCustodyForm({ ...custodyForm, serial_number: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.estimated_value")}</label>
                  <input
                    type="number"
                    min="0"
                    step="50"
                    required
                    value={custodyForm.estimated_value}
                    onChange={(e) => setCustodyForm({ ...custodyForm, estimated_value: Number(e.target.value) })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.handed_over_at")}</label>
                  <input
                    type="date"
                    required
                    value={custodyForm.handed_over_at}
                    onChange={(e) => setCustodyForm({ ...custodyForm, handed_over_at: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.condition_on_handover")}</label>
                  <input
                    type="text"
                    required
                    value={custodyForm.condition_on_handover}
                    onChange={(e) => setCustodyForm({ ...custodyForm, condition_on_handover: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">ملاحظات إضافية</label>
                <textarea
                  rows={2}
                  value={custodyForm.notes}
                  onChange={(e) => setCustodyForm({ ...custodyForm, notes: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsAssignCustodyModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingCustody}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-cyan-600 hover:bg-cyan-500 text-white shadow-lg shadow-cyan-600/25 transition disabled:opacity-50"
                >
                  {submittingCustody ? t("common.saving") : t("hr.assign_custody_btn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 8: Return Custody */}
      {showReturnCustodyModal && selectedCustodyForReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <ArrowRightLeft className="w-5 h-5 text-amber-400" />
                {t("hr.return_custody_btn")}
              </h3>
              <button
                onClick={() => setShowReturnCustodyModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleReturnCustody} className="space-y-4 mt-4">
              <div className="p-3 bg-slate-800/50 rounded-xl border border-slate-700/60 text-xs">
                <span className="text-slate-400 block">{selectedCustodyForReturn.custody_code}</span>
                <span className="font-bold text-white block mt-0.5">{selectedCustodyForReturn.item_name}</span>
                <span className="text-slate-400 block mt-1">الموظف: {selectedCustodyForReturn.employee?.full_name}</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.custody_status")}</label>
                <select
                  value={returnForm.status}
                  onChange={(e) => setReturnForm({ ...returnForm, status: e.target.value as any })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                >
                  <option value="returned">{t("hr.custody_returned")}</option>
                  <option value="damaged">{t("hr.custody_damaged")}</option>
                  <option value="lost">{t("hr.custody_lost")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.returned_at")}</label>
                <input
                  type="date"
                  required
                  value={returnForm.returned_at}
                  onChange={(e) => setReturnForm({ ...returnForm, returned_at: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.condition_on_return")}</label>
                <input
                  type="text"
                  required
                  value={returnForm.condition_on_return}
                  onChange={(e) => setReturnForm({ ...returnForm, condition_on_return: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">ملاحظات الاسترجاع</label>
                <textarea
                  rows={2}
                  value={returnForm.notes}
                  onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowReturnCustodyModal(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingReturn}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-amber-600 hover:bg-amber-500 text-white shadow-lg shadow-amber-600/25 transition disabled:opacity-50"
                >
                  {submittingReturn ? t("common.saving") : t("hr.return_custody_btn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 9: Submit Leave Request */}
      {isLeaveModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <CalendarCheck className="w-5 h-5 text-rose-400" />
                {t("hr.submit_leave_btn")}
              </h3>
              <button
                onClick={() => setIsLeaveModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateLeave} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.select_employee")}</label>
                <select
                  required
                  value={leaveForm.employee_id}
                  onChange={(e) => setLeaveForm({ ...leaveForm, employee_id: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
                >
                  {(data?.employees || []).map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.full_name} ({emp.employee_code}) - {emp.department}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.leave_type")}</label>
                <select
                  value={leaveForm.leave_type}
                  onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
                >
                  <option value="annual">{t("hr.leave_annual")}</option>
                  <option value="emergency">{t("hr.leave_emergency")}</option>
                  <option value="sick">{t("hr.leave_sick")}</option>
                  <option value="unpaid">{t("hr.leave_unpaid")}</option>
                  <option value="permission">{t("hr.leave_permission")}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.start_date")}</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.start_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.end_date")}</label>
                  <input
                    type="date"
                    required
                    value={leaveForm.end_date}
                    onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white focus:outline-none focus:border-rose-500 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.days_count")}</label>
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  required
                  value={leaveForm.days_count}
                  onChange={(e) => setLeaveForm({ ...leaveForm, days_count: Number(e.target.value) })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-rose-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("hr.leave_reason")}</label>
                <textarea
                  rows={3}
                  required
                  value={leaveForm.reason}
                  onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
                  placeholder="بيان سبب طلب الإجازة أو الاستئذان..."
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsLeaveModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingLeave}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-lg shadow-rose-600/25 transition disabled:opacity-50"
                >
                  {submittingLeave ? t("common.saving") : t("hr.submit_leave_btn")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
