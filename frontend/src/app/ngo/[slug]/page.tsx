"use client";

import React, { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { PublicPortalView } from "../../../components/public/PublicPortalView";

function PublicNgoContent() {
  const params = useParams();
  const router = useRouter();
  const slug = Array.isArray(params?.slug) ? params.slug[0] : (params?.slug || "1");

  return (
    <div className="min-h-screen bg-[#F8FAFC] py-6 px-4 md:px-8">
      <div className="max-w-7xl mx-auto">
        <PublicPortalView
          slugOrId={slug}
          onBackToDashboard={() => router.push("/")}
        />
      </div>
    </div>
  );
}

export default function PublicNgoPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <PublicNgoContent />
    </Suspense>
  );
}
