import type { Metadata } from "next";
import { buildNgoRouteMetadata } from "../../../lib/ngoMetadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return buildNgoRouteMetadata(slug, "portal");
}

export default function NgoPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
