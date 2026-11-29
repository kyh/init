import { z } from "zod";

/** The org slug every organization-scoped procedure is keyed by. */
export const organizationInput = z.object({
  slug: z.string().min(1, "Organization slug is required"),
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
