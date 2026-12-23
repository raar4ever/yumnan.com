"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { BeneficiaryPortalApp } from "../../../../components/beneficiary-portal/BeneficiaryPortalApp";

function BeneficiaryPortalContent() {
  const params = useParams();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : (params?.slug || "1");
  return <BeneficiaryPortalApp slug={slug} />;
}

export default function NgoBeneficiaryPortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-canvas flex items-center justify-center text-sm text-ink-muted">
          جاري تحميل بوابة المستفيدين...
        </div>
      }
    >
      <BeneficiaryPortalContent />
    </Suspense>
  );
}
