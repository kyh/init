import { notFound } from "next/navigation";

import { ogCardResponse } from "#/app/og/_components/og-card.tsx";
import { sitePageImage } from "#/lib/page-metadata.ts";
import { findSitePage, sitePageLinks } from "#/lib/source.ts";

const LEGAL_PAGES = new Set(["/privacy", "/terms"]); // if: legal

/** One card per page in `content/pages`, prerendered at build. */
export const GET = async (_request: Request, { params }: RouteContext<"/og/pages/[...slug]">) => {
  const { slug } = await params;
  const page = findSitePage(`/${slug.slice(0, -1).join("/")}`);

  if (!page) {
    notFound();
  }

  return ogCardResponse({
    description: page.data.description,
    // if: legal
    eyebrow: LEGAL_PAGES.has(page.url) ? "Legal" : "Project",
    // else: eyebrow: "Project",
    // end: legal
    title: page.data.title,
  });
};

export const generateStaticParams = () =>
  sitePageLinks().map((page) => ({ slug: sitePageImage(page.url).segments }));
