"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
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
import { AccountingView } from "../../components/accounting/AccountingView";
import { BeneficiariesView } from "../../components/beneficiaries/BeneficiariesView";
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
import { RefreshCw, Building2, ArrowLeft } from "lucide-react";

export default function DashboardPage() {
  const router = useRouter();
  const { user, tenant, isLoading } = useAuth();
  const { t } = useLanguage();
  const [tabOverride, setCurrentTab] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [inspectedTenant, setInspectedTenant] = useState<TenantData | null>(null);
  const [roleOverride, setActiveRole] = useState<string | null>(null);
  const [commandOpen, setCommandOpen] = useState(false);

  const defaultRole = user?.user_type === "super_admin" ? "admin" : (user?.user_type || "admin");
  const defaultTab = user?.user_type === "super_admin" ? "admin-overview" : "dashboard";
  const activeRole = roleOverride ?? defaultRole;
  const currentTab = tabOverride ?? defaultTab;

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

  const isSuperAdmin = user.user_type === "super_admin";
  const isInspecting = isSuperAdmin && !!inspectedTenant;

  const handleExitInspect = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("yumnan_active_tenant_id");
    }
    setInspectedTenant(null);
    setCurrentTab("admin-organizations");
  };

  const handleInspectTenant = (targetTenant: TenantData) => {
    if (typeof window !== "undefined") {
      localStorage.setItem("yumnan_active_tenant_id", String(targetTenant.id));
    }
    setInspectedTenant(targetTenant);
    setCurrentTab("dashboard");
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
        onSelectTab={(tab) => setCurrentTab(tab)}
        isOpenMobile={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isInspecting={isInspecting}
        inspectedTenant={inspectedTenant}
        onExitInspect={handleExitInspect}
        activeRole={activeRole}
      />

      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-clip transition-all duration-300">
        <Header
          currentTab={currentTab}
          onToggleSidebar={() => setMobileSidebarOpen(true)}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebarCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
          onSelectTab={setCurrentTab}
          onOpenCommandPalette={() => setCommandOpen(true)}
          activeRole={activeRole}
          onSelectRole={setActiveRole}
        />

        <CommandPalette
          isOpen={commandOpen}
          onClose={() => setCommandOpen(false)}
          onSelectTab={(tab) => setCurrentTab(tab)}
          activeRole={activeRole}
        />

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto min-w-0 overflow-x-clip">
          {isInspecting && (
            <div className="mb-6 p-4 rounded-2xl bg-sky-950 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg border border-sky-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-sky-900 border border-sky-700 flex items-center justify-center font-bold text-sky-200 shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xs px-2 py-0.5 rounded-md bg-sky-800 text-sky-200 font-bold">
                      {t("admin.inspecting_mode")}
                    </span>
                    <span className="text-sm font-bold text-white">{inspectedTenant.ngo_name}</span>
                  </div>
                  <p className="text-xs text-sky-300 mt-0.5">{t("admin.inspecting_desc")}</p>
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
              <ExecutiveOverviewView onNavigateTab={(tab) => setCurrentTab(tab)} />
            )
          ) : (
            <>
              {currentTab === "dashboard" && <TenantDashboard />}
              {currentTab === "accounting" && <AccountingView />}
              {currentTab === "beneficiaries" && <BeneficiariesView />}
              {currentTab === "governance" && <GovernanceView />}
              {currentTab === "donors" && <DonorsView />}
              {currentTab === "volunteers" && <VolunteersView />}
              {currentTab === "hr" && <HrView />}
              {currentTab === "inventory" && <InventoryView />}
              {currentTab === "correspondence" && <CorrespondenceView />}
              {currentTab === "fleet" && <FleetView />}
              {currentTab === "audit-trail" && <AuditTrailView />}
              {currentTab === "settings" && <SettingsView />}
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
      </div>
    </div>
  );
}
