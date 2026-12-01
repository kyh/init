import type { MetadataRoute } from "next";

import { siteConfig } from "#/lib/site-config.ts";
import { sitePageLinks, source } from "#/lib/source.ts";

const sitemap = () => {
  const lastModified = new Date();

  const docs = source.getPages().map((page) => ({
    changeFrequency: "weekly" as const,
    lastModified: page.data.modified,
    priority: 0.5,
    url: `${siteConfig.url}${page.url}`,
  }));

  return [
    {
      changeFrequency: "weekly",
      lastModified,
      priority: 1,
      url: siteConfig.url,
    },
    ...docs,
    ...sitePageLinks().map((page) => ({
      changeFrequency: "yearly" as const,
      lastModified,
      priority: 0.3,
      url: `${siteConfig.url}${page.url}`,
    })),
  ] satisfies MetadataRoute.Sitemap;
};

export default sitemap;
