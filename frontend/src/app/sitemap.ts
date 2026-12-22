import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: "https://yumnan.com",
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: "https://yumnan.com/login",
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];
}
