---
name: practices-orpc
description: How this repo does oRPC and the public docs each convention follows (the contract, handler, clients and retries). Use before changing the API contract, a router, the RPC route or an oRPC client, so the change follows the current upstream guide.
---

# oRPC practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

| Practice                                                                                                                                                                                           | Where                                                          | Upstream                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract-first: `@repo/contract` defines inputs, outputs and errors in zod; `@repo/service` implements it.                                                                                         | `packages/contract`, `packages/service`                        | [Define contract](https://orpc.dev/docs/contract-first/define-contract)                                                                                                                  |
| The contract is its own package with no dependency on the database, so every client can import it.                                                                                                 | `packages/contract/package.json`                               | [Monorepo setup](https://orpc.dev/docs/best-practices/monorepo-setup)                                                                                                                    |
| The RPC route exports `POST` alone, a narrowing of the adapter page's every-method example: `RPCLink` sends POST by default, and `RPCHandler` answers only POST, PUT, PATCH and DELETE, never GET. | `apps/web/src/app/api/orpc/[[...rest]]/route.ts`               | [Next.js adapter](https://orpc.dev/docs/adapters/next), [RPC handler](https://orpc.dev/docs/rpc-handler), [RPCLink](https://orpc.dev/docs/client/rpc-link)                               |
| The browser link throws when used on the server. Server rendering reads through the in-process client and prefetches.                                                                              | `apps/web/src/orpc/browser.ts`, `apps/web/src/orpc/server.tsx` | [Next.js adapter](https://orpc.dev/docs/adapters/next)                                                                                                                                   |
| Queries retry by error code: never for an answer the server would repeat (`UNAUTHORIZED`, `NOT_FOUND`, …), and never on the server.                                                                | `packages/contract/src/client/query-retry.ts`                  | [Query retries](https://tanstack.com/query/latest/docs/framework/react/guides/query-retries), [Advanced SSR](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr) |
