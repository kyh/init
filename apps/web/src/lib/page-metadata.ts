import type { Metadata } from "next";

import { siteConfig } from "#/lib/site-config.ts";

interface PageImage {
  url: string;
  alt: string;
}

interface PageMetadataInput {
  /** Omitted on the home page, which keeps the root layout's default title. */
  title?: string;
  description: string;
  /** Site-relative, starting with `/`. */
  path: string;
  type?: "website" | "article";
  /** Defaults to the site's OpenGraph image. */
  image?: PageImage;
  // if: marketing
  /** Attaches the site's og:video clip. */
  video?: boolean;
  // end: marketing
}

// if: legal or marketing
/**
 * A site page's share card, drawn by `app/og/pages/[...slug]/route.tsx`
 * from the shared card (`app/og/_components/og-card.tsx`).
 */
export const sitePageImage = (path: string) => {
  const segments = [...path.split("/").filter(Boolean), "image.png"];

  return { segments, url: `/og/pages/${segments.join("/")}` };
};
// end: legal or marketing

const OG_SIZE = { height: 630, width: 1200 };

const siteImage: PageImage = { alt: siteConfig.ogImageAlt, url: siteConfig.ogImage };

// if: marketing
const videoUrl = `${siteConfig.url}${siteConfig.ogVideo.url}`;

const siteVideo = {
  height: siteConfig.ogVideo.height,
  secureUrl: videoUrl,
  type: "video/mp4",
  url: videoUrl,
  width: siteConfig.ogVideo.width,
};
// end: marketing

/**
 * A page's canonical, OpenGraph and Twitter fields. Next does not field-merge
 * `openGraph` or `twitter` with a parent's, so every page that sets one must set
 * all of it, or shares fall back to the home page's URL and title.
 * Relative URLs resolve against the root layout's `metadataBase`.
 */
export const pageMetadata = (input: PageMetadataInput) => {
  const title = input.title ?? siteConfig.name;
  const image = input.image ?? siteImage;
  const images = [{ ...OG_SIZE, alt: image.alt, url: image.url }];

  const openGraph: NonNullable<Metadata["openGraph"]> = {
    description: input.description,
    images,
    locale: "en_US",
    siteName: siteConfig.name,
    title,
    type: input.type ?? "website",
    url: input.path,
  };

  // if: marketing
  if (input.video === true) {
    openGraph.videos = [siteVideo];
  }
  // end: marketing

  const metadata: Metadata = {
    alternates: { canonical: input.path },
    description: input.description,
    openGraph,
    twitter: {
      card: "summary_large_image",
      creator: siteConfig.twitter, // if: init
      description: input.description,
      images,
      title,
    },
  };

  if (input.title !== undefined && input.title !== "") {
    metadata.title = input.title;
  }

  return metadata;
};
