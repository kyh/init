import { metaSchema, pageSchema } from "fumadocs-core/source/schema";
import { defineCollections, defineConfig, defineDocs } from "fumadocs-mdx/config";
import { z } from "zod";

export const docs = defineDocs({
  dir: "content/docs",
  docs: {
    postprocess: {
      includeProcessedMarkdown: true,
    },
    schema: pageSchema.extend({
      modified: z.union([z.date(), z.iso.date().transform((day) => new Date(day))]),
    }),
  },
  meta: {
    schema: metaSchema,
  },
});

export const pages = defineCollections({
  dir: "content/pages",
  postprocess: {
    includeProcessedMarkdown: true,
  },
  schema: pageSchema.extend({ description: z.string() }),
  type: "doc",
});

export default defineConfig({
  mdxOptions: {},
});
