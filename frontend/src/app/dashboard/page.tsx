"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import { apiRequest } from "../../lib/api";
import { Header } from "../../components/layout/Header";
import { Sidebar } from "../../components/layout/Sidebar";
import { SubscriptionBanner } from "../../components/subscriptions/SubscriptionBanner";
import { OrganizationsManagement, TenantData } from "../../components/admin/OrganizationsManagement";
import { PlatformSettingsView } from "../../components/admin/PlatformSettingsView";
import { VisitsAnalyticsView } from "../../components/admin/VisitsAnalyticsView";
import { ExecutiveOverviewView } from "../../components/admin/ExecutiveOverviewView";
import { LeadsManagementView } from "../../components/admin/LeadsManagementView";
import { BillingAndCouponsView } from "../../components/admin/BillingAndCouponsView";
import { ContractsAndReceiptsView } from "../../components/admin/ContractsAndReceiptsView";
import { BroadcastsView } from "../../components/admin/BroadcastsView";
import { SupportAndAuditView } from "../../components/admin/SupportAndAuditView";
import { TenantDashboard } from "../../components/dashboard/TenantDashboard";
import { ApprovalsView } from "../../components/dashboard/ApprovalsView";
import { AccountingView } from "../../components/accounting/AccountingView";
import { BeneficiariesView } from "../../components/beneficiaries/BeneficiariesView";
import { DistributionScannerView } from "../../components/beneficiaries/DistributionScannerView";
import { GovernanceView } from "../../components/governance/GovernanceView";
import { DonorsView } from "../../components/donors/DonorsView";
import { VolunteersView } from "../../components/volunteers/VolunteersView";
import { HrView } from "../../components/hr/HrView";
import { InventoryView } from "../../components/inventory/InventoryView";
import { CorrespondenceView } from "../../components/correspondence/CorrespondenceView";
import { FleetView } from "../../components/fleet/FleetView";
import { AuditTrailView } from "../../components/audit/AuditTrailView";
import { SettingsView } from "../../components/settings/SettingsView";
import { PublicPortalView } from "../../components/public/PublicPortalView";
import { CommandPalette } from "../../components/ui/CommandPalette";
import { OrgLogo } from "../../components/ui/OrgLogo";
import { ForcePasswordChangeModal } from "../../components/auth/ForcePasswordChangeModal";
import { RefreshCw, Building2, ArrowLeft, Home, QrCode, Users, Bell, Menu } from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { user, tenant, isLoading } = useAuth();
  const { t } = useLanguage();
  const [tabOverride, setCurrentTab] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    return new URLSearchParams(window.location.search).get("section");
  });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [inspectedTenant, setInspectedTenant] = useState<TenantData | null>(null);
  const [roleOverride, setActiveRole] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleTenantUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ portal_logo_url?: string | null }>).detail;
      if (!detail || !("portal_logo_url" in detail)) return;
      setInspectedTenant((prev) => {
        if (!prev) return prev;
        const next = { ...prev, portal_logo_url: detail.portal_logo_url ?? null };
        try {
          localStorage.setItem("yumnan_inspected_tenant", JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    };
    window.addEventListener("yumnan:tenant-updated", handleTenantUpdated);
    return () => window.removeEventListener("yumnan:tenant-updated", handleTenantUpdated);
  }, []);

  // Keep inspectedTenant fresh (including portal_logo_url) when restored from localStorage
  useEffect(() => {
    if (user?.user_type !== "super_admin" || !inspectedTenant?.id) return;
    let active = true;
    apiRequest<{ success?: boolean; data?: Partial<TenantData> }>(`/admin/tenants/${inspectedTenant.id}`)
      .then((res) => {
        if (!active || !res?.data) return;
        const freshLogo = res.data.portal_logo_url ?? null;
        setInspectedTenant((prev) => {
          if (!prev || prev.id !== inspectedTenant.id) return prev;
          if (prev.portal_logo_url === freshLogo && prev.ngo_name === (res.data?.ngo_name || prev.ngo_name)) {
            return prev;
          }
          const next = {
            ...prev,
            ngo_name: res.data?.ngo_name || prev.ngo_name,
            portal_logo_url: freshLogo,
          };
          try {
            localStorage.setItem("yumnan_inspected_tenant", JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.user_type, inspectedTenant?.id]);

  // Only super_admin may use preview role override; always clear stale preview role when user changes
  useEffect(() => {
    if (!user) return;
    if (user.user_type === "super_admin") {
      if (typeof window !== "undefined") {
        const saved = localStorage.getItem("yumnan_preview_role");
        setActiveRole(saved && saved !== "admin" ? saved : null);
      }
    } else {
      setActiveRole(null);
      setInspectedTenant(null);
      if (typeof window !== "undefined") {
        localStorage.removeItem("yumnan_preview_role");
        localStorage.removeItem("yumnan_active_tenant_id");
        localStorage.removeItem("yumnan_inspected_tenant");
        const sec = new URLSearchParams(window.location.search).get("section");
        if (!sec) {
          setCurrentTab(null);
        }
      }
    }
  }, [user?.id, user?.user_type]);

  const defaultRole = user?.user_type === "super_admin" ? "admin" : (user?.user_type || "admin");
  const [livePermissions, setLivePermissions] = useState<string[] | null>(null);
  const effectivePermissions = livePermissions ?? (Array.isArray(user?.permissions) && user.permissions.length > 0 ? user.permissions : null);

  const spatieAllowedTabs: string[] | null = (() => {
    if (!effectivePermissions) return null;
    const permSet = new Set(effectivePermissions);
    const tabs: string[] = [];
    if (defaultRole === "distributor") {
      if (permSet.has("distribution.view")) tabs.push("distribution");
      if (permSet.has("beneficiaries.view")) tabs.push("beneficiaries");
      tabs.push("dashboard", "approvals");
      return tabs;
    }
    tabs.push("dashboard", "approvals", "public-portal");
    const modToTab: Array<[string, string]> = [
      ["accounting", "accounting"],
      ["beneficiaries", "beneficiaries"],
      ["distribution", "distribution"],
      ["donors", "donors"],
      ["hr", "hr"],
      ["governance", "governance"],
      ["inventory", "inventory"],
      ["volunteers", "volunteers"],
      ["correspondence", "correspondence"],
      ["fleet", "fleet"],
      ["settings", "settings"],
    ];
    for (const [mod, tab] of modToTab) {
      if (permSet.has(`${mod}.view`)) tabs.push(tab);
    }
    if (permSet.has("donors.view")) {
      tabs.push("awqaf");
    }
    if (permSet.has("accounting.view")) {
      tabs.push("reports");
    }
    if (permSet.has("settings.view")) {
      tabs.push("users-permissions");
    }
    if (permSet.has("accounting.view") || permSet.has("governance.view")) {
      tabs.push("audit-trail");
    }
    return tabs;
  })();

  // Auto-select first permitted home tab according to user's actual role & Spatie permissions
  const defaultTab = (() => {
    if (user?.user_type === "super_admin" && !inspectedTenant) return "admin-overview";
    const effRole = (user?.user_type === "super_admin" ? roleOverride : null) ?? defaultRole;
    if (effRole === "admin") return "dashboard";
    if (effRole === "distributor") return "distribution";
    if (spatieAllowedTabs && spatieAllowedTabs.length > 0) {
      // Open first permitted operational tab (or dashboard if permitted)
      return spatieAllowedTabs[0];
    }
    return "dashboard";
  })();

  const ROLE_LABELS_AR: Record<string, string> = {
    admin: "المدير التنفيذي (صلاحيات كاملة)",
    distributor: "مسؤول التوزيع والتسليمات",
    accountant: "المحاسب المالي",
    auditor: "المدقق الداخلي / المالي (قراءة فقط)",
    researcher: "الباحث الاجتماعي (مستفيدون وتطوع ومراسلات فقط)",
    social_worker: "الباحث الاجتماعي",
    hr_manager: "مدير الموارد البشرية",
    fleet_officer: "مسؤول الحركة والأسطول",
    board_member: "عضو مجلس الإدارة",
    employee: "موظف تشغيلي",
  };

  const handleSelectRole = (nextRole: string) => {
    setLivePermissions(null);
    setActiveRole(nextRole);
  };
  const activeRole = (user?.user_type === "super_admin" ? roleOverride : null) ?? defaultRole;
  const rawTab = tabOverride ?? defaultTab;
  const currentTab =
    user?.user_type === "super_admin" && inspectedTenant && rawTab.startsWith("admin-")
      ? "dashboard"
      : rawTab;

  const isAdminRouteBlocked = user?.user_type !== "super_admin" && currentTab.startsWith("admin-");
  const isDistributorBlockedTab =
    activeRole === "distributor" &&
    (currentTab === "users-permissions" || currentTab === "settings");

  const isPermissionsLoading =
    activeRole !== "admin" &&
    !isAdminRouteBlocked &&
    !isDistributorBlockedTab &&
    spatieAllowedTabs === null;

  const isTabAllowedForRole =
    !isAdminRouteBlocked &&
    !isDistributorBlockedTab &&
    (activeRole === "admin" ||
      (spatieAllowedTabs
        ? spatieAllowedTabs.includes(currentTab)
        : true));

  // Fetch live Spatie permissions whenever tenant context, activeRole, or saved matrix changes
  useEffect(() => {
    if (!user) return;
    const inTenantMode = user.user_type !== "super_admin" || Boolean(inspectedTenant);
    if (!inTenantMode) {
      setLivePermissions(null);
      return;
    }
    let active = true;
    const loadPerms = () => {
      apiRequest<{ success?: boolean; permissions?: string[] }>("/tenant/my-permissions")
        .then((res) => {
          if (active && Array.isArray(res?.permissions)) {
            setLivePermissions(res.permissions);
          }
        })
        .catch(() => {});
    };
    loadPerms();
    window.addEventListener("yumnan:role-changed", loadPerms);
    window.addEventListener("yumnan:permissions-updated", loadPerms);
    return () => {
      active = false;
      window.removeEventListener("yumnan:role-changed", loadPerms);
      window.removeEventListener("yumnan:permissions-updated", loadPerms);
    };
  }, [user, inspectedTenant, activeRole]);

  // Restore inspected tenant context across page reloads (for Super Admin preview)
  useEffect(() => {
    if (typeof window === "undefined" || user?.user_type !== "super_admin") return;
    try {
      const saved = localStorage.getItem("yumnan_inspected_tenant");
      if (saved) {
        const parsed = JSON.parse(saved) as TenantData;
        if (parsed && parsed.id) {
          localStorage.setItem("yumnan_active_tenant_id", String(parsed.id));
          setInspectedTenant(parsed);
        }
      }
    } catch {
      // ignore corrupted storage
    }
  }, [user?.user_type]);

  // Read initial section from URL (?section=...) and support browser Back/Forward
  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncFromUrl = () => {
      const sp = new URLSearchParams(window.location.search);
      const sec = sp.get("section");
      if (sec) setCurrentTab(sec);
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, []);

  const getTabTitle = (tab: string): string => {
    const tabTitleMap: Record<string, string> = {
      "admin-overview": t("nav.admin_overview"),
      "admin-organizations": t("nav.organizations"),
      "admin-leads": t("nav.admin_leads"),
      "admin-contracts": t("nav.admin_contracts"),
      "admin-billing": t("nav.admin_billing"),
      "admin-broadcasts": t("nav.admin_broadcasts"),
      "admin-support": t("nav.admin_support"),
      "admin-analytics": t("nav.platform_analytics"),
      "admin-platform-settings": t("nav.platform_settings"),
      dashboard: t("nav.dashboard"),
      approvals: "مهامي والموافقات",
      accounting: t("nav.accounting"),
      reports: t("reports.title"),
      beneficiaries: t("nav.beneficiaries"),
      distribution: "التوزيع والتسليم",
      governance: t("nav.governance"),
      donors: t("nav.donors"),
      awqaf: "الأوقاف",
      volunteers: t("nav.volunteers"),
      hr: t("nav.hr"),
      inventory: t("nav.inventory"),
      correspondence: t("nav.correspondence"),
      fleet: t("nav.fleet"),
      "audit-trail": t("nav.audit_trail"),
      "users-permissions": "المستخدمون والصلاحيات",
      "public-portal": t("public_portal.nav_portal"),
      settings: t("nav.settings"),
    };
    const label = tabTitleMap[tab] || t("nav.dashboard");
    return `${label} | يُمنان`;
  };

  const [accountingSubTab, setAccountingSubTab] = useState<"coa" | "cost_centers">("coa");

  // Push section to URL and update document.title dynamically
  const selectTab = (nextTab: string) => {
    if (nextTab === "accounting:cost_centers") {
      setAccountingSubTab("cost_centers");
      setCurrentTab("accounting");
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.set("section", "accounting");
        window.history.pushState({}, "", url.toString());
        document.title = getTabTitle("accounting");
      }
      return;
    }
    if (nextTab === "accounting") {
      setAccountingSubTab("coa");
    }
    setCurrentTab(nextTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("section", nextTab);
      window.history.pushState({}, "", url.toString());
      document.title = getTabTitle(nextTab);
    }
  };

  useEffect(() => {
    if (typeof document === "undefined") return;
    const expectedTitle = getTabTitle(currentTab);
    document.title = expectedTitle;

    // Guard against Next.js metadata hydration resetting <title> on direct open / refresh / pushState
    const rafId = window.requestAnimationFrame(() => {
      if (document.title !== expectedTitle) {
        document.title = expectedTitle;
      }
    });
    const titleEl = document.querySelector("head > title");
    let observer: MutationObserver | null = null;
    if (titleEl) {
      observer = new MutationObserver(() => {
        if (document.title !== expectedTitle) {
          document.title = expectedTitle;
        }
      });
      observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    }
    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, [currentTab, t, user, isLoading]);

  // Redirect unauthenticated users to /login
  useEffect(() => {
    if (!isLoading && !user) {
      router.replace("/login");
    }
  }, [isLoading, user, router]);

  // Keyboard shortcuts: ⌘B/Ctrl+B (toggle sidebar) & ⌘K/Ctrl+K (Command Palette)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (isLoading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <RefreshCw className="w-7 h-7 text-brand animate-spin" />
      </div>
    );
  }

  if (user.must_change_password && user.user_type !== "super_admin") {
    return <ForcePasswordChangeModal />;
  }

  const isSuperAdmin = user.user_type === "super_admin";
  const isInspecting = isSuperAdmin && !!inspectedTenant;

  const handleExitInspect = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("yumnan_active_tenant_id");
      localStorage.removeItem("yumnan_inspected_tenant");
    }
    setInspectedTenant(null);
    selectTab("admin-organizations");
  };

  const handleInspectTenant = (targetTenant: TenantData) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("yumnan_active_tenant_id", String(targetTenant.id));
      localStorage.setItem("yumnan_inspected_tenant", JSON.stringify(targetTenant));
    }
    setInspectedTenant(targetTenant);
    selectTab("dashboard");
  };

  return (
    <div className="min-h-screen flex bg-canvas overflow-x-clip">
      <Sidebar
        currentTab={
          isSuperAdmin && !isInspecting
            ? currentTab.startsWith("admin-")
              ? currentTab
              : "admin-overview"
            : currentTab
        }
        onSelectTab={selectTab}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isInspecting={isInspecting}
        inspectedTenant={inspectedTenant}
        onExitInspect={handleExitInspect}
        activeRole={activeRole}
        allowedTabs={spatieAllowedTabs}
      />

      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-clip">
        <Header
          currentTab={currentTab}
          onToggleSidebar={() => setMobileSidebarOpen(true)}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebarCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          onSelectTab={selectTab}
          onOpenCommandPalette={() => setCommandOpen(true)}
          activeRole={activeRole}
          onSelectRole={handleSelectRole}
        />

        <CommandPalette
          isOpen={commandOpen}
          onClose={() => setCommandOpen(false)}
          onSelectTab={selectTab}
          activeRole={activeRole}
        />

        <main className="flex-1 p-4 md:p-8 pb-24 lg:pb-8 max-w-7xl w-full mx-auto min-w-0 overflow-x-clip">
          {isInspecting && (
            <div className="mb-6 p-4 rounded-2xl bg-sky-950 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg border border-sky-800">
              <div className="flex items-center gap-3">
                <OrgLogo
                  logoUrl={inspectedTenant.portal_logo_url}
                  name={inspectedTenant.ngo_name}
                  size="md"
                  className="border-sky-700"
                />
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-2xs px-2 py-0.5 rounded-md bg-sky-800 text-sky-200 font-bold">
                      {t("admin.inspecting_mode")}
                    </span>
                    <span className="text-sm font-bold text-white">{inspectedTenant.ngo_name}</span>
                    <span
                      className={`text-2xs px-2 py-0.5 rounded-md font-bold ${
                        activeRole !== "admin"
                          ? "bg-amber-400/20 text-amber-200 border border-amber-400/40"
                          : "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                      }`}
                    >
                      {ROLE_LABELS_AR[activeRole] || activeRole}
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleExitInspect}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-sky-950 hover:bg-sky-50 transition-colors shadow-xs cursor-pointer flex items-center gap-2 shrink-0 self-end sm:self-auto"
              >
                <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
                <span>{t("admin.return_to_hub")}</span>
              </button>
            </div>
          )}

          <SubscriptionBanner />

          {isSuperAdmin && !isInspecting ? (
            currentTab === "admin-platform-settings" ? (
              <PlatformSettingsView />
            ) : currentTab === "admin-analytics" ? (
              <VisitsAnalyticsView />
            ) : currentTab === "admin-leads" ? (
              <LeadsManagementView />
            ) : currentTab === "admin-contracts" ? (
              <ContractsAndReceiptsView />
            ) : currentTab === "admin-billing" ? (
              <BillingAndCouponsView />
            ) : currentTab === "admin-broadcasts" ? (
              <BroadcastsView />
            ) : currentTab === "admin-support" ? (
              <SupportAndAuditView />
            ) : currentTab === "admin-organizations" ? (
              <OrganizationsManagement onInspectTenant={handleInspectTenant} />
            ) : (
              <ExecutiveOverviewView onNavigateTab={selectTab} />
            )
          ) : isPermissionsLoading ? (
            <div className="max-w-lg mx-auto my-16 p-8 text-center space-y-3">
              <RefreshCw className="w-6 h-6 animate-spin text-brand mx-auto" />
              <p className="text-xs font-medium text-ink-muted">جاري تحديث صلاحيات الدور...</p>
            </div>
          ) : !isTabAllowedForRole ? (
            <div className="max-w-lg mx-auto my-12 p-8 rounded-card bg-surface border border-line shadow-card text-center space-y-4">
              <div className="w-12 h-12 rounded-control bg-danger-soft border border-danger/20 text-danger font-mono font-semibold text-base flex items-center justify-center mx-auto">
                403
              </div>
              <h2 className="text-lg font-semibold text-ink">وصول غير مصرح به</h2>
              <p className="text-sm text-ink-muted leading-relaxed">
                دورك الحالي ({ROLE_LABELS_AR[activeRole] || activeRole}) لا يملك صلاحية الوصول إلى هذا القسم
              </p>
              <button
                type="button"
                onClick={() => selectTab("dashboard")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand hover:bg-brand-hover text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span>العودة إلى لوحة القيادة</span>
              </button>
            </div>
          ) : (
            <>
              {currentTab === "dashboard" && (
                <TenantDashboard
                  key={inspectedTenant?.id ?? tenant?.id ?? 0}
                  onNavigate={selectTab}
                />
              )}
              {currentTab === "approvals" && <ApprovalsView onNavigate={selectTab} />}
              {currentTab === "accounting" && (
                <AccountingView
                  initialTab={accountingSubTab}
                  onSectionSync={(sub) => {
                    if (sub === "reports") selectTab("reports");
                  }}
                />
              )}
              {currentTab === "reports" && (
                <AccountingView
                  initialTab="reports"
                  onSectionSync={(sub) => {
                    if (sub !== "reports") selectTab("accounting");
                  }}
                />
              )}
              {currentTab === "beneficiaries" && <BeneficiariesView />}
              {currentTab === "distribution" && <DistributionScannerView />}
              {currentTab === "governance" && <GovernanceView />}
              {currentTab === "donors" && <DonorsView initialTab="donors" />}
              {currentTab === "awqaf" && <DonorsView initialTab="awqaf" />}
              {currentTab === "volunteers" && <VolunteersView />}
              {currentTab === "hr" && <HrView />}
              {currentTab === "inventory" && <InventoryView />}
              {currentTab === "correspondence" && <CorrespondenceView />}
              {currentTab === "fleet" && <FleetView />}
              {currentTab === "audit-trail" && <AuditTrailView />}
              {currentTab === "users-permissions" && <SettingsView initialTab="users" />}
              {currentTab === "settings" && <SettingsView initialTab="profile" />}
              {currentTab === "public-portal" && (
                <PublicPortalView
                  slugOrId={
                    (isInspecting && inspectedTenant?.domain_subdomain) ||
                    tenant?.domain_subdomain ||
                    String((isInspecting && inspectedTenant?.id) || tenant?.id || 1)
                  }
                  onBackToDashboard={() => setCurrentTab("dashboard")}
                />
              )}
            </>
          )}
        </main>

        {/* Mobile Fixed Bottom Navigation Bar (NGO Workspace) */}
        {(!isSuperAdmin || isInspecting) && (
          <nav
            aria-label="التنقل السفلي للجوال"
            className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-line shadow-[0_-2px_10px_rgba(15,23,42,0.06)] print:hidden"
          >
            <div className="px-1.5 py-1.5 grid grid-cols-5 gap-1">
              {[
                { id: "dashboard", label: "الرئيسية", icon: Home },
                { id: "distribution", label: "التوزيع/المسح", icon: QrCode },
                { id: "beneficiaries", label: "المستفيدون", icon: Users },
                { id: "approvals", label: "الإشعارات", icon: Bell },
                { id: "__more__", label: "المزيد", icon: Menu },
              ].map((item) => {
                const Icon = item.icon;
                const active = item.id !== "__more__" && currentTab === item.id;
                const isAllowed =
                  item.id === "__more__" ||
                  activeRole === "admin" ||
                  !spatieAllowedTabs ||
                  spatieAllowedTabs.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={!isAllowed}
                    onClick={() => {
                      if (item.id === "__more__") {
                        setMobileSidebarOpen(true);
                      } else if (isAllowed) {
                        selectTab(item.id);
                      }
                    }}
                    className={`py-1.5 px-1 rounded-control text-[11px] font-medium flex flex-col items-center gap-0.5 transition-colors ${
                      active
                        ? "text-brand bg-brand/10 font-semibold"
                        : isAllowed
                        ? "text-ink-muted hover:bg-surface-muted"
                        : "text-ink-muted/40 cursor-not-allowed"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="truncate max-w-full">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
