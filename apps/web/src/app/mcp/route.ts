import { requireMcpAuth } from "@better-auth/mcp";
import {
  createMcpHandler,
  McpServer,
  originValidationResponse,
} from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";
import { appSession, createORPCContext } from "@repo/service";
import type { ORPCContext } from "@repo/service";
import { AUTH_ISSUER, getAuth, MCP_RESOURCE } from "@repo/service/auth/auth";
import { z } from "zod";

import { callsAccountTool, registerContractTools } from "#/lib/agent/contract-tools.ts";
import { docsTools } from "#/lib/agent/docs-tools.ts";
import { mcpInstructions } from "#/lib/agent/mcp-instructions.ts";
import { withSignInResult } from "#/lib/agent/mcp-sign-in.ts";
import { toolInterceptors } from "#/lib/agent/tool-interceptors.ts";
import { siteConfig } from "#/lib/site-config.ts";
import { getLLMText, source } from "#/lib/source.ts";

// if: docs
const docs = new McpRegistrar(
  docsTools({
    entries: () =>
      source.getPages().map((page) => ({
        description: page.data.description ?? "",
        path: page.slugs.join("/"),
        title: page.data.title,
      })),
    read: async (path) => {
      const page = source.getPage(path.split("/").filter(Boolean));

      return page
        ? { markdown: await getLLMText(page), url: `${siteConfig.url}${page.url}` }
        : null;
    },
  }),
  { clientInterceptors: toolInterceptors },
);
// end: docs

const answer = async (request: Request, session: ORPCContext["session"]) => {
  const handler = createMcpHandler(async () => {
    const server = new McpServer(
      { name: siteConfig.shortName, title: siteConfig.name, version: "1.0.0" },
      { instructions: mcpInstructions },
    );

    await docs.register(server); // if: docs
    await registerContractTools(
      server,
      await createORPCContext({ headers: request.headers, session }),
    );

    return server;
  });

  return await handler.fetch(request);
};

const tokenClaims = z
  .object({ azp: z.string().min(1), sub: z.string().min(1) })
  .transform(({ azp, sub }) => ({ clientId: azp, userId: sub }));

const askToSignIn = async ({ method, url }: Request) =>
  await answerSignedIn(new Request(url, { method }));

const answerSignedIn = async (request: Request): Promise<Response> => {
  const signedIn = requireMcpAuth(
    getAuth(),
    async (authorized, claims) => {
      const app = tokenClaims.safeParse(claims);
      const session = app.success ? await appSession(app.data) : null;

      return session === null ? await askToSignIn(request) : await answer(authorized, session);
    },
    { issuer: AUTH_ISSUER, resource: MCP_RESOURCE },
  );

  return await signedIn(request);
};

const serve = async (request: Request) =>
  originValidationResponse(request, [new URL(siteConfig.url).hostname]) ??
  (request.headers.has("authorization") || (await callsAccountTool(request))
    ? await withSignInResult(request.clone(), await answerSignedIn(request))
    : await answer(request, null));

export { serve as GET, serve as POST };
