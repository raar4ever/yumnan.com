"use client";
import { formatArabicDate, todayRiyadhIso, toRiyadhIsoDate } from "../../lib/formatDate";
import { SarAmount } from "../../lib/formatMoney";
import { DataTable, type DataTableColumn } from "../ui/DataTable";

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
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { MasterCatalogPanels } from "./MasterCatalogPanels";
import { OrgLogo, useActiveOrg } from "../ui/OrgLogo";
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
  Banknote,
  Printer,
  QrCode,
  CheckCircle,
  ClipboardCheck,
  Pencil,
  Truck,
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

type InventoryTab = "stock" | "transactions" | "audit" | "warehouses" | "products" | "suppliers";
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
  product_id: string;
  warehouse_id: string;
  category_id: string;
  unit_id: string;
  item_code: string;
  item_name: string;
  category: string;
  unit_of_measure: string;
  warehouse_location: string;
  current_quantity: string;
  min_reorder_level: string;
  cost_per_unit: string;
  is_in_kind_donation: boolean;
}

interface EditItemFormState {
  product_id: string;
  warehouse_id: string;
  category_id: string;
  unit_id: string;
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
  donor_id: string;
  beneficiary_id: string;
  supplier_id: string;
  source_warehouse_id: string;
  destination_warehouse_id: string;
  donor_name: string;
  beneficiary_name: string;
  batch_number: string;
  expiry_date: string;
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
    product_id: "",
    warehouse_id: "",
    category_id: "",
    unit_id: "",
    item_code: "",
    item_name: "",
    category: "",
    unit_of_measure: "",
    warehouse_location: "",
    current_quantity: "",
    min_reorder_level: "",
    cost_per_unit: "",
    is_in_kind_donation: true,
  };
}

function createInitialTxForm(firstItem?: InventoryItem): TransactionFormState {
  return {
    inventory_item_id: firstItem ? String(firstItem.id) : "",
    transaction_type: "donation_in",
    quantity: 1,
    unit_cost: firstItem ? Number(firstItem.cost_per_unit) : 0,
    donor_id: "",
    beneficiary_id: "",
    supplier_id: "",
    source_warehouse_id: "",
    destination_warehouse_id: "",
    donor_name: "",
    beneficiary_name: "",
    batch_number: "",
    expiry_date: "",
    reference_document: generateDocRef(),
    notes: "",
  };
}

export function InventoryView() {
  const activeOrg = useActiveOrg();
  const { t, locale } = useLanguage();
  const { showToast } = useToast();
  const { data: master, reload: reloadMaster, getReferenceOptions, quickCreateReference } = useMasterData();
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
  const [itemQtyTouched, setItemQtyTouched] = useState(false);
  const [itemSubmitAttempted, setItemSubmitAttempted] = useState(false);

  // New Transaction Drawer
  const [isTxModalOpen, setIsTxModalOpen] = useState(false);
  const [submittingTx, setSubmittingTx] = useState(false);
  const [txForm, setTxForm] = useState<TransactionFormState>(() => createInitialTxForm());

  // Edit Item Drawer State
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [submittingEditItem, setSubmittingEditItem] = useState(false);
  const [editItemForm, setEditItemForm] = useState<EditItemFormState>({
    product_id: "",
    warehouse_id: "",
    category_id: "",
    unit_id: "",
    item_name: "",
    category: "",
    unit_of_measure: "",
    warehouse_location: "",
    min_reorder_level: 0,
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
    setItemSubmitAttempted(true);
    if (!itemForm.product_id || !itemForm.warehouse_id) {
      showToast(tr("اختر المنتج والمستودع من القوائم", "Please select product and warehouse"), "error");
      return;
    }
    if (itemForm.current_quantity.trim() === "" || Number(itemForm.current_quantity) < 0) {
      showToast(tr("يرجى إدخال كمية صحيحة (0 أو أكثر).", "Please enter a valid quantity (0 or more)."), "error");
      return;
    }
    try {
      setSubmittingItem(true);
      await apiRequest("/tenant/inventory/items", {
        method: "POST",
        body: JSON.stringify({
          product_id: Number(itemForm.product_id),
          warehouse_id: Number(itemForm.warehouse_id),
          category_id: itemForm.category_id ? Number(itemForm.category_id) : null,
          unit_id: itemForm.unit_id ? Number(itemForm.unit_id) : null,
          item_code: itemForm.item_code || generateSkuCode(),
          item_name: itemForm.item_name,
          category: itemForm.category,
          unit_of_measure: itemForm.unit_of_measure,
          warehouse_location: itemForm.warehouse_location,
          current_quantity: Number(itemForm.current_quantity || 0),
          min_reorder_level: Number(itemForm.min_reorder_level || 0),
          cost_per_unit: Number(itemForm.cost_per_unit || 0),
          is_in_kind_donation: itemForm.is_in_kind_donation,
        }),
      });
      setIsItemModalOpen(false);
      setItemForm(createInitialItemForm());
      await fetchData();
      showToast(tr("تمت إضافة الصنف بنجاح", "Item added"), "success");
    } catch (err: unknown) {
      console.error("Failed to create item:", err);
      showToast(err instanceof Error ? err.message : tr("تعذّرت الإضافة", "Failed to add item"), "error");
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
        body: JSON.stringify({
          ...txForm,
          donor_id: txForm.donor_id ? Number(txForm.donor_id) : null,
          beneficiary_id: txForm.beneficiary_id ? Number(txForm.beneficiary_id) : null,
          supplier_id: txForm.supplier_id ? Number(txForm.supplier_id) : null,
          source_warehouse_id: txForm.source_warehouse_id ? Number(txForm.source_warehouse_id) : null,
          destination_warehouse_id: txForm.destination_warehouse_id ? Number(txForm.destination_warehouse_id) : null,
        }),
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
    const anyItem = item as any;
    setEditItemForm({
      product_id: anyItem.product_id ? String(anyItem.product_id) : "",
      warehouse_id: anyItem.warehouse_id ? String(anyItem.warehouse_id) : "",
      category_id: anyItem.category_id ? String(anyItem.category_id) : "",
      unit_id: anyItem.unit_id ? String(anyItem.unit_id) : "",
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
        product_id: editItemForm.product_id ? Number(editItemForm.product_id) : null,
        warehouse_id: editItemForm.warehouse_id ? Number(editItemForm.warehouse_id) : null,
        category_id: editItemForm.category_id ? Number(editItemForm.category_id) : null,
        unit_id: editItemForm.unit_id ? Number(editItemForm.unit_id) : null,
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
        icon={<Package className="w-5 h-5" />}
        actions={
          <>
            <Button onClick={() => setIsItemModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>{t("inventory.add_item")}</span>
            </Button>
            <Button variant="secondary" onClick={() => setIsTxModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>{t("inventory.record_movement")}</span>
            </Button>
            <Button
              variant="secondary"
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

      {/* KPI Cards (Skeleton while loading prevents temporary 0 flicker — Phase 4) */}
      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 animate-pulse" aria-busy="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 rounded-card bg-surface border border-line p-4 space-y-2">
              <div className="h-3 w-20 rounded bg-surface-muted" />
              <div className="h-7 w-16 rounded bg-surface-muted" />
            </div>
          ))}
        </div>
      ) : (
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
          icon={<Banknote className="w-5 h-5" />}
          tone="navy"
        />
        <KpiCard
          label={t("inventory.metric_low_stock")}
          value={data?.metrics.low_stock_count ?? 0}
          icon={(data?.metrics.low_stock_count ?? 0) > 0 ? <AlertTriangle className="w-5 h-5 text-danger" /> : <Package className="w-5 h-5" />}
          tone={(data?.metrics.low_stock_count ?? 0) > 0 ? "rose" : "navy"}
        />
        <KpiCard
          label={t("inventory.metric_in_kind")}
          value={data?.metrics.in_kind_receipts_count ?? 0}
          icon={<Boxes className="w-5 h-5" />}
          tone="navy"
        />
      </div>
      )}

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
          {
            id: "warehouses",
            label: tr("المستودعات", "Warehouses"),
            icon: Building2,
            count: master.warehouses.length,
          },
          {
            id: "products",
            label: tr("المنتجات", "Products"),
            icon: Package,
            count: master.products.length,
          },
          {
            id: "suppliers",
            label: tr("الموردون والورش", "Suppliers"),
            icon: Truck,
            count: master.suppliers.length,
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
            <DataTable<InventoryItem>
              data={filteredItems}
              loading={loading}
              getRowId={(item) => item.id}
              isAr={isAr}
              searchable={false}
              searchFilter={(item, q) =>
                item.item_name.toLowerCase().includes(q) ||
                (item.item_code || "").toLowerCase().includes(q) ||
                (item.warehouse_location || "").toLowerCase().includes(q)
              }
              defaultSort={{ key: "item_name", dir: "asc" }}
              pageSize={15}
              columns={
                [
                  {
                    key: "item_name",
                    header: t("inventory.item_name"),
                    sticky: "start",
                    sortable: true,
                    sortValue: (i) => i.item_name,
                    mobileRole: "title",
                    render: (i) => (
                      <span className="font-semibold text-ink block truncate max-w-[200px]" title={i.item_name}>
                        {i.item_name}
                      </span>
                    ),
                  },
                  {
                    key: "item_code",
                    header: t("inventory.item_code"),
                    nowrap: true,
                    sortable: true,
                    sortValue: (i) => i.item_code,
                    mobileRole: "subtitle",
                    render: (i) => <span className="font-mono text-ink-muted">{i.item_code}</span>,
                  },
                  {
                    key: "warehouse_location",
                    header: t("inventory.warehouse_location"),
                    sortable: true,
                    sortValue: (i) => i.warehouse_location || "",
                    mobileRole: "field",
                    render: (i) => (
                      <span className="text-ink-soft block truncate max-w-[150px]" title={i.warehouse_location || ""}>
                        {i.warehouse_location || "—"}
                      </span>
                    ),
                  },
                  {
                    key: "current_quantity",
                    header: t("inventory.current_qty"),
                    align: "center",
                    nowrap: true,
                    sortable: true,
                    sortValue: (i) => Number(i.current_quantity ?? 0),
                    mobileRole: "field",
                    render: (i) => {
                      const isLow = i.current_quantity <= i.min_reorder_level;
                      return (
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-ink">
                          <span>{i.current_quantity}</span>
                          <span className="text-ink-muted font-sans text-[11px]">{i.unit_of_measure}</span>
                          {isLow && <Badge tone="danger">{tr("منخفض", "Low")}</Badge>}
                        </span>
                      );
                    },
                  },
                  {
                    key: "cost_per_unit",
                    header: t("inventory.cost_per_unit"),
                    align: "end",
                    nowrap: true,
                    sortable: true,
                    sortValue: (i) => Number(i.cost_per_unit ?? 0),
                    mobileRole: "field",
                    render: (i) => <SarAmount value={i.cost_per_unit} isAr={isAr} className="text-ink-soft" />,
                  },
                  {
                    key: "total_value",
                    header: t("common.amount"),
                    align: "end",
                    nowrap: true,
                    sortable: true,
                    sortValue: (i) => Number(i.current_quantity) * Number(i.cost_per_unit),
                    mobileRole: "field",
                    render: (i) => (
                      <SarAmount
                        value={Number(i.current_quantity) * Number(i.cost_per_unit)}
                        isAr={isAr}
                        className="font-semibold text-ink"
                      />
                    ),
                  },
                ] as DataTableColumn<InventoryItem>[]
              }
              renderRowActions={(item) => ({
                primary: {
                  id: "edit",
                  label: t("common.edit") || tr("تعديل", "Edit"),
                  icon: <Pencil className="w-3.5 h-3.5" />,
                  onClick: () => handleOpenEditItem(item),
                },
              })}
            />
          )}
        </div>
      )}

      {/* Tab 2: Transactions (Unified DataTable) */}
      {activeTab === "transactions" && (
        <div>
          <DataTable<InventoryTransactionItem>
            data={data?.transactions || []}
            loading={loading}
            getRowId={(tx) => tx.id}
            isAr={isAr}
            searchable
            searchPlaceholder={tr("بحث بالصنف أو رقم السند أو القيد أو الطرف...", "Search item, voucher, entry, or party...")}
            searchFilter={(tx, q) =>
              (tx.item?.item_name || "").toLowerCase().includes(q) ||
              (tx.reference_document || "").toLowerCase().includes(q) ||
              (tx.journal_entry?.entry_number || "").toLowerCase().includes(q) ||
              (tx.donor_name || "").toLowerCase().includes(q) ||
              (tx.beneficiary_name || "").toLowerCase().includes(q)
            }
            defaultSort={{ key: "created_at", dir: "desc" }}
            pageSize={15}
            emptyState={
              <EmptyState
                icon={FileText}
                title={tr("لا توجد حركات مستودعية", "No warehouse movements yet")}
                description={tr("سجّل أول حركة توريد أو صرف للمستودع.", "Record your first stock receipt or distribution movement.")}
                action={
                  <Button onClick={() => setIsTxModalOpen(true)}>
                    <ArrowDownLeft className="w-4 h-4" />
                    <span>{t("inventory.record_movement")}</span>
                  </Button>
                }
              />
            }
            columns={
              [
                {
                  key: "item",
                  header: t("inventory.item_name"),
                  sticky: "start",
                  sortable: true,
                  sortValue: (tx) => tx.item?.item_name || "",
                  mobileRole: "title",
                  render: (tx) => (
                    <span className="font-semibold text-ink block truncate max-w-[190px]" title={tx.item?.item_name || ""}>
                      {tx.item?.item_name || `${tr("صنف", "Item")} #${tx.id}`}
                    </span>
                  ),
                },
                {
                  key: "transaction_type",
                  header: t("inventory.movement_type"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (tx) => tx.transaction_type,
                  mobileRole: "badge",
                  render: (tx) => renderTxTypeBadge(tx.transaction_type),
                },
                {
                  key: "quantity",
                  header: t("inventory.current_qty"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (tx) => Number(tx.quantity ?? 0),
                  mobileRole: "field",
                  render: (tx) => (
                    <span className="font-mono text-ink">
                      {tx.quantity} {tx.item?.unit_of_measure}
                    </span>
                  ),
                },
                {
                  key: "total_cost",
                  header: t("common.amount"),
                  align: "end",
                  nowrap: true,
                  sortable: true,
                  sortValue: (tx) =>
                    Number.isFinite(Number(tx.total_cost)) && Number(tx.total_cost) > 0
                      ? Number(tx.total_cost)
                      : Number(tx.quantity || 0) * Number(tx.unit_cost || 0),
                  mobileRole: "field",
                  render: (tx) => {
                    const amt =
                      Number.isFinite(Number(tx.total_cost)) && Number(tx.total_cost) > 0
                        ? Number(tx.total_cost)
                        : Number(tx.quantity || 0) * Number(tx.unit_cost || 0);
                    return <SarAmount value={amt} decimals={2} isAr={isAr} className="font-semibold text-ink" />;
                  },
                },
                {
                  key: "reference_document",
                  header: t("inventory.ref_document"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (tx) => tx.reference_document || "",
                  mobileRole: "subtitle",
                  render: (tx) => (
                    <div className="inline-flex items-center gap-1.5">
                      <span className="font-mono text-ink">
                        {tx.reference_document || `INV-TX-${String(tx.id).padStart(4, "0")}`}
                      </span>
                      {tx.journal_entry?.entry_number && (
                        <Badge tone="success" className="font-mono text-[10px]">
                          {tx.journal_entry.entry_number}
                        </Badge>
                      )}
                    </div>
                  ),
                },
                {
                  key: "created_at",
                  header: t("common.date"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (tx) => tx.created_at || "",
                  mobileRole: "field",
                  render: (tx) => (
                    <span className="font-mono text-ink-muted">
                      {tx.created_at ? (isAr ? formatArabicDate(tx.created_at) : toRiyadhIsoDate(tx.created_at)) : "—"}
                    </span>
                  ),
                },
              ] as DataTableColumn<InventoryTransactionItem>[]
            }
            renderRowActions={(tx) => ({
              primary: {
                id: "voucher",
                label: t("inventory.view_voucher"),
                icon: <FileText className="w-3.5 h-3.5" />,
                onClick: () => {
                  setSelectedTxForVoucher(tx);
                  setShowVoucherModal(true);
                },
              },
            })}
          />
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
                          <span className="font-semibold text-ink tabular-nums">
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

      {/* Tabs 4-6: Master Catalogs (Warehouses, Products, Suppliers) */}
      {(activeTab === "warehouses" || activeTab === "products" || activeTab === "suppliers") && (
        <MasterCatalogPanels
          mode={activeTab}
          master={master}
          getReferenceOptions={getReferenceOptions}
          quickCreateReference={quickCreateReference}
          onReload={reloadMaster}
          isAr={isAr}
        />
      )}

      {/* Drawer 1: Add Item (All defined selects, zero free-text, zero pre-filled defaults) */}
      <Drawer
        open={isItemModalOpen}
        onClose={() => {
          setIsItemModalOpen(false);
          setItemQtyTouched(false);
          setItemSubmitAttempted(false);
        }}
        title={t("inventory.add_item")}
        className="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setIsItemModalOpen(false);
                setItemQtyTouched(false);
                setItemSubmitAttempted(false);
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form={CREATE_ITEM_FORM_ID}
              disabled={
                submittingItem ||
                !itemForm.product_id ||
                !itemForm.warehouse_id ||
                itemForm.current_quantity.trim() === "" ||
                Number(itemForm.current_quantity) < 0
              }
            >
              {submittingItem ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id={CREATE_ITEM_FORM_ID} noValidate onSubmit={handleCreateItem} className="space-y-4">
          <p className="text-xs text-ink-muted">
            {tr("الحقول المعلّمة بـ * إلزامية", "Fields marked with * are required")}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={tr("المنتج", "Product")} required className="sm:col-span-2">
              <SearchableSelect
                options={master.products.map((p) => ({
                  value: String(p.id),
                  label: p.name,
                  sublabel: p.code,
                }))}
                value={itemForm.product_id}
                onChange={(val) => {
                  const prod = master.products.find((p) => String(p.id) === val);
                  setItemForm({
                    ...itemForm,
                    product_id: val,
                    item_name: prod?.name || "",
                    item_code: prod?.code || "",
                    category_id: prod?.category_id ? String(prod.category_id) : itemForm.category_id,
                    category: prod?.category?.name_ar || itemForm.category,
                    unit_id: prod?.default_unit_id ? String(prod.default_unit_id) : itemForm.unit_id,
                    unit_of_measure: prod?.default_unit?.name_ar || itemForm.unit_of_measure,
                    cost_per_unit: prod?.standard_value ? String(prod.standard_value) : itemForm.cost_per_unit,
                  });
                }}
                placeholder={tr("اختر المنتج...", "Select product...")}
                isAr={isAr}
                required
              />
            </Field>

            <Field label={tr("المستودع", "Warehouse")} required className="sm:col-span-2">
              <SearchableSelect
                options={master.warehouses.map((w) => ({
                  value: String(w.id),
                  label: w.name,
                  sublabel: w.city || undefined,
                }))}
                value={itemForm.warehouse_id}
                onChange={(val) => {
                  const wh = master.warehouses.find((w) => String(w.id) === val);
                  setItemForm({
                    ...itemForm,
                    warehouse_id: val,
                    warehouse_location: wh?.name || "",
                  });
                }}
                placeholder={tr("اختر المستودع...", "Select warehouse...")}
                isAr={isAr}
                required
              />
            </Field>

            <Field label={t("inventory.category")} required>
              <SearchableSelect
                options={getReferenceOptions("item_category", undefined, "id")}
                value={itemForm.category_id}
                onChange={(val, opt) =>
                  setItemForm({ ...itemForm, category_id: val, category: opt?.label || "" })
                }
                placeholder={tr("اختر التصنيف...", "Select category...")}
                isAr={isAr}
                onQuickCreate={(name) => quickCreateReference("item_category", name, undefined, "id")}
              />
            </Field>

            <Field label={t("inventory.unit")} required>
              <SearchableSelect
                options={getReferenceOptions("item_unit", undefined, "id")}
                value={itemForm.unit_id}
                onChange={(val, opt) =>
                  setItemForm({ ...itemForm, unit_id: val, unit_of_measure: opt?.label || "" })
                }
                placeholder={tr("اختر الوحدة...", "Select unit...")}
                isAr={isAr}
                onQuickCreate={(name) => quickCreateReference("item_unit", name, undefined, "id")}
              />
            </Field>

            <Field label={t("inventory.current_qty")} required>
              <Input
                type="number"
                required
                min="0"
                value={itemForm.current_quantity}
                onBlur={() => setItemQtyTouched(true)}
                onChange={(e) => {
                  setItemQtyTouched(true);
                  setItemForm({ ...itemForm, current_quantity: e.target.value });
                }}
                className={
                  (itemQtyTouched || itemSubmitAttempted) &&
                  (itemForm.current_quantity.trim() === "" || Number(itemForm.current_quantity) < 0)
                    ? "border-danger"
                    : undefined
                }
              />
              {(itemQtyTouched || itemSubmitAttempted) &&
                itemForm.current_quantity.trim() !== "" &&
                Number(itemForm.current_quantity) < 0 && (
                  <span className="block text-xs font-semibold text-danger mt-1">
                    {tr("لا يمكن إدخال كمية سالبة (أدخل 0 أو أكثر).", "Quantity cannot be negative (enter 0 or more).")}
                  </span>
                )}
              {(itemQtyTouched || itemSubmitAttempted) && itemForm.current_quantity.trim() === "" && (
                <span className="block text-xs font-semibold text-danger mt-1">
                  {tr("يرجى إدخال الكمية الحالية (إلزامي، 0 أو أكثر).", "Please enter current quantity (required, 0 or more).")}
                </span>
              )}
            </Field>

            <Field label={t("inventory.min_reorder")} required>
              <Input
                type="number"
                required
                min="0"
                value={itemForm.min_reorder_level}
                onChange={(e) => setItemForm({ ...itemForm, min_reorder_level: e.target.value })}
                className="font-mono tabular-nums"
              />
            </Field>

            <Field label={`${t("inventory.cost_per_unit")} (${currency})`} required className="sm:col-span-2">
              <Input
                type="number"
                required
                min="0"
                step="0.01"
                value={itemForm.cost_per_unit}
                onChange={(e) => setItemForm({ ...itemForm, cost_per_unit: e.target.value })}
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

              <Field label={t("inventory.category")}>
                <SearchableSelect
                  options={getReferenceOptions("item_category", undefined, "id")}
                  value={editItemForm.category_id}
                  onChange={(val, opt) =>
                    setEditItemForm({ ...editItemForm, category_id: val, category: opt?.label || "" })
                  }
                  placeholder={tr("اختر التصنيف...", "Select category...")}
                  isAr={isAr}
                  onQuickCreate={(name) => quickCreateReference("item_category", name, undefined, "id")}
                />
              </Field>

              <Field label={t("inventory.unit")}>
                <SearchableSelect
                  options={getReferenceOptions("item_unit", undefined, "id")}
                  value={editItemForm.unit_id}
                  onChange={(val, opt) =>
                    setEditItemForm({ ...editItemForm, unit_id: val, unit_of_measure: opt?.label || "" })
                  }
                  placeholder={tr("اختر الوحدة...", "Select unit...")}
                  isAr={isAr}
                  onQuickCreate={(name) => quickCreateReference("item_unit", name, undefined, "id")}
                />
              </Field>

              <Field label={tr("المستودع", "Warehouse")}>
                <SearchableSelect
                  options={master.warehouses.map((w) => ({
                    value: String(w.id),
                    label: w.name,
                    sublabel: w.city || undefined,
                  }))}
                  value={editItemForm.warehouse_id}
                  onChange={(val, opt) =>
                    setEditItemForm({ ...editItemForm, warehouse_id: val, warehouse_location: opt?.label || "" })
                  }
                  placeholder={tr("اختر المستودع...", "Select warehouse...")}
                  isAr={isAr}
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
        className="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setIsTxModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              form={CREATE_TX_FORM_ID}
              disabled={submittingTx || String(txForm.quantity).trim() === "" || Number(txForm.quantity) <= 0}
            >
              {submittingTx ? t("common.loading") : t("common.save")}
            </Button>
          </div>
        }
      >
        <form id={CREATE_TX_FORM_ID} noValidate onSubmit={handleCreateTransaction} className="space-y-4">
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
                onChange={(e) =>
                  setTxForm({
                    ...txForm,
                    quantity: e.target.value === "" ? ("" as any) : Number(e.target.value),
                  })
                }
                className={
                  String(txForm.quantity).trim() === "" || Number(txForm.quantity) <= 0
                    ? "border-danger"
                    : undefined
                }
              />
              {(String(txForm.quantity).trim() === "" || Number(txForm.quantity) <= 0) && (
                <span className="block text-xs font-semibold text-danger mt-1">
                  {tr("يرجى إدخال كمية صحيحة (1 أو أكثر).", "Please enter a valid quantity (1 or more).")}
                </span>
              )}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("مستودع المصدر", "Source Warehouse")}>
              <SearchableSelect
                options={master.warehouses.map((w) => ({ value: String(w.id), label: w.name, sublabel: w.city || undefined }))}
                value={txForm.source_warehouse_id}
                onChange={(val) => setTxForm({ ...txForm, source_warehouse_id: val })}
                placeholder={tr("اختر مستودع المصدر...", "Select source...")}
                isAr={isAr}
              />
            </Field>
            <Field label={tr("مستودع الوجهة", "Destination Warehouse")}>
              <SearchableSelect
                options={master.warehouses.map((w) => ({ value: String(w.id), label: w.name, sublabel: w.city || undefined }))}
                value={txForm.destination_warehouse_id}
                onChange={(val) => setTxForm({ ...txForm, destination_warehouse_id: val })}
                placeholder={tr("اختر مستودع الوجهة...", "Select destination...")}
                isAr={isAr}
              />
            </Field>
          </div>

          {txForm.transaction_type === "donation_in" ? (
            <div className="space-y-3">
              <Field label={tr("المتبرع", "Donor")}>
                <SearchableSelect
                  options={(((data as any)?.donors || master.donors) as Array<{ id: number; name: string; donor_number?: string }>).map((d) => ({
                    value: String(d.id),
                    label: d.name,
                    sublabel: d.donor_number,
                  }))}
                  value={txForm.donor_id}
                  onChange={(val, opt) =>
                    setTxForm({ ...txForm, donor_id: val, donor_name: opt?.label || "" })
                  }
                  placeholder={tr("اختر المتبرع...", "Select donor...")}
                  isAr={isAr}
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={tr("رقم الدفعة", "Batch Number")}>
                  <Input
                    type="text"
                    value={txForm.batch_number}
                    onChange={(e) => setTxForm({ ...txForm, batch_number: e.target.value })}
                    className="font-mono"
                  />
                </Field>
                <Field label={tr("تاريخ انتهاء الصلاحية", "Expiry Date")}>
                  <Input
                    type="date"
                    value={txForm.expiry_date}
                    onChange={(e) => setTxForm({ ...txForm, expiry_date: e.target.value })}
                    className="font-mono"
                  />
                </Field>
              </div>
            </div>
          ) : txForm.transaction_type === "purchase_in" ? (
            <Field label={tr("المورد", "Supplier")}>
              <SearchableSelect
                options={master.suppliers
                  .filter((s) => s.type === "supplier" || s.type === "both")
                  .map((s) => ({ value: String(s.id), label: s.name, sublabel: s.city || undefined }))}
                value={txForm.supplier_id}
                onChange={(val) => setTxForm({ ...txForm, supplier_id: val })}
                placeholder={tr("اختر المورد أو أضف مورداً جديداً...", "Select or add supplier...")}
                quickCreateLabel={tr("مورد جديد", "New Supplier")}
                isAr={isAr}
                onQuickCreate={async (name) => {
                  const res = await apiRequest<{ data?: { id: number; name: string } }>("/tenant/master-data/suppliers", {
                    method: "POST",
                    body: JSON.stringify({ name, type: "supplier" }),
                  });
                  if (res?.data) {
                    await reloadMaster();
                    return { value: String(res.data.id), label: res.data.name };
                  }
                  return null;
                }}
              />
            </Field>
          ) : (
            <Field label={tr("المستفيد", "Beneficiary")}>
              <SearchableSelect
                options={(((data as any)?.beneficiaries || []) as Array<{ id: number; full_name: string; case_number?: string }>).map((b) => ({
                  value: String(b.id),
                  label: b.full_name,
                  sublabel: b.case_number,
                }))}
                value={txForm.beneficiary_id}
                onChange={(val, opt) =>
                  setTxForm({ ...txForm, beneficiary_id: val, beneficiary_name: opt?.label || "" })
                }
                placeholder={tr("اختر المستفيد...", "Select beneficiary...")}
                isAr={isAr}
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
              <div className="flex items-center gap-3 min-w-0">
                <OrgLogo
                  logoUrl={activeOrg?.portal_logo_url}
                  name={activeOrg?.ngo_name || t("brand.name")}
                  size="md"
                />
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-ink">المملكة العربية السعودية</h4>
                  <p className="text-2xs text-ink-muted">المركز الوطني لتنمية القطاع غير الربحي</p>
                  <h2 className="text-base font-bold text-brand mt-0.5 truncate">
                    {activeOrg?.ngo_name || t("brand.name")}
                  </h2>
                </div>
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
            <div className="flex items-center gap-3 min-w-0">
              <OrgLogo
                logoUrl={activeOrg?.portal_logo_url}
                name={activeOrg?.ngo_name || t("brand.name")}
                size="md"
              />
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-ink">المملكة العربية السعودية</h4>
                <p className="text-2xs text-ink-muted">المركز الوطني لتنمية القطاع غير الربحي</p>
                <h2 className="text-base font-bold text-brand mt-0.5 truncate">
                  {activeOrg?.ngo_name || t("brand.name")}
                </h2>
              </div>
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
                {master.warehouses[0]?.name || "المستودع الرئيسي"}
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
