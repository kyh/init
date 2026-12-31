import { ogCardResponse } from "#/app/og/_components/og-card.tsx";
import { siteConfig } from "#/lib/site-config.ts";

/** The share card of every page that has none of its own, prerendered at build. */
export const GET = () =>
  ogCardResponse({ description: siteConfig.description, title: siteConfig.name });
