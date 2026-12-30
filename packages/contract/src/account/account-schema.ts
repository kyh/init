import { z } from "zod";

/** The only user fields anyone else may read. */
export const memberUserSchema = z.object({
  email: z.string(),
  id: z.string(),
  image: z.string().nullable(),
  name: z.string(),
});
