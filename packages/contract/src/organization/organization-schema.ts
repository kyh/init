import { z } from "zod";

/**
 * How every organization-scoped procedure names its organization. Cache by `organizationId`: a slug
 * can change, or pass to another organization. `slug` is for a caller who has only the URL.
 */
export const organizationInput = z
  .object({
    organizationId: z
      .string()
      .min(1, "Organization ID is required")
      .optional()
      .describe("The organization, by its id. Give this or slug."),
    slug: z
      .string()
      .min(1, "Organization slug is required")
      .optional()
      .describe("The organization, by the name in its URL. Give this or organizationId."),
  })
  .refine(({ organizationId, slug }) => (organizationId === undefined) !== (slug === undefined), {
    error: "Name the organization by either organizationId or slug",
    path: ["organizationId"],
  });

export const organizationMetadataSchema = z.object({
  personal: z.boolean().optional(),
});

export const organizationSchema = z.object({
  createdAt: z.date(),
  id: z.string(),
  logo: z.string().nullable(),
  metadata: z.string().nullable(),
  name: z.string(),
  slug: z.string(),
});

export const memberSchema = z.object({
  createdAt: z.date(),
  id: z.string(),
  organizationId: z.string(),
  role: z.string(),
  userId: z.string(),
});

/** The only user fields a fellow member may read. */
export const memberUserSchema = z.object({
  email: z.string(),
  id: z.string(),
  image: z.string().nullable(),
  name: z.string(),
});

export const invitationSchema = z.object({
  createdAt: z.date(),
  email: z.string(),
  expiresAt: z.date(),
  id: z.string(),
  inviterId: z.string(),
  organizationId: z.string(),
  role: z.string().nullable(),
  status: z.string(),
});

/** `@repo/permissions` says what each may do. */
export const organizationRoleSchema = z.enum(["owner", "admin", "member"]);

const organizationNameSchema = z.string().trim().min(1, "Name is required").max(100);

const newSlugSchema = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/u, "Use lowercase letters, numbers and single hyphens");

export const createOrganizationInput = z.object({
  name: organizationNameSchema.describe("What people see."),
  slug: newSlugSchema.optional().describe("The name in its URL. Made from the name if left out."),
});

export const updateOrganizationInput = organizationInput
  .extend({
    name: organizationNameSchema.optional().describe("The new name."),
    newSlug: newSlugSchema
      .optional()
      .describe("The new name in its URL. Links to the old one break."),
  })
  .refine(({ name, newSlug }) => name !== undefined || newSlug !== undefined, {
    error: "Nothing to update",
    path: ["name"],
  });

export const deleteOrganizationInput = organizationInput.extend({
  confirmName: z.string().describe("The organization's exact name, to confirm."),
});
