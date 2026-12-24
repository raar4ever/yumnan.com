"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../lib/api";

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  user_type: "super_admin" | "admin" | "distributor" | "accountant" | "auditor" | "employee" | "researcher" | "board_member" | "hr_manager" | "fleet_officer" | "donor";
  tenant_id: number | null;
  must_change_password?: boolean;
  roles?: string[];
  permissions?: string[];
}

function clearTransientTenantStorage() {
  if (typeof window === "undefined") return;
  localStorage.removeItem("yumnan_preview_role");
  localStorage.removeItem("yumnan_active_tenant_id");
  localStorage.removeItem("yumnan_inspected_tenant");
}

export interface TenantInfo {
  id: number;
  ngo_name: string;
  license_number: string;
  domain_subdomain?: string;
  portal_logo_url?: string | null;
  subscription_status: "active" | "suspended" | "pending" | "expired";
  is_activated: boolean;
  subscription_start_at: string | null;
  subscription_end_at: string | null;
  days_remaining: number;
  is_active: boolean;
}

interface AuthContextType {
  user: UserProfile | null;
  tenant: TenantInfo | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [tenant, setTenant] = useState<TenantInfo | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchProfile = async () => {
    try {
      const res = await apiRequest("/auth/me");
      if (res.success) {
        if (res.user?.user_type !== "super_admin") {
          localStorage.removeItem("yumnan_active_tenant_id");
          localStorage.removeItem("yumnan_inspected_tenant");
          localStorage.removeItem("yumnan_preview_role");
        }
        setUser(res.user);
        setTenant(res.tenant);
      }
    } catch (err) {
      console.error("Failed to load user session", err);
      localStorage.removeItem("yumnan_token");
      clearTransientTenantStorage();
      setToken(null);
      setUser(null);
      setTenant(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const savedToken = localStorage.getItem("yumnan_token");
    if (savedToken) {
      setToken(savedToken);
      fetchProfile();
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = async (email: string, password: string = "password123") => {
    setIsLoading(true);
    clearTransientTenantStorage();
    try {
      const res = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      if (res.success && res.token) {
        clearTransientTenantStorage();
        localStorage.setItem("yumnan_token", res.token);
        setToken(res.token);
        setUser(res.user);
        setTenant(res.tenant);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch (e) {
      // ignore
    } finally {
      localStorage.removeItem("yumnan_token");
      clearTransientTenantStorage();
      setToken(null);
      setUser(null);
      setTenant(null);
    }
  };

  const refreshProfile = async () => {
    await fetchProfile();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        tenant,
        token,
        isLoading,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
