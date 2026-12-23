"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { CameraCodeScanner } from "../ui/CameraCodeScanner";
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  MapPin,
  Package,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";

const ID_METHOD_LABELS: Record<string, string> = {
  pickup_code: "كود مستحق",
  beneficiary_card: "بطاقة مستفيد",
  national_id: "هوية/إقامة",
};

export function DistributionScannerView() {
  const [entitlements, setEntitlements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [scanCode, setScanCode] = useState("");
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const loadEntitlements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ success?: boolean; data?: { entitlements: any[] } }>(
        "/tenant/beneficiaries/entitlements"
      );
      if (res?.data) {
        setEntitlements(res.data.entitlements || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEntitlements();
  }, [loadEntitlements]);

  const performLookup = useCallback(async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    setFeedback(null);
    setLookupResult(null);
    setBusy(true);
    try {
      const res = await apiRequest<any>(
        `/tenant/beneficiaries/lookup-code?code=${encodeURIComponent(trimmed)}`
      );
      setLookupResult(res);
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "لم يُعثر على الكود أو رقم الهوية.",
      });
    } finally {
      setBusy(false);
    }
  }, []);

  const handleLookupSubmit = async (e: React.FormEvent) => {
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
      await loadEntitlements();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("yumnan:notifications-updated"));
      }
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "تعذّر تأكيد التسليم.",
      });
    } finally {
      setBusy(false);
    }
  };

  const readyCount = entitlements.filter((e) => e.status === "ready").length;
  const deliveredCount = entitlements.filter((e) => e.status === "delivered").length;

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<QrCode className="w-5 h-5" />}
        title="التوزيع وتسليم المستحقات"
        subtitle="مسح سريع بالكاميرا لبطاقة المستفيد أو كود المستحق أو باركود الهوية/الإقامة وتأكيد التسليم الفوري"
        actions={
          <Button variant="secondary" size="sm" onClick={loadEntitlements} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>تحديث</span>
          </Button>
        }
      />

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

      {/* Primary Mobile-First Quick Camera Scan Card */}
      <SurfaceCard className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-line">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-brand" />
            <h2 className="text-sm font-semibold text-ink">المسح السريع لتأكيد التسليم</h2>
          </div>
          <div className="flex items-center gap-2 text-xs text-ink-muted">
            <Badge tone="warning">
              جاهز: {loading && entitlements.length === 0 ? "—" : readyCount}
            </Badge>
            <Badge tone="success">
              تم التسليم: {loading && entitlements.length === 0 ? "—" : deliveredCount}
            </Badge>
          </div>
        </div>

        {/* Big Prominent Camera Scan Button */}
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={() => setCameraOpen(true)}
          className="w-full py-3.5 text-sm font-semibold justify-center"
        >
          <Camera className="w-5 h-5" />
          <span>مسح بالكاميرا (QR / بطاقة المستفيد / الهوية والإقامة)</span>
        </Button>

        {/* External Barcode Scanner / Manual Entry */}
        <form onSubmit={handleLookupSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            dir="ltr"
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            placeholder="أو مرّر قارئ الباركود / أدخل الكود (PKP / YMN-CRD / رقم الهوية)"
            className="flex-1 px-3 py-2.5 rounded-control border border-line bg-surface font-mono text-xs text-end"
          />
          <Button type="submit" variant="secondary" size="sm" disabled={busy}>
            <Search className="w-3.5 h-3.5" />
            <span>تحقق</span>
          </Button>
        </form>

        {cameraOpen && (
          <CameraCodeScanner
            onDetected={handleCameraDetected}
            onClose={() => setCameraOpen(false)}
          />
        )}

        {/* Single Entitlement Match */}
        {lookupResult?.match_type === "entitlement" && lookupResult.data?.entitlement && (
          <div className="p-4 rounded-card bg-surface-muted border border-line text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-ink">
                {lookupResult.data.entitlement.title}
              </span>
              <div className="flex items-center gap-2">
                <Badge tone="brand">تعريف: كود مستحق</Badge>
                <Badge
                  tone={
                    lookupResult.data.entitlement.status === "delivered" ? "success" : "warning"
                  }
                >
                  {lookupResult.data.entitlement.status === "delivered"
                    ? "تم التسليم مسبقاً"
                    : "جاهز للتسليم"}
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-soft">
              <span>
                المستفيد: <strong>{lookupResult.data.beneficiary?.full_name}</strong> (
                {lookupResult.data.beneficiary?.file_number})
              </span>
              {lookupResult.data.beneficiary?.national_id_masked && (
                <span className="font-mono text-ink-muted" dir="ltr">
                  {lookupResult.data.beneficiary.national_id_masked}
                </span>
              )}
              {lookupResult.data.beneficiary?.location_map_url && (
                <a
                  href={lookupResult.data.beneficiary.location_map_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-brand font-semibold hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>موقع السكن (Google)</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <p className="text-ink-muted font-mono">
              الكود: {lookupResult.data.entitlement.pickup_code} | الكمية:{" "}
              {lookupResult.data.entitlement.quantity}
              {Number(lookupResult.data.entitlement.amount) > 0
                ? ` | القيمة: ${Number(lookupResult.data.entitlement.amount).toLocaleString()} ر.س`
                : ""}
            </p>

            {lookupResult.data.entitlement.status === "ready" && (
              <Button
                variant="accent"
                size="md"
                disabled={busy}
                onClick={() =>
                  handleConfirmPickup(lookupResult.data.entitlement.pickup_code, "pickup_code")
                }
                className="w-full sm:w-auto"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>تأكيد التسليم والخصم التلقائي</span>
              </Button>
            )}
          </div>
        )}

        {/* Beneficiary Card or Saudi National ID / Iqama Match */}
        {(lookupResult?.match_type === "beneficiary_card" ||
          lookupResult?.match_type === "national_id") && (
          <div className="p-4 rounded-card bg-surface-muted border border-line text-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
              <div>
                <p className="text-sm font-semibold text-ink">
                  {lookupResult.data.beneficiary?.full_name}
                </p>
                <p className="text-ink-muted font-mono">
                  ملف: {lookupResult.data.beneficiary?.file_number}
                  {lookupResult.data.beneficiary?.national_id_masked
                    ? ` — هوية: ${lookupResult.data.beneficiary.national_id_masked}`
                    : ""}
                </p>
                {lookupResult.data.beneficiary?.location_map_url && (
                  <a
                    href={lookupResult.data.beneficiary.location_map_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-brand font-semibold hover:underline mt-1"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span>موقع السكن (Google)</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <Badge tone="brand">
                {lookupResult.match_type === "national_id"
                  ? "تعريف: هوية/إقامة"
                  : "تعريف: بطاقة مستفيد"}
              </Badge>
            </div>

            {!lookupResult.data.ready_entitlements?.length ? (
              <p className="text-ink-muted py-2">
                لا توجد مستحقات جاهزة للتسليم لهذا المستفيد حالياً.
              </p>
            ) : (
              <div className="space-y-2.5">
                {lookupResult.data.ready_entitlements.map((e: any) => (
                  <div
                    key={e.id}
                    className="p-3.5 rounded-control bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <p className="font-semibold text-ink">{e.title}</p>
                      <p className="font-mono text-2xs text-ink-muted">
                        {e.pickup_code} | الكمية: {e.quantity}
                        {Number(e.amount) > 0
                          ? ` | ${Number(e.amount).toLocaleString()} ر.س`
                          : ""}
                      </p>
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
                      className="w-full sm:w-auto justify-center"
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

      {/* Delivery Log Table */}
      <SurfaceCard className="p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-ink-muted" />
            <h3 className="text-sm font-semibold text-ink">
              سجل التسليمات والمستحقات ({entitlements.length})
            </h3>
          </div>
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
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-2xs text-ink-muted">
                    <span>
                      {e.delivered_by_name || "—"}
                      {e.journal_entry?.entry_number ? ` (${e.journal_entry.entry_number})` : ""}
                    </span>
                    {e.status === "delivered" && (
                      <Badge tone="brand">
                        {ID_METHOD_LABELS[e.identification_method] || "كود مستحق"}
                      </Badge>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </SurfaceCard>
    </div>
  );
}
