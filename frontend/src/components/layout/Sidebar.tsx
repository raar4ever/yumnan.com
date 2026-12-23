"use client";

import React from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { BrandLogo } from "../ui/BrandLogo";
import {
  LayoutDashboard,
  Building2,
  Receipt,
  Users,
  ShieldCheck,
  X,
  ChevronDown,
  Settings2,
  Heart,
  HandHeart,
  UserCog,
  Boxes,
  Mail,
  Car,
  ShieldAlert,
  Globe,
  ArrowLeft,
  BarChart3,
  TrendingUp,
  UserPlus,
  CreditCard,
  Megaphone,
  LifeBuoy,
  FileText,
  QrCode,
} from "lucide-react";

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isInspecting?: boolean;
  inspectedTenant?: { ngo_name: string; license_number: string } | null;
  onExitInspect?: () => void;
  activeRole?: string;
  allowedTabs?: string[] | null;
}

export function Sidebar({
  currentTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  isCollapsed = false,
  onToggleCollapse,
  isInspecting = false,
  inspectedTenant = null,
  onExitInspect,
  activeRole = "admin",
  allowedTabs = null,
}: SidebarProps) {
  const { t, locale } = useLanguage();
  const { user, tenant } = useAuth();
  const activeTenant = isInspecting && inspectedTenant ? inspectedTenant : tenant;

  const isSuperAdmin = user?.user_type === "super_admin";

  const adminSections = [
    {
      titleKey: "nav.admin_group_growth",
      items: [
        { id: "admin-overview", labelKey: "nav.admin_overview", icon: TrendingUp },
        { id: "admin-analytics", labelKey: "nav.platform_analytics", icon: BarChart3 },
        { id: "admin-leads", labelKey: "nav.admin_leads", icon: UserPlus },
      ],
    },
    {
      titleKey: "nav.admin_group_tenants",
      items: [
        { id: "admin-organizations", labelKey: "nav.organizations", icon: Building2 },
        { id: "admin-contracts", labelKey: "nav.admin_contracts", icon: FileText },
        { id: "admin-billing", labelKey: "nav.admin_billing", icon: CreditCard },
      ],
    },
    {
      titleKey: "nav.admin_group_marketing",
      items: [
        { id: "admin-broadcasts", labelKey: "nav.admin_broadcasts", icon: Megaphone },
        { id: "admin-support", labelKey: "nav.admin_support", icon: LifeBuoy },
      ],
    },
    {
      titleKey: "nav.admin_group_system",
      items: [
        { id: "admin-platform-settings", labelKey: "nav.platform_settings", icon: Settings2 },
      ],
    },
  ];

  const ngoSections = [
    {
      titleKey: "nav.dashboard",
      titleAr: "الرئيسية",
      titleEn: "Overview",
      items: [
        { id: "dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
      ],
    },
    {
      titleKey: "nav.accounting",
      titleAr: "المالية وتنمية الموارد",
      titleEn: "Finance & Fundraising",
      items: [
        { id: "accounting", labelKey: "nav.accounting", icon: Receipt },
        { id: "donors", labelKey: "nav.donors", icon: Heart },
      ],
    },
    {
      titleKey: "nav.beneficiaries",
      titleAr: "البرامج والمستفيدون",
      titleEn: "Programs & Beneficiaries",
      items: [
        { id: "beneficiaries", labelKey: "nav.beneficiaries", icon: Users },
        { id: "distribution", labelKey: "nav.distribution", labelAr: "التوزيع والتسليمات", labelEn: "Distribution & Pickup", icon: QrCode },
        { id: "volunteers", labelKey: "nav.volunteers", icon: HandHeart },
        { id: "public-portal", labelKey: "public_portal.nav_portal", icon: Globe },
      ],
    },
    {
      titleKey: "nav.governance",
      titleAr: "الحوكمة والرقابة",
      titleEn: "Governance & Audit",
      items: [
        { id: "governance", labelKey: "nav.governance", icon: ShieldCheck },
        { id: "audit-trail", labelKey: "nav.audit_trail", icon: ShieldAlert },
      ],
    },
    {
      titleKey: "nav.correspondence",
      titleAr: "العمليات المساندة",
      titleEn: "Operations",
      items: [
        { id: "hr", labelKey: "nav.hr", icon: UserCog },
        { id: "inventory", labelKey: "nav.inventory", icon: Boxes },
        { id: "correspondence", labelKey: "nav.correspondence", icon: Mail },
        { id: "fleet", labelKey: "nav.fleet", icon: Car },
      ],
    },
    {
      titleKey: "nav.settings",
      titleAr: "إعدادات الجمعية",
      titleEn: "Organization Settings",
      items: [
        { id: "settings", labelKey: "nav.settings", icon: Settings2 },
      ],
    },
  ];

  // 100% Dynamic Spatie Permission-driven navigation (falls back to dashboard only while loading)
  const roleAllowed =
    Array.isArray(allowedTabs) && allowedTabs.length > 0
      ? allowedTabs
      : activeRole === "admin"
      ? [
          "dashboard", "accounting", "beneficiaries", "distribution", "governance", "donors",
          "volunteers", "hr", "inventory", "correspondence", "fleet", "audit-trail",
          "settings", "public-portal",
        ]
      : ["dashboard", "public-portal"];

  const filteredNgoSections = ngoSections
    .map((sec) => ({
      ...sec,
      items: sec.items.filter((item) => roleAllowed.includes(item.id)),
    }))
    .filter((sec) => sec.items.length > 0);

  const sections = isSuperAdmin && !isInspecting ? adminSections : filteredNgoSections;

  const content = (
    <div
      className={`flex flex-col h-full bg-surface text-ink-soft select-none border-e border-line transition-[width] duration-200 ease-out ${
        isCollapsed ? "w-18" : "w-64"
      }`}
    >
      {/* Brand & Workspace Switcher Header */}
      <div className={`p-3 border-b border-zinc-100 flex items-center ${isCollapsed ? "justify-center" : "justify-between"}`}>
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={onToggleCollapse}
              className="w-10 h-10 rounded-xl bg-white border border-zinc-200 flex items-center justify-center shadow-xs hover:bg-zinc-50 transition-colors cursor-pointer group relative p-1"
              title={t("common.expand_sidebar")}
            >
              <BrandLogo variant="icon" size="sm" />
              <span className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white"></span>
            </button>
            {onToggleCollapse && (
              <button
                onClick={onToggleCollapse}
                className="p-1 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors cursor-pointer"
                title={t("common.expand_sidebar")}
              >
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${locale === "ar" ? "rotate-90" : "-rotate-90"}`} />
              </button>
            )}
          </div>
        ) : (
          <div className="w-full flex items-center justify-between gap-2 p-2 rounded-xl border border-zinc-200/70 bg-zinc-50/70 hover:bg-zinc-100/80 transition-colors">
            <div className="flex items-center gap-2.5 min-w-0">
              {isSuperAdmin && !isInspecting ? (
                <BrandLogo variant="wordmark" size="sm" />
              ) : (
                <>
                  <div className="w-8 h-8 rounded-lg bg-white border border-zinc-200 flex items-center justify-center shrink-0 shadow-xs p-0.5">
                    <BrandLogo variant="icon" size="xs" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {activeTenant?.ngo_name || "—"}
                      </span>
                    </div>
                    <p className="text-2xs text-zinc-500 font-mono truncate">
                      {activeTenant?.license_number
                        ? `${t("admin.license_no")}: ${activeTenant.license_number}`
                        : "—"}
                    </p>
                  </div>
                </>
              )}
            </div>

            {onCloseMobile ? (
              <button
                onClick={onCloseMobile}
                className="lg:hidden p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                {onToggleCollapse && (
                  <button
                    onClick={onToggleCollapse}
                    className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
                    title={t("common.collapse_sidebar")}
                  >
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${locale === "ar" ? "-rotate-90" : "rotate-90"}`} />
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Return to Admin Hub Button when inspecting */}
      {isInspecting && !isCollapsed && (
        <div className="px-3 pt-2">
          <button
            onClick={onExitInspect}
            className="w-full p-2 rounded-xl bg-sky-950 text-sky-100 hover:bg-sky-900 border border-sky-800 text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors shadow-2xs"
          >
            <div className="flex items-center gap-2">
              <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180 text-sky-400" />
              <span>{t("admin.return_to_hub")}</span>
            </div>
          </button>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className={`flex-1 ${isCollapsed ? "px-2 py-3 space-y-3" : "px-3 py-3 space-y-5"} overflow-y-auto`}>
        {sections.map((section, idx) => (
          <div key={idx} className="space-y-1">
            {!isCollapsed ? (
              <p className="px-2.5 pb-1 text-xs font-medium text-ink-muted">
                {"titleAr" in section && "titleEn" in section
                  ? locale === "ar"
                    ? String(section.titleAr)
                    : String(section.titleEn)
                  : t(section.titleKey)}
              </p>
            ) : (
              idx > 0 && <div className="h-px bg-line my-2 mx-1" />
            )}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.id;
                const itemLabel =
                  "labelAr" in item && "labelEn" in item
                    ? locale === "ar"
                      ? String(item.labelAr)
                      : String(item.labelEn)
                    : t(item.labelKey);
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelectTab(item.id);
                      if (onCloseMobile) onCloseMobile();
                    }}
                    title={isCollapsed ? itemLabel : undefined}
                    className={`w-full flex items-center rounded-lg text-sm font-medium transition-colors cursor-pointer relative group ${
                      isCollapsed
                        ? "justify-center p-2.5"
                        : "gap-2.5 px-2.5 py-2"
                    } ${
                      isActive
                        ? "bg-brand text-brand-fg font-semibold"
                        : "text-zinc-600 hover:bg-zinc-100/80 hover:text-zinc-900"
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-ink-muted"}`} />
                    {!isCollapsed && (
                      <>
                        <span className="flex-1 text-start truncate">{itemLabel}</span>
                      </>
                    )}

                    {/* Tooltip for collapsed state */}
                    {isCollapsed && (
                      <div className="absolute start-full ms-2 z-50 hidden group-hover:flex items-center px-2.5 py-1 rounded-md bg-brand text-brand-fg text-2xs font-medium whitespace-nowrap shadow-[var(--shadow-pop)] pointer-events-none">
                        {itemLabel}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer Info & System Status */}
      <div className={`p-3 border-t border-zinc-100 bg-zinc-50/50 ${isCollapsed ? "flex flex-col items-center justify-center text-center" : ""}`}>
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-1" title={locale === "ar" ? "النظام متصل" : "System online"}>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          </div>
        ) : (
          <div className="flex items-center justify-between text-2xs text-zinc-500">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <span className="font-medium text-zinc-700">
                {locale === "ar" ? "سحابة يُمْنان متصلة" : "Yumnan Cloud Online"}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block h-screen sticky top-0 shrink-0 z-20 transition-[width] duration-200 ease-out ${
          isCollapsed ? "w-18" : "w-64"
        }`}
      >
        {content}
      </aside>

      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-night/40" onClick={onCloseMobile} />
          <div className="relative w-72 max-w-[85vw] h-full shadow-[var(--shadow-pop)] z-10">{content}</div>
        </div>
      )}
    </>
  );
}
