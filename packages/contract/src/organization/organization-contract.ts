import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { organizationBase, protectedBase } from "../base.ts";
import {
  invitationSchema,
  memberSchema,
  memberUserSchema,
  organizationInput,
  organizationMetadataSchema,
  organizationSchema,
} from "./organization-schema.ts";

export const organizationContract = {
  get: organizationBase
    .meta(
      openapi({
        description:
          "Returns the organization named by `organizationId` or `slug` with its members (public profile fields only), its pending and accepted invitations, and the caller's own membership. The caller must be a member.",
        summary: "Get an organization",
        tags: ["Organization"],
      }),
    )
    .input(organizationInput)
    .output(
      z.object({
        currentUserMember: memberSchema,
        invitations: z.array(invitationSchema),
        members: z.array(memberSchema.extend({ user: memberUserSchema.nullable() })),
        organization: organizationSchema,
        organizationMetadata: organizationMetadataSchema,
      }),
    ),
  list: protectedBase
    .meta(
      openapi({
        description: "Lists every organization the caller is a member of, oldest first.",
        summary: "List your organizations",
        tags: ["Organization"],
      }),
    )
    .output(z.object({ organizations: z.array(organizationSchema) })),
};
