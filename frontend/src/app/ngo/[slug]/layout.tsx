import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    absolute: "بوابة الشفافية | يُمنان",
  },
};

export default function NgoPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
