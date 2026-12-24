import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { protectedBase } from "../base.ts";
import { memberUserSchema } from "../organization/organization-schema.ts";

export const accountContract = {
  get: protectedBase
    .meta(
      openapi({
        description:
          "Returns the caller's own profile and the id of the organization active in their session, or null if none is.",
        summary: "Get your account",
        tags: ["Account"],
      }),
    )
    .output(z.object({ activeOrganizationId: z.string().nullable(), user: memberUserSchema })),
};
