import type { MetadataRoute } from "next";

import { INFO_PAGES } from "@/config/info-pages";
import { SITE_URL } from "@/config/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/nanny-services-bangalore`, changeFrequency: "monthly", priority: 0.95 },
    ...Object.values(INFO_PAGES).map((p) => ({
      url: `${SITE_URL}/${p.slug}`,
      changeFrequency: "yearly" as const,
      priority: "legal" in p ? 0.3 : 0.6,
    })),
  ];
}
