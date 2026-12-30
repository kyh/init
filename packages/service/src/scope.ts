import { os as builder, ORPCError } from "@orpc/server";
import type { organizationInput } from "@repo/contract/organization/organization-schema";
import type { z } from "zod";

import type { SessionContext } from "./orpc.ts";

const organizationFilter = ({ organizationId, slug }: z.infer<typeof organizationInput>) => {
  if (organizationId !== undefined) {
    return { id: organizationId };
  }

  if (slug !== undefined) {
    return { slug };
  }

  throw new ORPCError("BAD_REQUEST", { message: "No organization was named" });
};

/** Pairs with `scopedBase`; needs `requireSession` first. Handlers read and write rows by `scope.id`. */
export const requireScope = builder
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

    return await next({
      context: {
        membership,
        organization,
        scope: { id: organization.id, page: `/dashboard/${organization.slug}` },
      },
    });
  });
