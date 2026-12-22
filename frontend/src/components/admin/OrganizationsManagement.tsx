"use client";

import React, { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import {
  Building2,
  ShieldCheck,
  Clock,
  AlertTriangle,
  RefreshCw,
  History,
  CheckCircle,
  XCircle,
  Users,
  Search,
  Filter,
  Sparkles,
  ChevronRight,
  ShieldAlert,
  ExternalLink,
} from "lucide-react";

export interface TenantData {
  id: number;
  ngo_name: string;
  license_number: string;
  domain_subdomain: string | null;
  subscription_status: "active" | "suspended" | "pending" | "expired";
  is_activated: boolean;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  days_remaining: number;
  users_count: number;
  created_at: string;
}

export interface SubscriptionLog {
  id: number;
  action: string;
  period_months: number | null;
  start_date: string | null;
  end_date: string | null;
  performer_name: string;
  notes: string | null;
  created_at: string;
}

interface OrganizationsManagementProps {
  onInspectTenant?: (tenant: TenantData) => void;
}

export function OrganizationsManagement({ onInspectTenant }: OrganizationsManagementProps) {
  const { t } = useLanguage();
  const [tenants, setTenants] = useState<TenantData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("all");

  const [selectedTenant, setSelectedTenant] = useState<TenantData | null>(null);
  const [showActivateModal, setShowActivateModal] = useState(false);
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [logs, setLogs] = useState<SubscriptionLog[]>([]);

  // Form states
  const [periodMonths, setPeriodMonths] = useState<number>(12);
  const [activationNotes, setActivationNotes] = useState<string>("");
  const [suspendReason, setSuspendReason] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);

  const fetchTenants = async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/admin/tenants");
      if (res.success) {
        setTenants(res.data);
      }
    } catch (e) {
      console.error("Failed to fetch tenants", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTenants();
  }, []);

  const handleOpenActivate = (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setPeriodMonths(12);
    setActivationNotes("");
    setShowActivateModal(true);
  };

  const handleOpenSuspend = (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setSuspendReason("");
    setShowSuspendModal(true);
  };

  const handleOpenLogs = async (tenant: TenantData) => {
    setSelectedTenant(tenant);
    setShowLogsModal(true);
    try {
      const res = await apiRequest(`/admin/tenants/${tenant.id}`);
      if (res.success && res.data.logs) {
        setLogs(res.data.logs);
      }
    } catch (e) {
      console.error("Failed to load logs", e);
    }
  };

  const handleActivateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    setSubmitting(true);
    try {
      await apiRequest(`/admin/tenants/${selectedTenant.id}/activate-subscription`, {
        method: "POST",
        body: JSON.stringify({
          period_months: periodMonths,
          notes: activationNotes,
        }),
      });
      setShowActivateModal(false);
      await fetchTenants();
    } catch (e) {
      console.error("Failed to activate", e);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    setSubmitting(true);
    try {
      await apiRequest(`/admin/tenants/${selectedTenant.id}/suspend-subscription`, {
        method: "POST",
        body: JSON.stringify({
          reason: suspendReason,
        }),
      });
      setShowSuspendModal(false);
      await fetchTenants();
    } catch (e) {
      console.error("Failed to suspend", e);
    } finally {
      setSubmitting(false);
    }
  };

  // Filtered tenants
  const filteredTenants = tenants.filter((item) => {
    const matchesSearch =
      item.ngo_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.license_number.toLowerCase().includes(searchQuery.toLowerCase());

    if (filterStatus === "active") return matchesSearch && item.subscription_status === "active" && item.is_activated;
    if (filterStatus === "pending") return matchesSearch && (item.subscription_status === "pending" || !item.is_activated);
    if (filterStatus === "suspended") return matchesSearch && item.subscription_status === "suspended";

    return matchesSearch;
  });

  const totalCount = tenants.length;
  const activeCount = tenants.filter((t) => t.subscription_status === "active" && t.is_activated).length;
  const pendingCount = tenants.filter((t) => t.subscription_status === "pending" || !t.is_activated).length;
  const suspendedCount = tenants.filter((t) => t.subscription_status === "suspended").length;

  return (
    <div className="space-y-6">
      {/* Page Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-zinc-200/70">
        <div>
          <h1 className="text-xl md:text-2xl font-bold tracking-tight text-zinc-900">
            {t("subscription.license_management")}
          </h1>
          <p className="text-xs text-zinc-500 mt-0.5">{t("subscription.license_management_desc")}</p>
        </div>

        <button
          onClick={fetchTenants}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-zinc-200 text-xs font-medium text-zinc-700 hover:bg-zinc-50 shadow-2xs transition-colors cursor-pointer w-fit"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-zinc-500 ${loading ? "animate-spin" : ""}`} />
          <span>{t("common.refresh")}</span>
        </button>
      </div>

      {/* KPI Stat Cards (Tremor / shadcn Style) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          onClick={() => setFilterStatus("all")}
          className={`surface-card p-4.5 bg-white transition-all cursor-pointer ${
            filterStatus === "all" ? "border-zinc-900 ring-1 ring-zinc-900" : ""
          }`}
        >
          <span className="text-xs font-medium text-zinc-500">{t("admin.total_ngos")}</span>
          <p className="text-2xl md:text-3xl font-bold text-zinc-900 mt-1 font-mono tracking-tight">{totalCount}</p>
          <p className="text-[11px] text-zinc-400 mt-2">{t("common.all")}</p>
        </div>

        <div
          onClick={() => setFilterStatus("active")}
          className={`surface-card p-4.5 bg-white transition-all cursor-pointer ${
            filterStatus === "active" ? "border-emerald-600 ring-1 ring-emerald-600" : ""
          }`}
        >
          <div className="flex items-center justify-between text-zinc-500 mb-1">
            <span className="text-xs font-medium text-zinc-500">{t("admin.active_subscriptions")}</span>
            <div className="p-1 rounded bg-emerald-50 text-emerald-700">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-bold text-emerald-700 font-mono tracking-tight">{activeCount}</p>
          <p className="text-[11px] text-emerald-600 mt-2 font-medium">{t("subscription.active")}</p>
        </div>

        <div
          onClick={() => setFilterStatus("pending")}
          className={`surface-card p-4.5 bg-white transition-all cursor-pointer ${
            filterStatus === "pending" ? "border-amber-600 ring-1 ring-amber-600" : ""
          }`}
        >
          <div className="flex items-center justify-between text-zinc-500 mb-1">
            <span className="text-xs font-medium text-zinc-500">{t("admin.pending_activations")}</span>
            <div className="p-1 rounded bg-amber-50 text-amber-700">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-bold text-amber-700 font-mono tracking-tight">{pendingCount}</p>
          <p className="text-[11px] text-amber-600 mt-2 font-medium">{t("subscription.pending")}</p>
        </div>

        <div
          onClick={() => setFilterStatus("suspended")}
          className={`surface-card p-4.5 bg-white transition-all cursor-pointer ${
            filterStatus === "suspended" ? "border-rose-600 ring-1 ring-rose-600" : ""
          }`}
        >
          <div className="flex items-center justify-between text-zinc-500 mb-1">
            <span className="text-xs font-medium text-zinc-500">{t("admin.suspended_ngos")}</span>
            <div className="p-1 rounded bg-rose-50 text-rose-700">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <p className="text-2xl md:text-3xl font-bold text-rose-700 font-mono tracking-tight">{suspendedCount}</p>
          <p className="text-[11px] text-rose-600 mt-2 font-medium">{t("subscription.suspended")}</p>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-2 bg-white rounded-xl border border-zinc-200/80 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-zinc-400 absolute start-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder={t("common.search")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full text-xs ps-9 pe-3 py-1.5 rounded-lg border border-zinc-200 focus:outline-hidden focus:border-zinc-900 focus:ring-1 focus:ring-zinc-900"
          />
        </div>

        <div className="flex items-center gap-1 self-end sm:self-auto text-xs">
          <button
            onClick={() => setFilterStatus("all")}
            className={`px-2.5 py-1 rounded-lg border transition-colors cursor-pointer font-medium ${
              filterStatus === "all" ? "bg-zinc-900 text-white border-zinc-900" : "bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100"
            }`}
          >
            {t("common.all")}
          </button>
          <button
            onClick={() => setFilterStatus("active")}
            className={`px-2.5 py-1 rounded-lg border transition-colors cursor-pointer font-medium ${
              filterStatus === "active" ? "bg-emerald-600 text-white border-emerald-600" : "bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100"
            }`}
          >
            {t("subscription.active")}
          </button>
          <button
            onClick={() => setFilterStatus("pending")}
            className={`px-2.5 py-1 rounded-lg border transition-colors cursor-pointer font-medium ${
              filterStatus === "pending" ? "bg-amber-600 text-white border-amber-600" : "bg-zinc-50 text-zinc-600 border-zinc-200 hover:bg-zinc-100"
            }`}
          >
            {t("subscription.pending")}
          </button>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="surface-card bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-start border-collapse text-xs">
            <thead>
              <tr className="bg-zinc-50/70 text-[11px] font-semibold text-zinc-400 border-b border-zinc-200">
                <th className="px-5 py-3 text-start font-medium">{t("admin.ngo_name")}</th>
                <th className="px-5 py-3 text-start font-medium">{t("admin.license_no")}</th>
                <th className="px-5 py-3 text-start font-medium">{t("subscription.status_label")}</th>
                <th className="px-5 py-3 text-start font-medium">{t("subscription.start_date")}</th>
                <th className="px-5 py-3 text-start font-medium">{t("subscription.end_date")}</th>
                <th className="px-5 py-3 text-start font-medium">{t("subscription.days_remaining")}</th>
                <th className="px-5 py-3 text-end font-medium">{t("common.actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-[#059669]" />
                    {t("common.loading")}
                  </td>
                </tr>
              ) : filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400 font-medium">
                    {t("common.empty_state")}
                  </td>
                </tr>
              ) : (
                filteredTenants.map((item) => {
                  const isActive = item.subscription_status === "active" && item.is_activated;
                  const isPending = item.subscription_status === "pending" || !item.is_activated;
                  const isSuspended = item.subscription_status === "suspended";

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[#1A365D] font-bold shrink-0">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-bold text-slate-900 text-sm leading-tight">{item.ngo_name}</p>
                            <p className="text-[10px] text-slate-400 font-mono mt-0.5">{item.domain_subdomain || "default"}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 font-mono font-semibold text-slate-600">{item.license_number}</td>

                      <td className="px-6 py-4">
                        {isActive && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                            {t("subscription.active")}
                          </span>
                        )}
                        {isPending && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-600 animate-ping"></span>
                            {t("subscription.pending")}
                          </span>
                        )}
                        {isSuspended && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-800 border border-rose-300">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-600"></span>
                            {t("subscription.suspended")}
                          </span>
                        )}
                      </td>

                      <td className="px-6 py-4 font-mono text-slate-600">{item.subscription_start_at || "—"}</td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-800">{item.subscription_end_at || "—"}</td>

                      <td className="px-6 py-4">
                        {isActive ? (
                          <span className="px-2.5 py-1 rounded-lg font-mono font-bold text-xs bg-slate-100 text-slate-800">
                            {item.days_remaining} {t("common.days")}
                          </span>
                        ) : (
                          <span className="text-slate-400 font-mono">0</span>
                        )}
                      </td>

                      <td className="px-6 py-4 text-end">
                        <div className="flex items-center justify-end gap-2">
                          {onInspectTenant && (
                            <button
                              onClick={() => onInspectTenant(item)}
                              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 transition-colors cursor-pointer flex items-center gap-1.5"
                              title={t("admin.inspect_ngo")}
                            >
                              <ExternalLink className="w-3.5 h-3.5 text-sky-600" />
                              <span className="hidden xl:inline">{t("admin.inspect_ngo")}</span>
                            </button>
                          )}

                          <button
                            onClick={() => handleOpenActivate(item)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white transition-all shadow-2xs hover:shadow-xs cursor-pointer active:scale-95"
                          >
                            {t("subscription.activate_button")}
                          </button>

                          {isActive && (
                            <button
                              onClick={() => handleOpenSuspend(item)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                            >
                              {t("subscription.suspend_button")}
                            </button>
                          )}

                          <button
                            onClick={() => handleOpenLogs(item)}
                            className="p-2 rounded-xl text-slate-400 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                            title={t("admin.audit_logs")}
                          >
                            <History className="w-4 h-4" />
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

      {/* Modern Activation Modal */}
      {showActivateModal && selectedTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 md:p-8 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-black text-slate-900 mb-1">
              {t("subscription.modal_title_activate")}
            </h3>
            <p className="text-xs text-slate-500 mb-6 font-semibold">{selectedTenant.ngo_name}</p>

            <form onSubmit={handleActivateSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-2">
                  {t("subscription.period_months")}
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPeriodMonths(6)}
                    className={`py-3 px-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer text-center ${
                      periodMonths === 6
                        ? "border-[#059669] bg-emerald-50 text-emerald-900 ring-2 ring-[#059669]/20"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {t("subscription.period_6_months")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMonths(12)}
                    className={`py-3 px-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer text-center ${
                      periodMonths === 12
                        ? "border-[#059669] bg-emerald-50 text-emerald-900 ring-2 ring-[#059669]/20"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {t("subscription.period_1_year")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodMonths(24)}
                    className={`py-3 px-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer text-center ${
                      periodMonths === 24
                        ? "border-[#059669] bg-emerald-50 text-emerald-900 ring-2 ring-[#059669]/20"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {t("subscription.period_2_years")}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t("subscription.activation_notes")}
                </label>
                <textarea
                  value={activationNotes}
                  onChange={(e) => setActivationNotes(e.target.value)}
                  placeholder="Official approval reference or activation notes..."
                  rows={3}
                  className="w-full text-xs p-3.5 rounded-2xl border border-slate-200 focus:outline-hidden focus:border-[#059669] focus:ring-1 focus:ring-[#059669]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowActivateModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white shadow-md transition-all cursor-pointer active:scale-95"
                >
                  {submitting ? t("common.loading") : t("common.confirm")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Suspend Modal */}
      {showSuspendModal && selectedTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 md:p-8 shadow-2xl border border-slate-200">
            <h3 className="text-lg font-black text-rose-700 mb-1">
              {t("subscription.modal_title_suspend")}
            </h3>
            <p className="text-xs text-slate-500 mb-4">{selectedTenant.ngo_name}</p>

            <form onSubmit={handleSuspendSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  {t("subscription.suspension_reason")}
                </label>
                <textarea
                  required
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder="Justification for temporary suspension..."
                  rows={3}
                  className="w-full text-xs p-3.5 rounded-2xl border border-slate-200 focus:outline-hidden focus:border-rose-500 focus:ring-1 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowSuspendModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md transition-all cursor-pointer active:scale-95"
                >
                  {submitting ? t("common.loading") : t("common.confirm")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Audit History Modal */}
      {showLogsModal && selectedTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 md:p-8 shadow-2xl border border-slate-200 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-black text-slate-900">{t("admin.audit_logs")}</h3>
                <p className="text-xs text-slate-500">{selectedTenant.ngo_name}</p>
              </div>
              <button
                onClick={() => setShowLogsModal(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer p-1.5 rounded-lg"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pe-2">
              {logs.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">{t("admin.history_empty")}</p>
              ) : (
                logs.map((log) => (
                  <div key={log.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-slate-900 capitalize text-sm">{log.action}</span>
                      <span className="text-[11px] text-slate-500 font-mono">
                        {log.start_date} → {log.end_date}
                      </span>
                    </div>
                    {log.period_months && (
                      <p className="text-xs text-slate-600 font-semibold">
                        {t("subscription.period_months")}: {log.period_months}
                      </p>
                    )}
                    {log.notes && <p className="text-xs text-slate-500 mt-1 italic">{log.notes}</p>}
                    <p className="text-[10px] text-slate-400 mt-2 font-mono">
                      {t("admin.performer")}: {log.performer_name}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
