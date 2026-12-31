import { os as builder } from "@orpc/server";

import type { SessionContext } from "./orpc.ts";

/** Pairs with `scopedBase`; needs `requireSession` first. Handlers read and write rows by `scope.id`. */
export const requireScope = builder
  .$context<SessionContext>()
  .middleware(
    async ({ context, next }) =>
      await next({ context: { scope: { id: context.session.user.id, page: "/dashboard" } } }),
  );
