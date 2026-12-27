import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { organizationBase } from "../base.ts";
import {
  memberSchema,
  organizationInput,
  organizationRoleSchema,
} from "../organization/organization-schema.ts";

const memberInput = organizationInput.extend({
  memberId: z
    .string()
    .min(1, "Member ID is required")
    .describe("The membership's id, from organization.get. Not the user's id."),
});

export const memberContract = {
  remove: organizationBase
    .meta(
      openapi({
        description:
          "Removes a member from the organization, who loses access at once. Owners and admins only. Answers NOT_FOUND if the membership isn't in the organization.",
        summary: "Remove a member",
        tags: ["Member"],
      }),
    )
    .input(memberInput)
    .output(z.object({ member: memberSchema })),
  update: organizationBase
    .meta(
      openapi({
        description:
          "Changes a member's role. Owners and admins only, and only an owner can make or change an owner. Answers NOT_FOUND if the membership isn't in the organization.",
        summary: "Change a member's role",
        tags: ["Member"],
      }),
    )
    .input(memberInput.extend({ role: organizationRoleSchema.describe("The new role.") }))
    .output(z.object({ member: memberSchema })),
};
