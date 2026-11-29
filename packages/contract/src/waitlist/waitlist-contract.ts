import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { publicBase } from "../base.ts";
import { joinWaitlistInput, waitlistEntrySchema } from "./waitlist-schema.ts";

export const waitlistContract = {
  join: publicBase
    .meta(
      openapi({
        description:
          "Adds an email address to the waitlist; no session needed. A signed-in caller's user id is recorded with it. Joining again with the same email is a no-op that returns `waitlist: null`.",
        summary: "Join the waitlist",
        tags: ["Waitlist"],
      }),
    )
    .input(joinWaitlistInput)
    .output(z.object({ waitlist: waitlistEntrySchema.nullable() })),
};
