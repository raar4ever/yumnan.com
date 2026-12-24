import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    absolute: "بوابة المستفيدين | يُمنان",
  },
};

export default function BeneficiaryPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
