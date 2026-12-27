---
name: practices-orpc
description: This repo's oRPC conventions, each with the upstream page it follows: the contract, handler, clients, retries, error logging and MCP tools. Use before changing the API contract, a router, the RPC route, an oRPC client or the /mcp route.
---

# oRPC practices

Each entry is a convention, where it lives, and the upstream page it follows. Read the page before you build on an entry: the page wins. `AGENTS.md` → Rules that matter says how to add or change one.

- Contract-first: `@repo/contract` defines inputs, outputs and errors in zod; `@repo/service` implements it. [Define contract](https://orpc.dev/docs/contract-first/define-contract)
- The contract is its own package with no dependency on the database, so every client can import it. `packages/contract/package.json` · [Monorepo setup](https://orpc.dev/docs/best-practices/monorepo-setup)
- The RPC route exports `POST` alone, narrower than the adapter page's example: `RPCLink` sends POST by default. `apps/web/src/app/api/orpc/[[...rest]]/route.ts` · [Next.js adapter](https://orpc.dev/docs/adapters/next), [RPC handler](https://orpc.dev/docs/rpc-handler), [RPCLink](https://orpc.dev/docs/client/rpc-link)
- The browser link throws when used on the server. Server rendering reads through the in-process client and prefetches. `apps/web/src/orpc/browser.ts`, `apps/web/src/orpc/server.tsx` · [Next.js adapter](https://orpc.dev/docs/adapters/next)
- Queries retry by error code: never for an answer the server would repeat (`UNAUTHORIZED`, `NOT_FOUND`, …), and never on the server. `packages/contract/src/client/query-retry.ts` · [Query retries](https://tanstack.com/query/latest/docs/framework/react/guides/query-retries), [Advanced SSR](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr)
- Every handler logs what a procedure threw unexpectedly. That includes `INTERNAL_SERVER_ERROR`, which oRPC throws itself when an output fails its schema: then only the failing paths are logged, because the error carries the whole output. Other `ORPCError`s are deliberate answers and are not logged. `apps/web/src/orpc/log-unexpected-errors.ts` · [Validation errors](https://orpc.dev/docs/advanced/validation-errors), [Error handling](https://orpc.dev/docs/error-handling)
- `/mcp` serves procedures tagged `mcp.tool` through `McpRegistrar` on a fresh `McpServer` per request: stateless Streamable HTTP, a foreign `Origin` refused. `apps/web/src/app/mcp/route.ts` · [MCP](https://orpc.dev/docs/integrations/mcp), [MCP transports](https://modelcontextprotocol.io/specification/latest/basic/transports)
- Every `/mcp` tool's output schema holds an optional `guidance`: free text telling the agent what to do next, set only when there is something to say. A handler that knows the way out of an error throws `toolError(code, message, guidance)`. The `guideErrors` interceptor, listed first, fills a default per code, names each field a validation failure rejected, and turns any other throw into a bare internal error. `apps/web/src/lib/agent/mcp-guidance.ts` · [MCP tools: structured content](https://modelcontextprotocol.io/specification/latest/server/tools#structured-content), [oRPC client interceptors](https://orpc.dev/docs/client/client-side)
