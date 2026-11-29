import { z } from "zod";

export const waitlistEmailSchema = z.email();

export const waitlistEntrySchema = z.object({
  email: z.string(),
  id: z.uuid(),
  source: z.string().nullable(),
  userId: z.string().nullable(),
});

export const joinWaitlistInput = z.object({
  email: waitlistEmailSchema,
});
