"use client";

import React from "react";
import { LanguageProvider } from "../../context/LanguageContext";
import { AuthProvider } from "../../context/AuthContext";
import { BrandingProvider } from "../../context/BrandingContext";
import { ToastProvider } from "../ui/ToastProvider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <LanguageProvider>
      <BrandingProvider>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </BrandingProvider>
    </LanguageProvider>
  );
}
