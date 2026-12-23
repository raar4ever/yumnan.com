"use client";

import React from "react";
import { useLanguage } from "../../context/LanguageContext";
import { useAuth } from "../../context/AuthContext";
import { toRiyadhIsoDate } from "../../lib/formatDate";
import { Clock, AlertTriangle, AlertCircle, } from "lucide-react";

export function SubscriptionBanner() {
  const { t } = useLanguage();
  const { tenant, user } = useAuth();

  if (user?.user_type === "super_admin" || !tenant) {
    return null;
  }

  const { subscription_status, days_remaining, subscription_end_at, is_activated } = tenant;
  const cleanEndDate = subscription_end_at ? toRiyadhIsoDate(subscription_end_at) : "";

  // If healthy and active with > 30 days remaining, keep dashboard clean
  if (subscription_status === "active" && is_activated && days_remaining > 30) {
    return null;
  }

  // Active but expiring soon (<= 30 days)
  if (subscription_status === "active" && is_activated && days_remaining <= 30) {
    return (
      <div className="mb-6 p-3.5 px-4 rounded-xl bg-amber-50/90 border border-amber-200/90 flex items-center justify-between gap-4 text-amber-900 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="text-xs font-medium">
            {t("subscription.banner_expiring", { days: days_remaining })}
          </span>
        </div>
        <span className="text-2xs font-mono font-semibold px-2.5 py-0.5 rounded-md bg-white border border-amber-300 text-amber-800 shrink-0">
          {t("subscription.valid_until")}: {cleanEndDate}
        </span>
      </div>
    );
  }

  // Pending State
  if (subscription_status === "pending" || !is_activated) {
    return (
      <div className="mb-6 p-4 rounded-xl bg-amber-50/90 border border-amber-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-amber-950 shadow-2xs">
        <div className="flex items-center gap-3">
          <Clock className="w-5 h-5 text-amber-600 shrink-0 animate-pulse" />
          <div>
            <h3 className="text-xs font-bold">{t("subscription.pending")}</h3>
            <p className="text-2xs text-amber-800/90 mt-0.5">{t("subscription.banner_pending")}</p>
          </div>
        </div>
      </div>
    );
  }

  // Suspended or Expired
  return (
    <div className="mb-6 p-4 rounded-xl bg-rose-50/90 border border-rose-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-rose-950 shadow-2xs">
      <div className="flex items-center gap-3">
        <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
        <div>
          <h3 className="text-xs font-bold">
            {subscription_status === "suspended" ? t("subscription.suspended") : t("subscription.expired")}
          </h3>
          <p className="text-2xs text-rose-800/90 mt-0.5">{t("subscription.banner_expired")}</p>
        </div>
      </div>
    </div>
  );
}
