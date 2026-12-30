import type { InferPageType } from "fumadocs-core/source";
import { loader } from "fumadocs-core/source";
import { lucideIconsPlugin } from "fumadocs-core/source/lucide-icons";
import { metaSchema, pageSchema } from "fumadocs-core/source/schema";
import { defineCollections, defineDocs } from "fumadocs-mdx/macro";
import { z } from "zod";

import { renderSitePageMarkdown } from "#/lib/agent/markdown.ts";

// if: docs
const docs = defineDocs({
  dir: "content/docs",
  docs: {
    schema: pageSchema.extend({
      modified: z.union([z.date(), z.iso.date().transform((day) => new Date(day))]),
    }),
  },
  meta: {
    schema: metaSchema,
  },
});
// end: docs

// if: legal or marketing
const pages = defineCollections({
  dir: "content/pages",
  schema: pageSchema.extend({ description: z.string() }),
  type: "doc",
});
// end: legal or marketing

// if: docs
export const source = loader({
  baseUrl: "/docs",
  plugins: [lucideIconsPlugin()],
  source: docs.toFumadocsSource(),
});

/** The per-page OpenGraph image, served by `app/og/docs/[...slug]/route.tsx`. */
export const getPageImage = (page: InferPageType<typeof source>) => {
  const segments = [...page.slugs, "image.png"];

  return { segments, url: `/og/docs/${segments.join("/")}` };
};

export const getLLMText = async (page: InferPageType<typeof source>) => {
  const processed = await page.data.getText("processed");

  return `# ${page.data.title}

${processed}`;
};
// end: docs

// if: legal or marketing
const sitePageSource = loader({ baseUrl: "/", source: pages.toFumadocsSource() });

export const findSitePage = (path: string) =>
  sitePageSource.getPage(path.split("/").filter(Boolean));

/** Each site page's title, description and site-relative URL, for the indexes that list them. */
export const sitePageLinks = () =>
  sitePageSource
    .getPages()
    .map((page) => ({
      description: page.data.description,
      title: page.data.title,
      url: page.url,
    }))
    .toSorted((a, b) => a.url.localeCompare(b.url));

export const getSitePageText = async (page: InferPageType<typeof sitePageSource>) =>
  renderSitePageMarkdown({
    body: await page.data.getText("processed"),
    description: page.data.description,
    title: page.data.title,
  });
// end: legal or marketing
