import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { protectedBase } from "../base.ts";
import { memberUserSchema } from "../organization/organization-schema.ts";

const updateAccountInput = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100)
    .describe("What other members and emails call you."),
});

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
  update: protectedBase
    .meta(
      openapi({
        description: "Changes the caller's own display name.",
        summary: "Update your account",
        tags: ["Account"],
      }),
    )
    .input(updateAccountInput)
    .output(z.object({ user: memberUserSchema })),
};
