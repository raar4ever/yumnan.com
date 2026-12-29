"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useMasterData } from "../../hooks/useMasterData";
import { formatArabicDateTime } from "../../lib/formatDate";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { Field, Input, Select } from "../ui/Field";
import { HelpTip } from "../ui/HelpTip";
import { CameraCodeScanner } from "../ui/CameraCodeScanner";
import {
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Users,
  XCircle,
} from "lucide-react";

type DistTab = "deliver" | "dashboard" | "programs";

function playSuccessBeep() {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(80);
    }
    if (typeof window === "undefined") return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  } catch {
    // ignore audio block
  }
}

export function DistributionScannerView() {
  const { user } = useAuth();
  const { data: master } = useMasterData();
  const isSupervisor = user?.user_type === "admin" || user?.user_type === "super_admin";

  const [activeTab, setActiveTab] = useState<DistTab>("deliver");
  const [busy, setBusy] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [verifyResult, setVerifyResult] = useState<any | null>(null);
  const [deliveredToday, setDeliveredToday] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Supervisor override (non-registered recipient)
  const [showOverride, setShowOverride] = useState(false);
  const [overrideRecipient, setOverrideRecipient] = useState("");
  const [overrideReason, setOverrideReason] = useState("");

  // Dashboard & Filters
  const [dashData, setDashData] = useState<any | null>(null);
  const [loadingDash, setLoadingDash] = useState(true);
  const [filterProgramId, setFilterProgramId] = useState("");
  const [filterWarehouseId, setFilterWarehouseId] = useState("");
  const [filterPeriod, setFilterPeriod] = useState("month");
  const [drillModal, setDrillModal] = useState<{ title: string; rows: any[]; kind: string } | null>(null);

  // Reverse Delivery Modal (Supervisor only)
  const [reverseTarget, setReverseTarget] = useState<any | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reversing, setReversing] = useState(false);

  // Programs CRUD & active delivery program selection (Item 2)
  const [programs, setPrograms] = useState<any[]>([]);
  const [activeDeliveryProgramId, setActiveDeliveryProgramId] = useState<string>("");
  const [inventoryItems, setInventoryItems] = useState<any[]>([]);
  const [programDrawerOpen, setProgramDrawerOpen] = useState(false);
  const [editingProgramId, setEditingProgramId] = useState<number | null>(null);
  const [progForm, setProgForm] = useState({
    name: "",
    inventory_item_id: "",
    warehouse_id: "",
    period_days: "30",
    period_mode: "rolling_from_last",
    cycle_start_date: "",
    cycle_end_date: "",
    double_basket_threshold: "5",
    low_stock_alert_threshold: "20",
    is_active: true,
  });

  const inputRef = useRef<HTMLInputElement | null>(null);

  const broadcastDistributionUpdate = useCallback(() => {
    if (typeof window === "undefined") return;
    const nowTs = String(Date.now());
    try {
      localStorage.setItem("yumnan:dist-updated-at", nowTs);
    } catch {
      // ignore
    }
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel("yumnan-distribution-sync");
        ch.postMessage({ type: "sync", ts: nowTs });
        ch.close();
      }
    } catch {
      // ignore
    }
    window.dispatchEvent(new Event("yumnan:distribution-updated"));
    window.dispatchEvent(new Event("yumnan:notifications-updated"));
  }, []);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) setLoadingDash(true);
    try {
      const qs = new URLSearchParams();
      if (filterProgramId) qs.set("program_id", filterProgramId);
      if (filterWarehouseId) qs.set("warehouse_id", filterWarehouseId);
      if (filterPeriod) qs.set("period", filterPeriod);
      const res = await apiRequest<{ success?: boolean; data?: any }>(
        `/tenant/distribution/dashboard?${qs.toString()}`
      );
      if (res?.data) {
        setDashData(res.data);
        const progsList: any[] = res.data.programs || [];
        setPrograms(progsList);
        setActiveDeliveryProgramId((prev) => {
          const activeProgs = progsList.filter((p) => p.is_active);
          if (prev && activeProgs.some((p) => String(p.id) === prev)) return prev;
          const def = activeProgs.find((p) => p.is_default) || activeProgs[0] || progsList[0];
          return def ? String(def.id) : "";
        });
        const myStaff = (res.data.monitoring?.by_staff_today || []).find(
          (s: any) => s.staff_name === user?.name
        );
        setDeliveredToday(myStaff ? Number(myStaff.deliveries_count) || 0 : 0);
      }
    } catch {
      // ignore
    } finally {
      if (!silent) setLoadingDash(false);
    }
  }, [filterProgramId, filterWarehouseId, filterPeriod, user?.name]);

  const loadInventoryForPrograms = useCallback(async () => {
    try {
      const res = await apiRequest<{ data?: { items?: any[] } }>("/tenant/inventory");
      if (res?.data?.items) setInventoryItems(res.data.items);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Cross-tab & cross-screen real-time sync (Item 3)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onSync = () => {
      void loadDashboard(true);
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === "yumnan:dist-updated-at") void loadDashboard(true);
    };
    window.addEventListener("yumnan:distribution-updated", onSync);
    window.addEventListener("storage", onStorage);
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel("yumnan-distribution-sync");
        channel.onmessage = () => {
          void loadDashboard(true);
        };
      }
    } catch {
      // ignore
    }
    return () => {
      window.removeEventListener("yumnan:distribution-updated", onSync);
      window.removeEventListener("storage", onStorage);
      try {
        channel?.close();
      } catch {
        // ignore
      }
    };
  }, [loadDashboard]);

  // Auto-refresh dashboard tab on switch and every 5s while visible (Item 3)
  useEffect(() => {
    if (activeTab !== "dashboard") return;
    void loadDashboard(true);
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void loadDashboard(true);
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeTab, loadDashboard]);

  useEffect(() => {
    if (activeTab === "programs" && inventoryItems.length === 0) {
      void loadInventoryForPrograms();
    }
  }, [activeTab, inventoryItems.length, loadInventoryForPrograms]);

  // STEP 1: Verify
  const performVerify = useCallback(async (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setFeedback(null);
    setVerifyResult(null);
    setShowOverride(false);
    setOverrideRecipient("");
    setOverrideReason("");
    setBusy(true);
    try {
      const payload: Record<string, any> = { query: trimmed };
      if (activeDeliveryProgramId) payload.program_id = Number(activeDeliveryProgramId);
      const res = await apiRequest<{ success?: boolean; data?: any }>("/tenant/distribution/verify", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      if (res?.data) {
        setVerifyResult(res.data);
        if (typeof res.data.delivered_today_count === "number") {
          setDeliveredToday(res.data.delivered_today_count);
        }
      }
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "لم يُعثر على عائلة مسجلة بهذا الرقم.",
      });
    } finally {
      setBusy(false);
    }
  }, [activeDeliveryProgramId]);

  const handleCameraDetected = useCallback(
    (code: string) => {
      setCameraOpen(false);
      setQuery(code);
      void performVerify(code);
    },
    [performVerify]
  );

  // STEP 2: One-Click Deliver
  const handleDeliver = async () => {
    if (!verifyResult?.family?.id) return;
    setFeedback(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ success?: boolean; message?: string; data?: any }>(
        "/tenant/distribution/deliver",
        {
          method: "POST",
          body: JSON.stringify({
            beneficiary_id: verifyResult.family.id,
            program_id: verifyResult.program?.id,
            recipient_name: showOverride ? overrideRecipient.trim() : verifyResult.recipient?.name,
            recipient_relation: showOverride ? "استثناء مشرف" : verifyResult.recipient?.relation,
            recipient_national_id_masked: verifyResult.recipient?.national_id_masked,
            is_supervisor_override: showOverride,
            override_reason: showOverride ? overrideReason.trim() : null,
          }),
        }
      );
      playSuccessBeep();
      if (typeof res?.data?.delivered_today_count === "number") {
        setDeliveredToday(res.data.delivered_today_count);
      }
      // Immediately clear previous eligibility card & deliver button and return cleanly to Step 1 (Item 2)
      setVerifyResult(null);
      setQuery("");
      setShowOverride(false);
      setOverrideRecipient("");
      setOverrideReason("");
      setFeedback({
        ok: true,
        text: `${res?.message || "تم التسليم بنجاح"}${
          res?.data?.journal_entry_number ? ` (قيد: ${res.data.journal_entry_number})` : ""
        }`,
      });
      // Optimistically prepend to recent_deliveries so live feed never contradicts completed delivery (Item 19)
      if (res?.data?.delivery) {
        setDashData((prev: any) => {
          if (!prev) return prev;
          const prevList = prev.monitoring?.recent_deliveries || [];
          return {
            ...prev,
            monitoring: {
              ...prev.monitoring,
              recent_deliveries: [res.data.delivery, ...prevList.filter((x: any) => x.id !== res.data.delivery.id)],
            },
          };
        });
      }
      broadcastDistributionUpdate();
      void loadDashboard(true);
      window.setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "تعذّر إتمام التسليم.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleReverseDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reverseTarget || reverseReason.trim().length < 5) return;
    setReversing(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string; my_delivered_today_count?: number }>(
        `/tenant/distribution/deliveries/${reverseTarget.id}/reverse`,
        {
          method: "POST",
          body: JSON.stringify({ reason: reverseReason.trim() }),
        }
      );
      const reversedId = reverseTarget.id;
      const reversedQty = Number(reverseTarget.quantity || 1);
      const reversedWhId = reverseTarget.warehouse_id;
      if (typeof res?.my_delivered_today_count === "number") {
        setDeliveredToday(res.my_delivered_today_count);
      } else {
        setDeliveredToday((prev) => Math.max(0, prev - 1));
      }
      // Optimistically update ALL reversal counters on first frame (stock, per-warehouse, coverage, completion %, recent list)
      setDashData((prev: any) => {
        if (!prev) return prev;
        const prevList = prev.monitoring?.recent_deliveries || [];
        const nextDelivered = Math.max(0, Number(prev.monitoring?.delivered_count || 0) - 1);
        const eligibleCount = Number(prev.monitoring?.eligible_count || 0);
        const nextRemaining = Math.max(0, eligibleCount - nextDelivered);
        const nextRate = eligibleCount > 0 ? Math.round((nextDelivered / eligibleCount) * 100) : 0;
        const nextTotalReady = Number(prev.baskets?.total_ready || 0) + reversedQty;
        const nextNeed = Number(prev.coverage?.remaining_need_baskets || 0) + reversedQty;
        const nextPerWarehouse = (prev.baskets?.per_warehouse || []).map((w: any) =>
          reversedWhId && Number(w.warehouse_id) === Number(reversedWhId)
            ? { ...w, ready_baskets: Number(w.ready_baskets || 0) + reversedQty }
            : w
        );
        const decBreakdown = (list: any[] = [], matchFn: (row: any) => boolean) =>
          list
            .map((row: any) =>
              matchFn(row)
                ? {
                    ...row,
                    deliveries_count: Math.max(0, Number(row.deliveries_count || 0) - 1),
                    baskets_count: Math.max(0, Number(row.baskets_count || 0) - reversedQty),
                  }
                : row
            )
            .filter((row: any) => Number(row.deliveries_count || 0) > 0);
        return {
          ...prev,
          baskets: prev.baskets
            ? { ...prev.baskets, total_ready: nextTotalReady, per_warehouse: nextPerWarehouse }
            : prev.baskets,
          coverage: prev.coverage
            ? {
                ...prev.coverage,
                ready_baskets: nextTotalReady,
                remaining_need_baskets: nextNeed,
                has_deficit: nextTotalReady < nextNeed,
              }
            : prev.coverage,
          monitoring: {
            ...prev.monitoring,
            delivered_count: nextDelivered,
            remaining_count: nextRemaining,
            completion_rate: nextRate,
            by_warehouse_today: decBreakdown(prev.monitoring?.by_warehouse_today, (r) => r.warehouse_name === reverseTarget.warehouse?.name),
            by_program_today: decBreakdown(prev.monitoring?.by_program_today, (r) => r.program_name === reverseTarget.program?.name),
            by_staff_today: decBreakdown(prev.monitoring?.by_staff_today, (r) => r.staff_name === reverseTarget.delivered_by_name),
            recent_deliveries: prevList.filter((x: any) => x.id !== reversedId),
          },
        };
      });
      setFeedback({ ok: true, text: res?.message || "تم عكس التسليم بنجاح." });
      setReverseTarget(null);
      setReverseReason("");
      broadcastDistributionUpdate();
      await loadDashboard(true);
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "تعذّر عكس التسليم.",
      });
    } finally {
      setReversing(false);
    }
  };

  const handleSetDefaultProgram = async (progId: number) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>(`/tenant/distribution/programs/${progId}/set-default`, {
        method: "POST",
      });
      setActiveDeliveryProgramId(String(progId));
      setFilterProgramId(String(progId));
      broadcastDistributionUpdate();
      await loadDashboard(true);
      setFeedback({ ok: true, text: res?.message || "تم تفعيل البرنامج كافتراضي للتسليم." });
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّر تفعيل البرنامج." });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleProgram = async (progId: number) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>(`/tenant/distribution/programs/${progId}/toggle`, {
        method: "POST",
      });
      await loadDashboard();
      setFeedback({ ok: true, text: res?.message || "تم تحديث حالة البرنامج." });
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّر تحديث حالة البرنامج." });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProgram = async (prog: any) => {
    if (!window.confirm(`هل أنت متأكد من حذف برنامج التوزيع «${prog.name}»؟`)) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message?: string }>(`/tenant/distribution/programs/${prog.id}`, {
        method: "DELETE",
      });
      if (activeDeliveryProgramId === String(prog.id)) setActiveDeliveryProgramId("");
      if (filterProgramId === String(prog.id)) setFilterProgramId("");
      await loadDashboard();
      setFeedback({ ok: true, text: res?.message || "تم حذف البرنامج بنجاح." });
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّر حذف البرنامج." });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveProgram = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: progForm.name,
        inventory_item_id: Number(progForm.inventory_item_id),
        warehouse_id: Number(progForm.warehouse_id),
        period_days: Number(progForm.period_days) || 30,
        period_mode: progForm.period_mode,
        cycle_start_date: progForm.period_mode === "fixed_cycle" ? progForm.cycle_start_date || null : null,
        cycle_end_date: progForm.period_mode === "fixed_cycle" ? progForm.cycle_end_date || null : null,
        double_basket_threshold: Number(progForm.double_basket_threshold) || 5,
        low_stock_alert_threshold: Number(progForm.low_stock_alert_threshold) || 20,
        is_active: progForm.is_active,
      };
      if (editingProgramId) {
        await apiRequest(`/tenant/distribution/programs/${editingProgramId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest("/tenant/distribution/programs", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      setProgramDrawerOpen(false);
      await loadDashboard();
      setFeedback({ ok: true, text: "تم حفظ إعدادات برنامج التوزيع بنجاح." });
    } catch (err: unknown) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "تعذّر حفظ البرنامج." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        icon={<QrCode className="w-5 h-5" />}
        title="التوزيع والتسليم"
        actions={
          <Button variant="secondary" size="icon" className="min-w-[40px] min-h-[40px]" onClick={() => loadDashboard(false)} aria-label="تحديث البيانات">
            <RefreshCw className={`w-4 h-4 ${loadingDash ? "animate-spin" : ""}`} />
          </Button>
        }
      />

      <Tabs<DistTab>
        value={activeTab}
        onChange={setActiveTab}
        items={[
          { id: "deliver", label: "التسليم السريع (خطوتان)", icon: QrCode },
          { id: "dashboard", label: "لوحة مؤشرات التوزيع", icon: BarChart3 },
          ...(isSupervisor ? [{ id: "programs" as DistTab, label: "برامج التوزيع", icon: Settings2 }] : []),
        ]}
      />

      {feedback && (
        <div
          className={`p-3.5 rounded-control border text-xs font-semibold flex items-center gap-2 ${
            feedback.ok
              ? "bg-success-soft border-success/25 text-success"
              : "bg-danger-soft border-danger/25 text-danger"
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 1: TWO-STEP FAST DELIVERY (Items 6, 7, 8, 9, 11, 12 + Phase 5 layout & hints) */}
      {activeTab === "deliver" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 space-y-4">
          <SurfaceCard className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-brand" />
                <h2 className="text-sm font-bold text-ink">الخطوة 1: التحقق من العائلة</h2>
                <Badge tone="success" className="text-xs px-2.5 py-0.5 font-bold">
                  سلّمت اليوم: <span className="ms-1 tabular-nums">{deliveredToday}</span>
                </Badge>
              </div>
              {programs.filter((p) => p.is_active).length > 1 ? (
                <select
                  aria-label="برنامج التوزيع النشط"
                  value={activeDeliveryProgramId}
                  onChange={(e) => {
                    setActiveDeliveryProgramId(e.target.value);
                    setVerifyResult(null);
                  }}
                  className="h-9 px-2.5 rounded-control border border-line bg-surface-muted text-xs font-semibold text-ink focus:outline-none focus:border-brand"
                >
                  {programs
                    .filter((p) => p.is_active)
                    .map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.name} ({p.period_days} يوم){p.is_default ? " — افتراضي" : ""}
                      </option>
                    ))}
                </select>
              ) : (
                programs.find((p) => String(p.id) === activeDeliveryProgramId || p.is_active) && (
                  <Badge tone="neutral" className="text-xs">
                    {(() => {
                      const ap = programs.find((p) => String(p.id) === activeDeliveryProgramId) || programs.find((p) => p.is_active);
                      return `${ap.name} (${ap.period_days} يوم)`;
                    })()}
                  </Badge>
                )
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void performVerify(query);
              }}
              className="space-y-2"
            >
              <div className="flex items-center gap-1.5">
                <label htmlFor="dist-verify-input" className="block text-xs font-semibold text-ink-soft">
                  رقم الهوية أو رقم العائلة (BEN) أو بطاقة العائلة
                </label>
                <HelpTip text="امسح بطاقة العائلة بالكاميرا أو أدخل رقم الهوية أو رقم العائلة (BEN) لتفعيل زر تحقق ثم تسليم السلة." />
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  id="dist-verify-input"
                  ref={inputRef}
                  dir="ltr"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="flex-1 h-12 px-4 rounded-control border border-line bg-surface text-sm text-end focus:outline-none focus:border-brand"
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    className="h-12 px-4"
                    onClick={() => setCameraOpen(true)}
                  >
                    <Camera className="w-4 h-4" />
                    <span>مسح</span>
                  </Button>
                  <Button type="submit" variant="primary" className="h-12 px-6" disabled={busy || !query.trim()}>
                    <Search className="w-4 h-4" />
                    <span>تحقق</span>
                  </Button>
                </div>
              </div>
            </form>

            {cameraOpen && (
              <CameraCodeScanner onDetected={handleCameraDetected} onClose={() => setCameraOpen(false)} />
            )}
          </SurfaceCard>

          {/* STEP 2: SINGLE DECISIVE RESULT CARD */}
          {verifyResult && (
            <SurfaceCard
              className={`space-y-4 border-2 ${
                verifyResult.eligible ? "border-emerald-400" : "border-rose-300"
              }`}
            >
              {/* Decisive Status Banner */}
              <div
                className={`p-4 rounded-control flex items-center justify-between gap-3 ${
                  verifyResult.eligible
                    ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
                    : "bg-rose-50 border border-rose-200 text-rose-900"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {verifyResult.eligible ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-6 h-6 text-rose-600 shrink-0" />
                  )}
                  <div>
                    <p className="text-base font-bold">{verifyResult.status_label}</p>
                    {!verifyResult.eligible && verifyResult.next_eligible_at && (
                      <p className="text-xs font-mono mt-0.5">
                        الاستحقاق التالي: <strong>{verifyResult.next_eligible_at}</strong>
                      </p>
                    )}
                  </div>
                </div>
                <Badge tone={verifyResult.eligible ? "success" : "danger"} className="text-sm px-3 py-1 font-bold">
                  {verifyResult.entitled_label}
                </Badge>
              </div>

              {/* Family & Recipient Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs p-3.5 rounded-control bg-surface-muted border border-line">
                <div>
                  <span className="text-ink-muted block">رب الأسرة</span>
                  <span className="font-bold text-ink text-sm">{verifyResult.family?.full_name}</span>
                </div>
                <div>
                  <span className="text-ink-muted block">رقم العائلة / الملف</span>
                  <span className="font-mono font-bold text-brand">{verifyResult.family?.file_number}</span>
                </div>
                <div>
                  <span className="text-ink-muted block">عدد الأفراد</span>
                  <span className="font-mono font-bold text-ink text-sm">
                    {verifyResult.family?.family_members_count} فرد
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block">المستلم الحاضر</span>
                  <span className="font-semibold text-ink">
                    {verifyResult.recipient?.name} ({verifyResult.recipient?.relation})
                  </span>
                  {verifyResult.recipient?.national_id_masked && (
                    <span className="block font-mono text-[11px] text-ink-muted" dir="ltr">
                      {verifyResult.recipient.national_id_masked}
                    </span>
                  )}
                </div>
              </div>

              {/* If Already Delivered in Period — Show Previous Receipt Details & NO Deliver Button */}
              {!verifyResult.eligible && verifyResult.last_delivery && (
                <div className="p-3.5 rounded-control bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                  <p className="font-bold">تفاصيل الاستلام السابق في هذه الفترة:</p>
                  <p>
                    التاريخ: <strong className="font-mono">{formatArabicDateTime(verifyResult.last_delivery.delivered_at)}</strong>
                    {" · "}المستلم: <strong>{verifyResult.last_delivery.recipient_name}</strong> ({verifyResult.last_delivery.recipient_relation})
                  </p>
                  <p>
                    الكمية: <strong className="font-mono">{verifyResult.last_delivery.quantity}</strong>
                    {" · "}المستودع: <strong>{verifyResult.last_delivery.warehouse_name}</strong>
                    {" · "}المنفذ: <strong>{verifyResult.last_delivery.delivered_by_name}</strong>
                  </p>
                </div>
              )}

              {/* Eligible -> One Giant Deliver Button + Optional Supervisor Override */}
              {verifyResult.eligible && (
                <div className="space-y-3">
                  {isSupervisor && (
                    <div className="border-t border-line pt-2.5">
                      <button
                        type="button"
                        onClick={() => setShowOverride((v) => !v)}
                        className="text-xs font-semibold text-amber-700 hover:underline cursor-pointer"
                      >
                        {showOverride ? "إلغاء استثناء المشرف" : "استثناء مشرف: استلام شخص غير مسجل في العائلة"}
                      </button>
                      {showOverride && (
                        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-control bg-amber-50/70 border border-amber-200">
                          <Field label="اسم المستلم الفعلي" required>
                            <Input
                              value={overrideRecipient}
                              onChange={(e) => setOverrideRecipient(e.target.value)}
                            />
                          </Field>
                          <Field label="سبب الاستثناء (يُسجل في التدقيق)" required>
                            <Input
                              value={overrideReason}
                              onChange={(e) => setOverrideReason(e.target.value)}
                            />
                          </Field>
                        </div>
                      )}
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="accent"
                    disabled={busy || (showOverride && (!overrideRecipient.trim() || !overrideReason.trim()))}
                    onClick={handleDeliver}
                    className="w-full h-14 text-base font-bold"
                  >
                    <Package className="w-5 h-5" />
                    <span>
                      {busy
                        ? "جاري تأكيد التسليم..."
                        : `تسليم الآن (${verifyResult.entitled_label}) — ${verifyResult.program?.warehouse_name}`}
                    </span>
                  </Button>
                </div>
              )}
            </SurfaceCard>
          )}
          </div>

          {/* Live Recent Deliveries Sidebar (Phase 5: utilizes desktop space) */}
          <div className="lg:col-span-5">
            <SurfaceCard className="space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-line">
                <h3 className="text-sm font-bold text-ink">آخر التسليمات</h3>
                <Badge tone="neutral">{(dashData?.monitoring?.recent_deliveries || []).length}</Badge>
              </div>
              {(dashData?.monitoring?.recent_deliveries || []).length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-xs text-ink-muted">
                    لا توجد تسليمات بعد في هذه الفترة.
                  </p>
                  <Button type="button" size="sm" variant="secondary" onClick={() => setCameraOpen(true)}>
                    <Camera className="w-3.5 h-3.5" />
                    <span>مسح بطاقة عائلة للبدء</span>
                  </Button>
                </div>
              ) : (
                <div className="divide-y divide-line max-h-[420px] overflow-y-auto">
                  {(dashData?.monitoring?.recent_deliveries || []).slice(0, 8).map((d: any) => (
                    <div key={d.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-semibold text-ink whitespace-normal break-words">
                          <span className="text-brand ltr-isolate me-1.5 whitespace-nowrap">{d.beneficiary?.file_number || "—"}</span>
                          {d.recipient_name}
                        </p>
                        <p className="text-ink-muted whitespace-normal break-words mt-0.5">
                          {d.warehouse?.name || "—"} · {d.delivered_by_name}
                        </p>
                      </div>
                      <Badge tone={d.status === "reversed" ? "neutral" : "success"}>
                        {d.status === "reversed" ? "معكوس" : `${d.quantity} سلة`}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </SurfaceCard>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE DISTRIBUTION OPERATIONS DASHBOARD (Items 14–19 & Item 3) */}
      {activeTab === "dashboard" && (
        <div className="space-y-5">
          {/* Filters Bar (Item 19) */}
          <SurfaceCard className="p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <Field label="البرنامج">
                <Select value={filterProgramId} onChange={(e) => setFilterProgramId(e.target.value)}>
                  <option value="">البرنامج النشط</option>
                  {programs.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="المستودع">
                <Select value={filterWarehouseId} onChange={(e) => setFilterWarehouseId(e.target.value)}>
                  <option value="">جميع المستودعات</option>
                  {(dashData?.warehouses || master.warehouses).map((w: any) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </Select>
              </Field>
              <Field label="الفترة">
                <Select value={filterPeriod} onChange={(e) => setFilterPeriod(e.target.value)}>
                  <option value="today">اليوم</option>
                  <option value="week">آخر 7 أيام</option>
                  <option value="month">آخر 30 يوماً</option>
                  <option value="all">الكل</option>
                </Select>
              </Field>
            </div>
          </SurfaceCard>

          {/* Alerts Strip (Item 18) */}
          {dashData?.alerts && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {dashData.alerts.insufficient_stock && (
                <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-rose-900 flex items-center gap-2 font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>عجز مخزون: ينقص {dashData.alerts.deficit_amount} سلة لتغطية المتبقين</span>
                </div>
              )}
              {dashData.alerts.cycle_ending_soon_families > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDrillModal({
                      title: "عائلات مستحقة قاربت فترتها على الانتهاء",
                      rows: dashData.families?.remaining_list || [],
                      kind: "remaining",
                    })
                  }
                  className="p-3 rounded-control bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-2 font-semibold text-start cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
                  <span>{dashData.alerts.cycle_ending_soon_families} عائلة قاربت فترتها على الانتهاء</span>
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setDrillModal({
                    title: "محاولات التكرار المرفوضة",
                    rows: dashData.alerts.blocked_attempts || [],
                    kind: "blocked",
                  })
                }
                className="p-3 rounded-control bg-surface border border-line hover:border-brand text-ink flex items-center justify-between gap-2 font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>محاولات تكرار مرفوضة</span>
                </span>
                <Badge tone={dashData.alerts.blocked_attempts_count > 0 ? "danger" : "neutral"} className="font-mono">
                  {dashData.alerts.blocked_attempts_count}
                </Badge>
              </button>
              <button
                type="button"
                onClick={() =>
                  setDrillModal({
                    title: "تسليمات استثناء المشرف",
                    rows: dashData.alerts.supervisor_overrides || [],
                    kind: "overrides",
                  })
                }
                className="p-3 rounded-control bg-surface border border-line hover:border-brand text-ink flex items-center justify-between gap-2 font-semibold cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>تسليمات استثناء مشرف</span>
                </span>
                <Badge tone={dashData.alerts.supervisor_overrides_count > 0 ? "warning" : "neutral"} className="font-mono">
                  {dashData.alerts.supervisor_overrides_count}
                </Badge>
              </button>
            </div>
          )}

          {/* 4 Main Live KPIs (Items 14, 15, 16, 17 — all clickable!) */}
          {dashData && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Item 14: Registered Families */}
              <div
                role="button"
                tabIndex={0}
                onClick={() =>
                  setDrillModal({
                    title: "العوائل المسجلة المفعّلة",
                    rows: dashData.families?.active_list || [],
                    kind: "families",
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    setDrillModal({
                      title: "العوائل المسجلة المفعّلة",
                      rows: dashData.families?.active_list || [],
                      kind: "families",
                    });
                  }
                }}
                className="cursor-pointer"
              >
                <SurfaceCard className="space-y-2 hover:border-brand transition-colors h-full">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span>العوائل المسجلة (BEN)</span>
                    <Users className="w-4 h-4 text-brand" />
                  </div>
                  <p className="text-2xl font-bold font-mono text-ink">{dashData.families?.total ?? 0}</p>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <Badge tone="success">مفعّلة: {dashData.families?.active ?? 0}</Badge>
                    <Badge tone="warning">قيد التحقق: {dashData.families?.pending_verification ?? 0}</Badge>
                    <Badge tone="neutral">الأفراد: {dashData.families?.total_individuals ?? 0}</Badge>
                  </div>
                </SurfaceCard>
              </div>

              {/* Item 15: Ready Baskets per Warehouse */}
              <SurfaceCard className="space-y-2">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>السلال الجاهزة للتسليم</span>
                  <Package className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-2xl font-bold font-mono text-ink">{dashData.baskets?.total_ready ?? 0}</p>
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {(dashData.baskets?.per_warehouse || []).map((w: any) => (
                    <Badge key={w.warehouse_id} tone={w.is_low_stock ? "danger" : "neutral"}>
                      {w.warehouse_name}: <span className="font-mono ms-1">{w.ready_baskets}</span>
                    </Badge>
                  ))}
                </div>
              </SurfaceCard>

              {/* Item 16: Delivery Progress */}
              <div
                role="button"
                tabIndex={0}
                onClick={() =>
                  setDrillModal({
                    title: "العائلات المتبقية في هذه الفترة",
                    rows: dashData.families?.remaining_list || [],
                    kind: "remaining",
                  })
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    setDrillModal({
                      title: "العائلات المتبقية في هذه الفترة",
                      rows: dashData.families?.remaining_list || [],
                      kind: "remaining",
                    });
                  }
                }}
                className="cursor-pointer"
              >
                <SurfaceCard className="space-y-2 hover:border-brand transition-colors h-full">
                  <div className="flex items-center justify-between text-xs text-ink-muted">
                    <span>إنجاز الفترة</span>
                    {(dashData.monitoring?.eligible_count ?? 0) > 0 ? (
                      <span className="font-mono font-bold text-brand ltr-isolate">{dashData.monitoring?.completion_rate ?? 0}%</span>
                    ) : (
                      <Badge tone="neutral">لا مستحقين بعد</Badge>
                    )}
                  </div>
                  <p className="text-2xl font-bold text-ink">
                    <bdi dir="ltr" className="inline-block tabular-nums">
                      {dashData.monitoring?.delivered_count ?? 0} / {dashData.monitoring?.eligible_count ?? 0}
                    </bdi>
                  </p>
                  <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className="h-full bg-brand rounded-full transition-all"
                      style={{
                        width: `${
                          (dashData.monitoring?.eligible_count ?? 0) > 0
                            ? Math.min(100, Number(dashData.monitoring?.completion_rate || 0))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-ink-muted">
                    متبقٍ: <strong className="font-mono text-ink">{dashData.monitoring?.remaining_count ?? 0}</strong> عائلة
                  </p>
                </SurfaceCard>
              </div>

              {/* Item 17: Coverage Indicator — Never show "100% / تغطية كاملة" when denominator is 0 (Phase 1 P0) */}
              {(() => {
                const needBaskets = Number(dashData.coverage?.remaining_need_baskets ?? 0);
                const eligibleCount = Number(dashData.monitoring?.eligible_count ?? 0);
                const noEligibleYet = eligibleCount === 0 && needBaskets === 0;
                const hasDeficit = Boolean(dashData.coverage?.has_deficit);
                return (
                  <SurfaceCard
                    className={`space-y-2 ${hasDeficit ? "border-rose-300 bg-rose-50/30" : ""}`}
                  >
                    <div className="flex items-center justify-between text-xs text-ink-muted">
                      <span>مؤشر التغطية (الجاهز / الحاجة)</span>
                      {noEligibleYet ? (
                        <Badge tone="neutral">لا مستحقين بعد</Badge>
                      ) : (
                        <Badge tone={hasDeficit ? "danger" : "success"}>
                          {hasDeficit ? "عجز" : "تغطية كافية"}
                        </Badge>
                      )}
                    </div>
                    <p className="text-2xl font-bold text-ink">
                      <bdi dir="ltr" className="inline-block tabular-nums">
                        {dashData.coverage?.ready_baskets ?? 0} / {needBaskets}
                      </bdi>
                    </p>
                    <p className="text-xs text-ink-muted">
                      {noEligibleYet
                        ? `قيد التحقق: ${dashData.families?.pending_verification ?? 0} عائلة`
                        : `سلة واحدة: ${dashData.coverage?.remaining_one_basket_families ?? 0} · سلتان (>${dashData.coverage?.double_basket_threshold ?? 5}): ${dashData.coverage?.remaining_two_basket_families ?? 0}`}
                    </p>
                  </SurfaceCard>
                );
              })()}
            </div>
          )}

          {/* Today's Breakdowns (By Warehouse, Program & Staff — Item 16) */}
          {dashData && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <SurfaceCard className="space-y-2">
                <h3 className="font-bold text-ink pb-1.5 border-b border-line">التسليم اليوم حسب المستودع</h3>
                {(dashData.monitoring?.by_warehouse_today || []).length === 0 ? (
                  <p className="text-ink-muted py-2">لا توجد تسليمات اليوم</p>
                ) : (
                  dashData.monitoring.by_warehouse_today.map((row: any, i: number) => (
                    <div key={i} className="flex justify-between py-1">
                      <span className="font-medium text-ink">{row.warehouse_name}</span>
                      <span className="font-mono text-brand font-bold">{row.baskets_count} سلة ({row.deliveries_count})</span>
                    </div>
                  ))
                )}
              </SurfaceCard>
              <SurfaceCard className="space-y-2">
                <h3 className="font-bold text-ink pb-1.5 border-b border-line">التسليم اليوم حسب البرنامج</h3>
                {(dashData.monitoring?.by_program_today || []).length === 0 ? (
                  <p className="text-ink-muted py-2">لا توجد تسليمات اليوم</p>
                ) : (
                  dashData.monitoring.by_program_today.map((row: any, i: number) => (
                    <div key={i} className="flex justify-between py-1">
                      <span className="font-medium text-ink">{row.program_name}</span>
                      <span className="font-mono text-brand font-bold">{row.baskets_count} سلة ({row.deliveries_count})</span>
                    </div>
                  ))
                )}
              </SurfaceCard>
              <SurfaceCard className="space-y-2">
                <h3 className="font-bold text-ink pb-1.5 border-b border-line">التسليم اليوم حسب الموظف</h3>
                {(dashData.monitoring?.by_staff_today || []).length === 0 ? (
                  <p className="text-ink-muted py-2">لا توجد تسليمات اليوم</p>
                ) : (
                  dashData.monitoring.by_staff_today.map((row: any, i: number) => (
                    <div key={i} className="flex justify-between py-1">
                      <span className="font-medium text-ink">{row.staff_name}</span>
                      <span className="font-mono text-brand font-bold">{row.baskets_count} سلة ({row.deliveries_count})</span>
                    </div>
                  ))
                )}
              </SurfaceCard>
            </div>
          )}

          {/* Live Recent Deliveries Table with Supervisor Reversal (Item 3 & 16) */}
          <SurfaceCard className="p-0 overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <h3 className="text-sm font-bold text-ink">آخر التسليمات لحظة بلحظة</h3>
              <span className="text-xs font-mono text-ink-muted">
                {(dashData?.monitoring?.recent_deliveries || []).length}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-ink-muted font-semibold">
                    <th className="py-2.5 px-3 text-start">رقم العائلة / الملف</th>
                    <th className="py-2.5 px-3 text-start">المستلم</th>
                    <th className="py-2.5 px-3 text-center">الكمية</th>
                    <th className="py-2.5 px-3 text-start">المستودع</th>
                    <th className="py-2.5 px-3 text-start">الموظف</th>
                    <th className="py-2.5 px-3 text-start">الوقت</th>
                    {isSupervisor && <th className="py-2.5 px-3 text-end">إجراء</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {(dashData?.monitoring?.recent_deliveries || []).length === 0 ? (
                    <tr>
                      <td colSpan={isSupervisor ? 7 : 6} className="py-8 px-4 text-center">
                        <div className="space-y-2.5">
                          <p className="text-xs text-ink-muted">لا توجد تسليمات نشطة في هذه الفترة.</p>
                          <Button type="button" size="sm" variant="secondary" onClick={() => setActiveTab("deliver")}>
                            <QrCode className="w-3.5 h-3.5" />
                            <span>الانتقال للتسليم السريع</span>
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    (dashData?.monitoring?.recent_deliveries || []).map((d: any) => (
                    <tr key={d.id} className="hover:bg-surface-muted/40">
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-bold text-brand block">{d.beneficiary?.file_number}</span>
                        <span className="text-[11px] text-ink-muted">{d.beneficiary?.full_name}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-ink block">{d.recipient_name}</span>
                        <span className="text-[11px] text-ink-muted">{d.recipient_relation}</span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono font-bold text-ink">{d.quantity}</td>
                      <td className="py-2.5 px-3 text-ink-soft">{d.warehouse?.name || "—"}</td>
                      <td className="py-2.5 px-3 text-ink-soft">{d.delivered_by_name || "—"}</td>
                      <td className="py-2.5 px-3 font-mono text-ink-muted">
                        {d.delivered_at ? formatArabicDateTime(d.delivered_at) : "—"}
                      </td>
                      {isSupervisor && (
                        <td className="py-2.5 px-3 text-end">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setReverseTarget(d);
                              setReverseReason("");
                            }}
                          >
                            <RotateCcw className="w-3.5 h-3.5 text-danger" />
                            <span>عكس</span>
                          </Button>
                        </td>
                      )}
                    </tr>
                  )))}
                </tbody>
              </table>
            </div>
          </SurfaceCard>
        </div>
      )}

      {/* TAB 3: DISTRIBUTION PROGRAMS SETUP (Items 10 & 11) */}
      {activeTab === "programs" && isSupervisor && (
        <div className="space-y-4">
          <SurfaceCard className="p-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-ink">برامج التوزيع (سلة لكل بيت)</h2>
              <p className="text-xs text-ink-muted">ضبط المنتج والمستودع وفترة الاستحقاق وحد السلتين مسبقاً.</p>
            </div>
            <Button
              size="sm"
              onClick={() => {
                setEditingProgramId(null);
                setProgForm({
                  name: "",
                  inventory_item_id: inventoryItems[0]?.id ? String(inventoryItems[0].id) : "",
                  warehouse_id: master.warehouses[0]?.id ? String(master.warehouses[0].id) : "",
                  period_days: "30",
                  period_mode: "rolling_from_last",
                  cycle_start_date: "",
                  cycle_end_date: "",
                  double_basket_threshold: "5",
                  low_stock_alert_threshold: "20",
                  is_active: true,
                });
                setProgramDrawerOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>برنامج توزيع جديد</span>
            </Button>
          </SurfaceCard>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {programs.map((p) => (
              <SurfaceCard key={p.id} className="space-y-2.5 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-ink">{p.name}</h3>
                    <p className="text-ink-muted mt-0.5">
                      المنتج: {p.inventory_item?.item_name || "—"} · المستودع: {p.warehouse?.name || "—"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {p.is_default && <Badge tone="brand">افتراضي للتسليم</Badge>}
                    <Badge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? "نشط" : "معطّل"}</Badge>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 p-2.5 rounded-control bg-surface-muted border border-line">
                  <div>
                    <span className="text-ink-muted block">الفترة والنمط</span>
                    <span className="font-semibold text-ink">
                      {p.period_mode === "fixed_cycle"
                        ? `دورة ثابتة (${p.cycle_start_date || "—"} إلى ${p.cycle_end_date || "—"})`
                        : `كل ${p.period_days} يوم من آخر استلام`}
                    </span>
                  </div>
                  <div>
                    <span className="text-ink-muted block">قاعدة السلتين</span>
                    <span className="font-semibold text-ink">أكبر من {p.double_basket_threshold} أفراد ← سلتان</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {!p.is_default && (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busy}
                      onClick={() => handleSetDefaultProgram(p.id)}
                    >
                      تفعيل للتسليم
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() => handleToggleProgram(p.id)}
                  >
                    {p.is_active ? "تعطيل" : "تفعيل"}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setEditingProgramId(p.id);
                      setProgForm({
                        name: p.name,
                        inventory_item_id: p.inventory_item_id ? String(p.inventory_item_id) : "",
                        warehouse_id: p.warehouse_id ? String(p.warehouse_id) : "",
                        period_days: String(p.period_days || 30),
                        period_mode: p.period_mode || "rolling_from_last",
                        cycle_start_date: p.cycle_start_date || "",
                        cycle_end_date: p.cycle_end_date || "",
                        double_basket_threshold: String(p.double_basket_threshold || 5),
                        low_stock_alert_threshold: String(p.low_stock_alert_threshold || 20),
                        is_active: Boolean(p.is_active),
                      });
                      setProgramDrawerOpen(true);
                    }}
                  >
                    تعديل
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={busy}
                    onClick={() => handleDeleteProgram(p)}
                  >
                    حذف
                  </Button>
                </div>
              </SurfaceCard>
            ))}
          </div>
        </div>
      )}

      {/* Drawer: Add/Edit Distribution Program */}
      <Drawer
        open={programDrawerOpen}
        onClose={() => setProgramDrawerOpen(false)}
        title={editingProgramId ? "تعديل برنامج التوزيع" : "إضافة برنامج توزيع"}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setProgramDrawerOpen(false)}>إلغاء</Button>
            <Button type="submit" form="dist-prog-form" disabled={busy}>حفظ البرنامج</Button>
          </div>
        }
      >
        <form id="dist-prog-form" onSubmit={handleSaveProgram} className="space-y-4 text-xs">
          <Field label="اسم البرنامج" required>
            <Input required value={progForm.name} onChange={(e) => setProgForm({ ...progForm, name: e.target.value })} />
          </Field>
          <Field label="المنتج / السلة من المخزون" required>
            <Select required value={progForm.inventory_item_id} onChange={(e) => setProgForm({ ...progForm, inventory_item_id: e.target.value })}>
              <option value="">اختر السلة...</option>
              {inventoryItems.map((it) => (
                <option key={it.id} value={it.id}>{it.item_name} (متاح: {it.current_quantity ?? it.current_stock})</option>
              ))}
            </Select>
          </Field>
          <Field label="المستودع" required>
            <Select required value={progForm.warehouse_id} onChange={(e) => setProgForm({ ...progForm, warehouse_id: e.target.value })}>
              <option value="">اختر المستودع...</option>
              {master.warehouses.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="نمط الفترة">
              <Select value={progForm.period_mode} onChange={(e) => setProgForm({ ...progForm, period_mode: e.target.value })}>
                <option value="rolling_from_last">من تاريخ آخر استلام</option>
                <option value="fixed_cycle">دورة ثابتة بتواريخ</option>
              </Select>
            </Field>
            <Field label="الفترة بالأيام (7 / 15 / 30 / مخصص)" required>
              <Input type="number" min={1} max={365} required value={progForm.period_days} onChange={(e) => setProgForm({ ...progForm, period_days: e.target.value })} className="font-mono" />
            </Field>
          </div>
          {progForm.period_mode === "fixed_cycle" && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="بداية الدورة">
                <Input type="date" value={progForm.cycle_start_date} onChange={(e) => setProgForm({ ...progForm, cycle_start_date: e.target.value })} className="font-mono" />
              </Field>
              <Field label="نهاية الدورة">
                <Input type="date" value={progForm.cycle_end_date} onChange={(e) => setProgForm({ ...progForm, cycle_end_date: e.target.value })} className="font-mono" />
              </Field>
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Field label="حد السلتين (أكبر من X أفراد)" required>
              <Input type="number" min={1} max={25} required value={progForm.double_basket_threshold} onChange={(e) => setProgForm({ ...progForm, double_basket_threshold: e.target.value })} className="font-mono" />
            </Field>
            <Field label="حد تنبيه انخفاض المخزون">
              <Input type="number" min={0} value={progForm.low_stock_alert_threshold} onChange={(e) => setProgForm({ ...progForm, low_stock_alert_threshold: e.target.value })} className="font-mono" />
            </Field>
          </div>
        </form>
      </Drawer>

      {/* Drawer: Supervisor Reverse Erroneous Delivery (Item 3) */}
      <Drawer
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title="عكس تسليم خاطئ (صلاحية مشرف)"
        description={reverseTarget ? `كود التسليم: ${reverseTarget.pickup_code}` : undefined}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReverseTarget(null)}>إلغاء</Button>
            <Button type="submit" form="reverse-delivery-form" variant="danger" disabled={reversing || reverseReason.trim().length < 5}>
              {reversing ? "جاري العكس..." : "تأكيد العكس وإعادة المخزون"}
            </Button>
          </div>
        }
      >
        <form id="reverse-delivery-form" onSubmit={handleReverseDelivery} className="space-y-4 text-xs">
          <p className="text-ink-soft leading-relaxed">
            سيُعاد رصيد السلال إلى المستودع، ويُصدر قيد محاسبي عكسي متوازن، وتُعاد أحقية الاستحقاق للعائلة مع توثيق السبب في سجل التدقيق.
          </p>
          <Field label="سبب عكس التسليم (إلزامي)" required>
            <Input
              required
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
            />
          </Field>
        </form>
      </Drawer>

      {/* Drawer: KPI Drill-Down Lists (Item 19) */}
      <Drawer
        open={Boolean(drillModal)}
        onClose={() => setDrillModal(null)}
        title={drillModal?.title || ""}
        className="max-w-lg"
      >
        {drillModal && (
          <div className="space-y-2 text-xs">
            {drillModal.rows.length === 0 ? (
              <p className="text-ink-muted py-6 text-center">لا توجد سجلات حالياً.</p>
            ) : (
              drillModal.rows.map((r: any, idx: number) => (
                <div key={r.id ?? idx} className="p-3 rounded-control border border-line bg-surface-muted/40 flex items-center justify-between gap-2">
                  <div>
                    <p className="font-semibold text-ink">
                      {r.beneficiary?.full_name || r.full_name || r.attempted_query}
                    </p>
                    <p className="text-[11px] font-mono text-ink-muted">
                      {r.beneficiary?.file_number || r.file_number || ""}
                      {r.override_reason ? ` — ${r.override_reason}` : ""}
                      {r.attempted_by_name ? ` — بواسطة: ${r.attempted_by_name}` : ""}
                    </p>
                  </div>
                  {r.entitled_baskets && (
                    <Badge tone="brand">{r.entitled_baskets === 2 ? "سلتان" : "سلة"}</Badge>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
