import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const isDemo =
    slug === "yumnan-demo" || slug.startsWith("demo") || slug.includes("-qa-");

  if (isDemo) {
    return {
      title: "معاينة تجريبية لبوابة الجمعية — يُمْنان",
      description:
        "بوابة افتراضية تجريبية لاستعراض تجربة التبرع والشفافية وطلبات المساعدة في منصة يُمْنان للقطاع غير الربحي.",
      robots: {
        index: false,
        follow: false,
        googleBot: {
          index: false,
          follow: false,
        },
      },
    };
  }

  return {
    title: "بوابة الجمعية الإلكترونية — يُمْنان",
    description:
      "البوابة الرسمية للشفافية والإفصاح، التبرع الإلكتروني، وخدمات المستفيدين عبر منصة يُمْنان.",
  };
}

export default function PublicNgoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
