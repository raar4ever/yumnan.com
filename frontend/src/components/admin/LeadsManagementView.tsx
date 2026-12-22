"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { useToast } from "../ui/ToastProvider";
import {
  UserPlus,
  RefreshCw,
  CheckCircle2,
  Phone,
  Mail,
  Building2,
  X,
} from "lucide-react";

interface LeadItem {
  id: number;
  org_type: string;
  organization_name: string;
  license_number: string | null;
  contact_name: string;
  phone: string;
  email: string;
  status: "new" | "contacted" | "proposal_sent" | "converted" | "rejected";
  notes: string | null;
  converted_tenant_id: number | null;
  created_at: string;
}

export function LeadsManagementView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const { showToast } = useToast();

  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");

  // 1-Click Convert Modal
  const [convertLead, setConvertLead] = useState<LeadItem | null>(null);
  const [subdomain, setSubdomain] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [durationMonths, setDurationMonths] = useState("12");
  const [converting, setConverting] = useState(false);

  const loadLeads = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/leads");
      if (res?.success && Array.isArray(res.data)) {
        setLeads(res.data);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const handleStatusChange = async (id: number, status: string) => {
    try {
      const res = await apiRequest(`/admin/leads/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      if (res?.success) {
        setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status: status as any } : l)));
        showToast(isAr ? "تم تحديث حالة الطلب" : "Lead status updated", "success");
      }
    } catch {
      showToast(isAr ? "تعذر تحديث الحالة" : "Update failed", "error");
    }
  };

  const handleConvertSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convertLead) return;
    try {
      setConverting(true);
      const res = await apiRequest(`/admin/leads/${convertLead.id}/convert`, {
        method: "POST",
        body: JSON.stringify({
          domain_subdomain: subdomain.trim(),
          admin_password: adminPassword,
          duration_months: Number(durationMonths) || 12,
        }),
      });
      if (!res?.success) throw new Error(res?.message || "Conversion failed");
      showToast(
        isAr ? "تم تفعيل الجمعية وتهيئة دليل الحسابات بنجاح" : "Organization activated successfully",
        "success"
      );
      setConvertLead(null);
      setSubdomain("");
      setAdminPassword("");
      await loadLeads();
    } catch (err: any) {
      showToast(err?.message || (isAr ? "تعذر تفعيل الجمعية" : "Failed to convert"), "error");
    } finally {
      setConverting(false);
    }
  };

  const statusLabels: Record<string, { ar: string; en: string; cls: string }> = {
    new: { ar: "جديد", en: "New", cls: "bg-sky-50 text-sky-800 border-sky-200" },
    contacted: { ar: "تم التواصل", en: "Contacted", cls: "bg-amber-50 text-amber-800 border-amber-200" },
    proposal_sent: { ar: "تم إرسال العرض", en: "Proposal Sent", cls: "bg-indigo-50 text-indigo-800 border-indigo-200" },
    converted: { ar: "تم التفعيل", en: "Converted", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    rejected: { ar: "مستبعد", en: "Rejected", cls: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  };

  const filtered = filter === "all" ? leads : leads.filter((l) => l.status === filter);

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAr ? "طلبات التفعيل والعملاء المحتملين (CRM)" : "Onboarding Leads CRM"}
        subtitle={
          isAr
            ? "استقبال طلبات الجمعيات والأوقاف من الصفحة الرئيسية وتحويلها إلى حسابات مفعّلة بنقرة واحدة."
            : "Manage incoming organization activation requests and convert them into active tenants."
        }
        actions={
          <button
            type="button"
            onClick={loadLeads}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-zinc-200 hover:bg-zinc-50 text-xs font-semibold text-zinc-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>{isAr ? "تحديث" : "Refresh"}</span>
          </button>
        }
      />

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {["all", "new", "contacted", "proposal_sent", "converted", "rejected"].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              filter === st
                ? "bg-[#1A365D] text-white border-[#1A365D]"
                : "bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50"
            }`}
          >
            {st === "all"
              ? isAr
                ? `الكل (${leads.length})`
                : `All (${leads.length})`
              : isAr
              ? statusLabels[st].ar
              : statusLabels[st].en}
          </button>
        ))}
      </div>

      <SurfaceCard>
        {loading ? (
          <div className="py-12 flex justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-[#1A365D]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <UserPlus className="w-8 h-8 text-zinc-300 mx-auto" />
            <p className="text-xs font-semibold text-zinc-500">
              {isAr ? "لا توجد طلبات تفعيل في هذا التصنيف بعد." : "No onboarding requests in this filter."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead>
                <tr className="border-b border-zinc-200 text-zinc-500 font-semibold">
                  <th className="py-3 px-3 text-start">{isAr ? "المنظمة والترخيص" : "Organization"}</th>
                  <th className="py-3 px-3 text-start">{isAr ? "جهة التواصل" : "Contact"}</th>
                  <th className="py-3 px-3 text-start">{isAr ? "الحالة" : "Status"}</th>
                  <th className="py-3 px-3 text-end">{isAr ? "الإجراءات" : "Actions"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((lead) => {
                  const cleanPhone = lead.phone.replace(/[^\d]/g, "");
                  const waPhone = cleanPhone.startsWith("0") ? `966${cleanPhone.slice(1)}` : cleanPhone;
                  return (
                    <tr key={lead.id} className="hover:bg-zinc-50/70">
                      <td className="py-3 px-3">
                        <div className="font-bold text-zinc-900">{lead.organization_name}</div>
                        <div className="text-[11px] text-zinc-500 font-mono mt-0.5">
                          {lead.license_number || "—"} • {lead.org_type}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-semibold text-zinc-800">{lead.contact_name}</div>
                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 font-mono mt-0.5">
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Phone className="w-3 h-3" /> {lead.phone}
                          </span>
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Mail className="w-3 h-3" /> {lead.email}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={lead.status}
                          onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                          disabled={lead.status === "converted"}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold bg-white cursor-pointer ${
                            statusLabels[lead.status]?.cls || ""
                          }`}
                        >
                          {Object.entries(statusLabels).map(([k, v]) => (
                            <option key={k} value={k}>
                              {isAr ? v.ar : v.en}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3 text-end">
                        <div className="inline-flex items-center gap-2">
                          <a
                            href={`https://wa.me/${waPhone}?text=${encodeURIComponent(
                              `السلام عليكم أ. ${lead.contact_name}، نتواصل معكم من منصة يمنان بخصوص طلب تفعيل ${lead.organization_name}.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold"
                          >
                            {isAr ? "واتساب" : "WhatsApp"}
                          </a>
                          {lead.status !== "converted" ? (
                            <button
                              type="button"
                              onClick={() => {
                                setConvertLead(lead);
                                setSubdomain(`ngo-${lead.id}`);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1A365D] hover:bg-[#122645] text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Building2 className="w-3.5 h-3.5" />
                              <span>{isAr ? "تفعيل كجمعية" : "Activate"}</span>
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {isAr ? "مفعّلة" : "Activated"}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </SurfaceCard>

      {/* 1-Click Convert Lead to Active Tenant Modal */}
      {convertLead && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-xl w-full max-w-md p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-zinc-900">
                {isAr ? "تحويل الطلب إلى جمعية مفعّلة" : "Convert Lead to Active Organization"}
              </h3>
              <button
                type="button"
                onClick={() => setConvertLead(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 text-xs space-y-1">
              <div className="font-bold text-zinc-900">{convertLead.organization_name}</div>
              <div className="text-zinc-500 font-mono">{convertLead.email}</div>
            </div>

            <form onSubmit={handleConvertSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "رابط البوابة المختصر (Slug)" : "Portal Slug"}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={subdomain}
                  onChange={(e) => setSubdomain(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "كلمة المرور المبدئية للمدير التنفيذي" : "Initial Admin Password"}
                </label>
                <input
                  type="password"
                  dir="ltr"
                  minLength={6}
                  required
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                  {isAr ? "مدة الاشتراك (بالأشهر)" : "Subscription Months"}
                </label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  required
                  value={durationMonths}
                  onChange={(e) => setDurationMonths(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 text-xs font-mono"
                />
              </div>
              <button
                type="submit"
                disabled={converting}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {converting
                  ? isAr
                    ? "جاري التهيئة والتفعيل..."
                    : "Provisioning..."
                  : isAr
                  ? "تأكيد التفعيل وتهيئة الحسابات"
                  : "Confirm & Provision"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
