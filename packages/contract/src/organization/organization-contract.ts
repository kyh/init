import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { limitedErrors, protectedBase } from "../base.ts";
import { scopedBase } from "../scope.ts";
import {
  createOrganizationInput,
  deleteOrganizationInput,
  invitationSchema,
  memberSchema,
  organizationInput,
  organizationMetadataSchema,
  organizationSchema,
  updateOrganizationInput,
} from "./organization-schema.ts";
import { memberUserSchema } from "../account/account-schema.ts";

const organizationOutput = z.object({ organization: organizationSchema });

export const organizationContract = {
  create: protectedBase
    .errors(limitedErrors)
    .meta(
      openapi({
        description:
          "Creates an organization with the caller as its owner. Answers BAD_REQUEST if another organization has the slug.",
        summary: "Create an organization",
        tags: ["Organization"],
      }),
    )
    .input(createOrganizationInput)
    .output(organizationOutput),
  delete: scopedBase
    .meta(
      openapi({
        description:
          // if: billing
          "Permanently deletes the organization with its members, invitations and todos. `confirmName` must be its exact name. Owners only. A personal organization, and one with a live subscription, can't be deleted.",
        // else: "Permanently deletes the organization with its members, invitations and todos. `confirmName` must be its exact name. Owners only. A personal organization can't be deleted.",
        // end: billing
        summary: "Delete an organization",
        tags: ["Organization"],
      }),
    )
    .input(deleteOrganizationInput)
    .output(organizationOutput),
  get: scopedBase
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
  leave: scopedBase
    .meta(
      openapi({
        description:
          "Ends the caller's own membership. Coming back takes a new invitation. An organization's only owner can't leave it.",
        summary: "Leave an organization",
        tags: ["Organization"],
      }),
    )
    .input(organizationInput)
    .output(organizationOutput),
  list: protectedBase
    .meta(
      openapi({
        description: "Lists every organization the caller is a member of, oldest first.",
        summary: "List your organizations",
        tags: ["Organization"],
      }),
    )
    .output(z.object({ organizations: z.array(organizationSchema) })),
  update: scopedBase
    .meta(
      openapi({
        description:
          "Changes the organization's `name`, its slug by `newSlug`, or both; at least one is required. Owners and admins only. Answers BAD_REQUEST if another organization has the slug.",
        summary: "Update an organization",
        tags: ["Organization"],
      }),
    )
    .input(updateOrganizationInput)
    .output(organizationOutput),
};
