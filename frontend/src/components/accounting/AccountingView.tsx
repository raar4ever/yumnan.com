"use client";
import { formatArabicDate, todayRiyadhIso } from "../../lib/formatDate";
import { SarAmount } from "../../lib/formatMoney";
import { DataTable, type DataTableColumn, type DataTableFilter } from "../ui/DataTable";
import { type RowActionItem } from "../ui/RowActionsMenu";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { exportToCsv } from "../../lib/exportCsv";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { Field, Input, Select } from "../ui/Field";
import { ArabicDatePicker } from "../ui/ArabicDatePicker";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { OrgLogo, useActiveOrg } from "../ui/OrgLogo";
import {
  Download,
  FolderTree,
  RefreshCw,
  Layers,
  FileSpreadsheet,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Search,
  ChevronDown,
  ChevronRight,
  Receipt,
  Pencil,
  BarChart3,
  BookOpen,
  RotateCcw,
  Lock,
} from "lucide-react";
import { VouchersTab } from "./VouchersTab";
import { BankAccountsPanel } from "./BankAccountsPanel";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface AccountItem {
  id: number;
  account_code: string;
  account_name: string;
  account_type: string;
  restriction_type: string;
  level: number;
  children?: AccountItem[];
}

interface CostCenterItem {
  id: number;
  center_code: string;
  center_name: string;
  category: string;
  allocated_budget: number;
  spent_amount?: number;
  revenue_amount?: number;
}

interface JournalEntryLine {
  id?: number;
  account_id: number;
  account_code?: string;
  account_name?: string;
  cost_center_id?: number | null;
  cost_center_name?: string | null;
  debit: number;
  credit: number;
  memo?: string;
}

interface JournalEntryItem {
  id: number;
  entry_number: string;
  entry_date: string;
  entry_type: string;
  source_module: string;
  description: string;
  status: string;
  posted_by_name: string | null;
  total_debit: number;
  total_credit: number;
  lines: JournalEntryLine[];
}

interface FinancialStatementsData {
  trial_balance: {
    accounts: Array<{
      account_id: number;
      account_code: string;
      account_name: string;
      account_type: string;
      debit: number;
      credit: number;
      balance: number;
    }>;
    total_debit: number;
    total_credit: number;
    is_balanced: boolean;
  };
  statement_of_activities: {
    total_revenues: number;
    total_expenses: number;
    net_surplus_deficit: number;
  };
  statement_of_financial_position: {
    total_assets: number;
    total_liabilities: number;
    net_assets: number;
  };
}

interface EntryLineForm {
  account_id: number;
  cost_center_id: number | null;
  debit: number;
  credit: number;
  memo: string;
}

interface EntryFormState {
  entry_date: string;
  description: string;
  entry_type: string;
  lines: EntryLineForm[];
}

interface AccountFormState {
  account_code: string;
  account_name: string;
  account_type: string;
  restriction_type: string;
  parent_id: number | null;
  level: number;
}

interface EditAccountFormState {
  account_name: string;
  account_type: string;
  restriction_type: string;
}

interface CostCenterFormState {
  center_code: string;
  center_name: string;
  category: string;
  allocated_budget: number;
}

interface EditCostCenterFormState {
  center_name: string;
  category: string;
  allocated_budget: number;
}

type AccountingTab = "coa" | "cost_centers" | "entries" | "reports" | "vouchers";
type StatementsSubTab = "trial_balance" | "activities" | "position";
type BadgeTone = NonNullable<BadgeProps["tone"]>;

const ENTRY_FORM_ID = "accounting-new-entry-form";
const ACCOUNT_CREATE_FORM_ID = "accounting-create-account-form";
const ACCOUNT_EDIT_FORM_ID = "accounting-edit-account-form";
const COST_CENTER_CREATE_FORM_ID = "accounting-create-cost-center-form";
const COST_CENTER_EDIT_FORM_ID = "accounting-edit-cost-center-form";

function createInitialEntryForm(): EntryFormState {
  return {
    entry_date: todayRiyadhIso(),
    description: "",
    entry_type: "manual",
    lines: [
      { account_id: 0, cost_center_id: null, debit: 0, credit: 0, memo: "" },
      { account_id: 0, cost_center_id: null, debit: 0, credit: 0, memo: "" },
    ],
  };
}

const INITIAL_ACCOUNT_FORM: AccountFormState = {
  account_code: "",
  account_name: "",
  account_type: "asset",
  restriction_type: "unrestricted",
  parent_id: null,
  level: 1,
};

const INITIAL_COST_CENTER_FORM: CostCenterFormState = {
  center_code: "",
  center_name: "",
  category: "programs",
  allocated_budget: 0,
};

function flattenAccounts(list: AccountItem[]): AccountItem[] {
  const result: AccountItem[] = [];
  for (const acc of list) {
    result.push(acc);
    if (acc.children && acc.children.length > 0) {
      result.push(...flattenAccounts(acc.children));
    }
  }
  return result;
}

function accountMatchesQuery(acc: AccountItem, query: string): boolean {
  const selfMatch =
    acc.account_name.toLowerCase().includes(query) ||
    acc.account_code.toLowerCase().includes(query);
  if (selfMatch) return true;
  if (acc.children && acc.children.length > 0) {
    return acc.children.some((child) => accountMatchesQuery(child, query));
  }
  return false;
}

export function AccountingView({
  initialTab = "coa",
  onSectionSync,
}: {
  initialTab?: AccountingTab;
  onSectionSync?: (tab: AccountingTab) => void;
} = {}) {
  const activeOrg = useActiveOrg();
  const { t, locale } = useLanguage();
  const { getReferenceOptions, quickCreateReference } = useMasterData();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const currency = t("common.sar") || tr("ر.س", "SAR");

  const [activeTab, setActiveTab] = useState<AccountingTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [costCenters, setCostCenters] = useState<CostCenterItem[]>([]);
  const [journalEntries, setJournalEntries] = useState<JournalEntryItem[]>([]);
  const [statements, setStatements] = useState<FinancialStatementsData | null>(null);
  const [statementsSubTab, setStatementsSubTab] = useState<StatementsSubTab>("trial_balance");
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedAccounts, setExpandedAccounts] = useState<Record<number, boolean>>({});

  // New Journal Entry Drawer State
  const [isEntryModalOpen, setIsEntryModalOpen] = useState(false);
  const [submittingEntry, setSubmittingEntry] = useState(false);
  const [entryForm, setEntryForm] = useState<EntryFormState>(createInitialEntryForm);
  const [entryError, setEntryError] = useState<string | null>(null);
  const [fiscalLockDate, setFiscalLockDate] = useState<string>("");
  const [savedFiscalLockDate, setSavedFiscalLockDate] = useState<string>("");
  const [fiscalFeedback, setFiscalFeedback] = useState<string | null>(null);
  const [bankRefreshKey, setBankRefreshKey] = useState(0);
  const [reverseModal, setReverseModal] = useState<{ id: number; entry_number: string; reason: string } | null>(null);
  const [reversing, setReversing] = useState(false);
  const [reverseError, setReverseError] = useState<string | null>(null);

  // Account Drawer States
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [submittingAccount, setSubmittingAccount] = useState(false);
  const [accountForm, setAccountForm] = useState<AccountFormState>(INITIAL_ACCOUNT_FORM);

  const [editingAccount, setEditingAccount] = useState<AccountItem | null>(null);
  const [submittingEditAccount, setSubmittingEditAccount] = useState(false);
  const [editAccountForm, setEditAccountForm] = useState<EditAccountFormState>({
    account_name: "",
    account_type: "asset",
    restriction_type: "unrestricted",
  });

  // Cost Center Drawer States
  const [isCostCenterModalOpen, setIsCostCenterModalOpen] = useState(false);
  const [submittingCostCenter, setSubmittingCostCenter] = useState(false);
  const [costCenterForm, setCostCenterForm] = useState<CostCenterFormState>(INITIAL_COST_CENTER_FORM);

  const [editingCostCenter, setEditingCostCenter] = useState<CostCenterItem | null>(null);
  const [submittingEditCostCenter, setSubmittingEditCostCenter] = useState(false);
  const [editCostCenterForm, setEditCostCenterForm] = useState<EditCostCenterFormState>({
    center_name: "",
    category: "programs",
    allocated_budget: 0,
  });

  const getAccountTypeMeta = (type: string): { label: string; tone: BadgeTone } => {
    const normalized = type.toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      asset: { label: tr("أصول", "Asset"), tone: "info" },
      assets: { label: tr("أصول", "Assets"), tone: "info" },
      liability: { label: tr("خصوم", "Liability"), tone: "warning" },
      liabilities: { label: tr("خصوم", "Liabilities"), tone: "warning" },
      equity: { label: tr("صافي أصول", "Net assets"), tone: "brand" },
      net_assets: { label: tr("صافي أصول", "Net assets"), tone: "brand" },
      revenue: { label: tr("إيرادات", "Revenue"), tone: "success" },
      revenues: { label: tr("إيرادات", "Revenues"), tone: "success" },
      expense: { label: tr("مصروفات", "Expense"), tone: "danger" },
      expenses: { label: tr("مصروفات", "Expenses"), tone: "danger" },
    };
    return map[normalized] ?? { label: tr("حساب", "Account"), tone: "neutral" };
  };

  const getRestrictionMeta = (restriction: string): { label: string; tone: BadgeTone } => {
    const normalized = (restriction || "unrestricted").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      unrestricted: { label: tr("غير مقيّد", "Unrestricted"), tone: "neutral" },
      temporarily_restricted: { label: tr("مقيّد مؤقتاً", "Temporarily restricted"), tone: "warning" },
      permanently_restricted: { label: tr("وقف مقيّد", "Permanently restricted"), tone: "brand" },
    };
    return map[normalized] ?? { label: tr("غير مقيّد", "Unrestricted"), tone: "neutral" };
  };

  const getCostCenterCategoryMeta = (category: string): { label: string; tone: BadgeTone } => {
    const normalized = (category || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      programs: { label: tr("برامج وأنشطة", "Programs"), tone: "success" },
      admin: { label: tr("إداري وعمومي", "Admin"), tone: "neutral" },
      fundraising: { label: tr("تنمية موارد", "Fundraising"), tone: "info" },
      awqaf: { label: tr("أوقاف واستثمار", "Awqaf"), tone: "brand" },
    };
    return map[normalized] ?? { label: tr("عام", "General"), tone: "neutral" };
  };

  const getEntryTypeMeta = (entryType: string): { label: string; tone: BadgeTone } => {
    const normalized = (entryType || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      manual: { label: tr("قيد يدوي", "Manual"), tone: "info" },
      auto: { label: tr("قيد آلي", "Automatic"), tone: "success" },
      automatic: { label: tr("قيد آلي", "Automatic"), tone: "success" },
      system: { label: tr("قيد آلي", "System"), tone: "success" },
      opening: { label: tr("قيد افتتاحي", "Opening"), tone: "brand" },
      closing: { label: tr("قيد إقفال", "Closing"), tone: "warning" },
      adjustment: { label: tr("قيد تسوية", "Adjustment"), tone: "warning" },
      adjusting: { label: tr("قيد تسوية", "Adjustment"), tone: "warning" },
      reversal: { label: tr("قيد عكسي", "Reversal"), tone: "danger" },
      receipt: { label: tr("سند قبض", "Receipt"), tone: "success" },
      payment: { label: tr("أمر صرف", "Payment"), tone: "danger" },
    };
    return map[normalized] ?? { label: tr("قيد يومية", "Journal entry"), tone: "neutral" };
  };

  const getEntryStatusMeta = (status: string): { label: string; tone: BadgeTone } => {
    const normalized = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      posted: { label: tr("مرحّل", "Posted"), tone: "success" },
      approved: { label: tr("معتمد", "Approved"), tone: "success" },
      draft: { label: tr("مسودة", "Draft"), tone: "neutral" },
      pending: { label: tr("معلّق", "Pending"), tone: "warning" },
      reversed: { label: tr("معكوس", "Reversed"), tone: "danger" },
      cancelled: { label: tr("ملغي", "Cancelled"), tone: "danger" },
      void: { label: tr("ملغي", "Void"), tone: "danger" },
    };
    return map[normalized] ?? { label: tr("مرحّل", "Posted"), tone: "neutral" };
  };

  const fetchAccountingData = useCallback(async () => {
    setLoading(true);
    try {
      const [accRes, ccRes, jeRes, stmtRes] = await Promise.all([
        apiRequest<ApiResponse<AccountItem[]>>("/tenant/chart-of-accounts"),
        apiRequest<ApiResponse<CostCenterItem[]>>("/tenant/cost-centers"),
        apiRequest<ApiResponse<JournalEntryItem[]>>("/tenant/journal-entries"),
        apiRequest<ApiResponse<FinancialStatementsData>>("/tenant/financial-statements"),
      ]);
      if (accRes.success) setAccounts(accRes.data);
      if (ccRes.success) setCostCenters(ccRes.data);
      if (jeRes.success) {
        setJournalEntries(jeRes.data);
        const locked = (jeRes as any).fiscal_lock_date || "";
        setSavedFiscalLockDate(locked);
        setFiscalLockDate(locked);
      }
      if (stmtRes.success && stmtRes.data) setStatements(stmtRes.data);
      setBankRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      console.error("Failed to load accounting data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const [accRes, ccRes, jeRes, stmtRes] = await Promise.all([
          apiRequest<ApiResponse<AccountItem[]>>("/tenant/chart-of-accounts"),
          apiRequest<ApiResponse<CostCenterItem[]>>("/tenant/cost-centers"),
          apiRequest<ApiResponse<JournalEntryItem[]>>("/tenant/journal-entries"),
          apiRequest<ApiResponse<FinancialStatementsData>>("/tenant/financial-statements"),
        ]);
        if (!active) return;
        if (accRes.success) setAccounts(accRes.data);
        if (ccRes.success) setCostCenters(ccRes.data);
        if (jeRes.success) {
        setJournalEntries(jeRes.data);
        const locked = (jeRes as any).fiscal_lock_date || "";
        setSavedFiscalLockDate(locked);
        setFiscalLockDate(locked);
      }
        if (stmtRes.success && stmtRes.data) setStatements(stmtRes.data);
      } catch (err: unknown) {
        console.error("Failed to load accounting data", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const flatAccounts = useMemo(() => flattenAccounts(accounts), [accounts]);
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const hasVisibleAccounts = useMemo(() => {
    if (!normalizedQuery) return accounts.length > 0;
    return accounts.some((acc) => accountMatchesQuery(acc, normalizedQuery));
  }, [accounts, normalizedQuery]);

  const toggleExpand = (id: number) => {
    setExpandedAccounts((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  // Balancing logic for journal entry drawer
  const totalDebit = entryForm.lines.reduce((acc, curr) => acc + (Number(curr.debit) || 0), 0);
  const totalCredit = entryForm.lines.reduce((acc, curr) => acc + (Number(curr.credit) || 0), 0);
  const isBalanced = Math.abs(totalDebit - totalCredit) < 0.01 && totalDebit > 0;

  const handleAddLine = () => {
    setEntryForm((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        { account_id: 0, cost_center_id: null, debit: 0, credit: 0, memo: "" },
      ],
    }));
  };

  const handleRemoveLine = (index: number) => {
    setEntryForm((prev) => {
      if (prev.lines.length <= 2) return prev;
      const nextLines = [...prev.lines];
      nextLines.splice(index, 1);
      return { ...prev, lines: nextLines };
    });
  };

  const handleLineChange = <K extends keyof EntryLineForm>(
    index: number,
    field: K,
    value: EntryLineForm[K]
  ) => {
    setEntryForm((prev) => {
      const nextLines = [...prev.lines];
      nextLines[index] = { ...nextLines[index], [field]: value };
      return { ...prev, lines: nextLines };
    });
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingAccount(true);
    try {
      const res = await apiRequest<ApiResponse<AccountItem>>("/tenant/chart-of-accounts", {
        method: "POST",
        body: JSON.stringify(accountForm),
      });
      if (res.success) {
        setIsAccountModalOpen(false);
        setAccountForm(INITIAL_ACCOUNT_FORM);
        await fetchAccountingData();
      }
    } catch (err: unknown) {
      console.error("Failed to create account", err);
    } finally {
      setSubmittingAccount(false);
    }
  };

  const handleOpenEditAccount = (acc: AccountItem) => {
    setEditingAccount(acc);
    setEditAccountForm({
      account_name: acc.account_name,
      account_type: acc.account_type,
      restriction_type: acc.restriction_type || "unrestricted",
    });
  };

  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAccount) return;
    setSubmittingEditAccount(true);
    try {
      const res = await apiRequest<ApiResponse<AccountItem>>(
        `/tenant/chart-of-accounts/${editingAccount.id}`,
        {
          method: "PUT",
          body: JSON.stringify(editAccountForm),
        }
      );
      if (res.success) {
        setEditingAccount(null);
        await fetchAccountingData();
      }
    } catch (err: unknown) {
      console.error("Failed to update account", err);
    } finally {
      setSubmittingEditAccount(false);
    }
  };

  const handleCreateCostCenter = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingCostCenter(true);
    try {
      const res = await apiRequest<ApiResponse<CostCenterItem>>("/tenant/cost-centers", {
        method: "POST",
        body: JSON.stringify(costCenterForm),
      });
      if (res.success) {
        setIsCostCenterModalOpen(false);
        setCostCenterForm(INITIAL_COST_CENTER_FORM);
        await fetchAccountingData();
      }
    } catch (err: unknown) {
      console.error("Failed to create cost center", err);
    } finally {
      setSubmittingCostCenter(false);
    }
  };

  const handleOpenEditCostCenter = (cc: CostCenterItem) => {
    setEditingCostCenter(cc);
    setEditCostCenterForm({
      center_name: cc.center_name,
      category: cc.category,
      allocated_budget: Number(cc.allocated_budget) || 0,
    });
  };

  const handleUpdateCostCenter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCostCenter) return;
    setSubmittingEditCostCenter(true);
    try {
      const res = await apiRequest<ApiResponse<CostCenterItem>>(
        `/tenant/cost-centers/${editingCostCenter.id}`,
        {
          method: "PUT",
          body: JSON.stringify(editCostCenterForm),
        }
      );
      if (res.success) {
        setEditingCostCenter(null);
        await fetchAccountingData();
      }
    } catch (err: unknown) {
      console.error("Failed to update cost center", err);
    } finally {
      setSubmittingEditCostCenter(false);
    }
  };

  const handleCreateJournalEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBalanced) return;

    setSubmittingEntry(true);
    setEntryError(null);
    try {
      const res = await apiRequest<ApiResponse<JournalEntryItem>>("/tenant/journal-entries", {
        method: "POST",
        body: JSON.stringify(entryForm),
      });
      if (res.success) {
        setIsEntryModalOpen(false);
        setEntryForm(createInitialEntryForm());
        setEntryError(null);
        await fetchAccountingData();
      }
    } catch (err: unknown) {
      setEntryError(
        err instanceof Error
          ? err.message
          : tr("تعذّر الحفظ. اختر حسابات فرعية ومركز تكلفة.", "Failed to save journal entry.")
      );
    } finally {
      setSubmittingEntry(false);
    }
  };

  const handleExportCsv = () => {
    if (activeTab === "coa") {
      const headers = ["كود الحساب", "اسم الحساب", "النوع", "التقييد الشرعي", "المستوى"];
      const rows = accounts.map((a) => [
        a.account_code,
        a.account_name,
        getAccountTypeMeta(a.account_type).label,
        getRestrictionMeta(a.restriction_type).label,
        a.level,
      ]);
      exportToCsv("دليل_الحسابات_يمنان", headers, rows);
    } else if (activeTab === "entries") {
      const headers = ["رقم القيد", "التاريخ", "البيان", "إجمالي المدين", "إجمالي الدائن", "الحالة"];
      const rows = journalEntries.map((j) => [
        j.entry_number,
        j.entry_date,
        j.description,
        j.total_debit,
        j.total_credit,
        getEntryStatusMeta(j.status).label,
      ]);
      exportToCsv("سجل_القيود_اليومية_يمنان", headers, rows);
    } else {
      const headers = ["كود المركز", "اسم مركز التكلفة", "التصنيف", "الموازنة المعتمدة (ر.س)"];
      const rows = costCenters.map((c) => [
        c.center_code,
        c.center_name,
        getCostCenterCategoryMeta(c.category).label,
        c.allocated_budget,
      ]);
      exportToCsv("مراكز_التكلفة_والمشاريع_يمنان", headers, rows);
    }
  };

  const renderAccountRow = (acc: AccountItem, depth = 0): React.ReactNode => {
    if (normalizedQuery && !accountMatchesQuery(acc, normalizedQuery)) {
      return null;
    }

    const hasChildren = Boolean(acc.children && acc.children.length > 0);
    const isExpanded = expandedAccounts[acc.id] ?? true;
    const typeMeta = getAccountTypeMeta(acc.account_type);
    const restrictionMeta = getRestrictionMeta(acc.restriction_type);

    return (
      <React.Fragment key={acc.id}>
        <tr className="hover:bg-surface-muted/60 transition-colors">
          <td
            className="py-3 px-4 font-mono font-bold text-ink text-xs"
            style={{ paddingInlineStart: `${depth * 20 + 16}px` }}
          >
            <span className="inline-flex items-center gap-1.5">
              {hasChildren ? (
                <button
                  type="button"
                  onClick={() => toggleExpand(acc.id)}
                  aria-label={isExpanded ? tr("طي", "Collapse") : tr("توسيع", "Expand")}
                  className="p-0.5 rounded-control text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>
              ) : (
                <span className="w-4" />
              )}
              <FolderTree className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              <span>{acc.account_code}</span>
            </span>
          </td>
          <td className="py-3 px-4 font-semibold text-ink text-sm">{cleanAccName(acc.account_name)}</td>
          <td className="py-3 px-4">
            <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>
          </td>
          <td className="py-3 px-4">
            <Badge tone={restrictionMeta.tone}>{restrictionMeta.label}</Badge>
          </td>
          <td className="py-3 px-4 text-center font-mono text-ink-muted text-xs tabular-nums">
            {acc.level}
          </td>
          <td className="py-3 px-4 text-center">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => handleOpenEditAccount(acc)}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t("common.edit")}</span>
            </Button>
          </td>
        </tr>
        {hasChildren &&
          isExpanded &&
          acc.children?.map((child) => renderAccountRow(child, depth + 1))}
      </React.Fragment>
    );
  };

  const cleanAccName = (name?: string | null) =>
    isAr
      ? String(name || "").replace(/\s*\((Assets|Liabilities|Net Assets|Revenues|Expenses)\)/gi, "").trim()
      : String(name || "");

  const isReportsView = activeTab === "reports";

  return (
    <div className="space-y-6">
      {/* Header & Main Actions */}
      <PageHeader
        title={isReportsView ? t("reports.title") : t("accounting.title")}
        subtitle={isReportsView ? t("reports.subtitle") : t("accounting.subtitle")}
        icon={<BookOpen className="w-5 h-5" />}
        actions={
          <>
            <Button onClick={() => setIsEntryModalOpen(true)}>
              <Plus className="w-4 h-4" />
              <span>{t("accounting.new_entry")}</span>
            </Button>
            <Button
              variant="secondary"
              onClick={handleExportCsv}
              title={tr("تصدير جدول", "Export table")}
            >
              <Download className="w-4 h-4 text-brand" />
              <span className="hidden sm:inline">{tr("تصدير جدول", "Export table")}</span>
            </Button>
            <Button
              variant="secondary"
              size="icon"
              onClick={fetchAccountingData}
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

      {/* Global Fiscal Period Close / Reopen Control Bar (visible on all accounting tabs) */}
      <SurfaceCard className="py-3 px-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Lock className="w-4 h-4 text-brand shrink-0" />
            <span className="font-bold text-ink">{tr("إقفال الفترة المالية:", "Fiscal Period Lock:")}</span>
            {savedFiscalLockDate ? (
              <Badge tone="warning">{tr(`مقفلة حتى ${savedFiscalLockDate}`, `Locked ≤ ${savedFiscalLockDate}`)}</Badge>
            ) : (
              <Badge tone="success">{tr("الفترة مفتوحة", "Period Open")}</Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44">
              <ArabicDatePicker
                aria-label={tr("تاريخ إقفال الفترة المالية", "Fiscal lock date")}
                value={fiscalLockDate}
                onChange={(e) => setFiscalLockDate(e.target.value || "")}
              />
            </div>
            <Button
              size="sm"
              variant="secondary"
              disabled={!fiscalLockDate}
              title={!fiscalLockDate ? tr("اختر تاريخ الإقفال أولاً لتفعيل الزر", "Select a lock date first") : undefined}
              onClick={async () => {
                if (!fiscalLockDate) return;
                setFiscalFeedback(null);
                try {
                  const res = await apiRequest<{ message?: string }>("/tenant/accounting/fiscal-lock", {
                    method: "PUT",
                    body: JSON.stringify({ fiscal_lock_date: fiscalLockDate }),
                  });
                  setSavedFiscalLockDate(fiscalLockDate);
                  setFiscalFeedback(
                    res?.message ||
                      tr(`تم إقفال الفترة المالية حتى ${fiscalLockDate} بنجاح.`, `Fiscal period locked through ${fiscalLockDate}.`)
                  );
                  await fetchAccountingData();
                } catch (err: unknown) {
                  setFiscalFeedback(err instanceof Error ? err.message : tr("تعذّر إقفال الفترة", "Failed to lock period"));
                }
              }}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{tr("إقفال الفترة", "Close Period")}</span>
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!savedFiscalLockDate}
              onClick={async () => {
                if (!savedFiscalLockDate) return;
                setFiscalFeedback(null);
                try {
                  const res = await apiRequest<{ message?: string }>("/tenant/accounting/fiscal-lock", {
                    method: "PUT",
                    body: JSON.stringify({ fiscal_lock_date: null }),
                  });
                  setSavedFiscalLockDate("");
                  setFiscalLockDate("");
                  setFiscalFeedback(
                    res?.message || tr("تمت إعادة فتح الفترة المالية بنجاح.", "Fiscal period reopened successfully.")
                  );
                  await fetchAccountingData();
                } catch (err: unknown) {
                  setFiscalFeedback(err instanceof Error ? err.message : tr("تعذّرت إعادة فتح الفترة", "Failed to reopen period"));
                }
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr("إعادة فتح الفترة", "Reopen Period")}</span>
            </Button>
          </div>
        </div>
        {(!fiscalLockDate || !savedFiscalLockDate) && (
          <p className="text-xs text-ink-muted mt-2">
            {!fiscalLockDate && !savedFiscalLockDate
              ? tr("اختر تاريخاً لتفعيل «إقفال الفترة». «إعادة فتح الفترة» تتفعّل عند وجود إقفال نشط.", "Select a date to enable Close Period; Reopen is active when locked.")
              : !fiscalLockDate
                ? tr("اختر تاريخاً لتعديل تاريخ الإقفال.", "Select a date to update the lock date.")
                : tr("«إعادة فتح الفترة» تتفعّل بعد إقفال الفترة.", "Reopen activates once the period is locked.")}
          </p>
        )}
        {fiscalFeedback && (
          <div
            className={`mt-3 p-3 rounded-control border text-xs font-semibold flex items-center justify-between gap-3 ${
              fiscalFeedback.includes("تنبيه") || fiscalFeedback.toLowerCase().includes("warning")
                ? "bg-rose-50 border-rose-200 text-rose-900"
                : "bg-emerald-50 border-emerald-200 text-emerald-900"
            }`}
          >
            <span>{fiscalFeedback}</span>
            <button
              type="button"
              onClick={() => setFiscalFeedback(null)}
              className="text-current opacity-60 hover:opacity-100 font-bold px-1 cursor-pointer"
              aria-label={tr("إغلاق", "Dismiss")}
            >
              ×
            </button>
          </div>
        )}
      </SurfaceCard>

      {/* Main Navigation Tabs */}
      <Tabs<AccountingTab>
        value={activeTab}
        onChange={(next) => {
          setActiveTab(next);
          onSectionSync?.(next);
        }}
        items={[
          {
            id: "coa",
            label: t("accounting.tab_coa"),
            icon: FolderTree,
          },
          {
            id: "cost_centers",
            label: t("accounting.tab_cost_centers"),
            icon: Layers,
            count: costCenters.length,
          },
          {
            id: "entries",
            label: t("accounting.tab_journal_entries"),
            icon: FileSpreadsheet,
            count: journalEntries.length,
          },
          {
            id: "reports",
            label: t("reports.title"),
            icon: BarChart3,
          },
          {
            id: "vouchers",
            label: t("vouchers.tab_vouchers"),
            icon: Receipt,
          },
        ]}
      />

      {/* TAB 1: Chart of Accounts Tree */}
      {activeTab === "coa" && (
        <div className="space-y-4">
          <BankAccountsPanel
            isAr={isAr}
            currency={currency}
            refreshKey={bankRefreshKey}
            onChanged={fetchAccountingData}
          />
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <Field label={t("common.search")} className="w-full sm:w-72">
              <div className="relative">
                <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3 text-ink-muted pointer-events-none" />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="ps-9"
                />
              </div>
            </Field>
            {accounts.length > 0 && (
              <Button onClick={() => setIsAccountModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("accounting.add_account") || tr("إضافة حساب", "Add account")}</span>
              </Button>
            )}
          </div>

          {loading ? (
            <SurfaceCard className="p-4 space-y-2.5" aria-busy="true">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="h-11 rounded-control bg-surface-muted animate-pulse" />
              ))}
            </SurfaceCard>
          ) : !hasVisibleAccounts ? (
            <EmptyState
              icon={FolderTree}
              title={
                accounts.length === 0
                  ? tr("لا توجد حسابات مسجلة", "No accounts yet")
                  : tr("لا توجد نتائج مطابقة", "No matching accounts")
              }
              description={
                accounts.length === 0
                  ? tr("أضف أول حساب لبناء شجرة الحسابات.", "Add your first account to build the chart of accounts.")
                  : tr("جرّب تعديل عبارة البحث.", "Try adjusting your search query.")
              }
              action={
                accounts.length === 0 ? (
                  <Button onClick={() => setIsAccountModalOpen(true)}>
                    <Plus className="w-4 h-4" />
                    <span>{t("accounting.add_account") || tr("إضافة حساب", "Add account")}</span>
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setSearchQuery("")}>
                    {tr("عرض الكل", "Show all")}
                  </Button>
                )
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                      <th className="py-3 px-4 text-start">{t("accounting.account_code")}</th>
                      <th className="py-3 px-4 text-start">{t("accounting.account_name")}</th>
                      <th className="py-3 px-4 text-start">{t("accounting.account_type")}</th>
                      <th className="py-3 px-4 text-start">{t("accounting.restriction")}</th>
                      <th className="py-3 px-4 text-center">{t("accounting.level")}</th>
                      <th className="py-3 px-4 text-center">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {accounts.map((acc) => renderAccountRow(acc, 0))}
                  </tbody>
                </table>
              </div>
            </SurfaceCard>
          )}
        </div>
      )}

      {/* TAB 2: Cost Centers & Project Budgets */}
      {activeTab === "cost_centers" && (
        <SurfaceCard className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
            <div>
              <h2 className="text-base font-bold text-ink">{t("accounting.tab_cost_centers")}</h2>
              <p className="text-xs text-ink-muted mt-0.5">{t("accounting.project_budget")}</p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone="neutral" className="font-mono tabular-nums">
                {costCenters.length} {t("common.all")}
              </Badge>
              <Button size="sm" onClick={() => setIsCostCenterModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("accounting.add_cost_center") || tr("إضافة مركز تكلفة", "Add cost center")}</span>
              </Button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-44 rounded-card border border-line bg-surface-muted/70 animate-pulse" />
              ))}
            </div>
          ) : costCenters.length === 0 ? (
            <EmptyState
              icon={Layers}
              title={tr("لا توجد مراكز تكلفة", "No cost centers yet")}
              description={tr("أضف مركز تكلفة أو مشروع لتتبع الموازنات والمصروفات.", "Add a cost center or project to track budgets and expenses.")}
              action={
                <Button onClick={() => setIsCostCenterModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("accounting.add_cost_center") || tr("إضافة مركز تكلفة", "Add cost center")}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {costCenters.map((cc) => {
                const categoryMeta = getCostCenterCategoryMeta(cc.category);
                return (
                  <div
                    key={cc.id}
                    className="p-4 rounded-card border border-line bg-surface-muted/40 hover:bg-surface hover:border-line-strong transition-colors space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <span className="font-mono text-xs font-bold text-ink-muted">
                          {cc.center_code}
                        </span>
                        <h3 className="text-sm font-bold text-ink mt-0.5 truncate">
                          {cc.center_name}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge tone={categoryMeta.tone}>{categoryMeta.label}</Badge>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleOpenEditCostCenter(cc)}
                          aria-label={t("common.edit")}
                          title={t("common.edit")}
                          className="h-8 w-8"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-line">
                      {(() => {
                        const budget = Number(cc.allocated_budget) || 0;
                        const spent = Number(cc.spent_amount) || 0;
                        const revenue = Number(cc.revenue_amount) || 0;
                        const remaining = budget - spent;
                        const hasBudget = budget > 0;
                        const pct = hasBudget ? Math.min(100, Math.round((spent / budget) * 1000) / 10) : null;
                        return (
                          <>
                            <div className="grid grid-cols-2 gap-2 text-2xs">
                              <div>
                                <span className="text-ink-muted block">{tr("الإيرادات المحصّلة", "Revenues")}</span>
                                <SarAmount value={revenue} isAr={isAr} className="font-bold text-emerald-700" />
                              </div>
                              <div>
                                <span className="text-ink-muted block">{tr("الموازنة المعتمدة", "Budget")}</span>
                                <SarAmount value={budget} isAr={isAr} className="font-bold text-ink" />
                              </div>
                              <div>
                                <span className="text-ink-muted block">{tr("الفعلي المنصرف", "Actual")}</span>
                                <SarAmount value={spent} isAr={isAr} className="font-bold text-rose-700" />
                              </div>
                              <div>
                                <span className="text-ink-muted block">{tr("المتبقي من الموازنة", "Remaining")}</span>
                                {hasBudget ? (
                                  <SarAmount
                                    value={remaining}
                                    isAr={isAr}
                                    className={remaining < 0 ? "font-bold text-danger" : "font-bold text-success"}
                                  />
                                ) : (
                                  <span className="font-bold text-ink-muted">{tr("بدون موازنة", "No budget")}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-2xs">
                              <span className="text-ink-muted">{tr("نسبة الاستهلاك الفعلي", "Burn rate")}</span>
                              <span className="font-mono font-bold text-brand tabular-nums">
                                {pct !== null ? `${pct}%` : tr("بدون موازنة", "No budget")}
                              </span>
                            </div>
                            <div className="w-full bg-surface-muted h-1.5 rounded-full overflow-hidden border border-line/60">
                              <div
                                className={`h-full rounded-full transition-all ${hasBudget && remaining < 0 ? "bg-danger" : "bg-brand"}`}
                                style={{ width: `${pct ?? 0}%` }}
                              />
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SurfaceCard>
      )}

      {/* TAB 3: Journal Entries */}
      {activeTab === "entries" && (
        <SurfaceCard className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
            <div>
              <h2 className="text-base font-bold text-ink">{t("accounting.tab_journal_entries")}</h2>
              <p className="text-xs text-ink-muted mt-0.5">{t("accounting.balance_status")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral" className="font-mono tabular-nums w-fit">
                {journalEntries.length} {tr("قيد", "entries")}
              </Badge>
            </div>
          </div>

          {/* Collapsible Single-Row Journal Entries DataTable (6 columns <= 7, click row to expand debit/credit lines) */}
          <DataTable<JournalEntryItem>
            data={journalEntries}
            loading={loading}
            getRowId={(je) => je.id}
            isAr={isAr}
            searchable
            searchPlaceholder={tr("بحث برقم القيد أو البيان أو المرحّل...", "Search entry #, description, or poster...")}
            searchFilter={(je, q) =>
              je.entry_number.toLowerCase().includes(q) ||
              (je.description || "").toLowerCase().includes(q) ||
              (je.posted_by_name || "").toLowerCase().includes(q) ||
              je.entry_date.includes(q)
            }
            filters={
              [
                {
                  key: "status",
                  label: tr("كل الحالات", "All statuses"),
                  options: [
                    { value: "draft", label: tr("مسودة", "Draft") },
                    { value: "approved", label: tr("معتمد", "Approved") },
                    { value: "posted", label: tr("مرحّل", "Posted") },
                  ],
                  predicate: (je, val) => je.status === val,
                },
                {
                  key: "entry_type",
                  label: tr("كل الأنواع", "All types"),
                  options: [
                    { value: "manual", label: tr("يدوي", "Manual") },
                    { value: "system", label: tr("آلي", "System") },
                    { value: "reversing", label: tr("عكسي", "Reversing") },
                  ],
                  predicate: (je, val) => je.entry_type === val,
                },
              ] as DataTableFilter<JournalEntryItem>[]
            }
            defaultSort={{ key: "entry_number", dir: "desc" }}
            pageSize={15}
            emptyState={
              <EmptyState
                icon={FileSpreadsheet}
                title={tr("لا توجد قيود يومية", "No journal entries yet")}
                description={tr("أنشئ أول قيد يومية متوازن.", "Create your first balanced journal entry to record transactions.")}
                action={
                  <Button onClick={() => setIsEntryModalOpen(true)}>
                    <Plus className="w-4 h-4" />
                    <span>{t("accounting.new_entry")}</span>
                  </Button>
                }
              />
            }
            columns={
              [
                {
                  key: "entry_number",
                  header: tr("رقم القيد", "Entry #"),
                  sticky: "start",
                  nowrap: true,
                  sortable: true,
                  sortValue: (je) => je.entry_number,
                  mobileRole: "title",
                  render: (je) => <span className="font-mono font-semibold text-brand">{je.entry_number}</span>,
                },
                {
                  key: "entry_date",
                  header: tr("التاريخ", "Date"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (je) => je.entry_date,
                  mobileRole: "subtitle",
                  render: (je) => (
                    <span className="font-mono text-ink-soft">
                      {isAr ? formatArabicDate(je.entry_date) : je.entry_date}
                    </span>
                  ),
                },
                {
                  key: "description",
                  header: tr("البيان", "Description"),
                  sortable: true,
                  sortValue: (je) => je.description || "",
                  mobileRole: "field",
                  render: (je) => (
                    <span className="block text-ink font-medium whitespace-normal break-words min-w-[200px]">
                      {je.description || "—"}
                    </span>
                  ),
                },
                {
                  key: "entry_type",
                  header: tr("النوع", "Type"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (je) => je.entry_type,
                  mobileRole: "field",
                  render: (je) => {
                    const entryTypeMeta = getEntryTypeMeta(je.entry_type);
                    return <Badge tone={entryTypeMeta.tone}>{entryTypeMeta.label}</Badge>;
                  },
                },
                {
                  key: "total_debit",
                  header: tr("مدين", "Debit"),
                  align: "end",
                  nowrap: true,
                  sortable: true,
                  sortValue: (je) => Number(je.total_debit ?? 0),
                  mobileRole: "field",
                  render: (je) => (
                    <SarAmount value={je.total_debit} decimals={2} isAr={isAr} className="font-semibold text-ink" />
                  ),
                },
                {
                  key: "total_credit",
                  header: tr("دائن", "Credit"),
                  align: "end",
                  nowrap: true,
                  sortable: true,
                  sortValue: (je) => Number(je.total_credit ?? je.total_debit ?? 0),
                  mobileRole: "field",
                  render: (je) => (
                    <SarAmount value={je.total_credit ?? je.total_debit} decimals={2} isAr={isAr} className="font-semibold text-ink" />
                  ),
                },
                {
                  key: "status",
                  header: tr("الحالة", "Status"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (je) => je.status,
                  mobileRole: "badge",
                  render: (je) => {
                    const statusMeta = getEntryStatusMeta(je.status);
                    return (
                      <div className="inline-flex items-center gap-1">
                        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                        {(je.entry_type === "reversing" ||
                          je.entry_type === "reversal" ||
                          String(je.entry_number || "").toUpperCase().startsWith("JE-REV")) && (
                          <Badge tone="warning">{tr("قيد عكسي", "Reversing")}</Badge>
                        )}
                      </div>
                    );
                  },
                },
              ] as DataTableColumn<JournalEntryItem>[]
            }
            renderRowActions={(je) => {
              const secondary: RowActionItem[] = [];
              let primary: RowActionItem | undefined;

              if (je.status === "draft") {
                primary = {
                  id: "approve",
                  label: tr("اعتماد", "Approve"),
                  tone: "brand",
                  onClick: async () => {
                    try {
                      await apiRequest(`/tenant/journal-entries/${je.id}/approve`, {
                        method: "POST",
                        body: JSON.stringify({}),
                      });
                      await fetchAccountingData();
                    } catch (err) {
                      console.error("Approve failed", err);
                    }
                  },
                };
              } else if (je.status === "approved") {
                primary = {
                  id: "post",
                  label: tr("ترحيل", "Post"),
                  tone: "success",
                  onClick: async () => {
                    try {
                      const res = await apiRequest<{ message?: string; negative_bank_warning?: string | null }>(
                        `/tenant/journal-entries/${je.id}/post`,
                        { method: "POST", body: JSON.stringify({}) }
                      );
                      if (res?.negative_bank_warning) setFiscalFeedback(res.negative_bank_warning);
                      else if (res?.message) setFiscalFeedback(res.message);
                      await fetchAccountingData();
                    } catch (err: unknown) {
                      setFiscalFeedback(err instanceof Error ? err.message : tr("تعذّر ترحيل القيد", "Post failed"));
                    }
                  },
                };
              } else if (
                je.status === "posted" &&
                je.entry_type !== "reversing" &&
                je.entry_type !== "reversal" &&
                !String(je.entry_number || "").toUpperCase().startsWith("JE-REV")
              ) {
                secondary.push({
                  id: "reverse",
                  label: tr("عكس القيد", "Reverse"),
                  icon: <RotateCcw className="w-3.5 h-3.5" />,
                  tone: "danger",
                  onClick: () => {
                    setReverseError(null);
                    setReverseModal({ id: je.id, entry_number: je.entry_number, reason: "" });
                  },
                });
              }

              return { primary, secondary };
            }}
            renderExpandedRow={(je) => (
              <div className="space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-ink-muted">
                  <p className="text-ink font-medium">{je.description}</p>
                  <span>
                    {t("accounting.posted_by")}: <strong className="text-ink">{je.posted_by_name || "—"}</strong>
                  </span>
                </div>
                <div className="overflow-x-auto border border-line rounded-control bg-surface">
                  <table className="w-full text-start text-xs border-collapse">
                    <thead>
                      <tr className="bg-surface-muted text-ink-muted border-b border-line font-semibold">
                        <th className="py-2 px-3 text-start whitespace-nowrap">{t("accounting.account")}</th>
                        <th className="py-2 px-3 text-start whitespace-nowrap">{t("accounting.select_cost_center")}</th>
                        <th className="py-2 px-3 text-end whitespace-nowrap">{t("accounting.debit")}</th>
                        <th className="py-2 px-3 text-end whitespace-nowrap">{t("accounting.credit")}</th>
                        <th className="py-2 px-3 text-start whitespace-nowrap">{t("accounting.line_memo")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {je.lines.map((line, idx) => (
                        <tr key={line.id ?? idx} className="hover:bg-surface-muted/40">
                          <td className="py-2 px-3 font-semibold text-ink whitespace-nowrap">
                            {line.account_code ? `${line.account_code} - ` : ""}
                            {cleanAccName(line.account_name)}
                          </td>
                          <td className="py-2 px-3 text-ink-soft whitespace-nowrap">
                            {line.cost_center_name || "—"}
                          </td>
                          <td className="py-2 px-3 text-end font-mono font-semibold text-ink tabular-nums whitespace-nowrap">
                            {Number(line.debit) > 0 ? <SarAmount value={line.debit} decimals={2} isAr={isAr} /> : "—"}
                          </td>
                          <td className="py-2 px-3 text-end font-mono font-semibold text-ink tabular-nums whitespace-nowrap">
                            {Number(line.credit) > 0 ? <SarAmount value={line.credit} decimals={2} isAr={isAr} /> : "—"}
                          </td>
                          <td className="py-2 px-3 text-ink-muted max-w-[220px] truncate" title={line.memo || ""}>
                            {line.memo || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          />
        </SurfaceCard>
      )}

      {/* TAB 4: Regulatory Financial Statements & Trial Balance */}
      {activeTab === "reports" && (
        loading ? (
          <div className="space-y-4" aria-busy="true">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-28 rounded-card border border-line bg-surface-muted/70 animate-pulse" />
              ))}
            </div>
            <SurfaceCard className="p-4 space-y-2.5">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-11 rounded-control bg-surface-muted animate-pulse" />
              ))}
            </SurfaceCard>
          </div>
        ) : !statements ? (
          <EmptyState
            icon={BarChart3}
            title={tr("لا توجد بيانات مالية", "No financial data")}
            description={tr("ستظهر القوائم بعد ترحيل القيود.", "Financial statements will appear once journal entries are posted.")}
          />
        ) : (
          <div className="space-y-6">
            {/* Financial Statements KPI Overview */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard
                label={t("reports.metric_total_assets")}
                value={Number(statements.statement_of_financial_position.total_assets).toLocaleString()}
                unit={currency}
                tone="sky"
                icon={<FolderTree className="w-5 h-5" />}
              />
              <KpiCard
                label={t("reports.metric_net_assets")}
                value={Number(statements.statement_of_financial_position.net_assets).toLocaleString()}
                unit={currency}
                tone="navy"
                icon={<Layers className="w-5 h-5" />}
              />
              <KpiCard
                label={t("reports.metric_total_revenues")}
                value={Number(statements.statement_of_activities.total_revenues).toLocaleString()}
                unit={currency}
                tone="emerald"
                icon={<CheckCircle2 className="w-5 h-5" />}
              />
              <KpiCard
                label={t("reports.metric_net_surplus")}
                value={Number(statements.statement_of_activities.net_surplus_deficit).toLocaleString()}
                unit={currency}
                tone={statements.statement_of_activities.net_surplus_deficit >= 0 ? "emerald" : "rose"}
                icon={<FileSpreadsheet className="w-5 h-5" />}
              />
            </div>

            {/* Statements Sub-Tabs */}
            <SurfaceCard className="space-y-5">
              {/* Official Organization Report Letterhead */}
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-line">
                <div className="flex items-center gap-3 min-w-0">
                  <OrgLogo
                    logoUrl={activeOrg?.portal_logo_url}
                    name={activeOrg?.ngo_name}
                    size="md"
                  />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-ink truncate">
                      {activeOrg?.ngo_name || t("brand.name")}
                    </h3>
                    <p className="text-xs text-ink-muted">
                      {tr("التقارير والقوائم المالية المعتمدة", "Official Financial Statements & Reports")}
                      {activeOrg?.license_number ? ` — ${tr("ترخيص", "License")}: ${activeOrg.license_number}` : ""}
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => window.print()}
                  className="print:hidden shrink-0"
                >
                  <span>{tr("طباعة التقرير", "Print Report")}</span>
                </Button>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-line">
                <Tabs<StatementsSubTab>
                  value={statementsSubTab}
                  onChange={setStatementsSubTab}
                  items={[
                    { id: "trial_balance", label: t("reports.tab_trial_balance") },
                    { id: "activities", label: t("reports.tab_activities") },
                    { id: "position", label: t("reports.tab_position") },
                  ]}
                />

                {statementsSubTab === "trial_balance" && (
                  <Badge tone={statements.trial_balance.is_balanced ? "success" : "danger"}>
                    {statements.trial_balance.is_balanced ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5" />
                    )}
                    <span>{t("reports.balanced_trial_notice")}</span>
                  </Badge>
                )}
              </div>

              {/* Trial Balance Table */}
              {statementsSubTab === "trial_balance" && (
                <div className="overflow-x-auto border border-line rounded-control">
                  <table className="w-full text-start text-sm border-collapse">
                    <thead>
                      <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                        <th className="py-3 px-4 text-start">{t("reports.account_code")}</th>
                        <th className="py-3 px-4 text-start">{t("reports.account_name")}</th>
                        <th className="py-3 px-4 text-start">{t("reports.account_type")}</th>
                        <th className="py-3 px-4 text-end">{t("reports.debit_balance")}</th>
                        <th className="py-3 px-4 text-end">{t("reports.credit_balance")}</th>
                        <th className="py-3 px-4 text-end">{t("reports.net_balance")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {statements.trial_balance.accounts.map((row) => {
                        const rowTypeMeta = getAccountTypeMeta(row.account_type);
                        return (
                          <tr key={row.account_id} className="hover:bg-surface-muted/60 transition-colors">
                            <td className="py-2.5 px-4 font-mono font-bold text-ink text-xs">
                              {row.account_code}
                            </td>
                            <td className="py-2.5 px-4 font-medium text-ink">{cleanAccName(row.account_name)}</td>
                            <td className="py-2.5 px-4">
                              <Badge tone={rowTypeMeta.tone}>{rowTypeMeta.label}</Badge>
                            </td>
                            <td className="py-2.5 px-4 text-end text-xs">
                              {row.debit > 0 ? <SarAmount value={row.debit} decimals={2} isAr={isAr} className="font-semibold text-ink" /> : "—"}
                            </td>
                            <td className="py-2.5 px-4 text-end text-xs">
                              {row.credit > 0 ? <SarAmount value={row.credit} decimals={2} isAr={isAr} className="font-semibold text-ink" /> : "—"}
                            </td>
                            <td className="py-2.5 px-4 text-end text-xs">
                              <SarAmount value={row.balance} decimals={2} isAr={isAr} className="font-semibold text-success" />
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-surface-muted font-bold border-t-2 border-line-strong text-xs">
                        <td colSpan={3} className="py-3 px-4 text-ink">
                          {t("reports.balanced_trial_notice")}
                        </td>
                        <td className="py-3 px-4 text-end">
                          <SarAmount value={statements.trial_balance.total_debit} decimals={2} isAr={isAr} className="font-bold text-ink" />
                        </td>
                        <td className="py-3 px-4 text-end">
                          <SarAmount value={statements.trial_balance.total_credit} decimals={2} isAr={isAr} className="font-bold text-ink" />
                        </td>
                        <td className="py-3 px-4 text-end">
                          <SarAmount value={0} decimals={2} isAr={isAr} className="font-bold text-success" />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Statement of Activities */}
              {statementsSubTab === "activities" && (
                <div className="max-w-2xl">
                  <div className="p-4 rounded-card bg-surface-muted/50 border border-line space-y-3">
                    <div className="flex items-center justify-between py-2 border-b border-line">
                      <span className="font-semibold text-ink-soft text-sm">
                        {t("reports.metric_total_revenues")}
                      </span>
                      <SarAmount value={statements.statement_of_activities.total_revenues} decimals={2} isAr={isAr} className="font-bold text-sm text-success" />
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-line">
                      <span className="font-semibold text-ink-soft text-sm">
                        {t("accounting.Expenses")}
                      </span>
                      <SarAmount value={statements.statement_of_activities.total_expenses} decimals={2} isAr={isAr} className="font-bold text-sm text-danger" />
                    </div>
                    <div className="flex items-center justify-between py-3 px-4 bg-surface rounded-control border border-line shadow-card">
                      <span className="font-bold text-ink text-base">
                        {t("reports.metric_net_surplus")}
                      </span>
                      <SarAmount
                        value={statements.statement_of_activities.net_surplus_deficit}
                        decimals={2}
                        isAr={isAr}
                        className={`font-bold text-base ${statements.statement_of_activities.net_surplus_deficit >= 0 ? "text-success" : "text-danger"}`}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Statement of Financial Position */}
              {statementsSubTab === "position" && (
                <div className="max-w-2xl">
                  <div className="p-4 rounded-card bg-surface-muted/50 border border-line space-y-3">
                    <div className="flex items-center justify-between py-2 border-b border-line">
                      <span className="font-semibold text-ink-soft text-sm">
                        {t("reports.metric_total_assets")}
                      </span>
                      <SarAmount value={statements.statement_of_financial_position.total_assets} decimals={2} isAr={isAr} className="font-bold text-sm text-info" />
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-line">
                      <span className="font-semibold text-ink-soft text-sm">
                        {t("accounting.Liabilities")}
                      </span>
                      <SarAmount value={statements.statement_of_financial_position.total_liabilities} decimals={2} isAr={isAr} className="font-bold text-sm text-ink-soft" />
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-line">
                      <span className="font-semibold text-ink-soft text-sm">
                        {t("reports.metric_net_assets")}
                      </span>
                      <SarAmount value={statements.statement_of_financial_position.net_assets} decimals={2} isAr={isAr} className="font-bold text-sm text-brand" />
                    </div>
                    <div className="flex items-center justify-between py-3 px-4 bg-surface rounded-control border border-line shadow-card">
                      <span className="font-bold text-ink text-base">
                        {tr("إجمالي الالتزامات وصافي الأصول", "Total liabilities & net assets")}
                      </span>
                      <SarAmount
                        value={
                          statements.statement_of_financial_position.total_liabilities +
                          statements.statement_of_financial_position.net_assets
                        }
                        decimals={2}
                        isAr={isAr}
                        className="font-bold text-base text-ink"
                      />
                    </div>
                  </div>
                </div>
              )}
            </SurfaceCard>
          </div>
        )
      )}

      {/* TAB 5: Vouchers & Receipts */}
      {activeTab === "vouchers" && <VouchersTab costCenters={costCenters} />}

      {/* DRAWER: Create Balanced Journal Entry */}
      <Drawer
        open={isEntryModalOpen}
        onClose={() => setIsEntryModalOpen(false)}
        title={t("accounting.new_entry")}
        description={tr("أدخل أطراف القيد بشكل متوازن.", "Enter journal lines ensuring debit equals credit.")}
        className="max-w-2xl"
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={ENTRY_FORM_ID}
              disabled={!isBalanced || submittingEntry}
              className="flex-1"
            >
              {submittingEntry ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setIsEntryModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={ENTRY_FORM_ID} onSubmit={handleCreateJournalEntry} className="space-y-5">
          {entryError && (
            <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
              {entryError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("accounting.entry_date")} required>
              <Input
                type="date"
              lang="en-GB"
              dir="ltr"
              title={tr("يوم/شهر/سنة", "DD/MM/YYYY")}
              placeholder={tr("يوم/شهر/سنة", "DD/MM/YYYY")}
                required
                className="font-mono"
                value={entryForm.entry_date}
                onChange={(e) => setEntryForm({ ...entryForm, entry_date: e.target.value })}
              />
            </Field>
            <Field label={t("accounting.entry_description")} required>
              <Input
                type="text"
                required
                value={entryForm.description}
                onChange={(e) => setEntryForm({ ...entryForm, description: e.target.value })}
              />
            </Field>
          </div>

          {/* Dynamic Lines */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-ink">{t("accounting.tab_journal_entries")}</span>
              <Button variant="secondary" size="sm" onClick={handleAddLine}>
                <Plus className="w-3.5 h-3.5" />
                <span>{t("accounting.add_line")}</span>
              </Button>
            </div>

            <div className="space-y-3">
              {entryForm.lines.map((line, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-card border border-line bg-surface-muted/40 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xs font-bold text-ink-muted font-mono">
                      #{idx + 1}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleRemoveLine(idx)}
                      disabled={entryForm.lines.length <= 2}
                      aria-label={tr("حذف السطر", "Remove line")}
                      className="h-7 w-7 text-ink-muted hover:text-danger"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label={t("accounting.account")} required>
                      <Select
                        required
                        value={line.account_id}
                        onChange={(e) =>
                          handleLineChange(idx, "account_id", parseInt(e.target.value, 10) || 0)
                        }
                      >
                        <option value={0}>{t("accounting.select_account")}</option>
                        {flatAccounts.map((acc) => {
                          const isParent = (acc.children && acc.children.length > 0) || acc.level < 2;
                          return (
                            <option key={acc.id} value={acc.id} disabled={isParent}>
                              {acc.account_code} - {cleanAccName(acc.account_name)}
                              {isParent ? tr(" (رئيسي — غير قابل للترحيل)", " (Header — non-postable)") : ""}
                            </option>
                          );
                        })}
                      </Select>
                    </Field>

                    <Field label={t("accounting.select_cost_center")}>
                      <Select
                        value={line.cost_center_id ?? ""}
                        onChange={(e) =>
                          handleLineChange(
                            idx,
                            "cost_center_id",
                            e.target.value ? parseInt(e.target.value, 10) : null
                          )
                        }
                      >
                        <option value="">{tr("بدون مركز تكلفة", "None")}</option>
                        {costCenters.map((cc) => (
                          <option key={cc.id} value={cc.id}>
                            {cc.center_name}
                          </option>
                        ))}
                      </Select>
                    </Field>

                    <Field label={t("accounting.debit")}>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        className="font-mono text-end tabular-nums"
                        value={line.debit || ""}
                        onChange={(e) =>
                          handleLineChange(idx, "debit", parseFloat(e.target.value) || 0)
                        }
                      />
                    </Field>

                    <Field label={t("accounting.credit")}>
                      <Input
                        type="number"
                        min={0}
                        step="0.01"
                        className="font-mono text-end tabular-nums"
                        value={line.credit || ""}
                        onChange={(e) =>
                          handleLineChange(idx, "credit", parseFloat(e.target.value) || 0)
                        }
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real-time Balancing Meter */}
          <div className="p-4 rounded-card border border-line bg-surface-muted/50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-6 font-mono font-bold">
              <div>
                <span className="text-2xs text-ink-muted block font-sans">
                  {t("accounting.total_debit")}
                </span>
                <span className="text-sm text-ink tabular-nums">{totalDebit.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-2xs text-ink-muted block font-sans">
                  {t("accounting.total_credit")}
                </span>
                <span className="text-sm text-ink tabular-nums">{totalCredit.toFixed(2)}</span>
              </div>
            </div>

            <Badge tone={isBalanced ? "success" : "danger"}>
              {isBalanced ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5" />
              )}
              <span>{isBalanced ? t("accounting.balanced") : t("accounting.unbalanced")}</span>
            </Badge>
          </div>
        </form>
      </Drawer>

      {/* DRAWER: Create New Account in COA */}
      <Drawer
        open={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        title={t("accounting.add_account_title") || tr("إضافة حساب جديد", "Add account")}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={ACCOUNT_CREATE_FORM_ID}
              disabled={submittingAccount}
              className="flex-1"
            >
              {submittingAccount ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setIsAccountModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={ACCOUNT_CREATE_FORM_ID} onSubmit={handleCreateAccount} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("accounting.account_code")} required>
              <Input
                type="text"
                dir="ltr"
                required
                className="font-mono text-start"
                value={accountForm.account_code}
                onChange={(e) => setAccountForm({ ...accountForm, account_code: e.target.value })}
              />
            </Field>
            <Field label={t("accounting.account_type")} required>
              <Select
                value={accountForm.account_type}
                onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value })}
              >
                <option value="asset">{tr("أصول", "Asset")}</option>
                <option value="liability">{tr("خصوم", "Liability")}</option>
                <option value="equity">{tr("صافي أصول", "Net assets")}</option>
                <option value="revenue">{tr("إيرادات وتبرعات", "Revenue")}</option>
                <option value="expense">{tr("مصروفات", "Expense")}</option>
              </Select>
            </Field>
          </div>

          <Field label={t("accounting.account_name")} required>
            <Input
              type="text"
              required
              value={accountForm.account_name}
              onChange={(e) => setAccountForm({ ...accountForm, account_name: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("accounting.restriction")}>
              <Select
                value={accountForm.restriction_type}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, restriction_type: e.target.value })
                }
              >
                <option value="unrestricted">{tr("غير مقيّد", "Unrestricted")}</option>
                <option value="temporarily_restricted">
                  {tr("مقيّد مؤقتاً", "Temporarily restricted")}
                </option>
                <option value="permanently_restricted">
                  {tr("وقف مقيّد", "Permanently restricted")}
                </option>
              </Select>
            </Field>
            <Field label={t("accounting.level")} required>
              <Input
                type="number"
                min={1}
                max={5}
                required
                className="font-mono"
                value={accountForm.level}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, level: parseInt(e.target.value, 10) || 1 })
                }
              />
            </Field>
          </div>

          <Field label={tr("الحساب الأب (اختيار من دليل الحسابات)", "Parent account")}>
            <SearchableSelect
              options={flatAccounts.map((acc) => ({
                value: String(acc.id),
                label: acc.account_name,
                sublabel: acc.account_code,
              }))}
              value={accountForm.parent_id ? String(accountForm.parent_id) : ""}
              onChange={(val) =>
                setAccountForm({
                  ...accountForm,
                  parent_id: val ? parseInt(val, 10) : null,
                })
              }
              placeholder={tr("اختر الحساب الأب (اختياري)...", "Select parent account...")}
              isAr={isAr}
            />
          </Field>
        </form>
      </Drawer>

      {/* DRAWER: Edit Account in COA */}
      <Drawer
        open={editingAccount !== null}
        onClose={() => setEditingAccount(null)}
        title={t("accounting.edit_account_title") || tr("تعديل الحساب", "Edit account")}
        description={editingAccount?.account_code}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={ACCOUNT_EDIT_FORM_ID}
              disabled={submittingEditAccount}
              className="flex-1"
            >
              {submittingEditAccount ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setEditingAccount(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={ACCOUNT_EDIT_FORM_ID} onSubmit={handleUpdateAccount} className="space-y-4">
          <Field label={t("accounting.account_name")} required>
            <Input
              type="text"
              required
              value={editAccountForm.account_name}
              onChange={(e) =>
                setEditAccountForm({ ...editAccountForm, account_name: e.target.value })
              }
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("accounting.account_type")} required>
              <Select
                value={editAccountForm.account_type}
                onChange={(e) =>
                  setEditAccountForm({ ...editAccountForm, account_type: e.target.value })
                }
              >
                <option value="asset">{tr("أصول", "Asset")}</option>
                <option value="liability">{tr("خصوم", "Liability")}</option>
                <option value="equity">{tr("صافي أصول", "Net assets")}</option>
                <option value="revenue">{tr("إيرادات وتبرعات", "Revenue")}</option>
                <option value="expense">{tr("مصروفات", "Expense")}</option>
              </Select>
            </Field>
            <Field label={t("accounting.restriction")}>
              <Select
                value={editAccountForm.restriction_type}
                onChange={(e) =>
                  setEditAccountForm({ ...editAccountForm, restriction_type: e.target.value })
                }
              >
                <option value="unrestricted">{tr("غير مقيّد", "Unrestricted")}</option>
                <option value="temporarily_restricted">
                  {tr("مقيّد مؤقتاً", "Temporarily restricted")}
                </option>
                <option value="permanently_restricted">
                  {tr("وقف مقيّد", "Permanently restricted")}
                </option>
              </Select>
            </Field>
          </div>
        </form>
      </Drawer>

      {/* DRAWER: Reverse Journal Entry (In-app modal — no browser prompt) */}
      <Drawer
        open={reverseModal !== null}
        onClose={() => setReverseModal(null)}
        title={tr("إصدار قيد عكسي", "Reverse Journal Entry")}
        description={
          reverseModal
            ? tr(`سيتم إصدار قيد عكسي متوازن للقيد ${reverseModal.entry_number} وتوثيق السبب في سجل التدقيق.`, `A balanced reversing entry will be issued for ${reverseModal.entry_number}.`)
            : undefined
        }
        className="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setReverseModal(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="danger"
              disabled={reversing || !reverseModal?.reason.trim()}
              onClick={async () => {
                if (!reverseModal || !reverseModal.reason.trim()) return;
                setReversing(true);
                setReverseError(null);
                try {
                  const res = await apiRequest<{ message?: string }>(`/tenant/journal-entries/${reverseModal.id}/reverse`, {
                    method: "POST",
                    body: JSON.stringify({ reason: reverseModal.reason.trim() }),
                  });
                  setReverseModal(null);
                  setFiscalFeedback(res?.message || tr("تم إصدار القيد العكسي وتحديث الأرصدة بنجاح.", "Reversing entry posted and balances updated."));
                  await fetchAccountingData();
                } catch (err: unknown) {
                  setReverseError(err instanceof Error ? err.message : tr("تعذّر عكس القيد", "Reversal failed"));
                } finally {
                  setReversing(false);
                }
              }}
            >
              {reversing ? t("common.loading") : tr("تأكيد عكس القيد", "Confirm Reversal")}
            </Button>
          </div>
        }
      >
        {reverseModal && (
          <div className="space-y-4">
            {reverseError && (
              <div className="p-3 rounded-control bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-800">
                {reverseError}
              </div>
            )}
            <Field label={tr("سبب عكس القيد (إلزامي للتدقيق)", "Reversal reason (required for audit)")} required>
              <Input
                type="text"
                required
                value={reverseModal.reason}
                onChange={(e) => setReverseModal({ ...reverseModal, reason: e.target.value })}
              />
            </Field>
          </div>
        )}
      </Drawer>

      {/* DRAWER: Create New Cost Center */}
      <Drawer
        open={isCostCenterModalOpen}
        onClose={() => setIsCostCenterModalOpen(false)}
        title={tr("إضافة مركز تكلفة", "Add cost center")}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={COST_CENTER_CREATE_FORM_ID}
              disabled={submittingCostCenter}
              className="flex-1"
            >
              {submittingCostCenter ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setIsCostCenterModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form
          id={COST_CENTER_CREATE_FORM_ID}
          onSubmit={handleCreateCostCenter}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("كود المركز", "Center code")} required>
              <Input
                type="text"
                dir="ltr"
                required
                className="font-mono text-start"
                value={costCenterForm.center_code}
                onChange={(e) =>
                  setCostCenterForm({ ...costCenterForm, center_code: e.target.value })
                }
              />
            </Field>
            <Field label={tr("نوع مركز التكلفة", "Cost Center Type")}>
              <SearchableSelect
                options={getReferenceOptions("cost_center_type", undefined, "code")}
                value={costCenterForm.category}
                onChange={(val) =>
                  setCostCenterForm({ ...costCenterForm, category: val || "programs" })
                }
                placeholder={tr("اختر نوع المركز...", "Select type...")}
                isAr={isAr}
                onQuickCreate={(name) => quickCreateReference("cost_center_type", name, undefined, "code")}
              />
            </Field>
          </div>

          <Field label={tr("اسم مركز التكلفة", "Cost center name")} required>
            <Input
              type="text"
              required
              value={costCenterForm.center_name}
              onChange={(e) =>
                setCostCenterForm({ ...costCenterForm, center_name: e.target.value })
              }
            />
          </Field>

          <Field label={`${t("accounting.project_budget")} (${currency})`} required>
            <Input
              type="number"
              min={0}
              required
              className="font-mono"
              value={costCenterForm.allocated_budget}
              onChange={(e) =>
                setCostCenterForm({
                  ...costCenterForm,
                  allocated_budget: parseFloat(e.target.value) || 0,
                })
              }
            />
          </Field>
        </form>
      </Drawer>

      {/* DRAWER: Edit Cost Center */}
      <Drawer
        open={editingCostCenter !== null}
        onClose={() => setEditingCostCenter(null)}
        title={t("accounting.edit_cost_center_title") || tr("تعديل مركز التكلفة", "Edit cost center")}
        description={editingCostCenter?.center_code}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={COST_CENTER_EDIT_FORM_ID}
              disabled={submittingEditCostCenter}
              className="flex-1"
            >
              {submittingEditCostCenter ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setEditingCostCenter(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={COST_CENTER_EDIT_FORM_ID} onSubmit={handleUpdateCostCenter} className="space-y-4">
          <Field label={tr("اسم مركز التكلفة", "Cost center name")} required>
            <Input
              type="text"
              required
              value={editCostCenterForm.center_name}
              onChange={(e) =>
                setEditCostCenterForm({ ...editCostCenterForm, center_name: e.target.value })
              }
            />
          </Field>

          <Field label={tr("التصنيف", "Category")}>
            <Select
              value={editCostCenterForm.category}
              onChange={(e) =>
                setEditCostCenterForm({ ...editCostCenterForm, category: e.target.value })
              }
            >
              <option value="programs">{tr("برامج وأنشطة", "Programs")}</option>
              <option value="admin">{tr("إداري وعمومي", "Admin")}</option>
              <option value="fundraising">{tr("تنمية موارد", "Fundraising")}</option>
              <option value="awqaf">{tr("أوقاف واستثمار", "Awqaf")}</option>
            </Select>
          </Field>

          <Field label={`${t("accounting.project_budget")} (${currency})`} required>
            <Input
              type="number"
              min={0}
              required
              className="font-mono"
              value={editCostCenterForm.allocated_budget}
              onChange={(e) =>
                setEditCostCenterForm({
                  ...editCostCenterForm,
                  allocated_budget: parseFloat(e.target.value) || 0,
                })
              }
            />
          </Field>
        </form>
      </Drawer>
    </div>
  );
}
