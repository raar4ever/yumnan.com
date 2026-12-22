"use client";

import React, { Suspense } from "react";
import { LanguageProvider } from "../../context/LanguageContext";
import { AuthProvider } from "../../context/AuthContext";
import { BrandingProvider } from "../../context/BrandingContext";
import { ToastProvider } from "../ui/ToastProvider";
import { AnalyticsTracker } from "./AnalyticsTracker";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <BrandingProvider>
        <AuthProvider>
          <ToastProvider>
            <Suspense fallback={null}>
              <AnalyticsTracker />
            </Suspense>
            {children}
          </ToastProvider>
        </AuthProvider>
      </BrandingProvider>
    </LanguageProvider>
  );
}
