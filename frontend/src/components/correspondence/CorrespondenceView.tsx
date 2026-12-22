"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { 
  Mail, 
  Inbox, 
  Send, 
  ShieldAlert, 
  Clock, 
  RefreshCw, 
  Plus, 
  Search, 
  X, 
  FileText, 
  Building2, 
  Lock, 
  CheckCircle2, 
  Calendar,
  AlertCircle,
  Printer,
  Share2,
  QrCode,
  ShieldCheck,
  User,
  ArrowRight,
  ExternalLink
} from "lucide-react";

interface CorrespondenceItem {
  id: number;
  reference_number: string;
  tracking_number?: string;
  direction: "inward" | "outward" | "internal";
  category: string;
  subject: string;
  external_party: string;
  confidentiality_level: "normal" | "secret" | "top_secret";
  urgency_level: "normal" | "urgent" | "immediate";
  correspondence_date: string;
  due_date: string | null;
  summary: string | null;
  action_required: string | null;
  assigned_department: string | null;
  assigned_to: string | null;
  letter_content: string | null;
  signatory_title: string | null;
  signatory_name: string | null;
  attachment_url: string | null;
  status: "draft" | "sent" | "received" | "under_review" | "referred" | "replied" | "archived" | "completed";
}

interface CorrespondenceResponse {
  records: CorrespondenceItem[];
  metrics: {
    total_correspondence: number;
    inward_count: number;
    outward_count: number;
    urgent_count: number;
    pending_action_count: number;
  };
}

export function CorrespondenceView() {
  const { t } = useLanguage();
  const [data, setData] = useState<CorrespondenceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [directionFilter, setDirectionFilter] = useState<"all" | "inward" | "outward" | "internal">("all");

  // Print Official Letter Modal
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [selectedForPrint, setSelectedForPrint] = useState<CorrespondenceItem | null>(null);

  // Referral Modal
  const [isReferModalOpen, setIsReferModalOpen] = useState(false);
  const [selectedForReferral, setSelectedForReferral] = useState<CorrespondenceItem | null>(null);
  const [referSubmitting, setReferSubmitting] = useState(false);
  const [referForm, setReferForm] = useState({
    assigned_department: "dept_financial_affairs",
    assigned_to: "",
    action_required: "",
    due_date: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    notes: "",
  });

  // New Record Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    reference_number: `CORR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
    direction: "inward",
    category: "official_letter",
    subject: "",
    external_party: "",
    confidentiality_level: "normal",
    urgency_level: "urgent",
    correspondence_date: new Date().toISOString().split("T")[0],
    due_date: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
    action_required: "",
    assigned_department: "dept_financial_affairs",
    assigned_to: "",
    summary: "",
    letter_content: "",
    signatory_title: "ceo_signature",
    signatory_name: "",
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/tenant/correspondence");
      if (res && res.data) {
        setData(res.data);
      }
    } catch (err) {
      console.error("Failed to load correspondence:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await apiRequest("/tenant/correspondence", {
        method: "POST",
        body: JSON.stringify(form),
      });
      setIsModalOpen(false);
      setForm({
        reference_number: `CORR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        direction: "inward",
        category: "official_letter",
        subject: "",
        external_party: "",
        confidentiality_level: "normal",
        urgency_level: "urgent",
        correspondence_date: new Date().toISOString().split("T")[0],
        due_date: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
        action_required: "",
        assigned_department: "dept_financial_affairs",
        assigned_to: "",
        summary: "",
        letter_content: "",
        signatory_title: "ceo_signature",
        signatory_name: "",
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to record correspondence:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForReferral) return;
    try {
      setReferSubmitting(true);
      const deptTranslated = t(`correspondence.${referForm.assigned_department}`) || referForm.assigned_department;
      await apiRequest(`/tenant/correspondence/${selectedForReferral.id}/refer`, {
        method: "POST",
        body: JSON.stringify({
          assigned_department: deptTranslated,
          assigned_to: referForm.assigned_to,
          action_required: referForm.action_required,
          due_date: referForm.due_date,
          notes: referForm.notes,
        }),
      });
      setIsReferModalOpen(false);
      setSelectedForReferral(null);
      await fetchData();
    } catch (err) {
      console.error("Failed to refer transaction:", err);
    } finally {
      setReferSubmitting(false);
    }
  };

  const handleUpdateStatus = async (id: number, newStatus: string) => {
    try {
      await apiRequest(`/tenant/correspondence/${id}/status`, {
        method: "POST",
        body: JSON.stringify({ status: newStatus }),
      });
      await fetchData();
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const openPrintModal = (rec: CorrespondenceItem) => {
    setSelectedForPrint(rec);
    setIsPrintModalOpen(true);
  };

  const openReferModal = (rec: CorrespondenceItem) => {
    setSelectedForReferral(rec);
    setReferForm({
      assigned_department: "dept_financial_affairs",
      assigned_to: rec.assigned_to || "",
      action_required: rec.action_required || "",
      due_date: rec.due_date || new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
      notes: "",
    });
    setIsReferModalOpen(true);
  };

  const filteredRecords = (data?.records || []).filter((rec) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      rec.subject.toLowerCase().includes(q) ||
      (rec.reference_number || "").toLowerCase().includes(q) ||
      (rec.external_party || "").toLowerCase().includes(q) ||
      (rec.assigned_department || "").toLowerCase().includes(q);
    const matchesDir = directionFilter === "all" || rec.direction === directionFilter;
    return matchesSearch && matchesDir;
  });

  const getDirectionBadge = (dir: string) => {
    switch (dir) {
      case "inward":
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center gap-1 w-fit">
            <Inbox className="w-3 h-3" />
            {t("correspondence.dir_inward")}
          </span>
        );
      case "outward":
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1 w-fit">
            <Send className="w-3 h-3" />
            {t("correspondence.dir_outward")}
          </span>
        );
      default:
        return (
          <span className="px-2.5 py-1 text-xs font-semibold rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 flex items-center gap-1 w-fit">
            <FileText className="w-3 h-3" />
            {t("correspondence.dir_internal")}
          </span>
        );
    }
  };

  const getConfidentialityBadge = (level: string) => {
    switch (level) {
      case "top_secret":
        return (
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-rose-500/15 text-rose-400 border border-rose-500/30 flex items-center gap-1 w-fit">
            <Lock className="w-3 h-3" />
            {t("correspondence.conf_top_secret")}
          </span>
        );
      case "secret":
        return (
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/15 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-fit">
            <Lock className="w-3 h-3" />
            {t("correspondence.conf_secret")}
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 text-xs text-slate-400 bg-slate-800/80 border border-slate-700 rounded w-fit">
            {t("correspondence.conf_normal")}
          </span>
        );
    }
  };

  const getUrgencyBadge = (urg: string) => {
    switch (urg) {
      case "immediate":
        return (
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-red-500/20 text-red-400 border border-red-500/30 flex items-center gap-1 w-fit">
            <AlertCircle className="w-3 h-3" />
            {t("correspondence.urg_immediate")}
          </span>
        );
      case "urgent":
        return (
          <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-fit">
            <Clock className="w-3 h-3" />
            {t("correspondence.urg_urgent")}
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 text-xs text-slate-400 bg-slate-800/80 border border-slate-700 rounded w-fit">
            {t("correspondence.urg_normal")}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/60 p-6 rounded-2xl border border-slate-800 backdrop-blur-xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <Mail className="w-7 h-7 text-blue-400" />
            {t("correspondence.title")}
          </h1>
          <p className="text-sm text-slate-400 mt-1">{t("correspondence.subtitle")}</p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-600/25 transition"
          >
            <Plus className="w-4 h-4" />
            {t("correspondence.add_record")}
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-slate-700/20 border border-slate-700/40 flex items-center justify-center text-slate-300">
            <FileText className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("correspondence.metric_total")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.total_correspondence ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400">
            <Inbox className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("correspondence.metric_inward")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.inward_count ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <Send className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("correspondence.metric_outward")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.outward_count ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("correspondence.metric_urgent")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.urgent_count ?? 0}</div>
          </div>
        </div>

        <div className="bg-slate-900/40 p-5 rounded-2xl border border-slate-800 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
            <Clock className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-medium text-slate-400">{t("correspondence.metric_pending")}</div>
            <div className="text-2xl font-bold text-white mt-0.5">{data?.metrics.pending_action_count ?? 0}</div>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-900/40 p-3 rounded-2xl border border-slate-800">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute start-3 top-3" />
          <input
            type="text"
            placeholder={t("common.search")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-900/80 border border-slate-700 rounded-xl ps-9 pe-4 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-1.5 bg-slate-900/80 p-1 rounded-xl border border-slate-800">
          {(["all", "inward", "outward", "internal"] as const).map((dir) => (
            <button
              key={dir}
              onClick={() => setDirectionFilter(dir)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                directionFilter === dir
                  ? "bg-blue-600 text-white"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {dir === "all" ? t("common.all") : t(`correspondence.dir_${dir}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Correspondence Table */}
      <div className="bg-slate-900/40 rounded-2xl border border-slate-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-start text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 font-medium">
                <th className="py-3.5 px-4 text-start">{t("correspondence.ref_number")}</th>
                <th className="py-3.5 px-4 text-start">{t("correspondence.direction")}</th>
                <th className="py-3.5 px-4 text-start">{t("correspondence.subject")}</th>
                <th className="py-3.5 px-4 text-start">{t("correspondence.external_party")}</th>
                <th className="py-3.5 px-4 text-start">{t("correspondence.confidentiality")}</th>
                <th className="py-3.5 px-4 text-start">{t("correspondence.urgency")}</th>
                <th className="py-3.5 px-4 text-start">{t("correspondence.corr_date")}</th>
                <th className="py-3.5 px-4 text-start">{t("common.status")}</th>
                <th className="py-3.5 px-4 text-center">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-400" />
                    {t("common.loading")}
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    {t("common.empty_state")}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-800/30 transition">
                    <td className="py-3.5 px-4 font-mono text-xs text-blue-400 font-semibold whitespace-nowrap">
                      {rec.reference_number || rec.tracking_number}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{getDirectionBadge(rec.direction)}</td>
                    <td className="py-3.5 px-4 min-w-[240px]">
                      <div className="font-semibold text-white line-clamp-1">{rec.subject}</div>
                      {rec.action_required && (
                        <div className="text-xs text-amber-400/90 mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3 flex-shrink-0" />
                          <span className="line-clamp-1">{rec.action_required}</span>
                        </div>
                      )}
                      {rec.assigned_department && (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {t("correspondence.assigned_dept")}: {rec.assigned_department}
                          {rec.assigned_to ? ` (${rec.assigned_to})` : ""}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 text-xs whitespace-nowrap">
                      <span className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {rec.external_party}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{getConfidentialityBadge(rec.confidentiality_level)}</td>
                    <td className="py-3.5 px-4 whitespace-nowrap">{getUrgencyBadge(rec.urgency_level)}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                      <div>{rec.correspondence_date}</div>
                      {rec.due_date && (
                        <div className="text-[11px] text-rose-400 font-mono">
                          {t("correspondence.due_date")}: {rec.due_date}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2.5 py-1 text-xs font-semibold rounded-full border ${
                        rec.status === "completed"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                          : rec.status === "referred"
                          ? "bg-purple-500/10 text-purple-400 border-purple-500/20"
                          : rec.status === "sent"
                          ? "bg-blue-500/10 text-blue-400 border-blue-500/20"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/20"
                      }`}>
                        {t(`correspondence.status_${rec.status}`) || rec.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="flex items-center justify-center gap-1.5">
                        {/* Print / View Letter */}
                        <button
                          onClick={() => openPrintModal(rec)}
                          title={t("correspondence.view_official_letter")}
                          className="p-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/20 transition"
                        >
                          <Printer className="w-3.5 h-3.5" />
                        </button>

                        {/* Refer Transaction */}
                        <button
                          onClick={() => openReferModal(rec)}
                          title={t("correspondence.refer_transaction")}
                          className="p-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/20 transition"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Mark Completed */}
                        {rec.status !== "completed" && (
                          <button
                            onClick={() => handleUpdateStatus(rec.id, "completed")}
                            title={t("correspondence.status_completed")}
                            className="p-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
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

      {/* Modal: View & Print Official Administrative Letter & Referral Minutes */}
      {isPrintModalOpen && selectedForPrint && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header Controls (Hidden on Print) */}
            <div className="flex items-center justify-between p-4 bg-slate-950 border-b border-slate-800 print:hidden">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-500/10 rounded-xl text-blue-400 border border-blue-500/20">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {t("correspondence.official_letter_title")}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono">
                    {selectedForPrint.reference_number || selectedForPrint.tracking_number}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-600/25 transition"
                >
                  <Printer className="w-4 h-4" />
                  {t("correspondence.print_letter")}
                </button>
                <button
                  onClick={() => setIsPrintModalOpen(false)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Document Body */}
            <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-white text-slate-900 print:p-0 print:m-0 print:overflow-visible">
              <div className="max-w-3xl mx-auto border-2 border-slate-300 p-8 rounded-2xl shadow-sm relative print:border-none print:shadow-none print:p-2">
                
                {/* Official Letterhead */}
                <div className="flex items-start justify-between border-b-2 border-slate-800 pb-5 mb-6">
                  {/* Right: National Emblem & NGO Info */}
                  <div className="text-start space-y-1">
                    <div className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">{t("volunteers.country_ksa")}</div>
                    <div className="text-xs font-bold text-emerald-800">{t("volunteers.ncnp_center_name")}</div>
                    <div className="text-sm font-extrabold text-slate-900 mt-1">{t("brand.name")}</div>
                    <div className="text-xs font-medium text-slate-600">{t("volunteers.license_prefix")} <span className="font-mono font-bold">1042</span></div>
                  </div>

                  {/* Center: Emblem / Barcode */}
                  <div className="flex flex-col items-center justify-center text-center px-4">
                    <div className="w-12 h-12 rounded-full border-2 border-emerald-700/60 flex items-center justify-center bg-emerald-50 mb-1 text-emerald-800 font-extrabold text-lg">
                      {t("brand.name")}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 mt-1 tracking-widest font-bold">
                      ||| | ||||| || |||| || |||
                    </div>
                    <div className="font-mono text-[9px] text-slate-600 font-bold">
                      {selectedForPrint.reference_number || selectedForPrint.tracking_number}
                    </div>
                  </div>

                  {/* Left: Metadata Box */}
                  <div className="text-end space-y-1 text-xs">
                    <div className="text-slate-600">
                      {t("correspondence.letter_ref_no")}: <span className="font-mono font-bold text-slate-900">{selectedForPrint.reference_number || selectedForPrint.tracking_number}</span>
                    </div>
                    <div className="text-slate-600">
                      {t("correspondence.letter_date")}: <span className="font-mono font-bold text-slate-900">{selectedForPrint.correspondence_date}</span>
                    </div>
                    <div className="text-slate-600">
                      {t("correspondence.confidentiality")}: <span className="font-bold text-rose-700">{t(`correspondence.conf_${selectedForPrint.confidentiality_level}`)}</span>
                    </div>
                    <div className="text-slate-600">
                      {t("correspondence.urgency")}: <span className="font-bold text-amber-700">{t(`correspondence.urg_${selectedForPrint.urgency_level}`)}</span>
                    </div>
                    <div className="text-slate-600">
                      {t("correspondence.letter_attachments")}: <span className="font-medium text-slate-800">{t("correspondence.attachments_included")}</span>
                    </div>
                  </div>
                </div>

                {/* Recipient Line */}
                <div className="mt-8 mb-6">
                  <div className="text-sm font-extrabold text-slate-900">
                    {t("correspondence.salutation_prefix")} / {selectedForPrint.external_party || t("correspondence.default_addressed")} <span className="font-medium text-slate-700">{t("correspondence.salutation_suffix")}</span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    {t("correspondence.subject_label")} <span className="font-bold text-slate-900">{selectedForPrint.subject}</span>
                  </div>
                </div>

                {/* Greeting */}
                <div className="text-sm font-bold text-slate-800 mb-6">
                  {t("correspondence.official_letter_greeting")}
                </div>

                {/* Letter Content / Body */}
                <div className="text-sm leading-relaxed text-slate-800 whitespace-pre-line mb-8 min-h-[140px] text-justify bg-slate-50/50 p-4 rounded-xl border border-slate-100 font-sans">
                  {selectedForPrint.letter_content || (
                    <>
                      {selectedForPrint.summary || selectedForPrint.subject}
                      {"\n\n"}
                      {selectedForPrint.action_required && `${t("correspondence.action_tracking_label")} ${selectedForPrint.action_required}`}
                    </>
                  )}
                </div>

                {/* Closing */}
                <div className="text-center font-bold text-slate-800 text-sm mb-12">
                  {t("correspondence.official_letter_closing")}
                </div>

                {/* Official Signatures & Seal Section */}
                <div className="grid grid-cols-2 gap-8 items-end pt-6 border-t border-slate-200 mt-10">
                  {/* Signatory */}
                  <div className="text-center space-y-2">
                    <div className="text-xs font-bold text-slate-600">
                      {selectedForPrint.signatory_title || t("correspondence.ceo_signature")}
                    </div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {selectedForPrint.signatory_name || t("correspondence.default_signatory_name")}
                    </div>
                    <div className="pt-2">
                      <span className="inline-block px-3 py-1 bg-emerald-50 text-emerald-800 font-serif italic text-xs font-bold border border-emerald-300 rounded">
                        {t("correspondence.digital_sig_attestation")}
                      </span>
                    </div>
                  </div>

                  {/* Stamp & Seal */}
                  <div className="text-center flex flex-col items-center">
                    <div className="w-24 h-24 rounded-full border-4 border-double border-blue-800/80 p-1 flex flex-col items-center justify-center text-blue-900 bg-blue-50/30">
                      <div className="text-[9px] font-bold">{t("volunteers.country_ksa")}</div>
                      <div className="text-[10px] font-extrabold my-0.5">{t("correspondence.seal_ngo")}</div>
                      <div className="text-[8px] font-semibold">{t("correspondence.seal_license")}</div>
                      <div className="text-[8px] text-blue-700 font-mono mt-0.5 font-bold">{t("correspondence.seal_type_outgoing")}</div>
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono mt-1 font-semibold">
                      VERIFIED-SEAL-2026
                    </div>
                  </div>
                </div>

                {/* Administrative Referral & Direction Trail Strip */}
                {(selectedForPrint.assigned_department || selectedForPrint.action_required) && (
                  <div className="mt-8 pt-4 border-t-2 border-dashed border-slate-300 bg-slate-50 p-4 rounded-xl text-xs space-y-1.5">
                    <div className="font-bold text-slate-900 flex items-center gap-1.5 mb-2">
                      <Share2 className="w-3.5 h-3.5 text-purple-700" />
                      {t("correspondence.referral_strip_title")}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-slate-700">
                      <div>
                        <span className="text-slate-500 font-medium">{t("correspondence.assigned_dept")}:</span>{" "}
                        <span className="font-bold text-slate-900">{selectedForPrint.assigned_department}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-medium">{t("correspondence.assigned_to")}:</span>{" "}
                        <span className="font-bold text-slate-900">{selectedForPrint.assigned_to || "-"}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-medium">{t("correspondence.due_date")}:</span>{" "}
                        <span className="font-mono font-bold text-rose-700">{selectedForPrint.due_date || "-"}</span>
                      </div>
                    </div>
                    {selectedForPrint.action_required && (
                      <div className="pt-1 text-slate-800">
                        <span className="text-slate-500 font-medium">{t("correspondence.action_required")}:</span>{" "}
                        <span className="font-semibold text-slate-900">{selectedForPrint.action_required}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Verification Footer */}
                <div className="mt-8 pt-4 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <QrCode className="w-6 h-6 text-slate-700" />
                    <span>{t("correspondence.digital_verification_notice")}</span>
                  </div>
                  <div className="font-mono font-bold text-slate-600">
                    YUMNAN-VERIFIED-DOC
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Refer & Dispatch Transaction */}
      {isReferModalOpen && selectedForReferral && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-lg p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Share2 className="w-5 h-5 text-purple-400" />
                {t("correspondence.refer_transaction")}
              </h3>
              <button
                onClick={() => setIsReferModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="my-3 p-3 bg-slate-800/50 rounded-xl border border-slate-700 text-xs">
              <div className="text-slate-400">{t("correspondence.ref_number")}: <span className="font-mono text-blue-400 font-semibold">{selectedForReferral.reference_number || selectedForReferral.tracking_number}</span></div>
              <div className="text-white font-semibold mt-1 line-clamp-1">{selectedForReferral.subject}</div>
            </div>

            <form onSubmit={handleReferSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.assigned_dept")}</label>
                <select
                  value={referForm.assigned_department}
                  onChange={(e) => setReferForm({ ...referForm, assigned_department: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="dept_financial_affairs">{t("correspondence.dept_financial_affairs")}</option>
                  <option value="dept_social_programs">{t("correspondence.dept_social_programs")}</option>
                  <option value="dept_resource_dev">{t("correspondence.dept_resource_dev")}</option>
                  <option value="dept_volunteering">{t("correspondence.dept_volunteering")}</option>
                  <option value="dept_hr_admin">{t("correspondence.dept_hr_admin")}</option>
                  <option value="dept_executive_mgmt">{t("correspondence.dept_executive_mgmt")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.assigned_to")}</label>
                <input
                  type="text"
                  placeholder={t("correspondence.assigned_to")}
                  value={referForm.assigned_to}
                  onChange={(e) => setReferForm({ ...referForm, assigned_to: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.action_required")}</label>
                <input
                  type="text"
                  required
                  placeholder={t("correspondence.action_required")}
                  value={referForm.action_required}
                  onChange={(e) => setReferForm({ ...referForm, action_required: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.due_date")}</label>
                <input
                  type="date"
                  value={referForm.due_date}
                  onChange={(e) => setReferForm({ ...referForm, due_date: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.referral_notes")}</label>
                <textarea
                  rows={3}
                  placeholder={t("correspondence.referral_notes")}
                  value={referForm.notes}
                  onChange={(e) => setReferForm({ ...referForm, notes: e.target.value })}
                  className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsReferModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={referSubmitting}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-purple-600/25 transition disabled:opacity-50"
                >
                  {referSubmitting ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Correspondence */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Mail className="w-5 h-5 text-blue-400" />
                {t("correspondence.add_record")}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.ref_number")}</label>
                  <input
                    type="text"
                    required
                    value={form.reference_number}
                    onChange={(e) => setForm({ ...form, reference_number: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.direction")}</label>
                  <select
                    value={form.direction}
                    onChange={(e) => setForm({ ...form, direction: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="inward">{t("correspondence.dir_inward")}</option>
                    <option value="outward">{t("correspondence.dir_outward")}</option>
                    <option value="internal">{t("correspondence.dir_internal")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.category")}</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="official_letter">{t("correspondence.category_official_letter")}</option>
                    <option value="administrative_decision">{t("correspondence.category_administrative_decision")}</option>
                    <option value="regulatory_circular">{t("correspondence.category_regulatory_circular")}</option>
                    <option value="internal_memo">{t("correspondence.category_internal_memo")}</option>
                    <option value="partnership_mou">{t("correspondence.category_partnership_mou")}</option>
                    <option value="financial_report">{t("correspondence.category_financial_report")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.external_party")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("correspondence.external_party")}
                    value={form.external_party}
                    onChange={(e) => setForm({ ...form, external_party: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.subject")}</label>
                  <input
                    type="text"
                    required
                    placeholder={t("correspondence.subject")}
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.confidentiality")}</label>
                  <select
                    value={form.confidentiality_level}
                    onChange={(e) => setForm({ ...form, confidentiality_level: e.target.value as any })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="normal">{t("correspondence.conf_normal")}</option>
                    <option value="secret">{t("correspondence.conf_secret")}</option>
                    <option value="top_secret">{t("correspondence.conf_top_secret")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.urgency")}</label>
                  <select
                    value={form.urgency_level}
                    onChange={(e) => setForm({ ...form, urgency_level: e.target.value as any })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="normal">{t("correspondence.urg_normal")}</option>
                    <option value="urgent">{t("correspondence.urg_urgent")}</option>
                    <option value="immediate">{t("correspondence.urg_immediate")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.corr_date")}</label>
                  <input
                    type="date"
                    required
                    value={form.correspondence_date}
                    onChange={(e) => setForm({ ...form, correspondence_date: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.due_date")}</label>
                  <input
                    type="date"
                    value={form.due_date}
                    onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.assigned_dept")}</label>
                  <select
                    value={form.assigned_department}
                    onChange={(e) => setForm({ ...form, assigned_department: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="dept_financial_affairs">{t("correspondence.dept_financial_affairs")}</option>
                    <option value="dept_social_programs">{t("correspondence.dept_social_programs")}</option>
                    <option value="dept_resource_dev">{t("correspondence.dept_resource_dev")}</option>
                    <option value="dept_volunteering">{t("correspondence.dept_volunteering")}</option>
                    <option value="dept_hr_admin">{t("correspondence.dept_hr_admin")}</option>
                    <option value="dept_executive_mgmt">{t("correspondence.dept_executive_mgmt")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.assigned_to")}</label>
                  <input
                    type="text"
                    placeholder={t("correspondence.assigned_to")}
                    value={form.assigned_to}
                    onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.action_required")}</label>
                  <input
                    type="text"
                    placeholder={t("correspondence.action_required")}
                    value={form.action_required}
                    onChange={(e) => setForm({ ...form, action_required: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-400 mb-1">{t("correspondence.letter_content")}</label>
                  <textarea
                    rows={4}
                    placeholder={t("correspondence.letter_content")}
                    value={form.letter_content}
                    onChange={(e) => setForm({ ...form, letter_content: e.target.value })}
                    className="w-full bg-slate-800/80 border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500 resize-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-medium rounded-xl transition"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-blue-600/25 transition disabled:opacity-50"
                >
                  {submitting ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
