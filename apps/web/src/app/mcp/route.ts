import {
  createMcpHandler,
  McpServer,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { mcp, McpRegistrar } from "@orpc/mcp";
import { os } from "@orpc/server";
import { z } from "zod";

import { refuseUnknownArguments } from "#/lib/agent/mcp-arguments.ts";
import {
  MCP_SEARCH_LIMIT,
  mcpInstructions,
  searchDocs,
  searchGuidance,
} from "#/lib/agent/mcp-docs.ts";
import { guidance, guideErrors, toolError } from "#/lib/agent/mcp-guidance.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { getLLMText, source } from "#/lib/source.ts";
import { logUnexpectedErrors } from "#/orpc/log-unexpected-errors.ts";

const readDocs = (title: string, description: string) =>
  mcp.tool({
    annotations: { destructiveHint: false, openWorldHint: false, readOnlyHint: true, title },
    description,
    title,
  });

const docEntries = () =>
  source.getPages().map((page) => ({
    description: page.data.description ?? "",
    path: page.slugs.join("/"),
    title: page.data.title,
  }));

const router = {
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
      const page = source.getPage(input.path.split("/").filter(Boolean));

      if (!page) {
        throw toolError(
          "NOT_FOUND",
          `No docs page at ${input.path}.`,
          "Call docs_search with what the page covers, then call docs_get with a path it returns.",
        );
      }

      return { markdown: await getLLMText(page), url: `${siteConfig.url}${page.url}` };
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
      const found = searchDocs(docEntries(), input.query, MCP_SEARCH_LIMIT + 1);

      return {
        guidance: searchGuidance(found.length, input.limit),
        pages: found.slice(0, input.limit),
      };
    }),
};

const registrar = new McpRegistrar(router, {
  clientInterceptors: [guideErrors, refuseUnknownArguments, logUnexpectedErrors],
});

const handler = createMcpHandler(async () => {
  const server = new McpServer(
    { name: siteConfig.shortName, title: siteConfig.name, version: "1.0.0" },
    { instructions: mcpInstructions },
  );

  await registrar.register(server);

  return server;
});

const serve = async (request: Request) =>
  originValidationResponse(request, [new URL(siteConfig.url).hostname]) ??
  (await handler.fetch(request));

export { serve as GET, serve as POST };
