import type { MetadataRoute } from "next";

import { siteConfig } from "#/lib/site-config.ts";

/**
 * Content-Signal (https://contentsignals.org) states how AI systems may use this content:
 * search = appear in results, ai-input = ground AI answers, ai-train = train models.
 *
 * /auth and /dashboard stay out of search through meta noindex, not Disallow: a disallowed
 * path can still be indexed from external links, since crawlers never fetch it to see the noindex.
 */
const robots = () =>
  ({
    rules: {
      allow: "/",
      other: { "Content-Signal": "search=yes, ai-input=yes, ai-train=yes" },
      userAgent: "*",
    },
    sitemap: `${siteConfig.url}/sitemap.xml`, // if: docs or legal or marketing
  }) satisfies MetadataRoute.Robots;

export default robots;
