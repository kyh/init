import type { MetadataRoute } from "next";

import { siteConfig } from "#/lib/site-config.ts";
import { sitePageLinks, source } from "#/lib/source.ts";

const sitemap = () => {
  const lastModified = new Date(); // if: legal or marketing

  // if: docs
  const docs = source.getPages().map((page) => ({
    changeFrequency: "weekly" as const,
    lastModified: page.data.modified,
    priority: 0.5,
    url: `${siteConfig.url}${page.url}`,
  }));
  // end: docs

  // if: legal or marketing
  const pages = sitePageLinks().map((page) => ({
    changeFrequency: "yearly" as const,
    lastModified,
    priority: 0.3,
    url: `${siteConfig.url}${page.url}`,
  }));
  // end: legal or marketing

  return [
    // if: marketing
    {
      changeFrequency: "weekly",
      lastModified,
      priority: 1,
      url: siteConfig.url,
    },
    // end: marketing
    ...docs, // if: docs
    ...pages, // if: legal or marketing
  ] satisfies MetadataRoute.Sitemap;
};

export default sitemap;
