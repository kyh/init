import type { Graph, Organization, QuantitativeValue, VideoObject } from "schema-dts";

import { siteConfig } from "#/lib/site-config.ts";

import { absoluteUrl } from "./markdown.ts";

// if: marketing
const ORGANIZATION_ID = `${siteConfig.url}/#organization`;
const WEBSITE_ID = `${siteConfig.url}/#website`;

// if: init
const pixels = (value: number) =>
  ({ "@type": "QuantitativeValue", unitCode: "E37", value }) satisfies QuantitativeValue;
// end: init

/**
 * No `address` or `telephone`: this is a personal open-source project with no
 * premises or phone line, and a made-up PostalAddress would be worse than none.
 */
export const buildOrganization = () =>
  ({
    "@id": ORGANIZATION_ID,
    "@type": "Organization",
    contactPoint: {
      "@type": "ContactPoint",
      availableLanguage: ["en"],
      contactType: "customer support",
      email: siteConfig.email,
      url: absoluteUrl("/contact"),
    },
    description: siteConfig.description,
    email: siteConfig.email,
    founder: { "@type": "Person", name: siteConfig.author.name, url: siteConfig.author.url },
    logo: absoluteUrl("/logo.svg"),
    name: siteConfig.name,
    sameAs: siteConfig.sameAs,
    url: siteConfig.url,
  }) satisfies Organization;

// if: init
/** The og:video clip, as the home page's VideoObject. */
export const buildVideoObject = () =>
  ({
    "@id": `${siteConfig.url}/#video`,
    "@type": "VideoObject",
    contentUrl: absoluteUrl(siteConfig.ogVideo.url),
    description: siteConfig.ogImageAlt,
    duration: siteConfig.ogVideo.duration,
    height: pixels(siteConfig.ogVideo.height),
    name: `${siteConfig.name}: the rocket launches`,
    publisher: { "@id": ORGANIZATION_ID },
    thumbnailUrl: absoluteUrl(siteConfig.ogImage),
    uploadDate: siteConfig.ogVideo.uploadDate,
    width: pixels(siteConfig.ogVideo.width),
  }) satisfies VideoObject;
// end: init

export const buildHomeGraph = () =>
  ({
    "@context": "https://schema.org",
    "@graph": [
      buildOrganization(),
      {
        "@id": WEBSITE_ID,
        "@type": "WebSite",
        description: siteConfig.description,
        inLanguage: "en-US",
        name: siteConfig.name,
        publisher: { "@id": ORGANIZATION_ID },
        url: siteConfig.url,
      },
      // if: init
      buildVideoObject(),
      {
        "@type": "SoftwareSourceCode",
        codeRepository: siteConfig.repository,
        description: siteConfig.description,
        isAccessibleForFree: true,
        license: "https://opensource.org/licenses/MIT",
        name: siteConfig.name,
        programmingLanguage: "TypeScript",
        publisher: { "@id": ORGANIZATION_ID },
        url: siteConfig.url,
      },
      // end: init
    ],
  }) satisfies Graph;
// end: marketing

// if: docs
export interface DocGraphInput {
  title: string;
  description?: string;
  /** Site-relative, e.g. `/docs`. */
  path: string;
  /** Site-relative URL of the page's OpenGraph image. */
  image: string;
  /** The `modified` date hand-set in the page's frontmatter. */
  lastModified: Date;
}

/** A docs page: a TechArticle plus its BreadcrumbList (Home › Documentation › page). */
export const buildDocGraph = (doc: DocGraphInput) => {
  const url = absoluteUrl(doc.path);

  const crumbs = [
    { name: siteConfig.name, url: siteConfig.url },
    { name: "Documentation", url: absoluteUrl("/docs") },
    ...(doc.path === "/docs" ? [] : [{ name: doc.title, url }]),
  ];

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@id": `${url}#article`,
        "@type": "TechArticle",
        author: { "@type": "Person", name: siteConfig.author.name, url: siteConfig.author.url },
        dateModified: doc.lastModified.toISOString(),
        description: doc.description,
        headline: doc.title,
        image: absoluteUrl(doc.image),
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID }, // if: marketing
        mainEntityOfPage: url,
        // if: marketing
        publisher: { "@id": ORGANIZATION_ID },
        // end: marketing
        url,
      },
      {
        "@id": `${url}#breadcrumb`,
        "@type": "BreadcrumbList",
        itemListElement: crumbs.map((crumb, index) => ({
          "@type": "ListItem",
          item: crumb.url,
          name: crumb.name,
          position: index + 1,
        })),
      },
    ],
  } satisfies Graph;
};
// end: docs

/** Escapes `<` so no value can close the surrounding `<script>` early. */
export const serializeJsonLd = (graph: Graph) => JSON.stringify(graph).replaceAll("<", "\\u003c");
