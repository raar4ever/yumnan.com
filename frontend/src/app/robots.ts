import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login"],
        disallow: ["/dashboard", "/ngo/yumnan-demo", "/api/"],
      },
    ],
    sitemap: "https://yumnan.com/sitemap.xml",
    host: "https://yumnan.com",
  };
}
