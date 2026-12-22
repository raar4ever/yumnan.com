import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "../components/providers/AppProviders";

export const metadata: Metadata = {
  title: "يُمْنان | Yumnan - Non-Profit Enterprise SaaS",
  description: "Enterprise SaaS platform for Non-Profit Associations & Governance",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      className="h-full"
      style={
        {
          "--font-arabic": "'IBM Plex Sans Arabic'",
          "--font-sans": "'Plus Jakarta Sans'",
        } as React.CSSProperties
      }
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900 antialiased font-[family-name:var(--font-arabic),var(--font-sans),system-ui,sans-serif]">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
