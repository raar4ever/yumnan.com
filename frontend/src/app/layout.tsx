import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProviders } from "../components/providers/AppProviders";

const SITE_URL = "https://yumnan.com";
const MARKETING_TITLE = "منصة يمنان | نظام التشغيل السحابي المتكامل للجمعيات الأهلية والأوقاف";
const MARKETING_DESC =
  "أدر جمعيتك الأهلية أو وقفك باحترافية: محاسبة غير ربحية، حوكمة المركز الوطني NCNP، المستفيدون، التبرعات، الأوقاف، الرواتب ومدد، وبوابة تبرع مستقلة في منصة سحابية سعودية واحدة.";

export const viewport: Viewport = {
  themeColor: "#1A365D",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: MARKETING_TITLE,
    template: "%s | منصة يمنان",
  },
  description: MARKETING_DESC,
  applicationName: "منصة يمنان",
  keywords: [
    "منصة يمنان",
    "يمنان",
    "نظام إدارة الجمعيات الخيرية",
    "برنامج محاسبة للجمعيات الأهلية",
    "حوكمة المركز الوطني لتنمية القطاع غير الربحي",
    "إدارة الأوقاف",
    "نظام التبرعات الإلكتروني",
    "إدارة المستفيدين والمساعدات",
    "القطاع غير الربحي السعودي",
    "NCNP",
    "Yumnan SaaS",
  ],
  authors: [{ name: "شركة فلك القوت", url: SITE_URL }],
  creator: "شركة فلك القوت",
  publisher: "شركة فلك القوت",
  alternates: {
    canonical: SITE_URL,
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/yumnan-icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.ico",
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "ar_SA",
    url: SITE_URL,
    siteName: "منصة يمنان",
    title: MARKETING_TITLE,
    description: MARKETING_DESC,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: MARKETING_TITLE,
        type: "image/png",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: MARKETING_TITLE,
    description: MARKETING_DESC,
    images: ["/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "منصة يمنان",
      alternateName: "Yumnan Platform",
      url: SITE_URL,
      logo: `${SITE_URL}/yumnan-logo.png`,
      email: "info@yumnan.com",
      parentOrganization: {
        "@type": "Organization",
        name: "شركة فلك القوت",
        identifier: "7055666817",
      },
    },
    {
      "@type": "SoftwareApplication",
      name: "منصة يمنان",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      inLanguage: "ar-SA",
      url: SITE_URL,
      image: `${SITE_URL}/og-image.png`,
      description: MARKETING_DESC,
    },
  ],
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
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-NWQ2BK6X" />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date());`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#F8FAFC] text-slate-900 antialiased font-[family-name:var(--font-arabic),var(--font-sans),system-ui,sans-serif]">
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-NWQ2BK6X"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
