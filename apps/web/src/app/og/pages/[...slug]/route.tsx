import { notFound } from "next/navigation";

import { ogCardResponse } from "#/app/og/_components/og-card.tsx";
import { sitePageImage } from "#/lib/page-metadata.ts";
import { findSitePage, sitePageLinks } from "#/lib/source.ts";

const LEGAL_PAGES = new Set(["/privacy", "/terms"]);

/** One card per marketing page (about, contact, privacy, terms), prerendered at build. */
export const GET = async (_request: Request, { params }: RouteContext<"/og/pages/[...slug]">) => {
  const { slug } = await params;
  const page = findSitePage(`/${slug.slice(0, -1).join("/")}`);

  if (!page) {
    notFound();
  }

  const eyebrow = LEGAL_PAGES.has(page.url) ? "Legal" : "Project";

  return ogCardResponse({
    description: page.data.description,
    eyebrow,
    title: page.data.title,
  });
};

export const generateStaticParams = () =>
  sitePageLinks().map((page) => ({ slug: sitePageImage(page.url).segments }));
