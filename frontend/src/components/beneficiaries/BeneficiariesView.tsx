"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
import { 
  Users, 
  RefreshCw, 
  UserPlus, 
  HeartHandshake, 
  Search, 
  FileText, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle,
  X,
  Download,
  Copy,
  Check,
  Pencil
} from "lucide-react";

interface BeneficiaryItem {
  id: number;
  file_number: string;
  full_name: string;
  national_id: string;
  phone: string;
  marital_status: string;
  family_members_count: number;
  monthly_income: number;
  monthly_expenses: number;
  poverty_line_gap: number;
  social_status_category: string;
  status: string;
  dependents?: Array<any>;
}

interface AidRequestItem {
  id: number;
  request_number: string;
  aid_type: string;
  requested_amount: number;
  recommended_amount: number;
  research_report: string | null;
  status: string;
  beneficiary?: {
    id: number;
    full_name: string;
    file_number: string;
    family_members_count: number;
    poverty_line_gap: number;
  };
  researcher?: {
    id: number;
    name: string;
  };
  decisions?: Array<{
    id: number;
    decision_type: string;
    approved_amount: number;
    notes: string;
    decision_date: string;
  }>;
}

export function BeneficiariesView() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"directory" | "aid_board">("directory");
  const [beneficiaries, setBeneficiaries] = useState<BeneficiaryItem[]>([]);
  const [aidRequests, setAidRequests] = useState<AidRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [submittingBeneficiary, setSubmittingBeneficiary] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    national_id: "",
    phone: "",
    marital_status: "married",
    family_members_count: 4,
    monthly_income: 3000,
    monthly_expenses: 5500,
    social_status_category: "impoverished",
  });

  // Decision Modal State
  const [selectedAidRequest, setSelectedAidRequest] = useState<AidRequestItem | null>(null);
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [decisionForm, setDecisionForm] = useState({
    decision_type: "full_approval",
    approved_amount: 0,
    notes: "",
    decision_date: new Date().toISOString().split("T")[0],
  });

  // SARIE Payouts State
  const [sarieModalData, setSarieModalData] = useState<any | null>(null);
  const [exportingSarie, setExportingSarie] = useState(false);
  const [copiedSarie, setCopiedSarie] = useState(false);

  // Edit Beneficiary Modal State
  const [editingBeneficiary, setEditingBeneficiary] = useState<BeneficiaryItem | null>(null);
  const [submittingEditBeneficiary, setSubmittingEditBeneficiary] = useState(false);
  const [editFormData, setEditFormData] = useState({
    full_name: "",
    national_id: "",
    phone: "",
    marital_status: "married",
    family_members_count: 4,
    monthly_income: 3000,
    monthly_expenses: 5500,
    social_status_category: "impoverished",
    status: "active",
  });

  const handleOpenEditModal = (b: BeneficiaryItem) => {
    setEditingBeneficiary(b);
    setEditFormData({
      full_name: b.full_name,
      national_id: b.national_id,
      phone: b.phone,
      marital_status: b.marital_status || "married",
      family_members_count: b.family_members_count || 1,
      monthly_income: Number(b.monthly_income) || 0,
      monthly_expenses: Number(b.monthly_expenses) || 0,
      social_status_category: b.social_status_category || "impoverished",
      status: b.status || "active",
    });
  };

  const handleUpdateBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBeneficiary) return;
    setSubmittingEditBeneficiary(true);
    try {
      const res = await apiRequest(`/tenant/beneficiaries/${editingBeneficiary.id}`, {
        method: "PUT",
        body: JSON.stringify(editFormData),
      });
      if (res.success) {
        setEditingBeneficiary(null);
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to update beneficiary", e);
    } finally {
      setSubmittingEditBeneficiary(false);
    }
  };


  const handleExportSarie = async () => {
    try {
      setExportingSarie(true);
      const res = await apiRequest("/tenant/aid-requests/export-sarie-payouts");
      if (res.success && res.data) {
        setSarieModalData(res.data);
      }
    } catch (e) {
      console.error("Failed to export SARIE file", e);
    } finally {
      setExportingSarie(false);
    }
  };

  const handleDownloadSarieFile = () => {
    if (!sarieModalData) return;
    const element = document.createElement("a");
    const file = new Blob([sarieModalData.sarie_file_content], { type: "text/plain;charset=utf-8" });
    element.href = URL.createObjectURL(file);
    element.download = sarieModalData.filename || "SARIE_PAYOUTS.txt";
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleCopySarie = () => {
    if (!sarieModalData) return;
    navigator.clipboard.writeText(sarieModalData.sarie_file_content);
    setCopiedSarie(true);
    setTimeout(() => setCopiedSarie(false), 2000);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [benRes, reqRes] = await Promise.all([
        apiRequest("/tenant/beneficiaries"),
        apiRequest("/tenant/aid-requests"),
      ]);
      if (benRes.success) setBeneficiaries(benRes.data);
      if (reqRes.success) setAidRequests(reqRes.data);
    } catch (e) {
      console.error("Failed to load beneficiaries data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateBeneficiary = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingBeneficiary(true);
    try {
      const res = await apiRequest("/tenant/beneficiaries", {
        method: "POST",
        body: JSON.stringify(formData),
      });
      if (res.success) {
        setIsAddModalOpen(false);
        setFormData({
          full_name: "",
          national_id: "",
          phone: "",
          marital_status: "married",
          family_members_count: 4,
          monthly_income: 3000,
          monthly_expenses: 5500,
          social_status_category: "impoverished",
        });
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to create beneficiary", e);
    } finally {
      setSubmittingBeneficiary(false);
    }
  };

  const handleOpenDecisionModal = (req: AidRequestItem) => {
    setSelectedAidRequest(req);
    setDecisionForm({
      decision_type: "full_approval",
      approved_amount: req.requested_amount,
      notes: "",
      decision_date: new Date().toISOString().split("T")[0],
    });
  };

  const handleSubmitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAidRequest) return;
    setSubmittingDecision(true);
    try {
      const res = await apiRequest(`/tenant/aid-requests/${selectedAidRequest.id}/decision`, {
        method: "POST",
        body: JSON.stringify(decisionForm),
      });
      if (res.success) {
        setSelectedAidRequest(null);
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to record decision", e);
    } finally {
      setSubmittingDecision(false);
    }
  };

  const filteredBeneficiaries = beneficiaries.filter((b) => {
    const matchesSearch =
      b.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.national_id.includes(searchQuery) ||
      b.file_number.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory =
      categoryFilter === "all" || b.social_status_category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200/70">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900">
            {t("beneficiaries.title")}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">{t("beneficiaries.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={fetchData}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 shadow-2xs transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${loading ? "animate-spin" : ""}`} />
            <span>{t("common.refresh")}</span>
          </button>
          <button
            onClick={() => setIsAddModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>{t("beneficiaries.add_beneficiary")}</span>
          </button>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex items-center gap-1.5 p-1 bg-zinc-100/80 rounded-xl w-fit border border-zinc-200/60">
        <button
          onClick={() => setActiveTab("directory")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "directory"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <Users className="w-3.5 h-3.5 text-emerald-600" />
          <span>{t("beneficiaries.tab_directory")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-zinc-100 text-zinc-600 font-mono">
            {beneficiaries.length}
          </span>
        </button>
        <button
          onClick={() => setActiveTab("aid_board")}
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
            activeTab === "aid_board"
              ? "bg-white text-zinc-900 shadow-2xs"
              : "text-zinc-500 hover:text-zinc-800"
          }`}
        >
          <HeartHandshake className="w-3.5 h-3.5 text-cyan-600" />
          <span>{t("beneficiaries.tab_aid_board")}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-cyan-50 text-cyan-700 font-mono">
            {aidRequests.length}
          </span>
        </button>
      </div>

      {/* TAB 1: Beneficiaries Directory */}
      {activeTab === "directory" && (
        <div className="surface-card bg-white overflow-hidden space-y-4 p-5">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute inset-y-0 start-3 my-auto text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("common.search")}
                className="w-full ps-9 pe-3 py-1.5 bg-zinc-50/70 border border-zinc-200 rounded-lg text-xs text-zinc-800 placeholder-zinc-400 focus:outline-hidden focus:border-zinc-400"
              />
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="w-full sm:w-auto px-3 py-1.5 bg-zinc-50/70 border border-zinc-200 rounded-lg text-xs text-zinc-700 focus:outline-hidden"
              >
                <option value="all">{t("common.all")}</option>
                <option value="impoverished">{t("beneficiaries.cat_impoverished")}</option>
                <option value="orphans">{t("beneficiaries.cat_orphans")}</option>
                <option value="widows">{t("beneficiaries.cat_widows")}</option>
                <option value="special_needs">{t("beneficiaries.cat_special_needs")}</option>
                <option value="chronic_illness">{t("beneficiaries.cat_chronic_illness")}</option>
              </select>

              <button
                onClick={() => {
                  const headers = ["رقم الملف", "الاسم الكامل", "الهوية الوطنية", "رقم الجوال", "التصنيف", "أفراد الأسرة", "فجوة الفقر (ر.س)", "الحالة"];
                  const rows = filteredBeneficiaries.map((b) => [
                    b.file_number,
                    b.full_name,
                    b.national_id,
                    b.phone,
                    b.social_status_category,
                    b.family_members_count,
                    b.poverty_line_gap,
                    b.status,
                  ]);
                  exportToCsv("دليل_المستفيدين_يمنان", headers, rows);
                }}
                className="px-2.5 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-semibold text-zinc-700 hover:bg-zinc-50 flex items-center gap-1.5 shrink-0 transition-colors shadow-2xs"
                title="تصدير إلى Excel"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span className="hidden sm:inline">تصدير Excel</span>
              </button>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto border border-zinc-100 rounded-xl">
            <table className="w-full text-start text-xs border-collapse">
              <thead>
                <tr className="bg-zinc-50/80 text-[11px] font-semibold text-zinc-500 border-b border-zinc-200">
                  <th className="px-4 py-2.5 text-start">{t("beneficiaries.file_no")}</th>
                  <th className="px-4 py-2.5 text-start">{t("beneficiaries.name")}</th>
                  <th className="px-4 py-2.5 text-start">{t("beneficiaries.national_id")}</th>
                  <th className="px-4 py-2.5 text-start">{t("beneficiaries.phone")}</th>
                  <th className="px-4 py-2.5 text-start">{t("beneficiaries.category")}</th>
                  <th className="px-4 py-2.5 text-center">{t("beneficiaries.family_count")}</th>
                  <th className="px-4 py-2.5 text-end">{t("beneficiaries.poverty_gap")}</th>
                  <th className="px-4 py-2.5 text-center">{t("common.status")}</th>
                  <th className="px-4 py-2.5 text-center">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-zinc-400">
                      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                      {t("common.loading")}
                    </td>
                  </tr>
                ) : filteredBeneficiaries.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-zinc-400">
                      {t("common.empty_state")}
                    </td>
                  </tr>
                ) : (
                  filteredBeneficiaries.map((b) => (
                    <tr key={b.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-zinc-800">{b.file_number}</td>
                      <td className="px-4 py-3 font-bold text-zinc-900">{b.full_name}</td>
                      <td className="px-4 py-3 font-mono text-zinc-600">{b.national_id}</td>
                      <td className="px-4 py-3 font-mono text-zinc-600" dir="ltr">{b.phone}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                          {t(`beneficiaries.cat_${b.social_status_category}`) || b.social_status_category}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-zinc-700">{b.family_members_count}</td>
                      <td className="px-4 py-3 text-end font-mono font-bold text-rose-600">
                        {Number(b.poverty_line_gap).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-zinc-100 text-zinc-700 uppercase">
                          {b.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(b)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-zinc-100 hover:bg-emerald-50 text-zinc-600 hover:text-emerald-700 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{t("common.edit")}</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Aid Approval Committee Board */}
      {activeTab === "aid_board" && (
        <div className="surface-card bg-white p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-zinc-100 gap-3">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">{t("beneficiaries.tab_aid_board")}</h2>
              <p className="text-xs text-zinc-500 mt-0.5">{t("beneficiaries.research_report")}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-mono text-zinc-400">
                {aidRequests.length} {t("beneficiaries.request_no")}
              </span>
              <button
                onClick={handleExportSarie}
                disabled={exportingSarie}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition-all cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{exportingSarie ? t("common.loading") : t("sarie.export_sarie")}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {aidRequests.map((req) => {
              const isApproved = req.status === "approved";
              const isRejected = req.status === "rejected";
              const isPending = req.status === "committee_review" || req.status === "under_study" || req.status === "submitted";

              return (
                <div
                  key={req.id}
                  className="p-4 rounded-xl border border-zinc-200/80 bg-zinc-50/40 hover:bg-white hover:border-zinc-300 transition-all space-y-3 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-zinc-800">
                          {req.request_number}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-cyan-50 text-cyan-800 border border-cyan-200/70">
                          {t(`beneficiaries.aid_${req.aid_type}`) || req.aid_type}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-zinc-900 mt-1">
                        {req.beneficiary?.full_name}
                      </h3>
                      <p className="text-[11px] font-mono text-zinc-400">
                        {t("beneficiaries.file_no")}: {req.beneficiary?.file_number}
                      </p>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                        isApproved
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : isRejected
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {t(`beneficiaries.status_${req.status}`) || req.status}
                    </span>
                  </div>

                  {/* Financials Breakdown */}
                  <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-white border border-zinc-200/60 text-xs">
                    <div>
                      <span className="text-[10px] text-zinc-400 block">{t("beneficiaries.requested_amount")}</span>
                      <span className="font-mono font-bold text-zinc-800">
                        {Number(req.requested_amount).toLocaleString()} {t("common.sar")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-zinc-400 block">{t("beneficiaries.recommended_amount")}</span>
                      <span className="font-mono font-bold text-emerald-600">
                        {Number(req.recommended_amount).toLocaleString()} {t("common.sar")}
                      </span>
                    </div>
                  </div>

                  {/* Field Study Note */}
                  {req.research_report && (
                    <p className="text-[11px] text-zinc-600 bg-zinc-100/60 p-2 rounded-lg leading-relaxed border border-zinc-200/50">
                      <span className="font-semibold text-zinc-700 block mb-0.5">
                        {t("beneficiaries.research_report")}:
                      </span>
                      {req.research_report}
                    </p>
                  )}

                  {/* Latest Committee Decision if any */}
                  {req.decisions && req.decisions.length > 0 && (
                    <div className="text-[11px] text-zinc-500 bg-emerald-50/40 p-2 rounded-lg border border-emerald-100">
                      <span className="font-semibold text-emerald-800 block">
                        {t("beneficiaries.decision_notes")}:
                      </span>
                      {req.decisions[0].notes || t("beneficiaries.decision_success")}
                    </div>
                  )}

                  {/* Decision Trigger Button */}
                  <div className="pt-1 flex justify-end">
                    <button
                      onClick={() => handleOpenDecisionModal(req)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t("beneficiaries.committee_action")}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL 1: Register New Beneficiary */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A365D]/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">
                {t("beneficiaries.add_beneficiary_title")}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateBeneficiary} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.name")}
                </label>
                <input
                  type="text"
                  required
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.national_id")}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.national_id}
                    onChange={(e) => setFormData({ ...formData, national_id: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.phone")}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.marital_status")}
                  </label>
                  <select
                    value={formData.marital_status}
                    onChange={(e) => setFormData({ ...formData, marital_status: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="married">{t("beneficiaries.marital_married")}</option>
                    <option value="single">{t("beneficiaries.marital_single")}</option>
                    <option value="widowed">{t("beneficiaries.marital_widowed")}</option>
                    <option value="divorced">{t("beneficiaries.marital_divorced")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.family_count")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={formData.family_members_count}
                    onChange={(e) =>
                      setFormData({ ...formData, family_members_count: parseInt(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.monthly_income")} ({t("common.sar")})
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formData.monthly_income}
                    onChange={(e) =>
                      setFormData({ ...formData, monthly_income: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.monthly_expenses")} ({t("common.sar")})
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={formData.monthly_expenses}
                    onChange={(e) =>
                      setFormData({ ...formData, monthly_expenses: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.category")}
                </label>
                <select
                  value={formData.social_status_category}
                  onChange={(e) => setFormData({ ...formData, social_status_category: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                >
                  <option value="impoverished">{t("beneficiaries.cat_impoverished")}</option>
                  <option value="orphans">{t("beneficiaries.cat_orphans")}</option>
                  <option value="widows">{t("beneficiaries.cat_widows")}</option>
                  <option value="special_needs">{t("beneficiaries.cat_special_needs")}</option>
                  <option value="chronic_illness">{t("beneficiaries.cat_chronic_illness")}</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingBeneficiary}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingBeneficiary ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 1.5: Edit Beneficiary */}
      {editingBeneficiary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A365D]/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("beneficiaries.edit_beneficiary_title") || "تعديل بيانات المستفيد"}
                </h3>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {editingBeneficiary.file_number}
                </p>
              </div>
              <button
                onClick={() => setEditingBeneficiary(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateBeneficiary} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.name")}
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.full_name}
                  onChange={(e) => setEditFormData({ ...editFormData, full_name: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.national_id")}
                  </label>
                  <input
                    type="text"
                    required
                    value={editFormData.national_id}
                    onChange={(e) => setEditFormData({ ...editFormData, national_id: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.phone")}
                  </label>
                  <input
                    type="text"
                    required
                    value={editFormData.phone}
                    onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.marital_status")}
                  </label>
                  <select
                    value={editFormData.marital_status}
                    onChange={(e) => setEditFormData({ ...editFormData, marital_status: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="married">{t("beneficiaries.marital_married")}</option>
                    <option value="single">{t("beneficiaries.marital_single")}</option>
                    <option value="widowed">{t("beneficiaries.marital_widowed")}</option>
                    <option value="divorced">{t("beneficiaries.marital_divorced")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.family_count")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editFormData.family_members_count}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, family_members_count: parseInt(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("common.status")}
                  </label>
                  <select
                    value={editFormData.status}
                    onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="active">Active (نشط)</option>
                    <option value="suspended">Suspended (موقوف)</option>
                    <option value="archived">Archived (مؤرشف)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.monthly_income")} ({t("common.sar")})
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editFormData.monthly_income}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, monthly_income: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("beneficiaries.monthly_expenses")} ({t("common.sar")})
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editFormData.monthly_expenses}
                    onChange={(e) =>
                      setEditFormData({ ...editFormData, monthly_expenses: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.category")}
                </label>
                <select
                  value={editFormData.social_status_category}
                  onChange={(e) => setEditFormData({ ...editFormData, social_status_category: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                >
                  <option value="impoverished">{t("beneficiaries.cat_impoverished")}</option>
                  <option value="orphans">{t("beneficiaries.cat_orphans")}</option>
                  <option value="widows">{t("beneficiaries.cat_widows")}</option>
                  <option value="special_needs">{t("beneficiaries.cat_special_needs")}</option>
                  <option value="chronic_illness">{t("beneficiaries.cat_chronic_illness")}</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setEditingBeneficiary(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditBeneficiary}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingEditBeneficiary ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Aid Committee Decision Session */}
      {selectedAidRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A365D]/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-lg w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("beneficiaries.decision_modal_title")}
                </h3>
                <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                  {selectedAidRequest.request_number} — {selectedAidRequest.beneficiary?.full_name}
                </p>
              </div>
              <button
                onClick={() => setSelectedAidRequest(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitDecision} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.decision_type")}
                </label>
                <select
                  value={decisionForm.decision_type}
                  onChange={(e) => {
                    const dType = e.target.value;
                    let amount = selectedAidRequest.requested_amount;
                    if (dType === "rejection") amount = 0;
                    else if (dType === "partial_approval") amount = Math.round(amount * 0.75);
                    setDecisionForm({ ...decisionForm, decision_type: dType, approved_amount: amount });
                  }}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                >
                  <option value="full_approval">{t("beneficiaries.dec_full_approval")}</option>
                  <option value="partial_approval">{t("beneficiaries.dec_partial_approval")}</option>
                  <option value="rejection">{t("beneficiaries.dec_rejection")}</option>
                  <option value="deferred">{t("beneficiaries.dec_deferred")}</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.approved_amount")} ({t("common.sar")})
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  disabled={decisionForm.decision_type === "rejection"}
                  value={decisionForm.approved_amount}
                  onChange={(e) =>
                    setDecisionForm({
                      ...decisionForm,
                      approved_amount: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono font-bold text-zinc-800 focus:bg-white focus:outline-hidden disabled:bg-zinc-100 disabled:text-zinc-400"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.decision_date")}
                </label>
                <input
                  type="date"
                  required
                  value={decisionForm.decision_date}
                  onChange={(e) =>
                    setDecisionForm({ ...decisionForm, decision_date: e.target.value })
                  }
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("beneficiaries.decision_notes")}
                </label>
                <textarea
                  rows={3}
                  value={decisionForm.notes}
                  onChange={(e) => setDecisionForm({ ...decisionForm, notes: e.target.value })}
                  placeholder={t("beneficiaries.decision_notes")}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setSelectedAidRequest(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingDecision}
                  className="px-4 py-1.5 rounded-lg bg-[#1A365D] hover:bg-[#122645] text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingDecision ? t("common.loading") : t("common.confirm")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: SARIE Banking Batch Payouts Modal */}
      {sarieModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/40 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-100 bg-zinc-50/60">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <Download className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">{t("sarie.modal_title")}</h3>
                  <p className="text-[11px] text-zinc-500">{t("sarie.modal_desc")}</p>
                </div>
              </div>
              <button
                onClick={() => setSarieModalData(null)}
                className="text-zinc-400 hover:text-zinc-700 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
              {/* Batch Summary Cards */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/70">
                  <span className="text-[10px] text-zinc-400 block mb-0.5">{t("sarie.batch_ref")}</span>
                  <span className="font-mono font-bold text-zinc-900">{sarieModalData.batch_reference}</span>
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200/70">
                  <span className="text-[10px] text-zinc-400 block mb-0.5">{t("sarie.total_beneficiaries")}</span>
                  <span className="font-mono font-bold text-zinc-900">{sarieModalData.summary.total_beneficiaries}</span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/60">
                  <span className="text-[10px] text-emerald-700 block mb-0.5">{t("sarie.total_disbursement")}</span>
                  <span className="font-mono font-bold text-emerald-950">
                    {Number(sarieModalData.summary.total_amount).toLocaleString()} {t("common.sar")}
                  </span>
                </div>
              </div>

              {/* Beneficiaries List */}
              <div className="border border-zinc-200/80 rounded-xl overflow-hidden">
                <div className="bg-zinc-50 px-4 py-2 border-b border-zinc-200 text-zinc-600 font-semibold text-[11px]">
                  {t("beneficiaries.directory_title")}
                </div>
                <div className="max-h-48 overflow-y-auto">
                  <table className="w-full text-start text-[11px]">
                    <thead className="bg-zinc-50/50 text-zinc-500 border-b border-zinc-100">
                      <tr>
                        <th className="py-2 px-3 text-start">#</th>
                        <th className="py-2 px-3 text-start">{t("beneficiaries.full_name")}</th>
                        <th className="py-2 px-3 text-start">{t("sarie.bank_name")}</th>
                        <th className="py-2 px-3 text-start">{t("sarie.iban")}</th>
                        <th className="py-2 px-3 text-end">{t("common.amount")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {sarieModalData.records.map((rec: any) => (
                        <tr key={rec.sequence} className="hover:bg-zinc-50/60">
                          <td className="py-2 px-3 font-mono text-zinc-400">{rec.sequence}</td>
                          <td className="py-2 px-3 font-medium text-zinc-800">{rec.beneficiary_name}</td>
                          <td className="py-2 px-3 text-zinc-600">{rec.bank_name}</td>
                          <td className="py-2 px-3 font-mono text-zinc-500">{rec.iban}</td>
                          <td className="py-2 px-3 font-mono font-bold text-emerald-600 text-end">
                            {Number(rec.amount).toLocaleString()} {t("common.sar")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Raw File Preview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="font-semibold">{t("sarie.modal_title")} (.txt)</span>
                  <button
                    type="button"
                    onClick={handleCopySarie}
                    className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-700 cursor-pointer"
                  >
                    {copiedSarie ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{t("sarie.copy_content")}</span>
                  </button>
                </div>
                <div className="p-3 rounded-lg bg-[#1A365D] text-zinc-200 font-mono text-[10px] overflow-x-auto whitespace-pre leading-relaxed border border-zinc-800">
                  {sarieModalData.sarie_file_content}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-6 py-3 border-t border-zinc-100 bg-zinc-50/50">
              <span className="text-[11px] font-mono text-zinc-400">
                {sarieModalData.filename}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSarieModalData(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-semibold text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSarieFile}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t("sarie.download_btn")}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
