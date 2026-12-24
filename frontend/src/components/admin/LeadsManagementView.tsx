"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { DataTable, type DataTableColumn } from "../ui/DataTable";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button, buttonVariants } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select } from "../ui/Field";
import { useToast } from "../ui/ToastProvider";
import { UserPlus, RefreshCw, CheckCircle2, Phone, Mail, Building2, MessageCircle } from "lucide-react";

type Tone = NonNullable<BadgeProps["tone"]>;
type Status = "new" | "contacted" | "proposal_sent" | "converted" | "rejected";

interface LeadItem {
  id: number;
  org_type: string;
  organization_name: string;
  license_number: string | null;
  contact_name: string;
  phone: string;
  email: string;
  status: Status;
  notes: string | null;
  converted_tenant_id: number | null;
  created_at: string;
}

export function LeadsManagementView() {
  const { locale } = useLanguage();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const { showToast } = useToast();

  const [leads, setLeads] = useState<LeadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | Status>("all");

  const [convertLead, setConvertLead] = useState<LeadItem | null>(null);
  const [subdomain, setSubdomain] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [durationMonths, setDurationMonths] = useState("12");
  const [converting, setConverting] = useState(false);

  const statuses: Record<Status, { label: string; tone: Tone }> = {
    new: { label: tr("جديد", "New"), tone: "info" },
    contacted: { label: tr("تم التواصل", "Contacted"), tone: "warning" },
    proposal_sent: { label: tr("أُرسل العرض", "Proposal sent"), tone: "brand" },
    converted: { label: tr("مفعّل", "Converted"), tone: "success" },
    rejected: { label: tr("مستبعد", "Rejected"), tone: "neutral" },
  };

  const loadLeads = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest("/admin/leads");
      if (res?.success && Array.isArray(res.data)) setLeads(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  const handleStatusChange = async (id: number, status: Status) => {
    try {
      const res = await apiRequest(`/admin/leads/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
      if (res?.success) {
        setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
        showToast(tr("تم تحديث الحالة", "Status updated"), "success");
      }
    } catch {
      showToast(tr("تعذر تحديث الحالة", "Update failed"), "error");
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
      showToast(tr("تم تفعيل الجمعية وتهيئة دليل الحسابات", "Organization activated"), "success");
      setConvertLead(null);
      setSubdomain("");
      setAdminPassword("");
      await loadLeads();
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : tr("تعذر التفعيل", "Failed to convert"), "error");
    } finally {
      setConverting(false);
    }
  };

  const filtered = filter === "all" ? leads : leads.filter((l) => l.status === filter);
  const countOf = (s: Status) => leads.filter((l) => l.status === s).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={tr("طلبات التفعيل", "Activation requests")}
        subtitle={tr("طلبات التفعيل الواردة وتحويلها إلى حسابات نشطة", "Incoming activation requests and conversion")}
        actions={
          <Button variant="secondary" size="icon" onClick={loadLeads} aria-label={tr("تحديث البيانات", "Refresh data")} title={tr("تحديث البيانات", "Refresh data")}>
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        }
      />

      <Tabs
        value={filter}
        onChange={setFilter}
        items={[
          { id: "all", label: tr("الكل", "All"), count: leads.length },
          ...(Object.keys(statuses) as Status[]).map((s) => ({ id: s, label: statuses[s].label, count: countOf(s) })),
        ]}
      />

      {!loading && filtered.length === 0 ? (
        <EmptyState icon={UserPlus} title={tr("لا توجد طلبات في هذا التصنيف", "No requests in this filter")} />
      ) : (
        <DataTable<LeadItem>
          data={filtered}
          loading={loading}
          getRowId={(lead) => lead.id}
          isAr={isAr}
          searchable
          searchPlaceholder={tr("بحث باسم الجهة أو المسؤول أو الجوال أو البريد...", "Search org, contact, phone, email...")}
          searchFilter={(lead, q) =>
            lead.organization_name.toLowerCase().includes(q) ||
            lead.contact_name.toLowerCase().includes(q) ||
            lead.phone.includes(q) ||
            lead.email.toLowerCase().includes(q)
          }
          pageSize={15}
          columns={
            [
              {
                key: "organization_name",
                header: tr("الجهة", "Organization"),
                sticky: "start",
                sortable: true,
                sortValue: (l) => l.organization_name,
                mobileRole: "title",
                render: (l) => (
                  <span className="font-semibold text-ink block truncate max-w-[200px]" title={l.organization_name}>
                    {l.organization_name}
                  </span>
                ),
              },
              {
                key: "contact_name",
                header: tr("المسؤول", "Contact"),
                sortable: true,
                sortValue: (l) => l.contact_name,
                mobileRole: "subtitle",
                render: (l) => (
                  <span className="text-ink-soft block truncate max-w-[150px]" title={l.contact_name}>
                    {l.contact_name}
                  </span>
                ),
              },
              {
                key: "phone",
                header: tr("الجوال", "Phone"),
                nowrap: true,
                mobileRole: "field",
                render: (l) => <bdi dir="ltr" className="font-mono text-ink-soft">{l.phone}</bdi>,
              },
              {
                key: "email",
                header: tr("البريد الإلكتروني", "Email"),
                nowrap: true,
                mobileRole: "field",
                render: (l) => (
                  <bdi dir="ltr" className="font-mono text-ink-muted block truncate max-w-[180px]" title={l.email}>
                    {l.email}
                  </bdi>
                ),
              },
              {
                key: "status",
                header: tr("الحالة", "Status"),
                align: "center",
                nowrap: true,
                sortable: true,
                sortValue: (l) => l.status,
                mobileRole: "badge",
                render: (lead) =>
                  lead.status === "converted" ? (
                    <Badge tone="success"><CheckCircle2 className="w-3 h-3" />{statuses.converted.label}</Badge>
                  ) : (
                    <Select
                      aria-label={tr("الحالة", "Status")}
                      value={lead.status}
                      onChange={(e) => handleStatusChange(lead.id, e.target.value as Status)}
                      className="h-8 w-32 text-xs"
                    >
                      {(Object.keys(statuses) as Status[]).map((s) => (
                        <option key={s} value={s}>{statuses[s].label}</option>
                      ))}
                    </Select>
                  ),
              },
            ] as DataTableColumn<LeadItem>[]
          }
          renderRowActions={(lead) => {
            const clean = lead.phone.replace(/[^\d]/g, "");
            const wa = clean.startsWith("0") ? `966${clean.slice(1)}` : clean;
            const waUrl = `https://wa.me/${wa}?text=${encodeURIComponent(`السلام عليكم أ. ${lead.contact_name}، نتواصل معكم من منصة يُمنان بخصوص طلب تفعيل ${lead.organization_name}.`)}`;
            return {
              primary:
                lead.status !== "converted"
                  ? {
                      id: "activate",
                      label: tr("تفعيل", "Activate"),
                      icon: <Building2 className="w-3.5 h-3.5" />,
                      tone: "brand",
                      onClick: () => {
                        setConvertLead(lead);
                        setSubdomain(`ngo-${lead.id}`);
                      },
                    }
                  : {
                      id: "whatsapp",
                      label: tr("واتساب", "WhatsApp"),
                      icon: <MessageCircle className="w-3.5 h-3.5" />,
                      onClick: () => window.open(waUrl, "_blank", "noopener,noreferrer"),
                    },
              secondary:
                lead.status !== "converted"
                  ? [
                      {
                        id: "whatsapp",
                        label: tr("تواصل واتساب", "WhatsApp"),
                        icon: <MessageCircle className="w-3.5 h-3.5 text-success" />,
                        onClick: () => window.open(waUrl, "_blank", "noopener,noreferrer"),
                      },
                    ]
                  : [],
            };
          }}
        />
      )}

      <Drawer
        open={!!convertLead}
        onClose={() => setConvertLead(null)}
        title={tr("تفعيل الجمعية", "Activate organization")}
        description={convertLead?.organization_name}
        footer={
          <div className="flex gap-2">
            <Button type="submit" form="convert-form" variant="accent" disabled={converting} className="flex-1">
              {converting ? tr("جارٍ التفعيل…", "Provisioning…") : tr("تأكيد التفعيل", "Confirm")}
            </Button>
            <Button variant="secondary" onClick={() => setConvertLead(null)}>{tr("إلغاء", "Cancel")}</Button>
          </div>
        }
      >
        <form id="convert-form" onSubmit={handleConvertSubmit} className="space-y-4">
          <Field label={tr("رابط البوابة", "Portal slug")} required>
            <Input required dir="ltr" className="font-mono" value={subdomain} onChange={(e) => setSubdomain(e.target.value)} />
          </Field>
          <Field label={tr("كلمة المرور المبدئية للمدير", "Initial admin password")} required hint={tr("6 أحرف على الأقل.", "At least 6 characters.")}>
            <Input required dir="ltr" type="password" minLength={6} className="font-mono" value={adminPassword} onChange={(e) => setAdminPassword(e.target.value)} />
          </Field>
          <Field label={tr("مدة الاشتراك (أشهر)", "Subscription (months)")} required>
            <Input required type="number" min={1} max={36} value={durationMonths} onChange={(e) => setDurationMonths(e.target.value)} />
          </Field>
        </form>
      </Drawer>
    </div>
  );
}
