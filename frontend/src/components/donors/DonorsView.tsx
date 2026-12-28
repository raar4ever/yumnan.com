"use client";
import { formatArabicDate, toRiyadhIsoDate } from "../../lib/formatDate";
import { SarAmount } from "../../lib/formatMoney";
import { DataTable, type DataTableColumn, type DataTableFilter } from "../ui/DataTable";

import React, { useCallback, useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { PageHeader } from "../ui/PageHeader";
import { SurfaceCard } from "../ui/SurfaceCard";
import { KpiCard } from "../ui/KpiCard";
import { Button } from "../ui/Button";
import { Badge, type BadgeProps } from "../ui/Badge";
import { Tabs } from "../ui/Tabs";
import { Drawer } from "../ui/Drawer";
import { EmptyState } from "../ui/EmptyState";
import { CitySelect } from "../ui/CitySelect";
import { PhoneInput } from "../ui/PhoneInput";
import { Field, Input, Select, Textarea } from "../ui/Field";
import { SearchableSelect } from "../ui/SearchableSelect";
import { useMasterData } from "../../hooks/useMasterData";
import { CampaignsAndDonationsTab } from "./CampaignsAndDonationsTab";
import { OrgLogo, useActiveOrg } from "../ui/OrgLogo";
import {
  Heart,
  Building,
  RefreshCw,
  Plus,
  Search,
  Award,
  Landmark,
  DollarSign,
  Printer,
  QrCode,
  FileText,
  CheckCircle,
  Send,
  Calendar,
  Gift,
  ShoppingBag,
  Receipt,
  Pencil,
  Users,
  TrendingUp,
  AlertTriangle,
} from "lucide-react";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

interface DonorItem {
  id: number;
  name: string;
  donor_type: string;
  donor_tier: string;
  phone: string | null;
  email: string | null;
  total_contributions: number;
}

interface AwqafItem {
  id: number;
  waqf_name: string;
  waqf_deed_number: string;
  annual_rental_value: number;
  waqf_condition_text: string;
  cost_center?: {
    id: number;
    center_name: string;
  };
}

type InstallmentStatus = "pending" | "paid" | "overdue" | "partially_paid";
type PaymentFrequency = "annual" | "semi_annual" | "quarterly" | "monthly";
type LeaseStatus = "active" | "expired" | "terminated" | "pending_payment";
type PaymentMethod = "bank_transfer" | "mada" | "cash" | "cheque";
type CartStatus = "pending" | "completed" | "abandoned" | "recovered";
type DonorsTab = "donors" | "campaigns" | "awqaf" | "leases" | "carts";
type BadgeTone = NonNullable<BadgeProps["tone"]>;

interface WaqfLeaseInstallmentItem {
  id: number;
  waqf_lease_id: number;
  installment_number: number;
  due_date: string;
  amount: number;
  paid_amount: number;
  paid_at: string | null;
  payment_method: string | null;
  receipt_voucher_number: string | null;
  status: InstallmentStatus;
  notes: string | null;
}

interface WaqfLeaseItem {
  id: number;
  awqaf_asset_id: number | null;
  contract_number: string;
  tenant_name: string;
  tenant_id_number: string | null;
  tenant_phone: string;
  unit_name: string;
  annual_rent: number;
  payment_frequency: PaymentFrequency;
  start_date: string;
  end_date: string;
  total_due: number;
  total_collected: number;
  status: LeaseStatus;
  notes: string | null;
  awqaf_asset?: AwqafItem;
  installments: WaqfLeaseInstallmentItem[];
}

interface LeaseMetrics {
  total_leases?: number;
  total_due?: number;
  total_collected?: number;
  overdue_installments?: number;
}

interface LeasesResponseData {
  leases?: WaqfLeaseItem[];
  metrics?: LeaseMetrics | null;
}

interface DonationCartItem {
  id: number;
  cart_token: string;
  donor_name: string;
  donor_phone: string;
  donor_email: string | null;
  program_name: string;
  amount: number;
  is_gift: boolean;
  recipient_name: string | null;
  recipient_phone: string | null;
  occasion: string | null;
  gift_message: string | null;
  gift_card_theme: string;
  status: CartStatus;
  abandoned_at: string | null;
  last_reminded_at: string | null;
  reminder_count: number;
  completed_at: string | null;
  receipt_voucher?: {
    voucher_number: string;
    amount: number;
    voucher_date: string;
  } | null;
}

interface CartMetrics {
  abandoned_count?: number;
  abandoned_amount?: number;
  recovered_amount?: number;
  recovery_rate?: number;
}

interface CartsResponseData {
  carts?: DonationCartItem[];
  metrics?: CartMetrics | null;
}

interface CollectedVoucher {
  voucher_number: string;
  voucher_date: string;
  donor_name: string;
  amount: number;
  notes?: string | null;
}

interface CollectInstallmentResponseData {
  receipt_voucher: CollectedVoucher;
  lease: WaqfLeaseItem;
}

interface StatementVoucher {
  id: number;
  voucher_number: string;
  voucher_date: string;
  amount: number;
  cost_center?: {
    center_name: string;
  } | null;
}

interface DonorStatementResponseData {
  vouchers?: StatementVoucher[];
}

interface DonorDataResponse {
  donors: DonorItem[];
  awqaf: AwqafItem[];
  metrics: {
    total_donors: number;
    total_contributions: number;
    total_awqaf_assets: number;
    total_annual_rental: number;
  };
}

interface LeaseFormState {
  awqaf_asset_id: number;
  tenant_name: string;
  tenant_id_number: string;
  tenant_phone: string;
  unit_name: string;
  annual_rent: number;
  payment_frequency: PaymentFrequency;
  start_date: string;
  end_date: string;
  notes: string;
}

interface CollectFormState {
  amount: number;
  payment_method: PaymentMethod;
  notes: string;
}

interface DonorFormState {
  name: string;
  donor_type: string;
  donor_tier: string;
  phone: string;
  email: string;
  total_contributions: number;
}

interface WaqfFormState {
  waqf_name: string;
  waqf_deed_number: string;
  annual_rental_value: number;
  waqf_condition_text: string;
}

const LEASE_CREATE_FORM_ID = "donors-create-lease-form";
const COLLECT_FORM_ID = "donors-collect-installment-form";
const DONOR_CREATE_FORM_ID = "donors-create-donor-form";
const DONOR_EDIT_FORM_ID = "donors-edit-donor-form";
const WAQF_CREATE_FORM_ID = "donors-create-waqf-form";
const WAQF_EDIT_FORM_ID = "donors-edit-waqf-form";

function createInitialLeaseForm(assetId = 1): LeaseFormState {
  const today = new Date();
  const nextYear = new Date(today);
  nextYear.setFullYear(today.getFullYear() + 1);
  return {
    awqaf_asset_id: assetId,
    tenant_name: "",
    tenant_id_number: "",
    tenant_phone: "",
    unit_name: "",
    annual_rent: 0,
    payment_frequency: "quarterly",
    start_date: toRiyadhIsoDate(today),
    end_date: toRiyadhIsoDate(nextYear),
    notes: "",
  };
}

const INITIAL_DONOR_FORM: DonorFormState = {
  name: "",
  donor_type: "individual",
  donor_tier: "regular",
  phone: "",
  email: "",
  total_contributions: 0,
};

const INITIAL_WAQF_FORM: WaqfFormState = {
  waqf_name: "",
  waqf_deed_number: "",
  annual_rental_value: 0,
  waqf_condition_text: "",
};

export function DonorsView({ initialTab = "donors" }: { initialTab?: DonorsTab } = {}) {
  const activeOrg = useActiveOrg();
  const { t, locale } = useLanguage();
  const { data: master, reload: reloadMaster, getReferenceOptions, quickCreateReference } = useMasterData();
  const isAr = locale === "ar";
  const tr = (ar: string, en: string) => (isAr ? ar : en);
  const currency = t("common.sar") || tr("ر.س", "SAR");

  const [activeTab, setActiveTab] = useState<DonorsTab>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [data, setData] = useState<DonorDataResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Waqf Leases State
  const [leases, setLeases] = useState<WaqfLeaseItem[]>([]);
  const [leaseMetrics, setLeaseMetrics] = useState<LeaseMetrics | null>(null);
  const [loadingLeases, setLoadingLeases] = useState(false);
  const [isLeaseModalOpen, setIsLeaseModalOpen] = useState(false);
  const [submittingLease, setSubmittingLease] = useState(false);
  const [leaseForm, setLeaseForm] = useState<LeaseFormState>(() => createInitialLeaseForm(1));

  // Installments Management & Collection
  const [selectedLeaseForInstallments, setSelectedLeaseForInstallments] =
    useState<WaqfLeaseItem | null>(null);
  const [showInstallmentsModal, setShowInstallmentsModal] = useState(false);
  const [selectedInstallmentForCollect, setSelectedInstallmentForCollect] =
    useState<WaqfLeaseInstallmentItem | null>(null);
  const [showCollectModal, setShowCollectModal] = useState(false);
  const [submittingCollect, setSubmittingCollect] = useState(false);
  const [collectForm, setCollectForm] = useState<CollectFormState>({
    amount: 0,
    payment_method: "bank_transfer",
    notes: "",
  });
  const [collectedVoucher, setCollectedVoucher] = useState<CollectedVoucher | null>(null);

  // Abandoned Carts State
  const [carts, setCarts] = useState<DonationCartItem[]>([]);
  const [cartMetrics, setCartMetrics] = useState<CartMetrics | null>(null);
  const [loadingCarts, setLoadingCarts] = useState(false);
  const [remindingCartId, setRemindingCartId] = useState<number | null>(null);
  const [reminderToast, setReminderToast] = useState<string | null>(null);

  // Donor Statement Drawer State
  const [statementDonor, setStatementDonor] = useState<DonorItem | null>(null);
  const [statementVouchers, setStatementVouchers] = useState<StatementVoucher[]>([]);
  const [loadingStatement, setLoadingStatement] = useState(false);
  const [showStatementModal, setShowStatementModal] = useState(false);

  // Waqf Conditions Drawer State
  const [selectedWaqfForConditions, setSelectedWaqfForConditions] = useState<AwqafItem | null>(
    null
  );
  const [showWaqfDetailsModal, setShowWaqfDetailsModal] = useState(false);

  // New Donor Drawer State
  const [isDonorModalOpen, setIsDonorModalOpen] = useState(false);
  const [submittingDonor, setSubmittingDonor] = useState(false);
  const [donorForm, setDonorForm] = useState<DonorFormState>(INITIAL_DONOR_FORM);
  const [thankYouFeedback, setThankYouFeedback] = useState<string | null>(null);

  const handleSendThankYou = async (donorId: number) => {
    setThankYouFeedback(null);
    try {
      const res = await apiRequest<{ message?: string; thank_you_text?: string }>(
        `/tenant/donors/${donorId}/thank-you`,
        {
          method: "POST",
          body: JSON.stringify({ send_email: true }),
        }
      );
      setThankYouFeedback(res?.message || tr("تم إرسال رسالة الشكر وتوثيقها بنجاح.", "Thank-you sent."));
      await fetchData();
    } catch (err: unknown) {
      setThankYouFeedback(err instanceof Error ? err.message : tr("تعذّر إرسال رسالة الشكر.", "Failed."));
    }
  };

  // New Waqf Drawer State
  const [isWaqfModalOpen, setIsWaqfModalOpen] = useState(false);
  const [submittingWaqf, setSubmittingWaqf] = useState(false);
  const [waqfForm, setWaqfForm] = useState<WaqfFormState>(INITIAL_WAQF_FORM);

  // Edit Donor Drawer State
  const [editingDonor, setEditingDonor] = useState<DonorItem | null>(null);
  const [submittingEditDonor, setSubmittingEditDonor] = useState(false);
  const [editDonorForm, setEditDonorForm] = useState<DonorFormState>({
    name: "",
    donor_type: "individual",
    donor_tier: "regular",
    phone: "",
    email: "",
    total_contributions: 0,
  });

  // Edit Waqf Drawer State
  const [editingWaqf, setEditingWaqf] = useState<AwqafItem | null>(null);
  const [submittingEditWaqf, setSubmittingEditWaqf] = useState(false);
  const [editWaqfForm, setEditWaqfForm] = useState<WaqfFormState>({
    waqf_name: "",
    waqf_deed_number: "",
    annual_rental_value: 0,
    waqf_condition_text: "",
  });

  const getDonorTypeMeta = (type: string): { label: string; tone: BadgeTone } => {
    const normalized = (type || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      individual: { label: tr("فرد", "Individual"), tone: "neutral" },
      company: { label: tr("شركة", "Company"), tone: "info" },
      grantor_foundation: { label: tr("مؤسسة مانحة", "Grantor foundation"), tone: "brand" },
      government: { label: tr("جهة حكومية", "Government"), tone: "success" },
    };
    return map[normalized] ?? { label: tr("داعم", "Donor"), tone: "neutral" };
  };

  const getDonorTierMeta = (tier: string): { label: string; tone: BadgeTone } => {
    const normalized = (tier || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      platinum: { label: tr("بلاتيني", "Platinum"), tone: "brand" },
      gold: { label: tr("ذهبي", "Gold"), tone: "warning" },
      regular: { label: tr("دوري", "Regular"), tone: "info" },
      one_time: { label: tr("لمرة واحدة", "One-time"), tone: "neutral" },
    };
    return map[normalized] ?? { label: tr("دوري", "Regular"), tone: "neutral" };
  };

  const getPaymentFrequencyLabel = (freq: PaymentFrequency | string): string => {
    const normalized = (freq || "").toLowerCase();
    const map: Record<string, string> = {
      annual: tr("سنوي", "Annual"),
      semi_annual: tr("نصف سنوي", "Semi-annual"),
      quarterly: tr("ربع سنوي", "Quarterly"),
      monthly: tr("شهري", "Monthly"),
    };
    return map[normalized] ?? tr("دوري", "Periodic");
  };

  const getLeaseStatusMeta = (status: LeaseStatus | string): { label: string; tone: BadgeTone } => {
    const normalized = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      active: { label: tr("نشط", "Active"), tone: "success" },
      expired: { label: tr("منتهي", "Expired"), tone: "neutral" },
      terminated: { label: tr("ملغى", "Terminated"), tone: "danger" },
      pending_payment: { label: tr("بانتظار السداد", "Pending payment"), tone: "warning" },
    };
    return map[normalized] ?? { label: tr("نشط", "Active"), tone: "neutral" };
  };

  const getInstallmentStatusMeta = (
    status: InstallmentStatus | string
  ): { label: string; tone: BadgeTone } => {
    const normalized = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      paid: { label: tr("مدفوع", "Paid"), tone: "success" },
      overdue: { label: tr("متأخر", "Overdue"), tone: "danger" },
      partially_paid: { label: tr("مدفوع جزئياً", "Partially paid"), tone: "info" },
      pending: { label: tr("مستحق", "Pending"), tone: "warning" },
    };
    return map[normalized] ?? { label: tr("مستحق", "Pending"), tone: "warning" };
  };

  const getCartStatusMeta = (status: CartStatus | string): { label: string; tone: BadgeTone } => {
    const normalized = (status || "").toLowerCase();
    const map: Record<string, { label: string; tone: BadgeTone }> = {
      recovered: { label: tr("مستردة", "Recovered"), tone: "success" },
      completed: { label: tr("مكتملة", "Completed"), tone: "info" },
      abandoned: { label: tr("متروكة", "Abandoned"), tone: "warning" },
      pending: { label: tr("معلّقة", "Pending"), tone: "neutral" },
    };
    return map[normalized] ?? { label: tr("معلّقة", "Pending"), tone: "neutral" };
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<ApiResponse<DonorDataResponse>>("/tenant/donors");
      if (res.success && res.data) {
        setData(res.data);
        if (res.data.awqaf?.length > 0) {
          const firstWaqfId = res.data.awqaf[0].id;
          setLeaseForm((prev) =>
            prev.awqaf_asset_id ? prev : { ...prev, awqaf_asset_id: firstWaqfId }
          );
        }
      }
    } catch (err: unknown) {
      console.error("Failed to load donors data", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLeases = useCallback(async () => {
    setLoadingLeases(true);
    try {
      const res = await apiRequest<ApiResponse<LeasesResponseData>>("/tenant/awqaf/leases");
      if (res.success && res.data) {
        setLeases(res.data.leases || []);
        setLeaseMetrics(res.data.metrics || null);
      }
    } catch (err: unknown) {
      console.error("Failed to load Waqf leases", err);
    } finally {
      setLoadingLeases(false);
    }
  }, []);

  const fetchCarts = useCallback(async () => {
    setLoadingCarts(true);
    try {
      const res = await apiRequest<ApiResponse<CartsResponseData>>(
        "/tenant/donors/abandoned-carts"
      );
      if (res.success && res.data) {
        setCarts(res.data.carts || []);
        setCartMetrics(res.data.metrics || null);
      }
    } catch (err: unknown) {
      console.error("Failed to load abandoned carts", err);
    } finally {
      setLoadingCarts(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const [donorsRes, leasesRes, cartsRes] = await Promise.all([
          apiRequest<ApiResponse<DonorDataResponse>>("/tenant/donors"),
          apiRequest<ApiResponse<LeasesResponseData>>("/tenant/awqaf/leases"),
          apiRequest<ApiResponse<CartsResponseData>>("/tenant/donors/abandoned-carts"),
        ]);
        if (!active) return;
        if (donorsRes.success && donorsRes.data) {
          setData(donorsRes.data);
          if (donorsRes.data.awqaf?.length > 0) {
            const firstWaqfId = donorsRes.data.awqaf[0].id;
            setLeaseForm((prev) =>
              prev.awqaf_asset_id ? prev : { ...prev, awqaf_asset_id: firstWaqfId }
            );
          }
        }
        if (leasesRes.success && leasesRes.data) {
          setLeases(leasesRes.data.leases || []);
          setLeaseMetrics(leasesRes.data.metrics || null);
        }
        if (cartsRes.success && cartsRes.data) {
          setCarts(cartsRes.data.carts || []);
          setCartMetrics(cartsRes.data.metrics || null);
        }
      } catch (err: unknown) {
        console.error("Failed to load donors module data", err);
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadInitial();
    return () => {
      active = false;
    };
  }, []);

  const handleRefreshAll = () => {
    void fetchData();
    void fetchLeases();
    void fetchCarts();
  };

  const handleOpenEditDonor = (donor: DonorItem) => {
    setEditingDonor(donor);
    setEditDonorForm({
      name: donor.name,
      donor_type: donor.donor_type || "individual",
      donor_tier: donor.donor_tier || "regular",
      phone: donor.phone || "",
      email: donor.email || "",
      total_contributions: Number(donor.total_contributions) || 0,
    });
  };

  const handleUpdateDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDonor) return;
    setSubmittingEditDonor(true);
    try {
      const res = await apiRequest<ApiResponse<DonorItem>>(`/tenant/donors/${editingDonor.id}`, {
        method: "PUT",
        body: JSON.stringify(editDonorForm),
      });
      if (res.success) {
        setEditingDonor(null);
        await fetchData();
      }
    } catch (err: unknown) {
      console.error("Failed to update donor", err);
    } finally {
      setSubmittingEditDonor(false);
    }
  };

  const handleOpenEditWaqf = (waqf: AwqafItem) => {
    setEditingWaqf(waqf);
    setEditWaqfForm({
      waqf_name: waqf.waqf_name,
      waqf_deed_number: waqf.waqf_deed_number,
      annual_rental_value: Number(waqf.annual_rental_value) || 0,
      waqf_condition_text: waqf.waqf_condition_text || "",
    });
  };

  const handleUpdateWaqf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWaqf) return;
    setSubmittingEditWaqf(true);
    try {
      const res = await apiRequest<ApiResponse<AwqafItem>>(`/tenant/awqaf/${editingWaqf.id}`, {
        method: "PUT",
        body: JSON.stringify(editWaqfForm),
      });
      if (res.success) {
        setEditingWaqf(null);
        await fetchData();
      }
    } catch (err: unknown) {
      console.error("Failed to update waqf asset", err);
    } finally {
      setSubmittingEditWaqf(false);
    }
  };

  const handleOpenStatement = async (donor: DonorItem) => {
    setStatementDonor(donor);
    setShowStatementModal(true);
    setLoadingStatement(true);
    try {
      const res = await apiRequest<ApiResponse<DonorStatementResponseData>>(
        `/tenant/donors/${donor.id}/statement`
      );
      if (res.success && res.data) {
        setStatementVouchers(res.data.vouchers || []);
      }
    } catch (err: unknown) {
      console.error("Failed to load donor statement", err);
    } finally {
      setLoadingStatement(false);
    }
  };

  const handleCreateDonor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingDonor(true);
    try {
      const res = await apiRequest<ApiResponse<DonorItem>>("/tenant/donors", {
        method: "POST",
        body: JSON.stringify(donorForm),
      });
      if (res.success) {
        setIsDonorModalOpen(false);
        setDonorForm(INITIAL_DONOR_FORM);
        await fetchData();
      }
    } catch (err: unknown) {
      console.error("Failed to register donor", err);
    } finally {
      setSubmittingDonor(false);
    }
  };

  const handleCreateWaqf = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingWaqf(true);
    try {
      const res = await apiRequest<ApiResponse<AwqafItem>>("/tenant/awqaf", {
        method: "POST",
        body: JSON.stringify(waqfForm),
      });
      if (res.success) {
        setIsWaqfModalOpen(false);
        setWaqfForm(INITIAL_WAQF_FORM);
        await fetchData();
      }
    } catch (err: unknown) {
      console.error("Failed to register waqf", err);
    } finally {
      setSubmittingWaqf(false);
    }
  };

  const handleCreateLease = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingLease(true);
    try {
      const res = await apiRequest<ApiResponse<WaqfLeaseItem>>("/tenant/awqaf/leases", {
        method: "POST",
        body: JSON.stringify(leaseForm),
      });
      if (res.success) {
        setIsLeaseModalOpen(false);
        setLeaseForm(createInitialLeaseForm(data?.awqaf[0]?.id || 1));
        await fetchLeases();
      }
    } catch (err: unknown) {
      console.error("Failed to register lease", err);
    } finally {
      setSubmittingLease(false);
    }
  };

  const handleOpenCollectModal = (inst: WaqfLeaseInstallmentItem) => {
    setSelectedInstallmentForCollect(inst);
    setCollectForm({
      amount: Math.max(0, inst.amount - inst.paid_amount),
      payment_method: "bank_transfer",
      notes: "",
    });
    setShowCollectModal(true);
  };

  const handleProcessCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInstallmentForCollect) return;
    setSubmittingCollect(true);
    try {
      const res = await apiRequest<ApiResponse<CollectInstallmentResponseData>>(
        `/tenant/awqaf/leases/installments/${selectedInstallmentForCollect.id}/collect`,
        {
          method: "POST",
          body: JSON.stringify(collectForm),
        }
      );
      if (res.success && res.data) {
        setCollectedVoucher(res.data.receipt_voucher);
        setShowCollectModal(false);
        await fetchLeases();
        if (selectedLeaseForInstallments) {
          setSelectedLeaseForInstallments(res.data.lease);
        }
      }
    } catch (err: unknown) {
      console.error("Failed to collect installment", err);
    } finally {
      setSubmittingCollect(false);
    }
  };

  const handleSendReminder = async (cartId: number) => {
    setRemindingCartId(cartId);
    try {
      const res = await apiRequest<ApiResponse<unknown>>(
        `/tenant/donors/abandoned-carts/${cartId}/remind`,
        {
          method: "POST",
        }
      );
      if (res.success) {
        setReminderToast(t("donors.reminder_sent_success"));
        setTimeout(() => setReminderToast(null), 4000);
        await fetchCarts();
      }
    } catch (err: unknown) {
      console.error("Failed to send reminder", err);
    } finally {
      setRemindingCartId(null);
    }
  };

  const isRefreshing = loading || loadingLeases || loadingCarts;
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const donorsList = data?.donors ?? [];
  const awqafList = data?.awqaf ?? [];
  const filteredDonors = normalizedQuery
    ? donorsList.filter((d) => d.name.toLowerCase().includes(normalizedQuery))
    : donorsList;
  const abandonedCartsCount = carts.filter((c) => c.status === "abandoned").length;

  return (
    <div className="space-y-6">
      {/* Toast Alert */}
      {reminderToast && (
        <div
          role="status"
          className="fixed top-4 end-4 z-50 flex items-center gap-2 bg-success text-white px-4 py-3 rounded-card shadow-pop border border-success"
        >
          <CheckCircle className="w-4 h-4 shrink-0" />
          <span className="text-xs font-semibold">{reminderToast}</span>
        </div>
      )}

      {/* Header & Main Actions */}
      <PageHeader
        title={activeTab === "awqaf" || activeTab === "leases" ? tr("الأوقاف", "Awqaf") : t("donors.title")}
        subtitle={
          activeTab === "awqaf" || activeTab === "leases"
            ? tr("الأصول الوقفية وعقود الإيجار والتحصيل", "Waqf assets, lease contracts, and collections")
            : t("donors.subtitle")
        }
        icon={activeTab === "awqaf" || activeTab === "leases" ? <Landmark className="w-5 h-5" /> : <Heart className="w-5 h-5" />}
        actions={
          <>
            {activeTab === "donors" && (
              <Button onClick={() => setIsDonorModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("donors.add_donor")}</span>
              </Button>
            )}
            {activeTab === "awqaf" && (
              <Button onClick={() => setIsWaqfModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("donors.add_waqf")}</span>
              </Button>
            )}
            {activeTab === "leases" && (
              <Button onClick={() => setIsLeaseModalOpen(true)}>
                <Plus className="w-4 h-4" />
                <span>{t("donors.add_lease")}</span>
              </Button>
            )}
            <Button
              variant="secondary"
              size="icon"
              onClick={handleRefreshAll}
              disabled={isRefreshing}
              aria-label={t("common.refresh")}
              title={t("common.refresh")}
              className="h-10 w-10"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`} />
            </Button>
          </>
        }
      />

      {/* Metrics Row - Dynamically reflects selected area */}
      {activeTab === "leases" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label={t("donors.metric_total_leases")}
            value={leaseMetrics?.total_leases ?? leases.length}
            icon={<FileText className="w-5 h-5" />}
            tone="navy"
          />
          <KpiCard
            label={t("donors.metric_total_due")}
            value={Number(leaseMetrics?.total_due || 0).toLocaleString()}
            unit={currency}
            icon={<Calendar className="w-5 h-5" />}
            tone="sky"
          />
          <KpiCard
            label={t("donors.metric_total_collected")}
            value={Number(leaseMetrics?.total_collected || 0).toLocaleString()}
            unit={currency}
            icon={<DollarSign className="w-5 h-5" />}
            tone="emerald"
          />
          <KpiCard
            label={t("donors.metric_overdue_installments")}
            value={leaseMetrics?.overdue_installments || 0}
            icon={<AlertTriangle className="w-5 h-5" />}
            tone="rose"
          />
        </div>
      ) : activeTab === "carts" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label={t("donors.metric_abandoned_carts")}
            value={cartMetrics?.abandoned_count || 0}
            icon={<ShoppingBag className="w-5 h-5" />}
            tone="amber"
          />
          <KpiCard
            label={t("donors.metric_abandoned_amount")}
            value={Number(cartMetrics?.abandoned_amount || 0).toLocaleString()}
            unit={currency}
            icon={<DollarSign className="w-5 h-5" />}
            tone="amber"
          />
          <KpiCard
            label={t("donors.metric_recovered_amount")}
            value={Number(cartMetrics?.recovered_amount || 0).toLocaleString()}
            unit={currency}
            icon={<CheckCircle className="w-5 h-5" />}
            tone="emerald"
          />
          <KpiCard
            label={t("donors.metric_recovery_rate")}
            value={`${cartMetrics?.recovery_rate || 0}%`}
            icon={<TrendingUp className="w-5 h-5" />}
            tone="navy"
          />
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard
            label={t("donors.metric_total_donors")}
            value={data?.metrics.total_donors || 0}
            loading={loading}
            icon={<Users className="w-5 h-5" />}
            tone="navy"
          />
          <KpiCard
            label={t("donors.metric_total_contributions")}
            value={Number(data?.metrics.total_contributions || 0).toLocaleString("en-US")}
            unit={currency}
            loading={loading}
            icon={<Heart className="w-5 h-5" />}
            tone="emerald"
          />
          <KpiCard
            label={t("donors.metric_awqaf_count")}
            value={data?.metrics.total_awqaf_assets || 0}
            loading={loading}
            icon={<Building className="w-5 h-5" />}
            tone="sky"
          />
          <KpiCard
            label={t("donors.metric_annual_rental")}
            value={Number(data?.metrics.total_annual_rental || 0).toLocaleString("en-US")}
            unit={currency}
            loading={loading}
            icon={<Landmark className="w-5 h-5" />}
            tone="amber"
          />
        </div>
      )}

      {/* 4 Tabs Navigation */}
      <Tabs<DonorsTab>
        value={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: "donors",
            label: t("donors.tab_donors"),
            icon: Heart,
            count: loading ? undefined : donorsList.length,
          },
          {
            id: "campaigns",
            label: tr("الحملات والتبرعات", "Campaigns & Donations"),
            icon: TrendingUp,
            count: loading ? undefined : ((data as any)?.campaigns || []).length,
          },
          {
            id: "awqaf",
            label: t("donors.tab_awqaf"),
            icon: Building,
            count: loading ? undefined : awqafList.length,
          },
          {
            id: "leases",
            label: t("donors.tab_leases"),
            icon: FileText,
            count: loading ? undefined : leases.length,
          },
          {
            id: "carts",
            label: t("donors.tab_abandoned_carts"),
            icon: ShoppingBag,
            count: loading ? undefined : abandonedCartsCount,
          },
        ]}
      />

      {/* TAB: Campaigns & Linked Donations */}
      {activeTab === "campaigns" && (
        <CampaignsAndDonationsTab
          isAr={isAr}
          currency={currency}
          donors={donorsList}
          campaigns={(data as any)?.campaigns || []}
          costCenters={(data as any)?.cost_centers || []}
          bankAccounts={(data as any)?.bank_accounts || []}
          vouchers={(data as any)?.vouchers || []}
          onRefresh={fetchData}
        />
      )}

      {/* TAB 1: Donors List (Single unified search inside DataTable, skeleton loading) */}
      {activeTab === "donors" && (
        <div className="space-y-4">
          <DataTable<DonorItem>
            data={donorsList}
            loading={loading}
            getRowId={(d) => d.id}
            isAr={isAr}
            searchable
            searchPlaceholder={tr("بحث باسم المتبرع أو الرقم أو الجوال أو المدينة...", "Search donor name, #, phone, city...")}
            emptyState={
              <EmptyState
                icon={Heart}
                title={tr("لا يوجد داعمون مسجلون", "No donors yet")}
                description={tr("أضف أول داعم لبدء سجل المساهمات.", "Add your first donor to start tracking contributions.")}
                action={
                  <Button onClick={() => setIsDonorModalOpen(true)}>
                    <Plus className="w-4 h-4" />
                    <span>{t("donors.add_donor")}</span>
                  </Button>
                }
              />
            }
            searchFilter={(d, q) =>
              d.name.toLowerCase().includes(q) ||
              ((d as any).donor_number || "").toLowerCase().includes(q) ||
              (d.phone || "").includes(q) ||
              ((d as any).city || "").toLowerCase().includes(q)
            }
            filters={
              [
                {
                  key: "donor_tier",
                  label: tr("كل الفئات", "All tiers"),
                  options: [
                    { value: "platinum", label: tr("بلاتيني", "Platinum") },
                    { value: "gold", label: tr("ذهبي", "Gold") },
                    { value: "silver", label: tr("فضي", "Silver") },
                    { value: "regular", label: tr("عادي", "Regular") },
                  ],
                  predicate: (d, val) => d.donor_tier === val,
                },
              ] as DataTableFilter<DonorItem>[]
            }
            defaultSort={{ key: "total_contributions", dir: "desc" }}
            pageSize={15}
            onRowClick={(d) => handleOpenStatement(d)}
            columns={
              [
                {
                  key: "name",
                  header: t("donors.donor_name"),
                  sticky: "start",
                  sortable: true,
                  sortValue: (d) => d.name,
                  mobileRole: "title",
                  render: (d) => (
                    <div className="max-w-[210px]">
                      <span className="font-semibold text-ink block truncate" title={d.name}>{d.name}</span>
                      <span className="font-mono text-[10px] text-brand">
                        {(d as any).donor_number || `DNR-${d.id}`}
                        {(d as any).city ? ` · ${(d as any).city}` : ""}
                      </span>
                    </div>
                  ),
                },
                {
                  key: "donor_type",
                  header: t("donors.donor_type"),
                  nowrap: true,
                  sortable: true,
                  sortValue: (d) => d.donor_type,
                  mobileRole: "subtitle",
                  render: (d) => {
                    const typeMeta = getDonorTypeMeta(d.donor_type);
                    return <Badge tone={typeMeta.tone}>{typeMeta.label}</Badge>;
                  },
                },
                {
                  key: "donor_tier",
                  header: t("donors.donor_tier"),
                  align: "center",
                  nowrap: true,
                  sortable: true,
                  sortValue: (d) => d.donor_tier,
                  mobileRole: "badge",
                  render: (d) => {
                    const tierMeta = getDonorTierMeta(d.donor_tier);
                    return (
                      <Badge tone={tierMeta.tone}>
                        <Award className="w-3 h-3" />
                        <span>{tierMeta.label}</span>
                      </Badge>
                    );
                  },
                },
                {
                  key: "phone",
                  header: t("donors.phone"),
                  nowrap: true,
                  mobileRole: "field",
                  render: (d) => <bdi dir="ltr" className="font-mono text-ink-muted">{d.phone || "—"}</bdi>,
                },
                {
                  key: "total_contributions",
                  header: t("donors.contributions"),
                  align: "end",
                  nowrap: true,
                  sortable: true,
                  sortValue: (d) => Number(d.total_contributions ?? 0),
                  mobileRole: "field",
                  render: (d) => <SarAmount value={d.total_contributions} isAr={isAr} className="font-semibold text-success" />,
                },
              ] as DataTableColumn<DonorItem>[]
            }
            renderRowActions={(d) => ({
              primary: {
                id: "statement",
                label: tr("كشف الحساب", "Statement"),
                icon: <FileText className="w-3.5 h-3.5" />,
                onClick: () => handleOpenStatement(d),
              },
              secondary: [
                {
                  id: "edit",
                  label: t("common.edit"),
                  icon: <Pencil className="w-3.5 h-3.5 text-brand" />,
                  onClick: () => handleOpenEditDonor(d),
                },
                {
                  id: "thank",
                  label: tr("إرسال رسالة شكر", "Send Thank You"),
                  icon: <Send className="w-3.5 h-3.5 text-success" />,
                  onClick: () => void handleSendThankYou(d.id),
                },
              ],
            })}
          />
        </div>
      )}

      {/* TAB 2: Awqaf Assets */}
      {activeTab === "awqaf" && (
        <div className="space-y-4">
          {loading ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : awqafList.length === 0 ? (
            <EmptyState
              icon={Building}
              title={tr("لا توجد أصول وقفية مسجلة", "No waqf assets yet")}
              description={tr(
                "أضف أول أصل وقفي لتوثيق الصك وشروط الواقف.",
                "Add your first waqf asset to track deeds and conditions."
              )}
              action={
                <Button onClick={() => setIsWaqfModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("donors.add_waqf")}</span>
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {awqafList.map((w) => (
                <SurfaceCard key={w.id} className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Badge tone="neutral" className="font-mono">
                        {w.waqf_deed_number}
                      </Badge>
                      <h3 className="text-base font-bold text-ink mt-2">{w.waqf_name}</h3>
                    </div>
                    <div className="text-end shrink-0">
                      <span className="text-2xs text-ink-muted block font-medium">
                        {t("donors.annual_rental")}
                      </span>
                      <span className="font-mono font-bold text-brand text-sm tabular-nums">
                        {Number(w.annual_rental_value).toLocaleString()} {currency}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-ink-soft bg-surface-muted p-3 rounded-control border border-line space-y-1">
                    <span className="font-semibold text-ink block text-2xs">
                      {t("donors.waqf_conditions")}
                    </span>
                    <p className="text-xs leading-relaxed text-ink-soft line-clamp-2">
                      {w.waqf_condition_text}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleOpenEditWaqf(w)}
                      className="flex-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>{t("common.edit")}</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setSelectedWaqfForConditions(w);
                        setShowWaqfDetailsModal(true);
                      }}
                      className="flex-1"
                    >
                      <Landmark className="w-3.5 h-3.5 text-brand" />
                      <span>{t("donors.view_waqf_conditions")}</span>
                    </Button>
                  </div>
                </SurfaceCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Waqf Tenant Lease Contracts & Rental Collection */}
      {activeTab === "leases" && (
        <div className="space-y-4">
          {loadingLeases ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : leases.length === 0 ? (
            <EmptyState
              icon={FileText}
              title={tr("لا توجد عقود إيجار وقفية", "No waqf lease contracts yet")}
              description={tr(
                "أنشئ عقد إيجار لجدولة الأقساط وتحصيل الإيرادات الوقفية.",
                "Create a lease contract to schedule installments and collect rent."
              )}
              action={
                <Button onClick={() => setIsLeaseModalOpen(true)}>
                  <Plus className="w-4 h-4" />
                  <span>{t("donors.add_lease")}</span>
                </Button>
              }
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                      <th className="py-3 px-4 text-start">{t("donors.contract_number")}</th>
                      <th className="py-3 px-4 text-start">{t("donors.tenant_name")}</th>
                      <th className="py-3 px-4 text-start">{t("donors.unit_name")}</th>
                      <th className="py-3 px-4 text-start">{t("donors.payment_frequency")}</th>
                      <th className="py-3 px-4 text-end">{t("donors.annual_rent")}</th>
                      <th className="py-3 px-4 text-center">
                        {t("donors.total_collected")} / {t("donors.total_due")}
                      </th>
                      <th className="py-3 px-4 text-center">{t("common.status")}</th>
                      <th className="py-3 px-4 text-center">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {leases.map((lease) => {
                      const percent =
                        lease.total_due > 0
                          ? Math.round((lease.total_collected / lease.total_due) * 100)
                          : 0;
                      const statusMeta = getLeaseStatusMeta(lease.status);
                      return (
                        <tr key={lease.id} className="hover:bg-surface-muted/60 transition-colors">
                          <td className="py-3 px-4 font-mono text-xs font-bold text-ink">
                            <span className="block">{lease.contract_number}</span>
                            {(lease as any).ejar_contract_ref && (
                              <span className="block text-[10px] text-brand font-semibold mt-0.5">
                                {tr("مرجع إيجار:", "Ejar:")} {(lease as any).ejar_contract_ref}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-ink">{lease.tenant_name}</div>
                            <div className="font-mono text-2xs text-ink-muted" dir="ltr">
                              {lease.tenant_phone}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-medium text-ink">{lease.unit_name}</span>
                            <span className="block text-2xs text-ink-muted">
                              {lease.awqaf_asset?.waqf_name || tr("وقف عام", "General waqf")}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <Badge tone="neutral">
                              {getPaymentFrequencyLabel(lease.payment_frequency)}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-end font-mono font-bold text-ink tabular-nums">
                            {Number(lease.annual_rent).toLocaleString()} {currency}
                          </td>
                          <td className="py-3 px-4">
                            <div className="w-36 mx-auto space-y-1">
                              <div className="flex justify-between text-2xs font-mono tabular-nums">
                                <span className="text-success font-bold">
                                  {Number(lease.total_collected).toLocaleString()}
                                </span>
                                <span className="text-ink-muted">
                                  / {Number(lease.total_due).toLocaleString()}
                                </span>
                              </div>
                              <div className="h-1.5 w-full bg-surface-muted rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-success rounded-full"
                                  style={{ width: `${Math.min(100, percent)}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => {
                                setSelectedLeaseForInstallments(lease);
                                setShowInstallmentsModal(true);
                              }}
                            >
                              <Calendar className="w-3.5 h-3.5 text-brand" />
                              <span>{t("donors.view_installments")}</span>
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

      {/* TAB 4: Abandoned Carts & Recovery */}
      {activeTab === "carts" && (
        <div className="space-y-4">
          {loadingCarts ? (
            <SurfaceCard className="py-14 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-brand" />
              <p className="text-xs text-ink-muted font-medium">{t("common.loading")}</p>
            </SurfaceCard>
          ) : carts.length === 0 ? (
            <EmptyState
              icon={ShoppingBag}
              title={tr("لا توجد سلات متروكة", "No abandoned carts")}
              description={tr(
                "ستظهر هنا عمليات التبرع غير المكتملة لإرسال تذكيرات المتابعة.",
                "Incomplete donations will appear here for follow-up reminders."
              )}
            />
          ) : (
            <SurfaceCard className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start text-sm border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-ink-muted text-xs font-semibold">
                      <th className="py-3 px-4 text-start">{t("donors.cart_donor")}</th>
                      <th className="py-3 px-4 text-start">{t("donors.cart_program")}</th>
                      <th className="py-3 px-4 text-end">{t("donors.cart_amount")}</th>
                      <th className="py-3 px-4 text-start">{t("donors.cart_is_gift")}</th>
                      <th className="py-3 px-4 text-center">{t("donors.cart_reminders")}</th>
                      <th className="py-3 px-4 text-center">{t("donors.cart_status")}</th>
                      <th className="py-3 px-4 text-center">{t("common.actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {carts.map((cart) => {
                      const statusMeta = getCartStatusMeta(cart.status);
                      return (
                        <tr key={cart.id} className="hover:bg-surface-muted/60 transition-colors">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-ink">{cart.donor_name}</div>
                            <div className="font-mono text-2xs text-ink-muted" dir="ltr">
                              {cart.donor_phone}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-medium text-ink">{cart.program_name}</td>
                          <td className="py-3 px-4 text-end font-mono font-bold text-success tabular-nums">
                            {Number(cart.amount).toLocaleString()} {currency}
                          </td>
                          <td className="py-3 px-4">
                            {cart.is_gift ? (
                              <div className="space-y-1">
                                <Badge tone="brand">
                                  <Gift className="w-3 h-3" />
                                  <span>{cart.recipient_name}</span>
                                </Badge>
                                {cart.occasion && (
                                  <span className="block text-2xs text-ink-muted">
                                    {cart.occasion}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-ink-muted text-xs">—</span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="font-mono font-bold text-ink tabular-nums">
                              {cart.reminder_count}
                            </span>
                            {cart.last_reminded_at && (
                              <span className="block text-2xs text-ink-muted font-mono">
                                {formatArabicDate(cart.last_reminded_at)}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                          </td>
                          <td className="py-3 px-4 text-center">
                            {cart.status === "abandoned" ? (
                              <Button
                                size="sm"
                                onClick={() => handleSendReminder(cart.id)}
                                disabled={remindingCartId === cart.id}
                              >
                                <Send className="w-3.5 h-3.5" />
                                <span>
                                  {remindingCartId === cart.id
                                    ? t("common.loading")
                                    : t("donors.send_reminder_btn")}
                                </span>
                              </Button>
                            ) : (
                              <Badge tone="success">
                                <CheckCircle className="w-3 h-3" />
                                <span>{statusMeta.label}</span>
                              </Badge>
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
        </div>
      )}

      {/* DRAWER: Installment Schedule & Rent Collection */}
      <Drawer
        open={showInstallmentsModal && selectedLeaseForInstallments !== null}
        onClose={() => setShowInstallmentsModal(false)}
        title={t("donors.installments_modal_title")}
        description={
          selectedLeaseForInstallments
            ? `${selectedLeaseForInstallments.contract_number} — ${selectedLeaseForInstallments.tenant_name}`
            : undefined
        }
        className="max-w-2xl"
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setShowInstallmentsModal(false)}>
              {t("common.close")}
            </Button>
          </div>
        }
      >
        {selectedLeaseForInstallments && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 p-4 bg-surface-muted rounded-card border border-line text-xs">
              <div>
                <span className="text-ink-muted block text-2xs">{t("donors.annual_rent")}</span>
                <span className="font-mono font-bold text-ink tabular-nums">
                  {Number(selectedLeaseForInstallments.annual_rent).toLocaleString()} {currency}
                </span>
              </div>
              <div>
                <span className="text-ink-muted block text-2xs">{t("donors.total_collected")}</span>
                <span className="font-mono font-bold text-success tabular-nums">
                  {Number(selectedLeaseForInstallments.total_collected).toLocaleString()} {currency}
                </span>
              </div>
              <div>
                <span className="text-ink-muted block text-2xs">{t("donors.remaining_due")}</span>
                <span className="font-mono font-bold text-danger tabular-nums">
                  {Math.max(
                    0,
                    selectedLeaseForInstallments.total_due -
                      selectedLeaseForInstallments.total_collected
                  ).toLocaleString()}{" "}
                  {currency}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-card border border-line">
              <table className="w-full text-start text-xs border-collapse">
                <thead>
                  <tr className="bg-surface-muted border-b border-line text-ink-muted font-semibold">
                    <th className="px-3 py-2.5 text-start">{t("donors.installment_no")}</th>
                    <th className="px-3 py-2.5 text-start">{t("donors.due_date")}</th>
                    <th className="px-3 py-2.5 text-end">{t("donors.installment_amount")}</th>
                    <th className="px-3 py-2.5 text-end">{t("donors.paid_amount")}</th>
                    <th className="px-3 py-2.5 text-center">{t("common.status")}</th>
                    <th className="px-3 py-2.5 text-center">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {selectedLeaseForInstallments.installments?.map((inst) => {
                    const instStatus = getInstallmentStatusMeta(inst.status);
                    return (
                      <tr key={inst.id} className="hover:bg-surface-muted/60 transition-colors">
                        <td className="px-3 py-2.5 font-bold font-mono text-ink">
                          #{inst.installment_number}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-ink-soft">{inst.due_date}</td>
                        <td className="px-3 py-2.5 text-end font-mono font-bold text-ink tabular-nums">
                          {Number(inst.amount).toLocaleString()} {currency}
                        </td>
                        <td className="px-3 py-2.5 text-end font-mono font-bold text-success tabular-nums">
                          {Number(inst.paid_amount).toLocaleString()} {currency}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <Badge tone={instStatus.tone}>{instStatus.label}</Badge>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {inst.status !== "paid" ? (
                            <Button size="sm" onClick={() => handleOpenCollectModal(inst)}>
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>{t("donors.collect_installment")}</span>
                            </Button>
                          ) : (
                            <span className="font-mono text-2xs text-ink-muted">
                              {inst.receipt_voucher_number || tr("سند معتمد", "Issued")}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Drawer>

      {/* DRAWER: Payment Collection & Voucher Generation */}
      <Drawer
        open={showCollectModal && selectedInstallmentForCollect !== null}
        onClose={() => setShowCollectModal(false)}
        title={t("donors.collect_modal_title")}
        description={
          selectedInstallmentForCollect
            ? `${tr("القسط رقم", "Installment")} #${selectedInstallmentForCollect.installment_number}`
            : undefined
        }
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={COLLECT_FORM_ID}
              disabled={submittingCollect}
              className="flex-1"
            >
              {submittingCollect ? t("common.loading") : t("donors.confirm_collect_btn")}
            </Button>
            <Button variant="secondary" onClick={() => setShowCollectModal(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={COLLECT_FORM_ID} onSubmit={handleProcessCollect} className="space-y-4">
          <Field label={`${t("common.amount")} (${currency})`} required>
            <Input
              type="number"
              step="0.01"
              required
              className="font-mono font-bold"
              value={collectForm.amount}
              onChange={(e) =>
                setCollectForm({ ...collectForm, amount: parseFloat(e.target.value) || 0 })
              }
            />
          </Field>

          <Field label={t("donors.select_payment_method")} required>
            <Select
              value={collectForm.payment_method}
              onChange={(e) =>
                setCollectForm({
                  ...collectForm,
                  payment_method: e.target.value as PaymentMethod,
                })
              }
            >
              <option value="bank_transfer">{t("donors.method_bank_transfer")}</option>
              <option value="mada">{t("donors.method_mada")}</option>
              <option value="cash">{t("donors.method_cash")}</option>
              <option value="cheque">{t("donors.method_cheque")}</option>
            </Select>
          </Field>

          <Field label={t("common.notes")}>
            <Input
              type="text"
              value={collectForm.notes}
              onChange={(e) => setCollectForm({ ...collectForm, notes: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      {/* DRAWER: Printable Receipt Voucher for Collected Rent */}
      <Drawer
        open={collectedVoucher !== null}
        onClose={() => setCollectedVoucher(null)}
        title={tr("سند قبض إيراد وقفي", "Waqf rent receipt voucher")}
        description={collectedVoucher?.voucher_number}
        className="max-w-lg"
        footer={
          <div className="flex gap-2">
            <Button onClick={() => window.print()} className="flex-1">
              <Printer className="w-4 h-4" />
              <span>{tr("طباعة السند", "Print voucher")}</span>
            </Button>
            <Button variant="secondary" onClick={() => setCollectedVoucher(null)}>
              {t("common.close")}
            </Button>
          </div>
        }
      >
        {collectedVoucher && (
          <div className="p-5 border border-dashed border-brand/40 rounded-card bg-surface-muted/50 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-line">
              <div className="flex items-center gap-2.5 min-w-0">
                <OrgLogo
                  logoUrl={activeOrg?.portal_logo_url}
                  name={activeOrg?.ngo_name}
                  size="sm"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-brand truncate">{activeOrg?.ngo_name || "—"}</div>
                  <span className="font-mono font-bold text-sm text-ink">
                    {collectedVoucher.voucher_number}
                  </span>
                </div>
              </div>
              <span className="font-mono text-xs text-ink-muted">
                {collectedVoucher.voucher_date}
              </span>
            </div>

            <div className="space-y-1">
              <span className="text-2xs text-ink-muted block">
                {tr("المستأجر", "Tenant")}
              </span>
              <div className="font-bold text-ink text-sm">{collectedVoucher.donor_name}</div>
            </div>

            <div className="space-y-1">
              <span className="text-2xs text-ink-muted block">
                {tr("المبلغ المحصّل", "Collected amount")}
              </span>
              <div className="font-mono font-bold text-xl text-success tabular-nums">
                {Number(collectedVoucher.amount).toLocaleString()} {currency}
              </div>
            </div>

            {collectedVoucher.notes && (
              <div className="text-xs text-ink-soft bg-surface p-3 rounded-control border border-line">
                {collectedVoucher.notes}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-line">
              <div className="flex items-center gap-2">
                <QrCode className="w-9 h-9 text-ink shrink-0" />
                <span className="text-2xs text-ink-muted leading-tight">
                  {tr("سجل محاسبي", "Accounting record")}
                </span>
              </div>
              {(collectedVoucher as any).journal_entry?.entry_number ? (
                <Badge tone="success" className="font-mono">
                  {tr("تم القيد", "Posted")} ({(collectedVoucher as any).journal_entry.entry_number})
                </Badge>
              ) : (
                <Badge tone="warning">{tr("غير مرحّل بعد", "Unposted")}</Badge>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* DRAWER: New Waqf Lease Contract */}
      <Drawer
        open={isLeaseModalOpen}
        onClose={() => setIsLeaseModalOpen(false)}
        title={t("donors.lease_modal_title")}
        className="max-w-lg"
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={LEASE_CREATE_FORM_ID}
              disabled={submittingLease}
              className="flex-1"
            >
              {submittingLease ? t("common.loading") : t("donors.schedule_installments_btn")}
            </Button>
            <Button variant="secondary" onClick={() => setIsLeaseModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={LEASE_CREATE_FORM_ID} onSubmit={handleCreateLease} className="space-y-4">
          <Field label={t("donors.select_waqf_asset")} required>
            <Select
              required
              value={leaseForm.awqaf_asset_id}
              onChange={(e) =>
                setLeaseForm({ ...leaseForm, awqaf_asset_id: parseInt(e.target.value, 10) })
              }
            >
              {awqafList.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.waqf_name} ({w.waqf_deed_number})
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("مرجع عقد منصة إيجار (اختياري)", "Ejar Contract Ref (Optional)")}>
              <Input
                type="text"
                dir="ltr"
                className="font-mono text-start"
                value={(leaseForm as any).ejar_contract_ref || ""}
                onChange={(e) => setLeaseForm({ ...leaseForm, ...({ ejar_contract_ref: e.target.value } as any) })}
              />
            </Field>
            <Field label={t("donors.tenant_name")} required>
              <SearchableSelect
                options={master.waqf_tenants.map((wt) => ({
                  value: String(wt.id),
                  label: wt.name,
                  sublabel: wt.phone || wt.id_or_cr || undefined,
                }))}
                value={(leaseForm as any).waqf_tenant_id ? String((leaseForm as any).waqf_tenant_id) : ""}
                onChange={(val) => {
                  const found = master.waqf_tenants.find((wt) => String(wt.id) === val);
                  setLeaseForm({
                    ...leaseForm,
                    tenant_name: found?.name || "",
                    tenant_phone: found?.phone || leaseForm.tenant_phone,
                    tenant_id_number: found?.id_or_cr || leaseForm.tenant_id_number,
                    ...({ waqf_tenant_id: val ? Number(val) : null } as any),
                  });
                }}
                placeholder={tr("اختر المستأجر أو أضف جديداً...", "Select or add lessee...")}
                isAr={isAr}
                required
                onQuickCreate={async (name) => {
                  const res = await apiRequest<{ data?: { id: number; name: string } }>("/tenant/master-data/waqf-tenants", {
                    method: "POST",
                    body: JSON.stringify({ name }),
                  });
                  if (res?.data) {
                    await reloadMaster();
                    return { value: String(res.data.id), label: res.data.name };
                  }
                  return null;
                }}
              />
            </Field>
            <Field label={t("donors.tenant_id_number")}>
              <Input
                type="text"
                dir="ltr"
                className="font-mono text-start"
                value={leaseForm.tenant_id_number}
                onChange={(e) => setLeaseForm({ ...leaseForm, tenant_id_number: e.target.value })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("donors.phone")} required>
              <Input
                type="text"
                dir="ltr"
                required
                className="font-mono text-start"
                value={leaseForm.tenant_phone}
                onChange={(e) => setLeaseForm({ ...leaseForm, tenant_phone: e.target.value.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "").slice(0, 10) })}
                maxLength={10}
                inputMode="numeric"
              />
            </Field>
            <Field label={t("donors.unit_name")} required>
              <SearchableSelect
                options={master.waqf_units
                  .filter((u) => !leaseForm.awqaf_asset_id || u.awqaf_asset_id === Number(leaseForm.awqaf_asset_id))
                  .map((u) => ({
                    value: String(u.id),
                    label: u.unit_name,
                    sublabel: u.unit_code || (u.annual_rent ? `${u.annual_rent} ${currency}` : undefined),
                  }))}
                value={(leaseForm as any).waqf_unit_id ? String((leaseForm as any).waqf_unit_id) : ""}
                onChange={(val) => {
                  const unit = master.waqf_units.find((u) => String(u.id) === val);
                  setLeaseForm({
                    ...leaseForm,
                    unit_name: unit?.unit_name || "",
                    annual_rent: unit?.annual_rent ? Number(unit.annual_rent) : leaseForm.annual_rent,
                    ...({ waqf_unit_id: val ? Number(val) : null } as any),
                  });
                }}
                placeholder={tr("اختر الوحدة الوقفية أو أضف وحدة...", "Select or add unit...")}
                isAr={isAr}
                required
                onQuickCreate={async (unitName) => {
                  if (!leaseForm.awqaf_asset_id) return null;
                  const res = await apiRequest<{ data?: { id: number; unit_name: string } }>("/tenant/master-data/waqf-units", {
                    method: "POST",
                    body: JSON.stringify({
                      awqaf_asset_id: Number(leaseForm.awqaf_asset_id),
                      unit_name: unitName,
                      annual_rent: leaseForm.annual_rent || 0,
                    }),
                  });
                  if (res?.data) {
                    await reloadMaster();
                    return { value: String(res.data.id), label: res.data.unit_name };
                  }
                  return null;
                }}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={`${t("donors.annual_rent")} (${currency})`} required>
              <Input
                type="number"
                min={1}
                step="100"
                required
                className="font-mono font-bold"
                value={leaseForm.annual_rent || ""}
                onChange={(e) =>
                  setLeaseForm({ ...leaseForm, annual_rent: parseFloat(e.target.value) || 0 })
                }
              />
            </Field>
            <Field label={t("donors.payment_frequency")} required>
              <Select
                value={leaseForm.payment_frequency}
                onChange={(e) =>
                  setLeaseForm({
                    ...leaseForm,
                    payment_frequency: e.target.value as PaymentFrequency,
                  })
                }
              >
                <option value="annual">{getPaymentFrequencyLabel("annual")}</option>
                <option value="semi_annual">{getPaymentFrequencyLabel("semi_annual")}</option>
                <option value="quarterly">{getPaymentFrequencyLabel("quarterly")}</option>
                <option value="monthly">{getPaymentFrequencyLabel("monthly")}</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("donors.start_date")} required>
              <Input
                type="date"
                required
                value={leaseForm.start_date}
                onChange={(e) => setLeaseForm({ ...leaseForm, start_date: e.target.value })}
              />
            </Field>
            <Field label={t("donors.end_date")} required>
              <Input
                type="date"
                required
                value={leaseForm.end_date}
                onChange={(e) => setLeaseForm({ ...leaseForm, end_date: e.target.value })}
              />
            </Field>
          </div>

          <Field label={tr("ملاحظات", "Notes")}>
            <Textarea
              rows={2}
              value={leaseForm.notes}
              onChange={(e) => setLeaseForm({ ...leaseForm, notes: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      {/* DRAWER: Register New Donor */}
      <Drawer
        open={isDonorModalOpen}
        onClose={() => setIsDonorModalOpen(false)}
        title={t("donors.add_donor")}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={DONOR_CREATE_FORM_ID}
              disabled={submittingDonor}
              className="flex-1"
            >
              {submittingDonor ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setIsDonorModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={DONOR_CREATE_FORM_ID} onSubmit={handleCreateDonor} className="space-y-4">
          <Field label={t("donors.donor_name")} required>
            <Input
              type="text"
              required
              value={donorForm.name}
              onChange={(e) => setDonorForm({ ...donorForm, name: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("donors.donor_type")} required>
              <Select
                value={donorForm.donor_type}
                onChange={(e) => setDonorForm({ ...donorForm, donor_type: e.target.value })}
              >
                <option value="individual">{getDonorTypeMeta("individual").label}</option>
                <option value="company">{getDonorTypeMeta("company").label}</option>
                <option value="grantor_foundation">
                  {getDonorTypeMeta("grantor_foundation").label}
                </option>
                <option value="government">{getDonorTypeMeta("government").label}</option>
              </Select>
            </Field>
            <Field label={t("donors.donor_tier")} required>
              <Select
                value={donorForm.donor_tier}
                onChange={(e) => setDonorForm({ ...donorForm, donor_tier: e.target.value })}
              >
                <option value="platinum">{getDonorTierMeta("platinum").label}</option>
                <option value="gold">{getDonorTierMeta("gold").label}</option>
                <option value="regular">{getDonorTierMeta("regular").label}</option>
                <option value="one_time">{getDonorTierMeta("one_time").label}</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("donors.phone")}>
              <PhoneInput
                value={donorForm.phone}
                onChange={(val) => setDonorForm({ ...donorForm, phone: val })}
              />
            </Field>
            <Field label={tr("البريد الإلكتروني", "Email")}>
              <Input
                type="email"
                dir="ltr"
                className="font-mono text-start"
                value={(donorForm as any).email || ""}
                onChange={(e) => setDonorForm({ ...donorForm, ...({ email: e.target.value } as any) })}
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("المدينة", "City")}>
              <CitySelect
                value={(donorForm as any).city || ""}
                onChange={(val) => setDonorForm({ ...donorForm, ...({ city: val } as any) })}
              />
            </Field>
            <Field label={tr("ملاحظات المتبرع", "Notes")}>
              <Input
                type="text"
                value={(donorForm as any).notes || ""}
                onChange={(e) => setDonorForm({ ...donorForm, ...({ notes: e.target.value } as any) })}
              />
            </Field>
          </div>

          <Field label={tr("الوسوم (اختيار متعدد)", "Donor Tags")}>
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {(((donorForm as any).tags as string[]) || []).map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-brand/10 text-brand font-semibold"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() =>
                        setDonorForm({
                          ...donorForm,
                          ...({ tags: (((donorForm as any).tags as string[]) || []).filter((t) => t !== tag) } as any),
                        })
                      }
                      className="hover:text-danger"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
              <SearchableSelect
                options={getReferenceOptions("donor_tag", undefined, "name_ar")}
                value=""
                onChange={(val) => {
                  if (!val) return;
                  const cur = ((donorForm as any).tags as string[]) || [];
                  if (!cur.includes(val)) {
                    setDonorForm({ ...donorForm, ...({ tags: [...cur, val] } as any) });
                  }
                }}
                placeholder={tr("اختر وسماً أو أضف وسماً جديداً...", "Select or add a tag...")}
                isAr={isAr}
                onQuickCreate={(name) => quickCreateReference("donor_tag", name, undefined, "name_ar")}
              />
            </div>
          </Field>

          <p className="text-xs text-ink-muted bg-surface-muted border border-line rounded-control p-3">
            {tr(
              "يُشتق إجمالي مساهمات المتبرع تلقائياً من سندات القبض والتبرعات المؤكدة المرتبطة به.",
              "Total contributions are automatically derived from confirmed receipt vouchers."
            )}
          </p>
        </form>
      </Drawer>

      {/* DRAWER: Register New Waqf Asset */}
      <Drawer
        open={isWaqfModalOpen}
        onClose={() => setIsWaqfModalOpen(false)}
        title={t("donors.add_waqf")}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={WAQF_CREATE_FORM_ID}
              disabled={submittingWaqf}
              className="flex-1"
            >
              {submittingWaqf ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setIsWaqfModalOpen(false)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={WAQF_CREATE_FORM_ID} onSubmit={handleCreateWaqf} className="space-y-4">
          <Field label={t("donors.waqf_name")} required>
            <Input
              type="text"
              required
              value={waqfForm.waqf_name}
              onChange={(e) => setWaqfForm({ ...waqfForm, waqf_name: e.target.value })}
            />
          </Field>

          <Field label={t("donors.waqf_deed_no")} required>
            <Input
              type="text"
              dir="ltr"
              required
              className="font-mono text-start"
              value={waqfForm.waqf_deed_number}
              onChange={(e) => setWaqfForm({ ...waqfForm, waqf_deed_number: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={tr("الناظر (من الموظفين / المجلس)", "Nazir (Employee / Board)")}>
              <SearchableSelect
                options={[
                  ...master.employees.map((e) => ({
                    value: `emp:${e.id}`,
                    label: e.full_name,
                    sublabel: e.job_title || tr("موظف", "Employee"),
                  })),
                  ...master.board_members.map((bm) => ({
                    value: `board:${bm.id}`,
                    label: bm.full_name,
                    sublabel: bm.role_title || tr("عضو مجلس", "Board Member"),
                  })),
                ]}
                value={
                  (waqfForm as any).nazir_employee_id
                    ? `emp:${(waqfForm as any).nazir_employee_id}`
                    : (waqfForm as any).nazir_board_member_id
                    ? `board:${(waqfForm as any).nazir_board_member_id}`
                    : ""
                }
                onChange={(val, opt) => {
                  const isEmp = val.startsWith("emp:");
                  const isBoard = val.startsWith("board:");
                  setWaqfForm({
                    ...waqfForm,
                    ...({
                      nazir_name: opt?.label || "",
                      nazir_employee_id: isEmp ? Number(val.slice(4)) : null,
                      nazir_board_member_id: isBoard ? Number(val.slice(6)) : null,
                    } as any),
                  });
                }}
                placeholder={tr("اختر الناظر...", "Select Nazir...")}
                isAr={isAr}
              />
            </Field>
            <Field label={tr("جوال الناظر", "Nazir Phone")}>
              <Input
                type="text"
                dir="ltr"
                className="font-mono text-start"
                value={(waqfForm as any).nazir_phone || ""}
                onChange={(e) => setWaqfForm({ ...waqfForm, ...({ nazir_phone: e.target.value.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "").slice(0, 10) } as any) })}
                maxLength={10}
                inputMode="numeric"
              />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label={`${tr("التقييم السوقي", "Market Valuation")} (${currency})`}>
              <Input
                type="number"
                min={0}
                className="font-mono"
                value={(waqfForm as any).market_valuation || ""}
                onChange={(e) => setWaqfForm({ ...waqfForm, ...({ market_valuation: parseFloat(e.target.value) || 0 } as any) })}
              />
            </Field>
            <Field label={tr("نسبة الإهلاك السنوي (%)", "Annual Dep. (%)")}>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.5"
                className="font-mono"
                value={(waqfForm as any).annual_depreciation_rate ?? 0}
                onChange={(e) => setWaqfForm({ ...waqfForm, ...({ annual_depreciation_rate: parseFloat(e.target.value) || 0 } as any) })}
              />
            </Field>
            <Field label={tr("احتياطي الصيانة (%)", "Maintenance Reserve (%)")}>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.5"
                className="font-mono"
                value={(waqfForm as any).maintenance_reserve_rate ?? 10}
                onChange={(e) => setWaqfForm({ ...waqfForm, ...({ maintenance_reserve_rate: parseFloat(e.target.value) || 0 } as any) })}
              />
            </Field>
          </div>

          <Field label={`${t("donors.annual_rental")} (${currency})`} required>
            <Input
              type="number"
              required
              className="font-mono font-bold"
              value={waqfForm.annual_rental_value}
              onChange={(e) =>
                setWaqfForm({
                  ...waqfForm,
                  annual_rental_value: parseFloat(e.target.value) || 0,
                })
              }
            />
          </Field>

          <Field label={t("donors.waqf_conditions")} required>
            <Textarea
              required
              rows={3}
              value={waqfForm.waqf_condition_text}
              onChange={(e) => setWaqfForm({ ...waqfForm, waqf_condition_text: e.target.value })}
            />
          </Field>
        </form>
      </Drawer>

      {/* DRAWER: Edit Donor */}
      <Drawer
        open={editingDonor !== null}
        onClose={() => setEditingDonor(null)}
        title={tr("تعديل بيانات الداعم", "Edit donor")}
        description={editingDonor?.name}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={DONOR_EDIT_FORM_ID}
              disabled={submittingEditDonor}
              className="flex-1"
            >
              {submittingEditDonor ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setEditingDonor(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={DONOR_EDIT_FORM_ID} onSubmit={handleUpdateDonor} className="space-y-4">
          <Field label={t("donors.donor_name")} required>
            <Input
              type="text"
              required
              value={editDonorForm.name}
              onChange={(e) => setEditDonorForm({ ...editDonorForm, name: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("donors.donor_type")} required>
              <Select
                value={editDonorForm.donor_type}
                onChange={(e) =>
                  setEditDonorForm({ ...editDonorForm, donor_type: e.target.value })
                }
              >
                <option value="individual">{getDonorTypeMeta("individual").label}</option>
                <option value="company">{getDonorTypeMeta("company").label}</option>
                <option value="grantor_foundation">
                  {getDonorTypeMeta("grantor_foundation").label}
                </option>
                <option value="government">{getDonorTypeMeta("government").label}</option>
              </Select>
            </Field>
            <Field label={t("donors.donor_tier")} required>
              <Select
                value={editDonorForm.donor_tier}
                onChange={(e) =>
                  setEditDonorForm({ ...editDonorForm, donor_tier: e.target.value })
                }
              >
                <option value="platinum">{getDonorTierMeta("platinum").label}</option>
                <option value="gold">{getDonorTierMeta("gold").label}</option>
                <option value="regular">{getDonorTierMeta("regular").label}</option>
                <option value="one_time">{getDonorTierMeta("one_time").label}</option>
              </Select>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("donors.phone")}>
              <Input
                type="text"
                dir="ltr"
                className="font-mono text-start"
                value={editDonorForm.phone}
                onChange={(e) => setEditDonorForm({ ...editDonorForm, phone: e.target.value.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/\D/g, "").slice(0, 10) })}
                maxLength={10}
                inputMode="numeric"
              />
            </Field>
            <Field label={tr("البريد الإلكتروني", "Email")}>
              <Input
                type="email"
                dir="ltr"
                className="font-mono text-start"
                value={editDonorForm.email}
                onChange={(e) => setEditDonorForm({ ...editDonorForm, email: e.target.value })}
              />
            </Field>
          </div>

          <Field label={`${t("donors.contributions")} (${currency})`} required>
            <Input
              type="number"
              required
              className="font-mono font-bold"
              value={editDonorForm.total_contributions}
              onChange={(e) =>
                setEditDonorForm({
                  ...editDonorForm,
                  total_contributions: parseFloat(e.target.value) || 0,
                })
              }
            />
          </Field>
        </form>
      </Drawer>

      {/* DRAWER: Edit Waqf Asset */}
      <Drawer
        open={editingWaqf !== null}
        onClose={() => setEditingWaqf(null)}
        title={tr("تعديل الأصل الوقفي", "Edit waqf asset")}
        description={editingWaqf?.waqf_deed_number}
        footer={
          <div className="flex gap-2">
            <Button
              type="submit"
              form={WAQF_EDIT_FORM_ID}
              disabled={submittingEditWaqf}
              className="flex-1"
            >
              {submittingEditWaqf ? t("common.loading") : t("common.save")}
            </Button>
            <Button variant="secondary" onClick={() => setEditingWaqf(null)}>
              {t("common.cancel")}
            </Button>
          </div>
        }
      >
        <form id={WAQF_EDIT_FORM_ID} onSubmit={handleUpdateWaqf} className="space-y-4">
          <Field label={t("donors.waqf_name")} required>
            <Input
              type="text"
              required
              value={editWaqfForm.waqf_name}
              onChange={(e) => setEditWaqfForm({ ...editWaqfForm, waqf_name: e.target.value })}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label={t("donors.waqf_deed_no")} required>
              <Input
                type="text"
                dir="ltr"
                required
                className="font-mono text-start"
                value={editWaqfForm.waqf_deed_number}
                onChange={(e) =>
                  setEditWaqfForm({ ...editWaqfForm, waqf_deed_number: e.target.value })
                }
              />
            </Field>
            <Field label={`${t("donors.annual_rental")} (${currency})`} required>
              <Input
                type="number"
                required
                className="font-mono font-bold"
                value={editWaqfForm.annual_rental_value}
                onChange={(e) =>
                  setEditWaqfForm({
                    ...editWaqfForm,
                    annual_rental_value: parseFloat(e.target.value) || 0,
                  })
                }
              />
            </Field>
          </div>

          <Field label={t("donors.waqf_conditions")} required>
            <Textarea
              required
              rows={3}
              value={editWaqfForm.waqf_condition_text}
              onChange={(e) =>
                setEditWaqfForm({ ...editWaqfForm, waqf_condition_text: e.target.value })
              }
            />
          </Field>
        </form>
      </Drawer>

      {/* DRAWER: Donor Statement & Contribution Certificate */}
      <Drawer
        open={showStatementModal && statementDonor !== null}
        onClose={() => setShowStatementModal(false)}
        title={t("donors.donor_statement_title")}
        description={statementDonor?.name}
        className="max-w-2xl"
        footer={
          <div className="flex gap-2">
            <Button onClick={() => window.print()} className="flex-1">
              <Printer className="w-4 h-4" />
              <span>{t("donors.print_statement")}</span>
            </Button>
            <Button variant="secondary" onClick={() => setShowStatementModal(false)}>
              {t("common.close")}
            </Button>
          </div>
        }
      >
        {statementDonor && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-line">
              <OrgLogo
                logoUrl={activeOrg?.portal_logo_url}
                name={activeOrg?.ngo_name}
                size="md"
              />
              <div className="min-w-0">
                <div className="text-sm font-bold text-brand truncate">{activeOrg?.ngo_name || "—"}</div>
                <div className="text-xs text-ink-muted">{tr("كشف حساب داعم رسمي", "Official donor statement")}</div>
              </div>
            </div>
            <div className="p-4 rounded-card bg-surface-muted border border-line flex items-start justify-between gap-3">
              <div>
                <h4 className="text-base font-bold text-ink">{statementDonor.name}</h4>
                <p className="text-xs text-ink-muted font-mono mt-0.5" dir="ltr">
                  {statementDonor.phone || "—"}
                </p>
              </div>
              <div className="text-end">
                <span className="text-2xs text-ink-muted block font-medium">
                  {tr("إجمالي المساهمات", "Total contributions")}
                </span>
                <span className="font-mono font-bold text-success text-base tabular-nums">
                  {Number(statementDonor.total_contributions).toLocaleString()} {currency}
                </span>
              </div>
            </div>

            {loadingStatement ? (
              <div className="py-10 text-center">
                <RefreshCw className="w-5 h-5 animate-spin mx-auto text-brand" />
              </div>
            ) : statementVouchers.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={tr("لا توجد سندات مسجلة", "No vouchers recorded")}
                description={tr(
                  "لم تُسجّل سندات قبض لهذا الداعم بعد.",
                  "No receipt vouchers have been recorded for this donor yet."
                )}
              />
            ) : (
              <div className="overflow-x-auto rounded-card border border-line">
                <table className="w-full text-start text-xs border-collapse">
                  <thead>
                    <tr className="bg-surface-muted border-b border-line text-ink-muted font-semibold">
                      <th className="px-3 py-2.5 text-start">{tr("رقم السند", "Voucher no.")}</th>
                      <th className="px-3 py-2.5 text-start">{tr("التاريخ", "Date")}</th>
                      <th className="px-3 py-2.5 text-start">
                        {tr("المشروع / الغرض", "Project / purpose")}
                      </th>
                      <th className="px-3 py-2.5 text-end">{tr("المبلغ", "Amount")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {statementVouchers.map((v) => (
                      <tr key={v.id} className="hover:bg-surface-muted/60 transition-colors">
                        <td className="px-3 py-2.5 font-mono font-bold text-ink">
                          {v.voucher_number}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-ink-muted">{v.voucher_date}</td>
                        <td className="px-3 py-2.5 text-ink-soft">
                          {v.cost_center?.center_name || tr("تبرع عام", "General donation")}
                        </td>
                        <td className="px-3 py-2.5 text-end font-mono font-bold text-success tabular-nums">
                          {Number(v.amount).toLocaleString()} {currency}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="p-3 bg-success-soft border border-success/20 rounded-card text-success text-xs flex items-center gap-2">
              <QrCode className="w-5 h-5 shrink-0" />
              <span>{t("donors.tax_deductible_note")}</span>
            </div>
          </div>
        )}
      </Drawer>

      {/* DRAWER: Waqf Conditions & Deed Details */}
      <Drawer
        open={showWaqfDetailsModal && selectedWaqfForConditions !== null}
        onClose={() => setShowWaqfDetailsModal(false)}
        title={t("donors.waqf_modal_title")}
        description={selectedWaqfForConditions?.waqf_deed_number}
        className="max-w-lg"
        footer={
          <div className="flex justify-end">
            <Button variant="secondary" onClick={() => setShowWaqfDetailsModal(false)}>
              {t("common.close")}
            </Button>
          </div>
        }
      >
        {selectedWaqfForConditions && (
          <div className="space-y-4 text-xs">
            <div className="p-4 bg-surface-muted border border-line rounded-card space-y-1">
              <span className="text-ink-muted font-mono text-2xs block">
                {t("donors.waqf_deed_no")}: {selectedWaqfForConditions.waqf_deed_number}
              </span>
              <h4 className="text-sm font-bold text-ink">
                {selectedWaqfForConditions.waqf_name}
              </h4>
            </div>

            <div className="space-y-1.5">
              <span className="font-semibold text-ink-soft block">
                {t("donors.waqf_conditions")}
              </span>
              <div className="p-3.5 bg-warning-soft border border-warning/25 rounded-card text-ink leading-relaxed text-xs">
                {selectedWaqfForConditions.waqf_condition_text}
              </div>
            </div>

            <div className="p-4 bg-surface-muted border border-line rounded-card space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted font-medium">
                  {t("donors.disbursement_channel")}
                </span>
                <span className="font-bold text-ink">
                  {selectedWaqfForConditions.cost_center?.center_name ||
                    t("accounting.general_center") ||
                    tr("برامج الأيتام والمساعدات", "General programs")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-ink-muted font-medium">
                  {t("donors.condition_compliance")}
                </span>
                <Badge tone="success">
                  <CheckCircle className="w-3 h-3" />
                  <span>{t("donors.condition_compliant")}</span>
                </Badge>
              </div>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
