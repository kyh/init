import { db } from "@repo/db/drizzle-client";
import { contract } from "@repo/contract";
import type { organizationInput } from "@repo/contract/organization/organization-schema";
import { implement, ORPCError, os as builder } from "@orpc/server";
import type { z } from "zod";

import type { Session } from "./auth/auth.ts";
import { getAuth } from "./auth/auth.ts";

/** Headers keep context transport-independent; a supplied session avoids a second lookup. */
export const createORPCContext = async (opts: {
  headers: Headers;
  /** null means resolved and logged out; undefined triggers a lookup. */
  session?: Session | null;
}) => {
  const session =
    opts.session === undefined
      ? await getAuth().api.getSession({ headers: opts.headers })
      : opts.session;

  return { db, session };
};

export type ORPCContext = Awaited<ReturnType<typeof createORPCContext>>;

/** Implements @repo/contract. `.use` on the implementer runs before input validation, so
 * anonymous callers get UNAUTHORIZED rather than BAD_REQUEST; `.use` on a procedure runs after it.
 * Feature routers are plain objects: `.router()` would re-apply implementer middleware. */
export const os = implement(contract).$context<ORPCContext>();

const base = builder.$context<ORPCContext>();

/** Pairs with `protectedBase`, which declares UNAUTHORIZED. Apply as `os.<feature>.use(requireSession)`. */
export const requireSession = base.middleware(async ({ context, next }) => {
  if (!context.session?.user) {
    throw new ORPCError("UNAUTHORIZED", {
      message: "You must be logged in to access this resource",
    });
  }

  return await next({
    context: {
      session: { ...context.session, user: context.session.user },
    },
  });
});

/** What `requireSession` leaves for the middleware after it. */
export type SessionContext = ORPCContext & { session: NonNullable<ORPCContext["session"]> };

const organizationFilter = ({ organizationId, slug }: z.infer<typeof organizationInput>) => {
  if (organizationId !== undefined) {
    return { id: organizationId };
  }

  if (slug !== undefined) {
    return { slug };
  }

  throw new ORPCError("BAD_REQUEST", { message: "No organization was named" });
};

/** Pairs with `organizationBase`; needs `requireSession` first. Resolves membership before any
 * tenant query; handlers must scope rows by organization.id. Runs after validation, so the input is
 * known to name one organization. */
export const requireOrganization = builder
  .$context<SessionContext>()
  .middleware(async ({ context, next }, input: z.infer<typeof organizationInput>) => {
    const organization = await context.db.query.organization.findFirst({
      where: organizationFilter(input),
    });

    if (!organization) {
      throw new ORPCError("NOT_FOUND", { message: "Organization not found" });
    }

    const membership = await context.db.query.member.findFirst({
      where: { organizationId: organization.id, userId: context.session.user.id },
    });

    if (!membership) {
      throw new ORPCError("FORBIDDEN", {
        message: "You do not have access to this organization",
      });
    }

    return await next({ context: { membership, organization } });
  });
