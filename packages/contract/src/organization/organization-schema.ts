import { z } from "zod";

/**
 * How every organization-scoped procedure names its organization. Cache by `organizationId`: a slug
 * can change, or pass to another organization. `slug` is for a caller who has only the URL.
 */
export const organizationInput = z
  .object({
    organizationId: z.string().min(1, "Organization ID is required").optional(),
    slug: z.string().min(1, "Organization slug is required").optional(),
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
