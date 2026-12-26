import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { protectedBase } from "../base.ts";

const accountUserSchema = z.object({
  email: z.string(),
  id: z.string(),
  image: z.string().nullable(),
  name: z.string(),
});

export const accountContract = {
  get: protectedBase
    .meta(
      openapi({
        description: "Returns the caller's own profile.",
        summary: "Get your account",
        tags: ["Account"],
      }),
    )
    .output(z.object({ user: accountUserSchema })),
};
