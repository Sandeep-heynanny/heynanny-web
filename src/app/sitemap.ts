import type { MetadataRoute } from "next";

import { LANDING_PAGES } from "@/config/landing-pages";
import { SITE_URL } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    ...LANDING_PAGES.map((p) => ({
      url: `${SITE_URL}/${p.slug}`,
      changeFrequency: "monthly" as const,
      priority: p.kind === "service" ? 0.9 : 0.8,
    })),
  ];
}
