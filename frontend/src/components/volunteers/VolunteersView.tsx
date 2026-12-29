"use client";
import { formatArabicDate, offsetRiyadhIso, todayRiyadhIso } from "../../lib/formatDate";
import { SarAmount } from "../../lib/formatMoney";
import { DataTable, type DataTableColumn } from "../ui/DataTable";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Field, Input, Select } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { VolunteerEngagementPanels } from "./VolunteerEngagementPanels";
import { useActiveOrg } from "../ui/OrgLogo";
import { cn } from "../../lib/cn";
import {
  Users2,
  Calendar,
  RefreshCw,
  Plus,
  Search,
  Clock,
  CheckCircle2,
  TrendingUp,
  Award,
  Printer,
  QrCode,
  Pencil,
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

interface CreateOpportunityForm {
  title: string;
  location_id: string;
  target_volunteers: number;
  allocated_hours: number;
  start_date: string;
  end_date: string;
  economic_value_per_hour: number;
}

interface EditOpportunityForm extends CreateOpportunityForm {
  status: string;
}

function createInitialForm(): CreateOpportunityForm {
  return {
    title: "",
    location_id: "",
    target_volunteers: 15,
    allocated_hours: 30,
    start_date: todayRiyadhIso(),
    end_date: offsetRiyadhIso(15),
    economic_value_per_hour: 35.0,
  };
}

export function VolunteersView() {
  const activeOrg = useActiveOrg();
  const { locale, t } = useLanguage();
  const { getReferenceOptions, quickCreateReference } = useMasterData();
  const isAr = locale === "ar";

  const [data, setData] = useState<VolunteerDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // New Opportunity Drawer State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState<CreateOpportunityForm>(createInitialForm);

  // Official Volunteer Certificate Drawer State
  const [selectedOppForCert, setSelectedOppForCert] =
    useState<VolunteerOpportunityItem | null>(null);
  const [certVolunteerName, setCertVolunteerName] = useState("");
  const [isCertModalOpen, setIsCertModalOpen] = useState(false);

  // Edit Opportunity Drawer State
  const [editingOpp, setEditingOpp] = useState<VolunteerOpportunityItem | null>(
    null
  );
  const [submittingEditOpp, setSubmittingEditOpp] = useState(false);
  const [editOppForm, setEditOppForm] = useState<EditOpportunityForm>({
    title: "",
    location_id: "",
    target_volunteers: 15,
    allocated_hours: 30,
    start_date: "",
    end_date: "",
    economic_value_per_hour: 35.0,
    status: "open",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest("/tenant/volunteers");
      if (res?.success) {
        setData(res.data as VolunteerDataResponse);
      }
    } catch (err) {
      console.error("Failed to load volunteers data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiRequest("/tenant/volunteers")
      .then((res) => {
        if (active && res?.success) {
          setData(res.data as VolunteerDataResponse);
        }
      })
      .catch((err) => {
        console.error("Failed to load volunteers data", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenCertificate = (opp: VolunteerOpportunityItem) => {
    setSelectedOppForCert(opp);
    setIsCertModalOpen(true);
  };

  const handleOpenEditOpp = (opp: VolunteerOpportunityItem) => {
    setEditingOpp(opp);
    setEditOppForm({
      title: opp.title,
      location_id: (opp as any).location_id ? String((opp as any).location_id) : "",
      target_volunteers: opp.target_volunteers,
      allocated_hours: opp.allocated_hours,
      start_date: opp.start_date,
      end_date: opp.end_date,
      economic_value_per_hour: Number(opp.economic_value_per_hour) || 35.0,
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
      if (res?.success) {
        setEditingOpp(null);
        await fetchData();
      }
    } catch (err) {
      console.error("Failed to update opportunity", err);
    } finally {
      setSubmittingEditOpp(false);
    }
  };

  const handleCreateOpportunity = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest("/tenant/volunteers", {
        method: "POST",
        body: JSON.stringify(form),
      });
      if (res?.success) {
        setIsModalOpen(false);
        setForm(createInitialForm());
        await fetchData();
      }
    } catch (err) {
      console.error("Failed to create opportunity", err);
    } finally {
      setSubmitting(false);
    }
  };

  const getStatusMeta = (
    status: string
  ): { tone: NonNullable<BadgeProps["tone"]>; label: string } => {
    switch (status) {
      case "open":
        return { tone: "success", label: t("volunteers.status_open") };
      case "in_progress":
        return { tone: "info", label: t("volunteers.status_in_progress") };
      case "completed":
        return { tone: "brand", label: t("volunteers.status_completed") };
      case "canceled":
      case "cancelled":
        return { tone: "danger", label: t("volunteers.status_canceled") };
      default:
        return {
          tone: "neutral",
          label: isAr ? "غير محدد" : "Unspecified",
        };
    }
  };

  const filteredOpportunities =
    data?.opportunities.filter((opp) =>
      opp.title.toLowerCase().includes(searchQuery.toLowerCase())
    ) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={<Users2 className="w-5 h-5" />}
        title={t("volunteers.title")}
        actions={
          <>
            <Button onClick={() => setIsModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>{t("volunteers.add_opportunity")}</span>
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchData}
              disabled={loading}
              aria-label={t("common.refresh")}
              title={t("common.refresh")}
            >
              <RefreshCw
                className={cn("w-4 h-4", loading && "animate-spin")}
              />
            </Button>
          </>
        }
      />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={t("volunteers.metric_opportunities")}
          value={data?.metrics.total_opportunities ?? 0}
          icon={<Calendar className="w-5 h-5" />}
          tone="navy"
        />
        <KpiCard
          label={t("volunteers.metric_volunteers")}
          value={data?.metrics.total_volunteers ?? 0}
          icon={<Users2 className="w-5 h-5" />}
          tone="emerald"
        />
        <KpiCard
          label={t("volunteers.metric_hours")}
          value={data?.metrics.total_hours ?? 0}
          icon={<Clock className="w-5 h-5" />}
          tone="sky"
        />
        <KpiCard
          label={t("volunteers.metric_economic_impact")}
          value={Number(data?.metrics.total_economic_impact ?? 0).toLocaleString()}
          unit={t("common.sar")}
          icon={<TrendingUp className="w-5 h-5" />}
          tone="amber"
        />
      </div>

      {/* Opportunities List */}
      <SurfaceCard className="p-0 overflow-hidden">
        <div className="p-4 border-b border-line flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <Field
            label={t("common.search")}
            className="w-full sm:w-72"
          >
            <div className="relative">
              <Search className="w-4 h-4 absolute inset-y-0 start-3 my-auto text-ink-muted pointer-events-none" />
              <Input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("volunteers.opportunity_title")}
                className="ps-9"
              />
            </div>
          </Field>
          <Badge tone="brand">{t("volunteers.rate_per_hour")}</Badge>
        </div>

        {loading ? (
          <div className="py-14 text-center text-sm text-ink-muted">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-brand" />
            <span>{t("common.loading")}</span>
          </div>
        ) : filteredOpportunities.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={Users2}
              title={
                searchQuery
                  ? isAr
                    ? "لا توجد نتائج مطابقة"
                    : "No matching opportunities"
                  : isAr
                  ? "لا توجد فرص تطوعية"
                  : "No volunteer opportunities"
              }
              description={
                searchQuery
                  ? isAr
                    ? "جرّب البحث بكلمة أخرى أو امسح حقل البحث."
                    : "Try a different keyword or clear the search filter."
                  : isAr
                  ? "اطرح أول فرصة تطوعية لبدء احتساب الساعات والعائد الاقتصادي."
                  : "Create your first opportunity to track hours and economic impact."
              }
              action={
                searchQuery ? (
                  <Button
                    variant="secondary"
                    onClick={() => setSearchQuery("")}
                  >
                    {isAr ? "مسح البحث" : "Clear search"}
                  </Button>
                ) : (
                  <Button onClick={() => setIsModalOpen(true)}>
                    <Plus className="w-4 h-4" />
                    <span>{t("volunteers.add_opportunity")}</span>
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <DataTable<VolunteerOpportunityItem>
            data={filteredOpportunities}
            loading={loading}
            getRowId={(opp) => opp.id}
            isAr={isAr}
            searchable
            searchPlaceholder={isAr ? "بحث بعنوان الفرصة التطوعية..." : "Search opportunity title..."}
            searchFilter={(opp, q) => opp.title.toLowerCase().includes(q)}
            defaultSort={{ key: "start_date", dir: "desc" }}
            pageSize={15}
            columns={
              [
                {
                  key: "title",
                  header: t("volunteers.opportunity_title"),
                  sticky: "start",
                  sortable: true,
                  sortValue: (o) => o.title,
                  mobileRole: "title",
                  render: (o) => (
                    <span className="font-semibold text-ink block truncate max-w-[220px]" title={o.title}>
                      {o.title}
                    </span>
                  ),
                },
                {
                  key: "target_volunteers",
                  header: t("volunteers.target_volunteers"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (o) => o.target_volunteers,
                  mobileRole: "field",
                  render: (o) => <span className="font-mono font-semibold text-ink-soft">{o.target_volunteers}</span>,
                },
                {
                  key: "allocated_hours",
                  header: t("volunteers.allocated_hours"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (o) => o.allocated_hours,
                  mobileRole: "field",
                  render: (o) => <span className="font-mono font-semibold text-ink-soft">{o.allocated_hours}</span>,
                },
                {
                  key: "start_date",
                  header: t("volunteers.start_date"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (o) => o.start_date,
                  mobileRole: "subtitle",
                  render: (o) => (
                    <span className="font-mono text-ink-muted">
                      {isAr ? formatArabicDate(o.start_date) : o.start_date}
                    </span>
                  ),
                },
                {
                  key: "economic_value",
                  header: t("volunteers.economic_value"),
                  align: "end",
                  nowrap: true,
                  sortable: true,
                  sortValue: (o) => o.target_volunteers * o.allocated_hours * o.economic_value_per_hour,
                  mobileRole: "field",
                  render: (o) => (
                    <SarAmount
                      value={o.target_volunteers * o.allocated_hours * o.economic_value_per_hour}
                      isAr={isAr}
                      className="font-semibold text-success"
                    />
                  ),
                },
                {
                  key: "status",
                  header: t("common.status"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (o) => o.status,
                  mobileRole: "badge",
                  render: (o) => {
                    const statusMeta = getStatusMeta(o.status);
                    return <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>;
                  },
                },
              ] as DataTableColumn<VolunteerOpportunityItem>[]
            }
            renderRowActions={(opp) => ({
              primary: {
                id: "certificate",
                label: t("volunteers.issue_certificate"),
                icon: <Award className="w-3.5 h-3.5" />,
                onClick: () => handleOpenCertificate(opp),
              },
              secondary: [
                {
                  id: "edit",
                  label: t("common.edit") || (isAr ? "تعديل" : "Edit"),
                  icon: <Pencil className="w-3.5 h-3.5 text-brand" />,
                  onClick: () => handleOpenEditOpp(opp),
                },
              ],
            })}
          />
        )}
      </SurfaceCard>

      <VolunteerEngagementPanels
        isAr={isAr}
        opportunities={data?.opportunities ?? []}
        registrations={(data as any)?.registrations ?? []}
        attendanceLogs={(data as any)?.attendance_logs ?? []}
        partnerships={(data as any)?.partnerships ?? []}
        onChanged={() => void fetchData()}
      />

      {/* Drawer: Create Volunteer Opportunity */}
      <Drawer
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={t("volunteers.add_opportunity")}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setIsModalOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="create-opportunity-form"
              disabled={submitting}
            >
              {submitting ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form
          id="create-opportunity-form"
          onSubmit={handleCreateOpportunity}
          className="space-y-4"
        >
          <p className="text-xs text-ink-muted">
            {isAr ? "الحقول المعلّمة بـ * إلزامية" : "Fields marked with * are required"}
          </p>
          <Field label={t("volunteers.opportunity_title")} required>
            <Input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("volunteers.target_volunteers")} required>
              <Input
                type="number"
                min={1}
                required
                value={form.target_volunteers}
                onChange={(e) =>
                  setForm({
                    ...form,
                    target_volunteers: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="font-mono"
              />
            </Field>
            <Field label={t("volunteers.allocated_hours")} required>
              <Input
                type="number"
                min={1}
                required
                value={form.allocated_hours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    allocated_hours: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="font-mono"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("volunteers.start_date")} required>
              <Input
                type="date"
                required
                value={form.start_date}
                onChange={(e) =>
                  setForm({ ...form, start_date: e.target.value })
                }
                className="font-mono"
              />
            </Field>
            <Field label={t("volunteers.end_date")} required>
              <Input
                type="date"
                required
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="font-mono"
              />
            </Field>
          </div>
          <Field label={isAr ? "موقع الفرصة التطوعية" : "Opportunity Location"}>
            <SearchableSelect
              options={getReferenceOptions("volunteer_location", undefined, "id")}
              value={form.location_id}
              onChange={(val) => setForm({ ...form, location_id: val })}
              placeholder={isAr ? "اختر الموقع..." : "Select location..."}
              isAr={isAr}
              onQuickCreate={(name) => quickCreateReference("volunteer_location", name, undefined, "id")}
            />
          </Field>
        </form>
      </Drawer>

      {/* Drawer: Edit Volunteer Opportunity */}
      <Drawer
        open={editingOpp !== null}
        onClose={() => setEditingOpp(null)}
        title={isAr ? "تعديل الفرصة التطوعية" : "Edit Opportunity"}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingOpp(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form="edit-opportunity-form"
              disabled={submittingEditOpp}
            >
              {submittingEditOpp ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form
          id="edit-opportunity-form"
          onSubmit={handleUpdateOpportunity}
          className="space-y-4"
        >
          <p className="text-xs text-ink-muted">
            {isAr ? "الحقول المعلّمة بـ * إلزامية" : "Fields marked with * are required"}
          </p>
          <Field label={t("volunteers.opportunity_title")} required>
            <Input
              type="text"
              required
              value={editOppForm.title}
              onChange={(e) =>
                setEditOppForm({ ...editOppForm, title: e.target.value })
              }
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("volunteers.target_volunteers")} required>
              <Input
                type="number"
                min={1}
                required
                value={editOppForm.target_volunteers}
                onChange={(e) =>
                  setEditOppForm({
                    ...editOppForm,
                    target_volunteers: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="font-mono"
              />
            </Field>
            <Field label={t("volunteers.allocated_hours")} required>
              <Input
                type="number"
                min={1}
                required
                value={editOppForm.allocated_hours}
                onChange={(e) =>
                  setEditOppForm({
                    ...editOppForm,
                    allocated_hours: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="font-mono"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field
              label={
                isAr
                  ? "القيمة الاقتصادية للساعة (ر.س)"
                  : "Hourly Economic Value (SAR)"
              }
              required
            >
              <Input
                type="number"
                min={0}
                step={0.5}
                required
                value={editOppForm.economic_value_per_hour}
                onChange={(e) =>
                  setEditOppForm({
                    ...editOppForm,
                    economic_value_per_hour: parseFloat(e.target.value) || 0,
                  })
                }
                className="font-mono"
              />
            </Field>
            <Field label={t("common.status")}>
              <Select
                value={editOppForm.status}
                onChange={(e) =>
                  setEditOppForm({ ...editOppForm, status: e.target.value })
                }
              >
                <option value="open">{t("volunteers.status_open")}</option>
                <option value="in_progress">
                  {t("volunteers.status_in_progress")}
                </option>
                <option value="completed">
                  {t("volunteers.status_completed")}
                </option>
                <option value="cancelled">
                  {t("volunteers.status_canceled")}
                </option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("volunteers.start_date")} required>
              <Input
                type="date"
                required
                value={editOppForm.start_date}
                onChange={(e) =>
                  setEditOppForm({ ...editOppForm, start_date: e.target.value })
                }
                className="font-mono"
              />
            </Field>
            <Field label={t("volunteers.end_date")} required>
              <Input
                type="date"
                required
                value={editOppForm.end_date}
                onChange={(e) =>
                  setEditOppForm({ ...editOppForm, end_date: e.target.value })
                }
                className="font-mono"
              />
            </Field>
          </div>
        </form>
      </Drawer>

      {/* Drawer: Printable Official Volunteer Certificate */}
      <Drawer
        open={isCertModalOpen && selectedOppForCert !== null}
        onClose={() => setIsCertModalOpen(false)}
        title={t("volunteers.certificate_title")}
        className="max-w-2xl print:max-w-none print:shadow-none"
        footer={
          <div className="flex items-center justify-end gap-2 print:hidden">
            <Button
              variant="secondary"
              onClick={() => setIsCertModalOpen(false)}
            >
              {t("common.cancel")}
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>{t("volunteers.print_certificate")}</span>
            </Button>
          </div>
        }
      >
        {selectedOppForCert && (
          <div className="space-y-5">
            {/* Editable Volunteer Name Bar for Print Customization */}
            <div className="print:hidden p-3.5 bg-surface-muted border border-line rounded-card">
              <Field
                label={t("volunteers.volunteer_name")}
                hint={t("volunteers.volunteer_name_edit_hint")}
              >
                <Input
                  type="text"
                  value={
                    certVolunteerName || t("volunteers.default_volunteer_name")
                  }
                  onChange={(e) => setCertVolunteerName(e.target.value)}
                  className="font-semibold"
                />
              </Field>
            </div>

            {/* Official Certificate Parchment */}
            <div className="border-4 border-double border-warning/40 rounded-card p-6 bg-warning-soft/30 space-y-6 text-center">
              {/* Certificate Top Header */}
              <div className="flex items-start justify-between border-b border-warning/30 pb-4 text-start gap-4">
                <div>
                  <h4 className="text-xs font-bold text-ink">
                    {t("volunteers.country_ksa")}
                  </h4>
                  <p className="text-2xs text-ink-muted">
                    {t("volunteers.ncnp_center_name")}
                  </p>
                  <h3 className="text-sm font-bold text-brand mt-1">
                    {t("brand.name")}
                  </h3>
                  <span className="text-2xs font-mono text-ink-muted">
                    {t("volunteers.license_prefix")} {activeOrg?.license_number || "—"}
                  </span>
                </div>
                <div className="text-end shrink-0">
                  <div className="w-16 h-16 border border-warning/30 rounded-control flex items-center justify-center bg-surface shadow-card ms-auto">
                    <QrCode className="w-12 h-12 text-ink" />
                  </div>
                  <span className="text-2xs font-mono text-ink-muted block mt-1">
                    VOL-CERT-2026-{selectedOppForCert.id}
                  </span>
                </div>
              </div>

              {/* Title */}
              <div className="space-y-1 py-1">
                <span className="text-2xs font-semibold text-warning block">
                  {t("volunteers.cert_official_title")}
                </span>
                <h2 className="text-xl md:text-2xl font-semibold text-ink">
                  {t("volunteers.certificate_title")}
                </h2>
              </div>

              {/* Body Text */}
              <div className="space-y-4 text-xs text-ink-soft leading-relaxed max-w-lg mx-auto">
                <p>{t("volunteers.cert_acknowledgement_pre")}</p>
                <div className="text-lg font-bold text-ink border-b-2 border-warning/60 pb-1 px-4 inline-block font-serif">
                  {certVolunteerName || t("volunteers.default_volunteer_name")}
                </div>
                <p className="text-ink-muted text-xs">
                  {t("volunteers.cert_acknowledgement_post")}
                </p>
                <div className="p-2.5 rounded-control bg-surface border border-line text-xs font-bold text-ink inline-block">
                  {selectedOppForCert.title}
                </div>
              </div>

              {/* Verified Volunteer Metrics Grid */}
              <div className="grid grid-cols-3 gap-3 bg-surface p-3.5 rounded-card border border-line shadow-card text-center max-w-lg mx-auto">
                <div>
                  <span className="text-2xs font-medium text-ink-muted block">
                    {t("volunteers.allocated_hours")}
                  </span>
                  <span className="text-sm font-bold font-mono text-info block mt-0.5 tabular-nums">
                    {selectedOppForCert.allocated_hours}{" "}
                    {t("volunteers.hours_label")}
                  </span>
                </div>
                <div>
                  <span className="text-2xs font-medium text-ink-muted block">
                    {t("volunteers.impact_value")}
                  </span>
                  <span className="text-sm font-bold font-mono text-success block mt-0.5 tabular-nums">
                    {Number(
                      selectedOppForCert.allocated_hours *
                        selectedOppForCert.economic_value_per_hour
                    ).toLocaleString()}{" "}
                    {t("common.sar")}
                  </span>
                </div>
                <div>
                  <span className="text-2xs font-medium text-ink-muted block">
                    {t("volunteers.rate_per_hour")}
                  </span>
                  <span className="text-sm font-bold font-mono text-ink block mt-0.5 tabular-nums">
                    {selectedOppForCert.economic_value_per_hour}{" "}
                    {t("common.sar")}
                  </span>
                </div>
              </div>

              {/* Legal / MHRSD Compliance Note */}
              <div className="flex items-center justify-center gap-1.5 text-2xs text-ink-muted font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 text-warning shrink-0" />
                <span>{t("volunteers.cert_disclaimer")}</span>
              </div>

              {/* Triple Signatures & Seal */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-warning/30 text-center">
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("volunteers.unit_volunteer_head")}
                  </span>
                  <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                  <span className="text-2xs text-ink-muted block font-mono">
                    {t("volunteers.approve_hours")}
                  </span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("hr.ceo_signature")}
                  </span>
                  <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                  <span className="text-2xs text-ink-muted block font-mono">
                    {t("volunteers.official_endorsement")}
                  </span>
                </div>
                <div className="space-y-4">
                  <span className="text-2xs font-semibold text-ink-soft block">
                    {t("volunteers.official_seal")}
                  </span>
                  <div className="w-14 h-14 border border-warning/50 rounded-full mx-auto flex items-center justify-center text-2xs text-warning font-mono bg-warning-soft">
                    {t("volunteers.verified_seal")}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
