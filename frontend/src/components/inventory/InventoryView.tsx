"use client";
import { todayRiyadhIso, toRiyadhIsoDate } from "../../lib/formatDate";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useToast } from "../ui/ToastProvider";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select, Textarea } from "../ui/Field";
import {
  Package,
  Boxes,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Plus,
  Search,
  BadgeCheck,
  FileText,
  Building2,
  DollarSign,
  Printer,
  QrCode,
  CheckCircle,
  ClipboardCheck,
  Pencil,
} from "lucide-react";

type TransactionType =
  | "donation_in"
  | "purchase_in"
  | "distribution_out"
  | "damaged_out"
  | "in_donation"
  | "in_purchase"
  | "out_aid"
  | "out_damage"
  | "adjustment";

type InventoryTab = "stock" | "transactions" | "audit";
type BadgeTone = NonNullable<BadgeProps["tone"]>;

interface ApiResponse<T> {
  success?: boolean;
  data?: T;
  message?: string;
}

interface InventoryTransactionItem {
  id: number;
  transaction_type: TransactionType;
  quantity: number;
  unit_cost: number;
  total_cost: number;
  donor_name: string | null;
  beneficiary_name: string | null;
  reference_document: string | null;
  notes?: string | null;
  journal_entry_id?: number | null;
  journal_entry?: {
    id: number;
    entry_number: string;
  } | null;
  created_at: string;
  item?: {
    id: number;
    item_code: string;
    item_name: string;
    unit_of_measure: string;
  };
}

interface InventoryItem {
  id: number;
  item_code: string;
  item_name: string;
  category: string;
  unit_of_measure: string;
  warehouse_location: string;
  current_quantity: number;
  current_stock?: number;
  min_reorder_level: number;
  cost_per_unit: number;
  estimated_unit_value?: number;
  is_in_kind_donation: boolean;
  expiry_date: string | null;
}

interface InventoryResponse {
  items: InventoryItem[];
  transactions: InventoryTransactionItem[];
  metrics: {
    total_items: number;
    total_stock_units: number;
    total_inventory_valuation: number;
    low_stock_count: number;
    in_kind_receipts_count: number;
  };
}

interface ItemFormState {
  item_code: string;
  item_name: string;
  category: string;
  unit_of_measure: string;
  warehouse_location: string;
  current_quantity: number;
  min_reorder_level: number;
  cost_per_unit: number;
  is_in_kind_donation: boolean;
}

interface EditItemFormState {
  item_name: string;
  category: string;
  unit_of_measure: string;
  warehouse_location: string;
  min_reorder_level: number;
  cost_per_unit: number;
  is_in_kind_donation: boolean;
  expiry_date: string;
}

interface TransactionFormState {
  inventory_item_id: string;
  transaction_type: TransactionType;
  quantity: number;
  unit_cost: number;
  donor_name: string;
  beneficiary_name: string;
  reference_document: string;
  notes: string;
}

const CREATE_ITEM_FORM_ID = "inventory-create-item-form";
const EDIT_ITEM_FORM_ID = "inventory-edit-item-form";
const CREATE_TX_FORM_ID = "inventory-create-tx-form";

function generateSkuCode(): string {
  return `SKU-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateDocRef(): string {
  return `DOC-${Math.floor(10000 + Math.random() * 90000)}`;
}

function createInitialItemForm(): ItemFormState {
  return {
    item_code: generateSkuCode(),
    item_name: "",
    category: "سلال غذائية",
    unit_of_measure: "كرتون",
    warehouse_location: "المستودع المركزي - الرياض",
    current_quantity: 100,
    min_reorder_level: 20,
    cost_per_unit: 150,
    is_in_kind_donation: true,
  };
}

function createInitialTxForm(firstItem?: InventoryItem): TransactionFormState {
  return {
    inventory_item_id: firstItem ? String(firstItem.id) : "",
    transaction_type: "donation_in",
    quantity: 10,
    unit_cost: firstItem ? Number(firstItem.cost_per_unit) : 150,
    donor_name: "",
    beneficiary_name: "",
    reference_document: generateDocRef(),
    notes: "",
  };
}

export function InventoryView() {
  const { t, locale } = useLanguage();
  const { showToast } = useToast();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const currency = t("common.sar") || tr("ر.س", "SAR");

  const [activeTab, setActiveTab] = useState<InventoryTab>("stock");
  const [data, setData] = useState<InventoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Periodic Audit State
  const [physicalCounts, setPhysicalCounts] = useState<Record<number, number>>({});
  const [auditNotes, setAuditNotes] = useState("");
  const [submittingAudit, setSubmittingAudit] = useState(false);
  const [showAuditMinutesModal, setShowAuditMinutesModal] = useState(false);

  // Official In-Kind Voucher Drawer State
  const [selectedTxForVoucher, setSelectedTxForVoucher] = useState<InventoryTransactionItem | null>(null);
  const [showVoucherModal, setShowVoucherModal] = useState(false);

  // New Item Drawer
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [submittingItem, setSubmittingItem] = useState(false);
  const [itemForm, setItemForm] = useState<ItemFormState>(createInitialItemForm);

  // New Transaction Drawer
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [txForm, setTxForm] = useState<TransactionFormState>(() => createInitialTxForm());

  // Edit Item Drawer State
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [submittingEditItem, setSubmittingEditItem] = useState(false);
  const [editItemForm, setEditItemForm] = useState<EditItemFormState>({
    item_name: "",
    category: "",
    unit_of_measure: "",
    warehouse_location: "",
    min_reorder_level: 20,
    cost_per_unit: 0,
    is_in_kind_donation: false,
    expiry_date: "",
  });

  const applyInventoryResponse = useCallback((payload: InventoryResponse) => {
    setData(payload);
    if (payload.items?.length > 0) {
      const first = payload.items[0];
      setTxForm((prev) => {
        if (prev.inventory_item_id) return prev;
        return {
          ...prev,
          inventory_item_id: String(first.id),
          unit_cost: Number(first.cost_per_unit),
        };
      });
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiRequest<ApiResponse<InventoryResponse>>("/tenant/inventory");
      if (res && res.data) {
        applyInventoryResponse(res.data);
      }
    } catch (err: unknown) {
      console.error("Failed to load inventory data:", err);
    } finally {
      setLoading(false);
    }
  }, [applyInventoryResponse]);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const res = await apiRequest<ApiResponse<InventoryResponse>>("/tenant/inventory");
        if (!active) return;
        if (res && res.data) {
          applyInventoryResponse(res.data);
        }
      } catch (err: unknown) {
        console.error("Failed to load inventory data:", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, [applyInventoryResponse]);

  const handleTabChange = (nextTab: InventoryTab) => {
    setActiveTab(nextTab);
    if (nextTab === "audit" && data?.items && Object.keys(physicalCounts).length === 0) {
      const init: Record<number, number> = {};
      data.items.forEach((item) => {
        init[item.id] = item.current_quantity;
      });
      setPhysicalCounts(init);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingItem(true);
      await apiRequest("/tenant/inventory/items", {
        method: "POST",
        body: JSON.stringify(itemForm),
      });
      setIsItemModalOpen(false);
      setItemForm(createInitialItemForm());
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to create item:", err);
    } finally {
      setSubmittingItem(false);
    }
  };

  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmittingTx(true);
      const res = await apiRequest<{ success?: boolean; message?: string }>("/tenant/inventory/transactions", {
        method: "POST",
        body: JSON.stringify(txForm),
      });
      setIsTxModalOpen(false);
      setTxForm(createInitialTxForm(data?.items[0]));
      showToast(res?.message || tr("تم تسجيل حركة المستودع بنجاح", "Transaction recorded"), "success");
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to record transaction:", err);
      const msg = err instanceof Error && err.message ? err.message : tr("تعذّر تسجيل حركة المستودع", "Failed to record transaction");
      showToast(msg, "error");
    } finally {
      setSubmittingTx(false);
    }
  };

  const handleOpenEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setEditItemForm({
      item_name: item.item_name,
      category: item.category,
      unit_of_measure: item.unit_of_measure,
      warehouse_location: item.warehouse_location,
      min_reorder_level: Number(item.min_reorder_level) || 0,
      cost_per_unit: Number(item.cost_per_unit) || 0,
      is_in_kind_donation: Boolean(item.is_in_kind_donation),
      expiry_date: item.expiry_date || "",
    });
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    try {
      setSubmittingEditItem(true);
      const payload = {
        ...editItemForm,
        expiry_date: editItemForm.expiry_date ? editItemForm.expiry_date : null,
      };
      await apiRequest(`/tenant/inventory/items/${editingItem.id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setEditingItem(null);
      await fetchData();
    } catch (err: unknown) {
      console.error("Failed to update item:", err);
    } finally {
      setSubmittingEditItem(false);
    }
  };

  const handleApplyAudit = async () => {
    if (!data?.items) return;
    try {
      setSubmittingAudit(true);
      for (const item of data.items) {
        const physical =
          physicalCounts[item.id] !== undefined ? physicalCounts[item.id] : item.current_quantity;
        if (physical !== item.current_quantity) {
          await apiRequest("/tenant/inventory/transactions", {
            method: "POST",
            body: JSON.stringify({
              inventory_item_id: item.id,
              transaction_type: "adjustment",
              quantity: physical,
              unit_cost: item.cost_per_unit,
              reference_document: "AUDIT-ADJ-2026-Q4",
              notes: auditNotes || "تسوية جردية معتمدة بموجب محضر لجنة الجرد الدوري",
            }),
          });
        }
      }
      await fetchData();
      setShowAuditMinutesModal(true);
    } catch (err: unknown) {
      console.error("Failed to post inventory audit adjustments:", err);
    } finally {
      setSubmittingAudit(false);
    }
  };

  const filteredItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return (data?.items || []).filter((item) => {
      const matchesSearch =
        !query ||
        item.item_name.toLowerCase().includes(query) ||
        item.item_code.toLowerCase().includes(query);
      const matchesCat = selectedCategory === "all" || item.category === selectedCategory;
      return matchesSearch && matchesCat;
    });
  }, [data?.items, searchQuery, selectedCategory]);

  const categories = useMemo(
    () => Array.from(new Set((data?.items || []).map((i) => i.category).filter(Boolean))),
    [data?.items]
  );

  const getTxTypeMeta = (
    type: TransactionType
  ): {
    label: string;
    tone: BadgeTone;
    icon?: React.ComponentType<{ className?: string }>;
  } => {
    switch (type) {
      case "donation_in":
      case "in_donation":
        return {
          label: t("inventory.type_donation_in") || tr("تبرع عيني وارد", "In-kind donation"),
          tone: "success",
          icon: ArrowDownLeft,
        };
      case "distribution_out":
      case "out_aid":
        return {
          label: t("inventory.type_distribution_out") || tr("صرف وتوزيع", "Distribution out"),
          tone: "info",
          icon: ArrowUpRight,
        };
      case "purchase_in":
      case "in_purchase":
        return {
          label: t("inventory.type_purchase_in") || tr("توريد مشتريات", "Purchase in"),
          tone: "brand",
          icon: ArrowDownLeft,
        };
      case "damaged_out":
      case "out_damage":
        return {
          label: t("inventory.type_damaged_out") || tr("تالف ومستبعد", "Damaged out"),
          tone: "danger",
        };
      case "adjustment":
      default:
        return {
          label: t("inventory.type_adjustment") || tr("تسوية جردية", "Adjustment"),
          tone: "warning",
        };
    }
  };

  const renderTxTypeBadge = (type: TransactionType) => {
    const meta = getTxTypeMeta(type);
    const Icon = meta.icon;
    return (
      <Badge tone={meta.tone}>
        {Icon && <Icon className="w-3 h-3" />}
        <span>{meta.label}</span>
      </Badge>
    );
  };

  const getVoucherTitle = (tx: InventoryTransactionItem) => {
    if (tx.transaction_type === "donation_in" || tx.transaction_type === "in_donation") {
      return t("inventory.voucher_title_in");
    }
    if (tx.transaction_type === "distribution_out" || tx.transaction_type === "out_aid") {
      return t("inventory.voucher_title_out");
    }
    return t("inventory.voucher_title_general");
  };

  const todayIso = todayRiyadhIso();

  return (
    <div className="space-y-6">
      {/* Header */}
      <PageHeader
        title={t("inventory.title")}
        subtitle={t("inventory.subtitle")}
        icon={<Package className="w-5 h-5" />}
        actions={
          <>
            <Button onClick={() => setIsItemModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>{t("inventory.add_item")}</span>
            </Button>
            <Button variant="secondary" onClick={() => setIsTxModalOpen(true)}>
              <ArrowDownLeft className="w-4 h-4 text-success" />
              <span>{t("inventory.record_movement")}</span>
            </Button>
            <Button
              variant="accent"
              onClick={async () => {
                try {
                  const res = await apiRequest<ApiResponse<{ posted_count: number }>>("/tenant/inventory/post-opening", {
                    method: "POST",
                    body: JSON.stringify({}),
                  });
                  showToast(res?.message || tr("تم إثبات الأرصدة الافتتاحية", "Opening balances posted"), "success");
                  await fetchData();
                } catch (err: unknown) {
                  showToast(err instanceof Error ? err.message : tr("تعذّر الترحيل", "Failed to post"), "error");
                }
              }}
            >
              <CheckCircle className="w-4 h-4" />
              <span>{tr("مطابقة وترحيل المخزون", "Reconcile & post stock")}</span>
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchData}
              disabled={loading}
              aria-label={t("common.refresh")}
              title={t("common.refresh")}
              className="h-10 w-10"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label={t("inventory.metric_total_items")}
          value={data?.metrics.total_items ?? 0}
          icon={<Boxes className="w-5 h-5" />}
          tone="sky"
        />
        <KpiCard
          label={t("inventory.metric_total_units")}
          value={Number(data?.metrics.total_stock_units ?? 0).toLocaleString()}
          icon={<Package className="w-5 h-5" />}
          tone="navy"
        />
        <KpiCard
          label={t("inventory.metric_valuation")}
          value={Number(data?.metrics.total_inventory_valuation ?? 0).toLocaleString()}
          unit={currency}
          icon={<DollarSign className="w-5 h-5" />}
          tone="emerald"
        />
        <KpiCard
          label={t("inventory.metric_low_stock")}
          value={data?.metrics.low_stock_count ?? 0}
          icon={<AlertTriangle className="w-5 h-5" />}
          tone="rose"
        />
        <KpiCard
          label={t("inventory.metric_in_kind")}
          value={data?.metrics.in_kind_receipts_count ?? 0}
          icon={<ArrowDownLeft className="w-5 h-5" />}
          tone="amber"
        />
      </div>

      {/* Prominent Low-Stock & Expiring Batches Alert Banner */}
      {((data?.metrics.low_stock_count ?? 0) > 0 || ((data as any)?.metrics?.expiring_count ?? 0) > 0) && (
        <div className="p-3.5 rounded-card bg-rose-50 border border-rose-200 text-rose-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
            <span>
              {(data?.metrics.low_stock_count ?? 0) > 0 &&
                tr(
                  `تنبيه نقص مخزون: يوجد ${data?.metrics.low_stock_count} صنف بلغ أو انخفض عن حد إعادة الطلب.`,
                  `Low stock alert: ${data?.metrics.low_stock_count} item(s) at or below reorder level.`
                )}
              {((data as any)?.metrics?.expiring_count ?? 0) > 0 &&
                ` · ${tr(
                  `تنبيه صلاحية: ${(data as any)?.metrics?.expiring_count} دفعة تنتهي خلال 30 يوماً.`,
                  `Expiry alert: ${(data as any)?.metrics?.expiring_count} batch(es) expiring within 30 days.`
                )}`}
            </span>
          </div>
        </div>
      )}

      {/* Tabs */}
      <Tabs<InventoryTab>
        value={activeTab}
        onChange={handleTabChange}
        items={[
          {
            id: "stock",
            label: t("inventory.tab_stock"),
            icon: Boxes,
            count: data?.items.length ?? 0,
          },
          {
            id: "transactions",
            label: t("inventory.tab_transactions"),
            icon: FileText,
            count: data?.transactions.length ?? 0,
          },
          {
            id: "audit",
            label: t("inventory.tab_audit"),
            icon: ClipboardCheck,
          },
        ]}
      />

      {/* Tab 1: Current Stock */}
      {activeTab === "stock" && (
        <div className="space-y-4">
          <SurfaceCard className="p-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-end">
              <Field label={t("common.search")} className="lg:col-span-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                  <Input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="ps-9"
                  />
                </div>
              </Field>

              <Field label={t("inventory.category")}>
                <Select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  <option value="all">{t("common.all")}</option>
                  {categories.map((cat, idx) => (
                    <option key={`${cat}-${idx}`} value={cat}>
                      {cat}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </SurfaceCard>

          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : filteredItems.length === 0 ? (
            <EmptyState
              icon={Package}
              title={
                (data?.items || []).length === 0
                  ? tr("لا توجد أصناف في المستودع", "No inventory items yet")
                  : tr("لا توجد نتائج مطابقة", "No matching items")
              }
              description={
                (data?.items || []).length === 0
                  ? tr("أضف أول صنف لبدء تتبع المخزون.", "Add your first item to start tracking stock.")
                  : tr("عدّل البحث أو الفئة لعرض الأصناف.", "Adjust your search or category filter.")
              }
              action={
                (data?.items || []).length === 0 ? (
                  <Button onClick={() => setIsItemModalOpen(true)}>
                    <Plus className="w-4 h-4" />
                    <span>{t("inventory.add_item")}</span>
                  </Button>
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setSearchQuery("");
                      setSelectedCategory("all");
                    }}
                  >
                    {tr("عرض الكل", "Show all")}
                  </Button>
                )
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              {/* Mobile Card View (< md) */}
              <div className="md:hidden divide-y divide-line">
                {filteredItems.map((item) => {
                  const isLowStock = item.current_quantity <= item.min_reorder_level;
                  const val = Number(item.current_quantity) * Number(item.cost_per_unit);
                  return (
                    <div key={item.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">{item.item_name}</p>
                          <p className="font-mono text-2xs text-ink-muted mt-0.5">{item.item_code}</p>
                        </div>
                        {isLowStock ? (
                          <Badge tone="danger">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{tr("منخفض", "Low")}</span>
                          </Badge>
                        ) : (
                          <Badge tone="neutral">{item.category || tr("عام", "General")}</Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-ink-soft">
                        <div>
                          <span className="text-2xs text-ink-muted block">{t("inventory.current_qty")}</span>
                          <span className="font-mono font-bold text-ink tabular-nums">
                            {item.current_quantity} {item.unit_of_measure}
                          </span>
                        </div>
                        <div>
                          <span className="text-2xs text-ink-muted block">{t("common.amount")}</span>
                          <span className="font-mono font-semibold text-success tabular-nums">
                            <bdi dir="ltr">{val.toLocaleString()}</bdi> {currency}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-line/70">
                        <span className="text-2xs text-ink-muted truncate">{item.warehouse_location || "—"}</span>
                        <Button variant="secondary" size="sm" onClick={() => handleOpenEditItem(item)}>
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{t("common.edit") || tr("تعديل", "Edit")}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-start text-sm border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                      <th className="py-3 px-4 text-start">{t("inventory.item_code")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.item_name")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.category")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.warehouse_location")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.current_qty")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.cost_per_unit")}</th>
                      <th className="py-3 px-4 text-start">{t("common.amount")}</th>
                      <th className="py-3 px-4 text-center">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {filteredItems.map((item) => {
                      const isLowStock = item.current_quantity <= item.min_reorder_level;
                      const val = Number(item.current_quantity) * Number(item.cost_per_unit);
                      return (
                        <tr key={item.id} className="hover:bg-surface-muted/60 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">
                            {item.item_code}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-ink">{item.item_name}</div>
                            {item.is_in_kind_donation && (
                              <span className="text-2xs text-success inline-flex items-center gap-1 mt-0.5 font-medium">
                                <BadgeCheck className="w-3 h-3" />
                                <span>{t("inventory.type_donation_in")}</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <Badge tone="neutral">{item.category || tr("عام", "General")}</Badge>
                          </td>
                          <td className="py-3 px-4 text-ink-soft text-xs">
                            <span className="inline-flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-ink-muted shrink-0" />
                              <span>{item.warehouse_location}</span>
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-ink font-mono tabular-nums">
                                {item.current_quantity}
                              </span>
                              <span className="text-xs text-ink-muted">{item.unit_of_measure}</span>
                              {isLowStock && (
                                <Badge tone="danger" title={t("inventory.low_stock_warning")}>
                                  <AlertTriangle className="w-3 h-3" />
                                  <span>{tr("منخفض", "Low")}</span>
                                </Badge>
                              )}
                            </div>
                            <div className="text-2xs text-ink-muted mt-0.5 tabular-nums">
                              {t("inventory.min_reorder")}: {item.min_reorder_level}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-ink-soft tabular-nums">
                            {Number(item.cost_per_unit).toLocaleString()} {currency}
                          </td>
                          <td className="py-3 px-4 font-semibold text-success font-mono tabular-nums">
                            {val.toLocaleString()}{" "}
                            <span className="text-xs font-normal text-ink-muted">{currency}</span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => handleOpenEditItem(item)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>{t("common.edit") || tr("تعديل", "Edit")}</span>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* Tab 2: Transactions */}
      {activeTab === "transactions" && (
        <div>
          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : (data?.transactions || []).length === 0 ? (
            <EmptyState
              icon={FileText}
              title={tr("لا توجد حركات مستودعية", "No warehouse movements yet")}
              description={tr(
                "سجّل أول حركة توريد أو صرف للمستودع.",
                "Record your first stock receipt or distribution movement."
              )}
              action={
                <Button onClick={() => setIsTxModalOpen(true)}>
                  <ArrowDownLeft className="w-4 h-4" />
                  <span>{t("inventory.record_movement")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                      <th className="py-3 px-4 text-start">{t("inventory.movement_type")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.item_name")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.current_qty")}</th>
                      <th className="py-3 px-4 text-start">{t("common.amount")}</th>
                      <th className="py-3 px-4 text-start">
                        {t("inventory.donor_party")} / {t("inventory.beneficiary_party")}
                      </th>
                      <th className="py-3 px-4 text-start">{t("inventory.ref_document")}</th>
                      <th className="py-3 px-4 text-start">{t("common.date")}</th>
                      <th className="py-3 px-4 text-center">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(data?.transactions || []).map((tx) => (
                      <tr key={tx.id} className="hover:bg-surface-muted/60 transition-colors">
                        <td className="py-3 px-4">{renderTxTypeBadge(tx.transaction_type)}</td>
                        <td className="py-3 px-4 font-semibold text-ink">
                          {tx.item?.item_name || `${tr("صنف", "Item")} #${tx.id}`}
                        </td>
                        <td className="py-3 px-4 font-mono text-ink tabular-nums">
                          {tx.quantity} {tx.item?.unit_of_measure}
                        </td>
                        <td className="py-3 px-4 font-mono text-success font-semibold tabular-nums">
                          {(
                            Number.isFinite(Number(tx.total_cost)) && Number(tx.total_cost) > 0
                              ? Number(tx.total_cost)
                              : Number(tx.quantity || 0) * Number(tx.unit_cost || 0)
                          ).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{" "}
                          {currency}
                        </td>
                        <td className="py-3 px-4 text-xs">
                          {tx.donor_name ? (
                            <span className="text-success font-medium">{tx.donor_name}</span>
                          ) : tx.beneficiary_name ? (
                            <span className="text-info font-medium">{tx.beneficiary_name}</span>
                          ) : (
                            <span className="text-ink-muted">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">
                          <div className="flex flex-col gap-1">
                            <span className="font-semibold text-ink">
                              {tx.reference_document || `INV-TX-${String(tx.id).padStart(4, "0")}`}
                            </span>
                            {tx.journal_entry?.entry_number ? (
                              <Badge tone="success" className="w-fit font-mono text-[10px]">
                                {tx.journal_entry.entry_number}
                              </Badge>
                            ) : (
                              <Badge tone="warning" className="w-fit text-[10px]">
                                {tr("غير مرحّل", "Unposted")}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">
                          {tx.created_at ? toRiyadhIsoDate(tx.created_at) : "—"}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setSelectedTxForVoucher(tx);
                              setShowVoucherModal(true);
                            }}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>{t("inventory.view_voucher")}</span>
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* Tab 3: Periodic Inventory Audit & Physical Reconciliation */}
      {activeTab === "audit" && (
        <div className="space-y-4">
          <SurfaceCard className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-card bg-brand/10 text-brand flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-ink">{t("inventory.audit_session_title")}</h2>
                <p className="text-xs text-ink-muted mt-0.5">{t("inventory.audit_session_desc")}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
              <Button variant="secondary" size="sm" onClick={() => setShowAuditMinutesModal(true)}>
                <Printer className="w-3.5 h-3.5" />
                <span>{t("inventory.print_audit_minutes")}</span>
              </Button>
              <Button size="sm" onClick={handleApplyAudit} disabled={submittingAudit}>
                <BadgeCheck className="w-4 h-4" />
                <span>
                  {submittingAudit ? t("common.saving") : t("inventory.apply_audit_results")}
                </span>
              </Button>
            </div>
          </SurfaceCard>

          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : (data?.items || []).length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title={tr("لا توجد أصناف للجرد", "No items to audit")}
              description={tr(
                "أضف أصنافاً للمستودع لبدء الجرد الدوري.",
                "Add inventory items to start physical reconciliation."
              )}
              action={
                <Button onClick={() => setIsItemModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("inventory.add_item")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              {/* Mobile Card View (< md) */}
              <div className="md:hidden divide-y divide-line">
                {filteredItems.map((item) => {
                  const isLowStock = item.current_quantity <= item.min_reorder_level;
                  const val = Number(item.current_quantity) * Number(item.cost_per_unit);
                  return (
                    <div key={item.id} className="p-4 space-y-2.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink">{item.item_name}</p>
                          <p className="font-mono text-2xs text-ink-muted mt-0.5">{item.item_code}</p>
                        </div>
                        {isLowStock ? (
                          <Badge tone="danger">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{tr("منخفض", "Low")}</span>
                          </Badge>
                        ) : (
                          <Badge tone="neutral">{item.category || tr("عام", "General")}</Badge>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-ink-soft">
                        <div>
                          <span className="text-2xs text-ink-muted block">{t("inventory.current_qty")}</span>
                          <span className="font-mono font-bold text-ink tabular-nums">
                            {item.current_quantity} {item.unit_of_measure}
                          </span>
                        </div>
                        <div>
                          <span className="text-2xs text-ink-muted block">{t("common.amount")}</span>
                          <span className="font-mono font-semibold text-success tabular-nums">
                            <bdi dir="ltr">{val.toLocaleString()}</bdi> {currency}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-line/70">
                        <span className="text-2xs text-ink-muted truncate">{item.warehouse_location || "—"}</span>
                        <Button variant="secondary" size="sm" onClick={() => handleOpenEditItem(item)}>
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{t("common.edit") || tr("تعديل", "Edit")}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-start text-sm border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                      <th className="py-3 px-4 text-start">{t("inventory.item_code")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.item_name")}</th>
                      <th className="py-3 px-4 text-start">{t("inventory.warehouse_location")}</th>
                      <th className="py-3 px-4 text-center">{t("inventory.book_quantity")}</th>
                      <th className="py-3 px-4 text-center">{t("inventory.physical_quantity")}</th>
                      <th className="py-3 px-4 text-center">{t("inventory.variance")}</th>
                      <th className="py-3 px-4 text-end">{t("inventory.financial_variance")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {(data?.items || []).map((item) => {
                      const bookQty = Number(item.current_quantity ?? item.current_stock ?? 0);
                      const unitCost = Number(item.cost_per_unit ?? item.estimated_unit_value ?? 0);
                      const physicalQty =
                        physicalCounts[item.id] !== undefined ? physicalCounts[item.id] : bookQty;
                      const diff = physicalQty - bookQty;
                      const finDiff = diff * unitCost;

                      return (
                        <tr key={item.id} className="hover:bg-surface-muted/60 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs text-ink-muted tabular-nums">
                            {item.item_code}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-ink">{item.item_name}</div>
                            <div className="text-xs text-ink-muted">{item.category}</div>
                          </td>
                          <td className="py-3 px-4 text-xs text-ink-soft">
                            {item.warehouse_location}
                          </td>
                          <td className="py-3 px-4 text-center font-mono font-bold text-ink tabular-nums">
                            {bookQty}{" "}
                            <span className="text-2xs font-normal text-ink-muted">
                              {item.unit_of_measure}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="inline-flex items-center gap-1 bg-surface border border-line rounded-control p-1">
                              <Button
                                variant="secondary"
                                size="sm"
                                className="h-7 w-7 px-0"
                                aria-label={tr("إنقاص الكمية", "Decrease quantity")}
                                onClick={() =>
                                  setPhysicalCounts((prev) => ({
                                    ...prev,
                                    [item.id]: Math.max(0, physicalQty - 1),
                                  }))
                                }
                              >
                                -
                              </Button>
                              <input
                                type="number"
                                min="0"
                                aria-label={`${t("inventory.physical_quantity")} - ${item.item_name}`}
                                value={physicalQty}
                                onChange={(e) =>
                                  setPhysicalCounts((prev) => ({
                                    ...prev,
                                    [item.id]: Math.max(0, Number(e.target.value) || 0),
                                  }))
                                }
                                className="w-16 text-center bg-transparent text-sm font-mono font-bold text-ink tabular-nums focus:outline-none"
                              />
                              <Button
                                variant="secondary"
                                size="sm"
                                className="h-7 w-7 px-0"
                                aria-label={tr("زيادة الكمية", "Increase quantity")}
                                onClick={() =>
                                  setPhysicalCounts((prev) => ({
                                    ...prev,
                                    [item.id]: physicalQty + 1,
                                  }))
                                }
                              >
                                +
                              </Button>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            {diff === 0 ? (
                              <Badge tone="neutral">{t("inventory.matched")}</Badge>
                            ) : diff > 0 ? (
                              <Badge tone="success" className="font-mono tabular-nums">
                                +{diff} {t("inventory.surplus")}
                              </Badge>
                            ) : (
                              <Badge tone="danger" className="font-mono tabular-nums">
                                {diff} {t("inventory.deficit")}
                              </Badge>
                            )}
                          </td>
                          <td className="py-3 px-4 text-end font-mono text-xs tabular-nums">
                            {diff === 0 ? (
                              <span className="text-ink-muted">0.00 {currency}</span>
                            ) : diff > 0 ? (
                              <span className="text-success font-bold">
                                +{finDiff.toLocaleString()} {currency}
                              </span>
                            ) : (
                              <span className="text-danger font-bold">
                                {finDiff.toLocaleString()} {currency}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}

          {/* Audit Justification Notes */}
          <SurfaceCard>
            <Field label={t("inventory.audit_notes")}>
              <Textarea
                rows={2}
                value={auditNotes}
                onChange={(e) => setAuditNotes(e.target.value)}
                placeholder={tr("مبررات الفروقات وتوصيات لجنة الجرد", "Variance notes and audit committee recommendations")}
              />
            </Field>
          </SurfaceCard>
        </div>
      )}

      {/* Drawer 1: Add Item */}
      <Drawer
        open={isItemModalOpen}
        onClose={() => setIsItemModalOpen(false)}
        title={t("inventory.add_item")}
        description={tr("إضافة صنف جديد إلى سجل المستودع.", "Register a new item in warehouse stock.")}
        className="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsItemModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={CREATE_ITEM_FORM_ID} disabled={submittingItem}>
              {submittingItem ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id={CREATE_ITEM_FORM_ID} onSubmit={handleCreateItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("inventory.item_code")} required>
              <Input
                type="text"
                required
                value={itemForm.item_code}
                onChange={(e) => setItemForm({ ...itemForm, item_code: e.target.value })}
                className="font-mono"
              />
            </Field>

            <Field label={t("inventory.item_name")} required>
              <Input
                type="text"
                required
                value={itemForm.item_name}
                onChange={(e) => setItemForm({ ...itemForm, item_name: e.target.value })}
              />
            </Field>

            <Field label={t("inventory.category")} required>
              <Input
                type="text"
                required
                value={itemForm.category}
                onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
              />
            </Field>

            <Field label={t("inventory.unit")} required>
              <Input
                type="text"
                required
                value={itemForm.unit_of_measure}
                onChange={(e) => setItemForm({ ...itemForm, unit_of_measure: e.target.value })}
              />
            </Field>

            <Field label={t("inventory.warehouse_location")} required>
              <Input
                type="text"
                required
                value={itemForm.warehouse_location}
                onChange={(e) => setItemForm({ ...itemForm, warehouse_location: e.target.value })}
              />
            </Field>

            <Field label={t("inventory.current_qty")} required>
              <Input
                type="number"
                required
                min="0"
                value={itemForm.current_quantity}
                onChange={(e) =>
                  setItemForm({ ...itemForm, current_quantity: Number(e.target.value) })
                }
                className="font-mono tabular-nums"
              />
            </Field>

            <Field label={t("inventory.min_reorder")} required>
              <Input
                type="number"
                required
                min="0"
                value={itemForm.min_reorder_level}
                onChange={(e) =>
                  setItemForm({ ...itemForm, min_reorder_level: Number(e.target.value) })
                }
                className="font-mono tabular-nums"
              />
            </Field>

            <Field label={`${t("inventory.cost_per_unit")} (${currency})`} required>
              <Input
                type="number"
                required
                min="0"
                value={itemForm.cost_per_unit}
                onChange={(e) =>
                  setItemForm({ ...itemForm, cost_per_unit: Number(e.target.value) })
                }
                className="font-mono tabular-nums"
              />
            </Field>
          </div>
        </form>
      </Drawer>

      {/* Drawer 2: Edit Item */}
      <Drawer
        open={Boolean(editingItem)}
        onClose={() => setEditingItem(null)}
        title={
          editingItem
            ? `${t("common.edit") || tr("تعديل", "Edit")} ${editingItem.item_name}`
            : t("common.edit") || tr("تعديل", "Edit")
        }
        description={tr("تحديث بيانات الصنف وحد إعادة الطلب.", "Update item details and reorder threshold.")}
        className="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingItem(null)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={EDIT_ITEM_FORM_ID} disabled={submittingEditItem}>
              {submittingEditItem ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        {editingItem && (
          <form id={EDIT_ITEM_FORM_ID} onSubmit={handleUpdateItem} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label={t("inventory.item_code")}>
                <Input
                  type="text"
                  disabled
                  value={editingItem.item_code}
                  className="font-mono"
                />
              </Field>

              <Field label={t("inventory.item_name")} required>
                <Input
                  type="text"
                  required
                  value={editItemForm.item_name}
                  onChange={(e) =>
                    setEditItemForm({ ...editItemForm, item_name: e.target.value })
                  }
                />
              </Field>

              <Field label={t("inventory.category")} required>
                <Input
                  type="text"
                  required
                  value={editItemForm.category}
                  onChange={(e) => setEditItemForm({ ...editItemForm, category: e.target.value })}
                />
              </Field>

              <Field label={t("inventory.unit")} required>
                <Input
                  type="text"
                  required
                  value={editItemForm.unit_of_measure}
                  onChange={(e) =>
                    setEditItemForm({ ...editItemForm, unit_of_measure: e.target.value })
                  }
                />
              </Field>

              <Field label={t("inventory.warehouse_location")} required>
                <Input
                  type="text"
                  required
                  value={editItemForm.warehouse_location}
                  onChange={(e) =>
                    setEditItemForm({ ...editItemForm, warehouse_location: e.target.value })
                  }
                />
              </Field>

              <Field label={t("inventory.min_reorder")} required>
                <Input
                  type="number"
                  required
                  min="0"
                  value={editItemForm.min_reorder_level}
                  onChange={(e) =>
                    setEditItemForm({
                      ...editItemForm,
                      min_reorder_level: Number(e.target.value),
                    })
                  }
                  className="font-mono tabular-nums"
                />
              </Field>

              <Field label={`${t("inventory.cost_per_unit")} (${currency})`} required>
                <Input
                  type="number"
                  required
                  min="0"
                  value={editItemForm.cost_per_unit}
                  onChange={(e) =>
                    setEditItemForm({ ...editItemForm, cost_per_unit: Number(e.target.value) })
                  }
                  className="font-mono tabular-nums"
                />
              </Field>

              <Field label={tr("تاريخ انتهاء الصلاحية", "Expiry date")}>
                <Input
                  type="date"
                  value={editItemForm.expiry_date}
                  onChange={(e) =>
                    setEditItemForm({ ...editItemForm, expiry_date: e.target.value })
                  }
                />
              </Field>
            </div>

            <label className="flex items-center gap-2.5 pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={editItemForm.is_in_kind_donation}
                onChange={(e) =>
                  setEditItemForm({ ...editItemForm, is_in_kind_donation: e.target.checked })
                }
                className="h-4 w-4 rounded border-line text-brand focus:ring-brand/20"
              />
              <span className="text-xs font-medium text-ink-soft">
                {t("inventory.type_donation_in")} ({tr("تبرع عيني", "In-kind donation")})
              </span>
            </label>
          </form>
        )}
      </Drawer>

      {/* Drawer 3: Record Movement / Voucher */}
      <Drawer
        open={isTxModalOpen}
        onClose={() => setIsTxModalOpen(false)}
        title={t("inventory.record_movement")}
        description={tr("تسجيل حركة توريد أو صرف أو تسوية مستودعية.", "Record a stock receipt, distribution, or adjustment.")}
        className="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsTxModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" form={CREATE_TX_FORM_ID} disabled={submittingTx}>
              {submittingTx ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id={CREATE_TX_FORM_ID} onSubmit={handleCreateTransaction} className="space-y-4">
          <Field label={t("inventory.item_name")} required>
            <Select
              value={txForm.inventory_item_id}
              onChange={(e) => {
                const selId = e.target.value;
                const itm = data?.items.find((i) => String(i.id) === selId);
                setTxForm({
                  ...txForm,
                  inventory_item_id: selId,
                  unit_cost: itm ? Number(itm.cost_per_unit) : txForm.unit_cost,
                });
              }}
            >
              {(data?.items || []).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.item_name} ({i.item_code}) — {i.current_quantity} {i.unit_of_measure}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={t("inventory.movement_type")} required>
            <Select
              value={txForm.transaction_type}
              onChange={(e) =>
                setTxForm({
                  ...txForm,
                  transaction_type: e.target.value as TransactionType,
                })
              }
            >
              <option value="donation_in">{getTxTypeMeta("donation_in").label}</option>
              <option value="distribution_out">{getTxTypeMeta("distribution_out").label}</option>
              <option value="purchase_in">{getTxTypeMeta("purchase_in").label}</option>
              <option value="damaged_out">{getTxTypeMeta("damaged_out").label}</option>
              <option value="adjustment">{getTxTypeMeta("adjustment").label}</option>
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("inventory.current_qty")} required>
              <Input
                type="number"
                required
                min="1"
                value={txForm.quantity}
                onChange={(e) => setTxForm({ ...txForm, quantity: Number(e.target.value) })}
                className="font-mono tabular-nums"
              />
            </Field>

            <Field label={`${t("inventory.cost_per_unit")} (${currency})`} required>
              <Input
                type="number"
                required
                min="0"
                value={txForm.unit_cost}
                onChange={(e) => setTxForm({ ...txForm, unit_cost: Number(e.target.value) })}
                className="font-mono tabular-nums"
              />
            </Field>
          </div>

          {txForm.transaction_type === "donation_in" ? (
            <div className="space-y-3">
              <Field label={tr("ربط بمتبرع مسجل (اختياري)", "Link Registered Donor (Optional)")}>
                <Select
                  value={(txForm as any).donor_id || ""}
                  onChange={(e) => {
                    const val = e.target.value;
                    const found = ((data as any)?.donors || []).find((d: any) => String(d.id) === val);
                    setTxForm({
                      ...txForm,
                      ...(found ? { donor_name: found.name } : {}),
                      ...({ donor_id: val ? Number(val) : null } as any),
                    });
                  }}
                >
                  <option value="">{tr("— اختر متبرعاً من السجل —", "— Select donor from registry —")}</option>
                  {(((data as any)?.donors || []) as Array<{ id: number; name: string; donor_number?: string }>).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.donor_number ? `${d.donor_number} - ` : ""}{d.name}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t("inventory.donor_party")}>
                <Input
                  type="text"
                  value={txForm.donor_name}
                  onChange={(e) => setTxForm({ ...txForm, donor_name: e.target.value })}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={tr("رقم الدفعة (Batch)", "Batch Number")}>
                  <Input
                    type="text"
                    value={(txForm as any).batch_number || ""}
                    onChange={(e) => setTxForm({ ...txForm, ...({ batch_number: e.target.value } as any) })}
                    className="font-mono"
                  />
                </Field>
                <Field label={tr("تاريخ انتهاء الصلاحية", "Expiry Date")}>
                  <Input
                    type="date"
                    value={(txForm as any).expiry_date || ""}
                    onChange={(e) => setTxForm({ ...txForm, ...({ expiry_date: e.target.value } as any) })}
                    className="font-mono"
                  />
                </Field>
              </div>
            </div>
          ) : (
            <Field label={t("inventory.beneficiary_party")}>
              <Input
                type="text"
                value={txForm.beneficiary_name}
                onChange={(e) => setTxForm({ ...txForm, beneficiary_name: e.target.value })}
              />
            </Field>
          )}

          <Field label={t("inventory.ref_document")}>
            <Input
              type="text"
              value={txForm.reference_document}
              onChange={(e) => setTxForm({ ...txForm, reference_document: e.target.value })}
              className="font-mono"
            />
          </Field>
        </form>
      </Drawer>

      {/* Drawer 4: Printable Official Warehouse / In-Kind Voucher */}
      <Drawer
        open={showVoucherModal && Boolean(selectedTxForVoucher)}
        onClose={() => setShowVoucherModal(false)}
        title={
          selectedTxForVoucher
            ? getVoucherTitle(selectedTxForVoucher)
            : t("inventory.voucher_title_general")
        }
        description={tr("مستند قيد ومستودع معتمد قابل للطباعة.", "Printable official warehouse voucher.")}
        className="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2 print:hidden">
            <Button variant="secondary" onClick={() => setShowVoucherModal(false)}>
              {t("common.close") || tr("إغلاق", "Close")}
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>{t("inventory.print_voucher")}</span>
            </Button>
          </div>
        }
      >
        {selectedTxForVoucher && (
          <div className="border border-line rounded-card p-6 bg-surface space-y-6 text-ink print:border-none print:p-0">
            {/* Document Letterhead */}
            <div className="flex items-start justify-between gap-4 border-b border-line pb-4 text-start">
              <div>
                <h4 className="text-xs font-bold text-ink">المملكة العربية السعودية</h4>
                <p className="text-2xs text-ink-muted">المركز الوطني لتنمية القطاع غير الربحي</p>
                <h2 className="text-base font-bold text-brand mt-1">{t("brand.name")}</h2>
              </div>
              <div className="text-end shrink-0">
                <div className="w-16 h-16 border border-line-strong rounded-control flex items-center justify-center bg-surface ms-auto">
                  <QrCode className="w-11 h-11 text-ink" />
                </div>
                <span className="text-2xs font-mono text-ink-muted block mt-1 tabular-nums">
                  {selectedTxForVoucher.reference_document || `IN-TX-2026-${selectedTxForVoucher.id}`}
                </span>
              </div>
            </div>

            {/* Title */}
            <div className="text-center space-y-1">
              <p className="text-2xs font-semibold text-ink-muted">مستند قيد ومستودع معتمد</p>
              <h3 className="text-lg font-bold text-ink border-b-2 border-brand/30 pb-1 inline-block">
                {getVoucherTitle(selectedTxForVoucher)}
              </h3>
            </div>

            {/* Metadata Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 bg-surface-muted p-4 rounded-card border border-line text-xs">
              <div>
                <span className="text-2xs text-ink-muted font-medium block">رقم المستند</span>
                <span className="font-mono font-bold text-ink block mt-0.5 tabular-nums">
                  {selectedTxForVoucher.reference_document || `INV-TX-${String(selectedTxForVoucher.id).padStart(4, "0")}`}
                </span>
              </div>
              <div>
                <span className="text-2xs text-ink-muted font-medium block">مرجع القيد المحاسبي</span>
                <span className="font-mono font-bold text-brand block mt-0.5 tabular-nums">
                  {selectedTxForVoucher.journal_entry?.entry_number || tr("غير مرحّل", "Unposted")}
                </span>
              </div>
              <div>
                <span className="text-2xs text-ink-muted font-medium block">تاريخ الحركة</span>
                <span className="font-mono text-ink-soft block mt-0.5 tabular-nums">
                  {selectedTxForVoucher.created_at
                    ? toRiyadhIsoDate(selectedTxForVoucher.created_at)
                    : todayIso}
                </span>
              </div>
              <div>
                <span className="text-2xs text-ink-muted font-medium block">نوع الحركة</span>
                <span className="font-semibold text-ink block mt-0.5">
                  {getTxTypeMeta(selectedTxForVoucher.transaction_type).label}
                </span>
              </div>
              <div>
                <span className="text-2xs text-ink-muted font-medium block">
                  {selectedTxForVoucher.donor_name
                    ? t("inventory.donor_party")
                    : t("inventory.beneficiary_party")}
                </span>
                <span className="font-bold text-success block mt-0.5">
                  {selectedTxForVoucher.donor_name ||
                    selectedTxForVoucher.beneficiary_name ||
                    "المستودع الرئيسي"}
                </span>
              </div>
            </div>

            {/* Items Details Table */}
            <div className="overflow-x-auto border border-line rounded-card bg-surface">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-ink-muted font-semibold text-2xs">
                    <th className="px-3 py-2 text-start">{t("inventory.item_code")}</th>
                    <th className="px-3 py-2 text-start">{t("inventory.item_name")}</th>
                    <th className="px-3 py-2 text-center">{t("inventory.current_qty")}</th>
                    <th className="px-3 py-2 text-end">{t("inventory.cost_per_unit")}</th>
                    <th className="px-3 py-2 text-end">{t("common.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="font-mono tabular-nums">
                    <td className="px-3 py-2.5 text-ink-muted text-2xs">
                      {selectedTxForVoucher.item?.item_code || "SKU-9921"}
                    </td>
                    <td className="px-3 py-2.5 font-bold text-ink font-sans">
                      {selectedTxForVoucher.item?.item_name || "مادة عينية معتمدة"}
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold text-ink">
                      {selectedTxForVoucher.quantity}{" "}
                      {selectedTxForVoucher.item?.unit_of_measure || "وحدة"}
                    </td>
                    <td className="px-3 py-2.5 text-end text-ink-soft">
                      {Number(selectedTxForVoucher.unit_cost).toLocaleString()} {currency}
                    </td>
                    <td className="px-3 py-2.5 text-end font-bold text-success text-sm">
                      {Number(selectedTxForVoucher.total_cost).toLocaleString()} {currency}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Regulatory NCNP Statement */}
            <div className="flex items-center gap-2 p-3 bg-warning-soft border border-warning/20 rounded-card text-warning text-xs">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <p className="text-2xs font-medium leading-relaxed text-ink-soft">
                {t("inventory.in_kind_disclaimer")}
              </p>
            </div>

            {/* Signatures & Seal Block */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-line text-center">
              <div className="space-y-4">
                <span className="text-2xs font-semibold text-ink-soft block">
                  {t("inventory.warehouse_keeper")}
                </span>
                <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                <span className="text-2xs text-ink-muted block">مطابقة الجرد والتسليم</span>
              </div>
              <div className="space-y-4">
                <span className="text-2xs font-semibold text-ink-soft block">
                  {t("inventory.recipient_signature")}
                </span>
                <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
                <span className="text-2xs text-ink-muted block">استلام سليم بالمواصفات</span>
              </div>
              <div className="space-y-4">
                <span className="text-2xs font-semibold text-ink-soft block">
                  ختم المستودع والجمعية
                </span>
                <div className="w-14 h-14 border border-brand/30 rounded-full mx-auto flex items-center justify-center text-2xs text-brand font-semibold bg-brand/5">
                  ختم معتمد
                </div>
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Drawer 5: Certified Official Inventory Audit Minutes */}
      <Drawer
        open={showAuditMinutesModal}
        onClose={() => setShowAuditMinutesModal(false)}
        title={t("inventory.audit_minutes_title")}
        description={tr("محضر الجرد الدوري الرسمي القابل للطباعة.", "Printable periodic inventory audit minutes.")}
        className="max-w-3xl"
        footer={
          <div className="flex items-center justify-end gap-2 print:hidden">
            <Button variant="secondary" onClick={() => setShowAuditMinutesModal(false)}>
              {t("common.close") || tr("إغلاق", "Close")}
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              <span>{t("inventory.print_audit_minutes")}</span>
            </Button>
          </div>
        }
      >
        <div className="border border-line rounded-card p-6 bg-surface space-y-6 text-ink print:border-none print:p-0">
          {/* Document Letterhead */}
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4 text-start">
            <div>
              <h4 className="text-xs font-bold text-ink">المملكة العربية السعودية</h4>
              <p className="text-2xs text-ink-muted">المركز الوطني لتنمية القطاع غير الربحي</p>
              <h2 className="text-base font-bold text-brand mt-1">{t("brand.name")}</h2>
            </div>
            <div className="text-end shrink-0">
              <div className="w-16 h-16 border border-line-strong rounded-control flex items-center justify-center bg-surface ms-auto">
                <QrCode className="w-11 h-11 text-ink" />
              </div>
              <span className="text-2xs font-mono text-ink-muted block mt-1">
                REF-INV-AUDIT-2026-Q4
              </span>
            </div>
          </div>

          {/* Title & Audit Info */}
          <div className="text-center space-y-1.5">
            <h3 className="text-lg font-bold text-ink border-b-2 border-brand/30 pb-1 inline-block">
              {t("inventory.audit_minutes_title")}
            </h3>
            <p className="text-xs text-ink-muted">
              محضر لجنة الجرد المستودعي الدوري لحصر ومطابقة الأرصدة الفعلية
            </p>
          </div>

          {/* Audit Meta Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-surface-muted p-4 rounded-card border border-line text-xs">
            <div>
              <span className="text-2xs text-ink-muted font-medium block">تاريخ الجرد</span>
              <span className="font-mono font-bold text-ink block mt-0.5 tabular-nums">
                {todayIso}
              </span>
            </div>
            <div>
              <span className="text-2xs text-ink-muted font-medium block">الموقع المستودعي</span>
              <span className="font-semibold text-ink block mt-0.5">
                المستودع المركزي - الرياض
              </span>
            </div>
            <div>
              <span className="text-2xs text-ink-muted font-medium block">دورة الجرد</span>
              <span className="font-semibold text-brand block mt-0.5">
                الجرد الدوري الشامل - الربع الرابع
              </span>
            </div>
            <div>
              <span className="text-2xs text-ink-muted font-medium block">حالة الاعتماد</span>
              <span className="font-bold text-success block mt-0.5">معتمد ومطابق</span>
            </div>
          </div>

          {/* Counted Items Table */}
          <div className="overflow-x-auto border border-line rounded-card bg-surface">
            <table className="w-full text-start text-xs border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-line text-ink-muted font-semibold text-2xs">
                  <th className="px-3 py-2 text-start">{t("inventory.item_code")}</th>
                  <th className="px-3 py-2 text-start">{t("inventory.item_name")}</th>
                  <th className="px-3 py-2 text-center">{t("inventory.book_quantity")}</th>
                  <th className="px-3 py-2 text-center">{t("inventory.physical_quantity")}</th>
                  <th className="px-3 py-2 text-center">{t("inventory.variance")}</th>
                  <th className="px-3 py-2 text-end">{t("inventory.financial_variance")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {(data?.items || []).map((item) => {
                  const bookQty = Number(item.current_quantity ?? item.current_stock ?? 0);
                  const unitCost = Number(item.cost_per_unit ?? item.estimated_unit_value ?? 0);
                  const physicalQty =
                    physicalCounts[item.id] !== undefined ? physicalCounts[item.id] : bookQty;
                  const diff = physicalQty - bookQty;
                  const finDiff = diff * unitCost;

                  return (
                    <tr key={item.id} className="font-mono tabular-nums">
                      <td className="px-3 py-2 text-ink-muted text-2xs">{item.item_code}</td>
                      <td className="px-3 py-2 font-bold text-ink font-sans">{item.item_name}</td>
                      <td className="px-3 py-2 text-center text-ink-soft">{bookQty}</td>
                      <td className="px-3 py-2 text-center font-bold text-ink">{physicalQty}</td>
                      <td className="px-3 py-2 text-center font-sans">
                        {diff === 0 ? (
                          <span className="text-ink-muted text-2xs">متطابق</span>
                        ) : diff > 0 ? (
                          <span className="text-success font-bold font-mono">+{diff} فائض</span>
                        ) : (
                          <span className="text-danger font-bold font-mono">{diff} عجز</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-end font-bold">
                        {diff === 0 ? (
                          <span className="text-ink-muted">0.00 {currency}</span>
                        ) : diff > 0 ? (
                          <span className="text-success">
                            +{finDiff.toLocaleString()} {currency}
                          </span>
                        ) : (
                          <span className="text-danger">
                            {finDiff.toLocaleString()} {currency}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Justifications & Notes */}
          <div className="p-3 bg-surface-muted border border-line rounded-card text-ink-soft text-xs space-y-1">
            <span className="font-bold text-ink block">{t("inventory.audit_notes")}:</span>
            <p className="text-2xs leading-relaxed">
              {auditNotes ||
                "أقرت لجنة الجرد مطابقة الأرصدة الفعلية للمستودع وإجراء التسويات القيدية اللازمة لضبط المخزون الدفتري وفق اشتراطات السلامة المالية."}
            </p>
          </div>

          {/* Regulatory NCNP Statement */}
          <div className="flex items-center gap-2 p-3 bg-warning-soft border border-warning/20 rounded-card text-warning text-xs">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <p className="text-2xs font-medium leading-relaxed text-ink-soft">
              {t("inventory.audit_disclaimer")}
            </p>
          </div>

          {/* Quadruple Signatures & Seal Block */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-6 border-t border-line text-center">
            <div className="space-y-4">
              <span className="text-2xs font-semibold text-ink-soft block">
                {t("inventory.warehouse_keeper")}
              </span>
              <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
              <span className="text-2xs text-ink-muted block">حصر المخزون</span>
            </div>
            <div className="space-y-4">
              <span className="text-2xs font-semibold text-ink-soft block">
                {t("inventory.inventory_committee_head")}
              </span>
              <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
              <span className="text-2xs text-ink-muted block">اعتماد اللجنة</span>
            </div>
            <div className="space-y-4">
              <span className="text-2xs font-semibold text-ink-soft block">
                {t("inventory.internal_auditor")}
              </span>
              <div className="border-b border-dashed border-line-strong w-24 mx-auto" />
              <span className="text-2xs text-ink-muted block">مطابقة الحوكمة</span>
            </div>
            <div className="space-y-4">
              <span className="text-2xs font-semibold text-ink-soft block">
                ختم الجمعية واللجنة
              </span>
              <div className="w-14 h-14 border border-brand/30 rounded-full mx-auto flex items-center justify-center text-2xs text-brand font-semibold bg-brand/5">
                ختم معتمد
              </div>
            </div>
          </div>
        </div>
      </Drawer>
    </div>
  );
}
