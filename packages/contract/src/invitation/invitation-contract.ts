import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { limitedErrors, protectedBase } from "../base.ts";
import { scopedBase } from "../scope.ts";
import {
  invitationSchema,
  memberSchema,
  organizationInput,
  organizationRoleSchema,
  organizationSchema,
} from "../organization/organization-schema.ts";

const invitationIdSchema = z
  .string()
  .min(1, "Invitation ID is required")
  .describe("The invitation's id.");

const receivedInput = z.object({ invitationId: invitationIdSchema });

const invitationOutput = z.object({ invitation: invitationSchema });

export const invitationContract = {
  accept: protectedBase
    .meta(
      openapi({
        description:
          "Joins the organization that invited the caller, in the role the invitation names. The invitation must be pending and addressed to the caller's own email.",
        summary: "Accept an invitation",
        tags: ["Invitation"],
      }),
    )
    .input(receivedInput)
    .output(z.object({ member: memberSchema })),
  cancel: scopedBase
    .meta(
      openapi({
        description:
          "Withdraws an invitation the organization sent, so its link stops working. Owners and admins only. Answers NOT_FOUND if the organization has no such invitation.",
        summary: "Cancel an invitation",
        tags: ["Invitation"],
      }),
    )
    .input(organizationInput.extend({ invitationId: invitationIdSchema }))
    .output(invitationOutput),
  create: scopedBase
    .errors(limitedErrors)
    .meta(
      openapi({
        description:
          "Emails someone an invitation to join the organization, good for 48 hours. Owners and admins only, and only an owner can invite an owner.",
        summary: "Invite a member",
        tags: ["Invitation"],
      }),
    )
    .input(
      organizationInput.extend({
        email: z.email("Invalid email address").describe("Who to invite."),
        role: organizationRoleSchema.default("member").describe("Their role once they join."),
      }),
    )
    .output(invitationOutput),
  decline: protectedBase
    .meta(
      openapi({
        description:
          "Turns down an invitation addressed to the caller's own email. Joining later takes a new one.",
        summary: "Decline an invitation",
        tags: ["Invitation"],
      }),
    )
    .input(receivedInput)
    .output(invitationOutput),
  list: protectedBase
    .meta(
      openapi({
        description:
          "Lists the invitations waiting for the caller's answer, each with who sent it and the organization it is for. The invitations an organization has sent are in organization.get.",
        summary: "List your invitations",
        tags: ["Invitation"],
      }),
    )
    .output(
      z.object({
        invitations: z.array(
          invitationSchema.extend({
            inviterEmail: z.string(),
            organization: organizationSchema.pick({ id: true, name: true, slug: true }),
          }),
        ),
      }),
    ),
};
