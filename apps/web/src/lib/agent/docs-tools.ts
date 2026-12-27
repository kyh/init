import { mcp } from "@orpc/mcp";
import { os } from "@orpc/server";
import { z } from "zod";

import { MCP_SEARCH_LIMIT, searchDocs, searchGuidance } from "#/lib/agent/mcp-docs.ts";
import type { DocEntry } from "#/lib/agent/mcp-docs.ts";
import { guidance, toolError } from "#/lib/agent/mcp-guidance.ts";
import { siteConfig } from "#/lib/site-config.ts";

const readDocs = (title: string, description: string) =>
  mcp.tool({
    annotations: { destructiveHint: false, openWorldHint: false, readOnlyHint: true, title },
    description,
    title,
  });

/** The docs as the tools read them. The route passes the site's own; a test passes a few pages. */
export interface DocsSource {
  /** Every page there is. */
  readonly entries: () => DocEntry[];
  /** One page by the path `entries` gives it, or null when there is none. */
  readonly read: (path: string) => Promise<{ markdown: string; url: string } | null>;
}

/** The docs as tools anyone can call, signed in or not. */
export const docsTools = (docs: DocsSource) => ({
  docs_get: os
    .meta(
      readDocs(
        "Get a docs page",
        "One docs page as Markdown, by the path docs_search gives (an empty path is the docs' first page).",
      ),
    )
    .input(
      z.object({
        path: z
          .string()
          .describe('The page\'s path, copied from a docs_search result, e.g. "build/queries"'),
      }),
    )
    .output(
      z.object({
        guidance,
        markdown: z.string().describe("The page's content as Markdown"),
        url: z.string().describe("The page on the web, to cite or link"),
      }),
    )
    .handler(async ({ input }) => {
      const page = await docs.read(input.path);

      if (!page) {
        throw toolError(
          "NOT_FOUND",
          `No docs page at ${input.path}.`,
          "Call docs_search with what the page covers, then call docs_get with a path it returns.",
        );
      }

      return page;
    }),

  docs_search: os
    .meta(
      readDocs(
        "Search the docs",
        `Find ${siteConfig.name}'s docs pages by what they cover. Each word of the query is matched against titles, descriptions and paths, best match first; no query lists every page.`,
      ),
    )
    .input(
      z.object({
        limit: z
          .number()
          .int()
          .min(1)
          .max(MCP_SEARCH_LIMIT)
          .default(10)
          .describe(`Most pages to return, from 1 to ${MCP_SEARCH_LIMIT}`),
        query: z
          .string()
          .max(200)
          .optional()
          .describe('What the page covers, e.g. "sign in" or "push the schema"'),
      }),
    )
    .output(
      z.object({
        guidance,
        pages: z.array(
          z.object({
            description: z.string(),
            path: z.string().describe("What docs_get takes"),
            title: z.string(),
          }),
        ),
      }),
    )
    .handler(({ input }) => {
      const found = searchDocs(docs.entries(), input.query, MCP_SEARCH_LIMIT + 1);

      return {
        guidance: searchGuidance(found.length, input.limit),
        pages: found.slice(0, input.limit),
      };
    }),
});
