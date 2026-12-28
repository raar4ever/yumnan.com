"use client";
import { todayRiyadhIso } from "../../lib/formatDate";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Camera, CheckCircle2, Package, QrCode, RefreshCw, Search, ShieldCheck, UserCheck } from "lucide-react";
import { CameraCodeScanner } from "../ui/CameraCodeScanner";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";

const ID_METHOD_LABELS: Record<string, string> = {
  pickup_code: "كود مستحق",
  beneficiary_card: "بطاقة مستفيد",
  national_id: "هوية/إقامة",
};

const PROFILE_FIELD_LABELS: Record<string, string> = {
  full_name: "الاسم الكامل",
  phone: "رقم الجوال",
  secondary_phone: "الجوال البديل",
  email: "البريد الإلكتروني",
  city: "المدينة",
  district: "الحي",
  street: "الشارع",
  housing_type: "نوع السكن",
  monthly_income: "الدخل الشهري",
  monthly_rent_amount: "قيمة الإيجار الشهري",
  iban: "رقم الآيبان",
  bank_name: "اسم البنك",
};

const HOUSING_VALUE_LABELS: Record<string, string> = {
  owned: "ملك",
  rented: "إيجار",
  with_relatives: "عند أقارب",
  charity: "سكن خيري",
  other: "أخرى",
};

function formatProfileFieldValue(key: string, val: unknown): string {
  if (val === null || val === undefined || val === "") return "غير مسجل";
  const str = String(val);
  if (key === "housing_type") return HOUSING_VALUE_LABELS[str] || str;
  if (key === "monthly_income" || key === "monthly_rent_amount") {
    const num = Number(val);
    return Number.isFinite(num) ? `${num.toLocaleString("en-US")} ر.س` : str;
  }
  return str;
}

interface BeneficiaryOption {
  id: number;
  file_number: string;
  full_name: string;
  status: string;
}

export function BeneficiaryPickupPanel({
  beneficiaries,
  onMutated,
}: {
  beneficiaries: BeneficiaryOption[];
  onMutated?: () => void;
}) {
  const { data: master, getReferenceOptions, quickCreateReference } = useMasterData();
  const [entitlements, setEntitlements] = useState<any[]>([]);
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [profileRequests, setProfileRequests] = useState<any[]>([]);
  const [canDeliver, setCanDeliver] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Code scanner / lookup state
  const [scanCode, setScanCode] = useState("");
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  // Issue entitlement form
  const [issueForm, setIssueForm] = useState({
    beneficiary_id: "",
    entitlement_type: "in_kind_basket" as "in_kind_basket" | "cash_disbursement",
    basket_template_id: "",
    title: "",
    inventory_item_id: "",
    warehouse_id: "",
    quantity: "1",
    amount: "",
    pickup_date: todayRiyadhIso(),
    pickup_time_window: "",
    pickup_location: "",
  });

  // Update verification status form
  const [statusForm, setStatusForm] = useState({
    beneficiary_id: "",
    status: "active",
    rejection_reason: "",
    correction_instructions: "",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [entRes, reqRes, permRes] = await Promise.all([
        apiRequest<{ success?: boolean; data?: { entitlements: any[]; inventory_items: any[] } }>("/tenant/beneficiaries/entitlements"),
        apiRequest<{ success?: boolean; data?: any[] }>("/tenant/beneficiaries/profile-requests"),
        apiRequest<{ success?: boolean; permissions?: string[] }>("/tenant/my-permissions").catch(() => null),
      ]);
      if (entRes?.data) {
        setEntitlements(entRes.data.entitlements || []);
        setInventoryItems(entRes.data.inventory_items || []);
      }
      if (reqRes?.data) {
        setProfileRequests(reqRes.data || []);
      }
      if (Array.isArray(permRes?.permissions)) {
        setCanDeliver(permRes.permissions.includes("distribution.approve"));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
    const onRoleChanged = () => {
      setCanDeliver(false);
      setLookupResult(null);
      void loadAll();
    };
    window.addEventListener("yumnan:role-changed", onRoleChanged);
    window.addEventListener("yumnan:permissions-updated", onRoleChanged);
    return () => {
      window.removeEventListener("yumnan:role-changed", onRoleChanged);
      window.removeEventListener("yumnan:permissions-updated", onRoleChanged);
    };
  }, [loadAll]);

  useEffect(() => {
    if (loading || profileRequests.length === 0) return;
    if (typeof window !== "undefined" && sessionStorage.getItem("yumnan_beneficiaries_scroll") === "profile-requests") {
      sessionStorage.removeItem("yumnan_beneficiaries_scroll");
      window.setTimeout(() => {
        const el = document.getElementById("profile-requests-section");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [loading, profileRequests.length]);

  const performLookup = useCallback(async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    setFeedback(null);
    setLookupResult(null);
    setBusy(true);
    try {
      const res = await apiRequest<any>(`/tenant/beneficiaries/lookup-code?code=${encodeURIComponent(trimmed)}`);
      setLookupResult(res);
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "لم يُعثر على الكود أو رقم الهوية." });
    } finally {
      setBusy(false);
    }
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLookup(scanCode);
  };

  const handleCameraDetected = useCallback(
    (code: string) => {
      setCameraOpen(false);
      setScanCode(code);
      void performLookup(code);
    },
    [performLookup]
  );

  const handleConfirmPickup = async (pickupCode: string, identificationMethod?: string) => {
    setFeedback(null);
    setBusy(true);
    try {
      const method = identificationMethod || lookupResult?.identification_method || "pickup_code";
      const res = await apiRequest<any>("/tenant/beneficiaries/redeem", {
        method: "POST",
        body: JSON.stringify({
          pickup_code: pickupCode,
          identification_method: method,
        }),
      });
      if (res?.data?.entitlement) {
        const updated = res.data.entitlement;
        setEntitlements((prev) =>
          prev.map((row) =>
            row.id === updated.id || row.pickup_code === updated.pickup_code
              ? {
                  ...row,
                  ...updated,
                  journal_entry: res.data.journal_entry_number
                    ? { entry_number: res.data.journal_entry_number }
                    : row.journal_entry,
                }
              : row
          )
        );
      }
      setFeedback({
        ok: true,
        text: `${res.message}${res?.data?.journal_entry_number ? ` (قيد: ${res.data.journal_entry_number})` : ""}`,
      });
      setLookupResult(null);
      setScanCode("");
      await loadAll();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("yumnan:notifications-updated"));
      }
      onMutated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّر تأكيد التسليم." });
    } finally {
      setBusy(false);
    }
  };

  const handleIssueEntitlement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);
    try {
      const res = await apiRequest<any>("/tenant/beneficiaries/entitlements", {
        method: "POST",
        body: JSON.stringify({
          beneficiary_id: Number(issueForm.beneficiary_id),
          entitlement_type: issueForm.entitlement_type,
          basket_template_id: issueForm.basket_template_id ? Number(issueForm.basket_template_id) : null,
          title: issueForm.title,
          inventory_item_id: issueForm.entitlement_type === "in_kind_basket" ? Number(issueForm.inventory_item_id) : null,
          warehouse_id: issueForm.warehouse_id ? Number(issueForm.warehouse_id) : null,
          quantity: Number(issueForm.quantity) || 1,
          amount: issueForm.amount ? Number(issueForm.amount) : 0,
          pickup_date: issueForm.pickup_date,
          pickup_time_window: issueForm.pickup_time_window,
          pickup_location: issueForm.pickup_location,
        }),
      });
      setFeedback({ ok: true, text: res.message });
      setIssueForm((prev) => ({ ...prev, title: "", amount: "" }));
      await loadAll();
      onMutated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّر إصدار المستحق." });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusForm.beneficiary_id) return;
    setFeedback(null);
    setBusy(true);
    try {
      const res = await apiRequest<any>(`/tenant/beneficiaries/${statusForm.beneficiary_id}/status`, {
        method: "PUT",
        body: JSON.stringify({
          status: statusForm.status,
          rejection_reason: statusForm.rejection_reason || null,
          correction_instructions: statusForm.correction_instructions || null,
        }),
      });
      setFeedback({ ok: true, text: res.message });
      setStatusForm((prev) => ({ ...prev, rejection_reason: "", correction_instructions: "" }));
      onMutated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّر تحديث الحالة." });
    } finally {
      setBusy(false);
    }
  };

  const handleReviewProfileReq = async (id: number, decision: "approved" | "rejected") => {
    setFeedback(null);
    setBusy(true);
    try {
      const res = await apiRequest<any>(`/tenant/beneficiaries/profile-requests/${id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      setFeedback({ ok: true, text: res.message });
      await loadAll();
      onMutated?.();
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّرت مراجعة الطلب." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`p-3.5 rounded-control border text-xs font-medium ${
            feedback.ok
              ? "bg-success-soft border-success/25 text-success"
              : "bg-danger-soft border-danger/25 text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* 1. Scan / Enter Pickup Code or Beneficiary Card Code */}
      <SurfaceCard className="space-y-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-brand" />
            <h3 className="text-sm font-semibold text-ink">مسح باركود / إدخال كود الاستلام لتأكيد التسليم</h3>
          </div>
          <Button variant="secondary" size="icon" onClick={loadAll} aria-label="تحديث البيانات">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>

        {!canDeliver ? (
          <div className="p-3.5 rounded-control bg-surface-muted border border-line text-xs text-ink-muted">
            صلاحية المسح بالكاميرا وتأكيد التسليم مقتصرة على دور <strong>مسؤول التوزيع والتسليمات</strong> فقط.
          </div>
        ) : (
        <>
        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-2.5">
          <input
            dir="ltr"
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            placeholder="كود الاستلام (PKP) أو البطاقة (YMN-CRD) أو الهوية/الإقامة"
            className="flex-1 px-3 py-2 rounded-control border border-line bg-surface font-mono text-xs text-end"
          />
          <div className="flex items-center gap-2">
            <Button type="button" variant="secondary" size="sm" onClick={() => setCameraOpen(true)}>
              <Camera className="w-3.5 h-3.5" />
              <span>مسح بالكاميرا</span>
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              <Search className="w-3.5 h-3.5" />
              <span>تحقق</span>
            </Button>
          </div>
        </form>

        {cameraOpen && (
          <CameraCodeScanner onDetected={handleCameraDetected} onClose={() => setCameraOpen(false)} />
        )}
        </>
        )}

        {lookupResult?.match_type === "entitlement" && lookupResult.data?.entitlement && (
          <div className="p-4 rounded-control bg-surface-muted border border-line text-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-ink">{lookupResult.data.entitlement.title}</span>
              <Badge tone={lookupResult.data.entitlement.status === "delivered" ? "success" : "warning"}>
                {lookupResult.data.entitlement.status === "delivered" ? "تم التسليم مسبقاً" : "جاهز للتسليم"}
              </Badge>
            </div>
            <p className="text-ink-soft">
              المستفيد: <strong>{lookupResult.data.beneficiary?.full_name}</strong> ({lookupResult.data.beneficiary?.file_number})
            </p>
            <p className="text-ink-muted font-mono">
              الكود: {lookupResult.data.entitlement.pickup_code} | الكمية: {lookupResult.data.entitlement.quantity}
              {Number(lookupResult.data.entitlement.amount) > 0 ? ` | القيمة: ${Number(lookupResult.data.entitlement.amount).toLocaleString()} ر.س` : ""}
            </p>
            {lookupResult.data.entitlement.status === "ready" && (
              <Button
                variant="accent"
                size="sm"
                disabled={busy}
                onClick={() => handleConfirmPickup(lookupResult.data.entitlement.pickup_code, "pickup_code")}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تأكيد التسليم والخصم التلقائي</span>
              </Button>
            )}
          </div>
        )}

        {(lookupResult?.match_type === "beneficiary_card" || lookupResult?.match_type === "national_id") && (
          <div className="p-4 rounded-control bg-surface-muted border border-line text-xs space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-semibold text-ink">
                {lookupResult.data.beneficiary?.full_name} ({lookupResult.data.beneficiary?.file_number})
              </p>
              <div className="flex items-center gap-2">
                {lookupResult.data.beneficiary?.national_id_masked && (
                  <span className="font-mono text-2xs text-ink-muted" dir="ltr">
                    {lookupResult.data.beneficiary.national_id_masked}
                  </span>
                )}
                <Badge tone="brand">
                  {lookupResult.match_type === "national_id" ? "تعريف: هوية/إقامة" : "تعريف: بطاقة مستفيد"}
                </Badge>
              </div>
            </div>
            {!lookupResult.data.ready_entitlements?.length ? (
              <p className="text-ink-muted">لا توجد مستحقات جاهزة للتسليم لهذا المستفيد حالياً.</p>
            ) : (
              <div className="space-y-2">
                {lookupResult.data.ready_entitlements.map((e: any) => (
                  <div key={e.id} className="p-3 rounded-control bg-surface border border-line flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">{e.title}</p>
                      <p className="font-mono text-2xs text-ink-muted">{e.pickup_code}</p>
                    </div>
                    <Button
                      variant="accent"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        handleConfirmPickup(
                          e.pickup_code,
                          lookupResult.identification_method || lookupResult.match_type
                        )
                      }
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تأكيد التسليم</span>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </SurfaceCard>

      {/* 2. Issue Ready Basket / Cash Pickup Code + Update Verification Status */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SurfaceCard className="space-y-3.5">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
            <Package className="w-4 h-4 text-ink-muted" />
            <span>إصدار سلة جاهزة أو مستحق استلام بكود مستقل</span>
          </h3>
          <form onSubmit={handleIssueEntitlement} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-ink-soft mb-1">المستفيد</label>
                <select
                  required
                  value={issueForm.beneficiary_id}
                  onChange={(e) => setIssueForm({ ...issueForm, beneficiary_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                >
                  <option value="">اختر مستفيداً</option>
                  {beneficiaries.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.full_name} ({b.file_number})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink-soft mb-1">نوع المستحق</label>
                <select
                  value={issueForm.entitlement_type}
                  onChange={(e) => setIssueForm({ ...issueForm, entitlement_type: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                >
                  <option value="in_kind_basket">سلة عينية (خصم مخزون)</option>
                  <option value="cash_disbursement">دفعة نقدية (سند وقيد)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium text-ink-soft mb-1">وصف الإعانة / قالب السلة</label>
              <SearchableSelect
                options={getReferenceOptions("basket_template", undefined, "id")}
                value={issueForm.basket_template_id}
                onChange={(val, opt) =>
                  setIssueForm({ ...issueForm, basket_template_id: val, title: opt?.label || "" })
                }
                placeholder="اختر وصف الإعانة من القوالب..."
                isAr={true}
                required
                onQuickCreate={(name) => quickCreateReference("basket_template", name, undefined, "id")}
              />
            </div>

            {issueForm.entitlement_type === "in_kind_basket" ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-medium text-ink-soft mb-1">الصنف المستودعي</label>
                  <select
                    required
                    value={issueForm.inventory_item_id}
                    onChange={(e) => setIssueForm({ ...issueForm, inventory_item_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                  >
                    <option value="">اختر صنفاً</option>
                    {inventoryItems.map((it) => (
                      <option key={it.id} value={it.id}>
                        {it.item_name} (متاح: {it.current_stock})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-ink-soft mb-1">الكمية</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={issueForm.quantity}
                    onChange={(e) => setIssueForm({ ...issueForm, quantity: e.target.value })}
                    className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block font-medium text-ink-soft mb-1">المبلغ (ر.س)</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={issueForm.amount}
                  onChange={(e) => setIssueForm({ ...issueForm, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block font-medium text-ink-soft mb-1">تاريخ الاستلام</label>
                <input
                  type="date"
                  value={issueForm.pickup_date}
                  onChange={(e) => setIssueForm({ ...issueForm, pickup_date: e.target.value })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-ink-soft mb-1">الفترة</label>
                <SearchableSelect
                  options={getReferenceOptions("pickup_slot", undefined, "name_ar")}
                  value={issueForm.pickup_time_window}
                  onChange={(val) => setIssueForm({ ...issueForm, pickup_time_window: val })}
                  placeholder="اختر الفترة..."
                  isAr={true}
                  onQuickCreate={(name) => quickCreateReference("pickup_slot", name, undefined, "name_ar")}
                />
              </div>
              <div>
                <label className="block font-medium text-ink-soft mb-1">مكان الاستلام (المستودع)</label>
                <SearchableSelect
                  options={master.warehouses.map((w) => ({
                    value: String(w.id),
                    label: w.name,
                  }))}
                  value={issueForm.warehouse_id}
                  onChange={(val, opt) =>
                    setIssueForm({ ...issueForm, warehouse_id: val, pickup_location: opt?.label || "" })
                  }
                  placeholder="اختر المستودع..."
                  isAr={true}
                />
              </div>
            </div>

            <Button type="submit" variant="primary" size="sm" disabled={busy}>
              <span>إصدار كود استلام مستقل</span>
            </Button>
          </form>
        </SurfaceCard>

        {/* Update Beneficiary Verification Status */}
        <SurfaceCard className="space-y-3.5">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-ink-muted" />
            <span>حالة تحقق ملف المستفيد وإشعاره</span>
          </h3>
          <form onSubmit={handleUpdateStatus} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-ink-soft mb-1">المستفيد</label>
                <select
                  required
                  value={statusForm.beneficiary_id}
                  onChange={(e) => setStatusForm({ ...statusForm, beneficiary_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                >
                  <option value="">اختر مستفيداً</option>
                  {beneficiaries.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.full_name} ({b.file_number})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-ink-soft mb-1">الحالة الجديدة</label>
                <select
                  value={statusForm.status}
                  onChange={(e) => setStatusForm({ ...statusForm, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                >
                  <option value="pending_verification">قيد التحقق</option>
                  <option value="active">مفعّل</option>
                  <option value="missing_documents">ناقص مستندات</option>
                  <option value="rejected">مرفوض</option>
                  <option value="suspended">موقوف</option>
                </select>
              </div>
            </div>

            {(statusForm.status === "rejected" || statusForm.status === "missing_documents") && (
              <>
                <div>
                  <label className="block font-medium text-ink-soft mb-1">السبب (يظهر للمستفيد)</label>
                  <input
                    required
                    value={statusForm.rejection_reason}
                    onChange={(e) => setStatusForm({ ...statusForm, rejection_reason: e.target.value })}
                    className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                  />
                </div>
                <div>
                  <label className="block font-medium text-ink-soft mb-1">المطلوب للتصحيح أو إعادة التقديم</label>
                  <input
                    value={statusForm.correction_instructions}
                    onChange={(e) => setStatusForm({ ...statusForm, correction_instructions: e.target.value })}
                    className="w-full px-3 py-2 rounded-control border border-line bg-surface"
                  />
                </div>
              </>
            )}

            <Button type="submit" variant="secondary" size="sm" disabled={busy}>
              <UserCheck className="w-3.5 h-3.5" />
              <span>حفظ الحالة وإشعار المستفيد</span>
            </Button>
          </form>
        </SurfaceCard>
      </div>

      {/* 3. Entitlements Log */}
      <SurfaceCard className="p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">سجل أكواد الاستلام والمستحقات ({entitlements.length})</h3>
        </div>
        {loading && entitlements.length === 0 ? (
          <div className="p-5 space-y-2.5 animate-pulse">
            <div className="h-10 rounded-control bg-surface-muted" />
            <div className="h-10 rounded-control bg-surface-muted" />
            <div className="h-10 rounded-control bg-surface-muted" />
          </div>
        ) : entitlements.length === 0 ? (
          <p className="p-6 text-center text-xs text-ink-muted">لا توجد مستحقات صادرة بعد.</p>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-line">
              {entitlements.map((e) => (
                <div key={e.id} className="p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-brand" dir="ltr">
                      {e.pickup_code}
                    </span>
                    <Badge tone={e.status === "delivered" ? "success" : "warning"}>
                      {e.status === "delivered" ? "تم التسليم" : "جاهز للاستلام"}
                    </Badge>
                  </div>
                  <p className="font-semibold text-ink">{e.beneficiary?.full_name || "—"}</p>
                  <p className="text-ink-soft">{e.title}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      {e.status === "delivered" && (
                        <Badge tone="brand">
                          {ID_METHOD_LABELS[e.identification_method] || "كود مستحق"}
                        </Badge>
                      )}
                      <span className="text-2xs text-ink-muted">
                        {e.delivered_by_name || "—"}
                        {e.journal_entry?.entry_number ? ` (${e.journal_entry.entry_number})` : ""}
                      </span>
                    </div>
                    {e.status === "ready" && canDeliver && (
                      <Button variant="accent" size="sm" disabled={busy} onClick={() => handleConfirmPickup(e.pickup_code, "pickup_code")}>
                        تأكيد التسليم
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table (>= md) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs text-start">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-ink-muted font-medium">
                  <th className="py-2.5 px-3 text-start">الكود</th>
                  <th className="py-2.5 px-3 text-start">المستفيد</th>
                  <th className="py-2.5 px-3 text-start">المستحق</th>
                  <th className="py-2.5 px-3 text-start">الحالة</th>
                  <th className="py-2.5 px-3 text-start">طريقة التعريف</th>
                  <th className="py-2.5 px-3 text-start">المسلّم / القيد</th>
                  <th className="py-2.5 px-3 text-end">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {entitlements.map((e) => (
                  <tr key={e.id}>
                    <td className="py-2.5 px-3 font-mono font-semibold text-brand" dir="ltr">
                      {e.pickup_code}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-ink">
                      {e.beneficiary?.full_name || "—"}
                    </td>
                    <td className="py-2.5 px-3 text-ink-soft">{e.title}</td>
                    <td className="py-2.5 px-3">
                      <Badge tone={e.status === "delivered" ? "success" : "warning"}>
                        {e.status === "delivered" ? "تم التسليم" : "جاهز للاستلام"}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3">
                      {e.status === "delivered" ? (
                        <Badge tone="brand">
                          {ID_METHOD_LABELS[e.identification_method] || "كود مستحق"}
                        </Badge>
                      ) : (
                        <span className="text-ink-muted">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted">
                      {e.delivered_by_name || "—"}
                      {e.journal_entry?.entry_number ? ` (${e.journal_entry.entry_number})` : ""}
                    </td>
                    <td className="py-2.5 px-3 text-end">
                      {e.status === "ready" && canDeliver && (
                        <Button variant="accent" size="sm" disabled={busy} onClick={() => handleConfirmPickup(e.pickup_code, "pickup_code")}>
                          تأكيد التسليم
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </SurfaceCard>

      {/* 4. Profile Update Requests Queue */}
      {profileRequests.length > 0 && (
        <div id="profile-requests-section">
        <SurfaceCard className="space-y-3">
          <h3 className="text-sm font-semibold text-ink">طلبات تعديل بيانات المستفيدين ({profileRequests.length})</h3>
          <div className="space-y-3">
            {profileRequests.map((pr) => {
              const changesObj: Record<string, unknown> =
                pr.requested_changes_json && typeof pr.requested_changes_json === "object"
                  ? pr.requested_changes_json
                  : {};
              const changeEntries = Object.entries(changesObj);
              return (
                <div key={pr.id} className="p-3.5 rounded-control bg-surface-muted/60 border border-line text-xs space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">
                        {pr.beneficiary?.full_name}{" "}
                        <span className="font-mono text-ink-muted">({pr.beneficiary?.file_number})</span>
                      </p>
                      {pr.reason && <p className="text-ink-muted mt-0.5">السبب: {pr.reason}</p>}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {pr.status === "pending" ? (
                        <>
                          <Button variant="accent" size="sm" disabled={busy} onClick={() => handleReviewProfileReq(pr.id, "approved")}>
                            اعتماد وتطبيق
                          </Button>
                          <Button variant="secondary" size="sm" disabled={busy} onClick={() => handleReviewProfileReq(pr.id, "rejected")}>
                            رفض
                          </Button>
                        </>
                      ) : (
                        <Badge tone={pr.status === "approved" ? "success" : "danger"}>
                          {pr.status === "approved" ? "معتمد" : "مرفوض"}
                        </Badge>
                      )}
                    </div>
                  </div>

                  {changeEntries.length > 0 && (
                    <div className="overflow-x-auto rounded-control border border-line bg-surface">
                      <table className="w-full text-start text-xs">
                        <thead>
                          <tr className="bg-surface-muted border-b border-line text-ink-muted font-semibold">
                            <th className="py-2 px-3 text-start">الحقل</th>
                            <th className="py-2 px-3 text-start">القيمة الحالية</th>
                            <th className="py-2 px-3 text-start">القيمة المطلوبة</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-line">
                          {changeEntries.map(([fieldKey, newVal]) => (
                            <tr key={fieldKey}>
                              <td className="py-2 px-3 font-semibold text-ink">
                                {PROFILE_FIELD_LABELS[fieldKey] || fieldKey}
                              </td>
                              <td className="py-2 px-3 text-ink-muted">
                                {formatProfileFieldValue(fieldKey, pr.beneficiary?.[fieldKey])}
                              </td>
                              <td className="py-2 px-3 font-semibold text-brand">
                                {formatProfileFieldValue(fieldKey, newVal)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </SurfaceCard>
        </div>
      )}
    </div>
  );
}
