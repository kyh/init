import {
  createMcpHandler,
  McpServer,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";

import { docsTools } from "#/lib/agent/docs-tools.ts";
import { refuseUnknownArguments } from "#/lib/agent/mcp-arguments.ts";
import { mcpInstructions } from "#/lib/agent/mcp-docs.ts";
import { guideErrors } from "#/lib/agent/mcp-guidance.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { getLLMText, source } from "#/lib/source.ts";
import { logUnexpectedErrors } from "#/orpc/log-unexpected-errors.ts";

const router = docsTools({
  entries: () =>
    source.getPages().map((page) => ({
      description: page.data.description ?? "",
      path: page.slugs.join("/"),
      title: page.data.title,
    })),
  read: async (path) => {
    const page = source.getPage(path.split("/").filter(Boolean));

    return page ? { markdown: await getLLMText(page), url: `${siteConfig.url}${page.url}` } : null;
  },
});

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
