"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../context/AuthContext";
import { LoginView } from "../../components/auth/LoginView";
import { RefreshCw } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && user) {
      router.replace("/dashboard");
    }
  }, [isLoading, user, router]);

  if (isLoading || user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-canvas">
        <RefreshCw className="w-7 h-7 text-brand animate-spin" />
      </div>
    );
  }

  return <LoginView />;
}
