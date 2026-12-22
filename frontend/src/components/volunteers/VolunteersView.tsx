"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { 
  Users2, 
  Calendar, 
  RefreshCw, 
  Plus, 
  Search, 
  X, 
  Clock, 
  CheckCircle2, 
  TrendingUp,
  Sparkles,
  Award,
  Printer,
  QrCode,
  FileCheck,
  Pencil
} from "lucide-react";

interface VolunteerOpportunityItem {
  id: number;
  title: string;
  target_volunteers: number;
  allocated_hours: number;
  start_date: string;
  end_date: string;
  economic_value_per_hour: number;
  status: string;
  total_economic_impact?: number;
}

interface VolunteerDataResponse {
  opportunities: VolunteerOpportunityItem[];
  metrics: {
    total_opportunities: number;
    total_volunteers: number;
    total_hours: number;
    total_economic_impact: number;
  };
}

export function VolunteersView() {
  const { t } = useLanguage();
  const [data, setData] = useState<VolunteerDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // New Opportunity Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: "",
    target_volunteers: 15,
    allocated_hours: 30,
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date(Date.now() + 15 * 86400000).toISOString().split("T")[0],
    economic_value_per_hour: 35.00,
  });

  // Official Volunteer Certificate Modal State
  const [selectedOppForCert, setSelectedOppForCert] = useState<VolunteerOpportunityItem | null>(null);
  const [certVolunteerName, setCertVolunteerName] = useState("");
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);

  const handleOpenCertificate = (opp: VolunteerOpportunityItem) => {
    setSelectedOppForCert(opp);
    setIsCertModalOpen(true);
  };

  // Edit Opportunity Modal State
  const [editingOpp, setEditingOpp] = useState<VolunteerOpportunityItem | null>(null);
  const [submittingEditOpp, setSubmittingEditOpp] = useState(false);
  const [editOppForm, setEditOppForm] = useState({
    title: "",
    target_volunteers: 15,
    allocated_hours: 30,
    start_date: "",
    end_date: "",
    economic_value_per_hour: 35.00,
    status: "open",
  });

  const handleOpenEditOpp = (opp: VolunteerOpportunityItem) => {
    setEditingOpp(opp);
    setEditOppForm({
      title: opp.title,
      target_volunteers: opp.target_volunteers,
      allocated_hours: opp.allocated_hours,
      start_date: opp.start_date,
      end_date: opp.end_date,
      economic_value_per_hour: Number(opp.economic_value_per_hour) || 35.00,
      status: opp.status || "open",
    });
  };

  const handleUpdateOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOpp) return;
    setSubmittingEditOpp(true);
    try {
      const res = await apiRequest(`/tenant/volunteers/${editingOpp.id}`, {
        method: "PUT",
        body: JSON.stringify(editOppForm),
      });
      if (res.success) {
        setEditingOpp(null);
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to update opportunity", e);
    } finally {
      setSubmittingEditOpp(false);
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/tenant/volunteers");
      if (res.success) {
        setData(res.data);
      }
    } catch (e) {
      console.error("Failed to load volunteers data", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCreateOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest("/tenant/volunteers", {
        method: "POST",
        body: JSON.stringify(form),
      });
      if (res.success) {
        setIsModalOpen(false);
        setForm({
          title: "",
          target_volunteers: 15,
          allocated_hours: 30,
          start_date: new Date().toISOString().split("T")[0],
          end_date: new Date(Date.now() + 15 * 86400000).toISOString().split("T")[0],
          economic_value_per_hour: 35.00,
        });
        await fetchData();
      }
    } catch (e) {
      console.error("Failed to create opportunity", e);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredOpportunities = data?.opportunities.filter((opp) =>
    opp.title.toLowerCase().includes(searchQuery.toLowerCase())
  ) || [];

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200/70">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900">
            {t("volunteers.title")}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">{t("volunteers.subtitle")}</p>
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
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{t("volunteers.add_opportunity")}</span>
          </button>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-card p-4 bg-white space-y-1">
          <span className="text-[11px] font-medium text-zinc-500 block">
            {t("volunteers.metric_opportunities")}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-zinc-900">
              {data?.metrics.total_opportunities || 0}
            </span>
          </div>
        </div>

        <div className="surface-card p-4 bg-white space-y-1">
          <span className="text-[11px] font-medium text-zinc-500 block">
            {t("volunteers.metric_volunteers")}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-emerald-600">
              {data?.metrics.total_volunteers || 0}
            </span>
          </div>
        </div>

        <div className="surface-card p-4 bg-white space-y-1">
          <span className="text-[11px] font-medium text-zinc-500 block">
            {t("volunteers.metric_hours")}
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono tracking-tight text-cyan-600">
              {data?.metrics.total_hours || 0}
            </span>
          </div>
        </div>

        <div className="surface-card p-4 bg-white space-y-1">
          <span className="text-[11px] font-medium text-zinc-500 block">
            {t("volunteers.metric_economic_impact")}
          </span>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono tracking-tight text-emerald-700">
              {Number(data?.metrics.total_economic_impact || 0).toLocaleString()}
            </span>
            <span className="text-xs text-zinc-400 font-mono">{t("common.sar")}</span>
          </div>
        </div>
      </div>

      {/* Opportunities List */}
      <div className="surface-card bg-white overflow-hidden space-y-4 p-5">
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
          <span className="text-xs text-zinc-400 font-medium">
            {t("volunteers.rate_per_hour")}
          </span>
        </div>

        <div className="overflow-x-auto border border-zinc-100 rounded-xl">
          <table className="w-full text-start text-xs border-collapse">
            <thead>
              <tr className="bg-zinc-50/80 text-[11px] font-semibold text-zinc-500 border-b border-zinc-200">
                <th className="px-4 py-2.5 text-start">{t("volunteers.opportunity_title")}</th>
                <th className="px-4 py-2.5 text-center">{t("volunteers.target_volunteers")}</th>
                <th className="px-4 py-2.5 text-center">{t("volunteers.allocated_hours")}</th>
                <th className="px-4 py-2.5 text-start">{t("volunteers.start_date")}</th>
                <th className="px-4 py-2.5 text-start">{t("volunteers.end_date")}</th>
                <th className="px-4 py-2.5 text-end">{t("volunteers.economic_value")}</th>
                <th className="px-4 py-2.5 text-center">{t("common.status")}</th>
                <th className="px-4 py-2.5 text-center">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-zinc-400">
                    <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                    {t("common.loading")}
                  </td>
                </tr>
              ) : filteredOpportunities.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-zinc-400">
                    {t("common.empty_state")}
                  </td>
                </tr>
              ) : (
                filteredOpportunities.map((opp) => {
                  const impact = opp.target_volunteers * opp.allocated_hours * opp.economic_value_per_hour;
                  return (
                    <tr key={opp.id} className="hover:bg-zinc-50/60 transition-colors">
                      <td className="px-4 py-3 font-bold text-zinc-900">{opp.title}</td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-zinc-700">
                        {opp.target_volunteers}
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-zinc-700">
                        {opp.allocated_hours}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-500 text-[11px]">
                        {opp.start_date}
                      </td>
                      <td className="px-4 py-3 font-mono text-zinc-500 text-[11px]">
                        {opp.end_date}
                      </td>
                      <td className="px-4 py-3 text-end font-mono font-bold text-emerald-600">
                        {Number(impact).toLocaleString()} {t("common.sar")}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            opp.status === "open"
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                              : opp.status === "in_progress"
                              ? "bg-cyan-50 text-cyan-800 border border-cyan-200"
                              : "bg-zinc-100 text-zinc-700"
                          }`}
                        >
                          {t(`volunteers.status_${opp.status}`) || opp.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEditOpp(opp)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-[11px] font-medium text-zinc-700 shadow-2xs transition-colors cursor-pointer"
                            title={t("common.edit") || "تعديل"}
                          >
                            <Pencil className="w-3.5 h-3.5 text-zinc-500" />
                            <span>{t("common.edit") || "تعديل"}</span>
                          </button>
                          <button
                            onClick={() => handleOpenCertificate(opp)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-[11px] font-semibold text-amber-900 shadow-2xs transition-colors cursor-pointer"
                          >
                            <Award className="w-3.5 h-3.5 text-amber-600" />
                            <span>{t("volunteers.issue_certificate")}</span>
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

      {/* MODAL: Create Volunteer Opportunity */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <h3 className="text-sm font-bold text-zinc-900">{t("volunteers.add_opportunity")}</h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateOpportunity} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("volunteers.opportunity_title")}
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.target_volunteers")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.target_volunteers}
                    onChange={(e) =>
                      setForm({ ...form, target_volunteers: parseInt(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.allocated_hours")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.allocated_hours}
                    onChange={(e) =>
                      setForm({ ...form, allocated_hours: parseInt(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.start_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.end_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submitting ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Edit Volunteer Opportunity */}
      {editingOpp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-md w-full overflow-hidden p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-zinc-900">تعديل الفرصة التطوعية</h3>
              </div>
              <button
                onClick={() => setEditingOpp(null)}
                className="text-zinc-400 hover:text-zinc-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUpdateOpportunity} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-zinc-600 font-medium mb-1">
                  {t("volunteers.opportunity_title")}
                </label>
                <input
                  type="text"
                  required
                  value={editOppForm.title}
                  onChange={(e) => setEditOppForm({ ...editOppForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.target_volunteers")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editOppForm.target_volunteers}
                    onChange={(e) =>
                      setEditOppForm({ ...editOppForm, target_volunteers: parseInt(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.allocated_hours")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editOppForm.allocated_hours}
                    onChange={(e) =>
                      setEditOppForm({ ...editOppForm, allocated_hours: parseInt(e.target.value) || 1 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    القيمة الاقتصادية للساعة (ريال)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={0.5}
                    required
                    value={editOppForm.economic_value_per_hour}
                    onChange={(e) =>
                      setEditOppForm({ ...editOppForm, economic_value_per_hour: parseFloat(e.target.value) || 0 })
                    }
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("common.status")}
                  </label>
                  <select
                    value={editOppForm.status}
                    onChange={(e) => setEditOppForm({ ...editOppForm, status: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs focus:bg-white focus:outline-hidden"
                  >
                    <option value="open">متاحة (Open)</option>
                    <option value="in_progress">قيد التنفيذ (In Progress)</option>
                    <option value="completed">مكتملة (Completed)</option>
                    <option value="cancelled">ملغاة (Cancelled)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.start_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={editOppForm.start_date}
                    onChange={(e) => setEditOppForm({ ...editOppForm, start_date: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-zinc-600 font-medium mb-1">
                    {t("volunteers.end_date")}
                  </label>
                  <input
                    type="date"
                    required
                    value={editOppForm.end_date}
                    onChange={(e) => setEditOppForm({ ...editOppForm, end_date: e.target.value })}
                    className="w-full px-3 py-2 bg-zinc-50 border border-zinc-200 rounded-lg text-xs font-mono focus:bg-white focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={() => setEditingOpp(null)}
                  className="px-3.5 py-1.5 rounded-lg border border-zinc-200 text-xs font-medium text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submittingEditOpp}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {submittingEditOpp ? t("common.loading") : t("common.save")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Printable Official Volunteer Certificate */}
      {isCertModalOpen && selectedOppForCert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-900/40 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-xl border border-zinc-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5 print:p-0 print:border-none print:shadow-none">
            {/* Header / Actions Bar (Hidden on print) */}
            <div className="flex items-center justify-between pb-3 border-b border-zinc-100 print:hidden">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-600" />
                <h3 className="text-sm font-bold text-zinc-900">
                  {t("volunteers.certificate_title")}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t("volunteers.print_certificate")}</span>
                </button>
                <button
                  onClick={() => setIsCertModalOpen(false)}
                  className="text-zinc-400 hover:text-zinc-600 cursor-pointer p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Editable Volunteer Name Bar for Print Customization (Hidden in Print) */}
            <div className="print:hidden p-3 bg-zinc-50 border border-zinc-200 rounded-xl space-y-1">
              <label className="text-[11px] font-medium text-zinc-600 block">
                {t("volunteers.volunteer_name")} {t("volunteers.volunteer_name_edit_hint")}:
              </label>
              <input
                type="text"
                value={certVolunteerName || t("volunteers.default_volunteer_name")}
                onChange={(e) => setCertVolunteerName(e.target.value)}
                className="w-full px-3 py-1.5 bg-white border border-zinc-200 rounded-lg text-xs font-bold text-zinc-800 focus:outline-hidden"
              />
            </div>

            {/* Official Certificate Parchment */}
            <div className="border-4 border-double border-amber-600/40 rounded-2xl p-7 bg-gradient-to-b from-amber-50/25 via-white to-amber-50/25 space-y-6 text-center">
              {/* Certificate Top Header */}
              <div className="flex items-start justify-between border-b border-amber-200/80 pb-4 text-start">
                <div>
                  <h4 className="text-xs font-bold text-zinc-800">{t("volunteers.country_ksa")}</h4>
                  <p className="text-[10px] text-zinc-500">{t("volunteers.ncnp_center_name")}</p>
                  <h3 className="text-sm font-bold text-emerald-800 mt-1">{t("brand.name")}</h3>
                  <span className="text-[9px] font-mono text-zinc-400">
                    {t("volunteers.license_prefix")} NCNP-LIC-2024-9981
                  </span>
                </div>
                <div className="text-end">
                  <div className="w-16 h-16 border border-amber-200 rounded-lg flex items-center justify-center bg-white shadow-2xs ms-auto">
                    <QrCode className="w-12 h-12 text-zinc-800" />
                  </div>
                  <span className="text-[9px] font-mono text-zinc-400 block mt-1">
                    VOL-CERT-2026-{selectedOppForCert.id}
                  </span>
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1 py-1">
                <span className="text-[10px] font-semibold text-amber-700 uppercase tracking-widest block">
                  {t("volunteers.cert_official_title")}
                </span>
                <h2 className="text-xl md:text-2xl font-black text-zinc-900 tracking-tight">
                  {t("volunteers.certificate_title")}
                </h2>
              </div>

              {/* Body Text */}
              <div className="space-y-4 text-xs text-zinc-700 leading-relaxed max-w-lg mx-auto">
                <p>{t("volunteers.cert_acknowledgement_pre")}</p>
                <div className="text-lg font-bold text-amber-950 border-b-2 border-amber-400/80 pb-1 px-4 inline-block font-serif">
                  {certVolunteerName || t("volunteers.default_volunteer_name")}
                </div>
                <p className="text-zinc-600 text-xs">
                  {t("volunteers.cert_acknowledgement_post")}
                </p>
                <div className="p-2.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs font-bold text-zinc-900 inline-block">
                  {selectedOppForCert.title}
                </div>
              </div>

              {/* Verified Volunteer Metrics Grid */}
              <div className="grid grid-cols-3 gap-3 bg-white p-3.5 rounded-xl border border-amber-200/60 shadow-2xs text-center max-w-lg mx-auto">
                <div>
                  <span className="text-[10px] font-medium text-zinc-400 block">
                    {t("volunteers.allocated_hours")}
                  </span>
                  <span className="text-sm font-bold font-mono text-cyan-700 block mt-0.5">
                    {selectedOppForCert.allocated_hours} {t("volunteers.hours_label")}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-medium text-zinc-400 block">
                    {t("volunteers.impact_value")}
                  </span>
                  <span className="text-sm font-bold font-mono text-emerald-600 block mt-0.5">
                    {Number(
                      selectedOppForCert.allocated_hours * selectedOppForCert.economic_value_per_hour
                    ).toLocaleString()}{" "}
                    {t("common.sar")}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-medium text-zinc-400 block">
                    {t("volunteers.rate_per_hour")}
                  </span>
                  <span className="text-sm font-bold font-mono text-zinc-800 block mt-0.5">
                    {selectedOppForCert.economic_value_per_hour} {t("common.sar")}
                  </span>
                </div>
              </div>

              {/* Legal / MHRSD Compliance Note */}
              <div className="flex items-center justify-center gap-1.5 text-[10px] text-zinc-500 font-medium">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>{t("volunteers.cert_disclaimer")}</span>
              </div>

              {/* Triple Signatures & Seal */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-amber-200/80 text-center">
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-zinc-600 block">
                    {t("volunteers.unit_volunteer_head")}
                  </span>
                  <div className="border-b border-dashed border-zinc-300 w-24 mx-auto" />
                  <span className="text-[10px] text-zinc-400 block font-mono">{t("volunteers.approve_hours")}</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-zinc-600 block">
                    {t("hr.ceo_signature")}
                  </span>
                  <div className="border-b border-dashed border-zinc-300 w-24 mx-auto" />
                  <span className="text-[10px] text-zinc-400 block font-mono">{t("volunteers.official_endorsement")}</span>
                </div>
                <div className="space-y-4">
                  <span className="text-[11px] font-semibold text-zinc-600 block">
                    {t("volunteers.official_seal")}
                  </span>
                  <div className="w-14 h-14 border border-amber-300 rounded-full mx-auto flex items-center justify-center text-[9px] text-amber-700 font-mono bg-amber-50/50">
                    {t("volunteers.verified_seal")}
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
