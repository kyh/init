import { z } from "zod";

import { protectedBase } from "./base.ts";

/** Implementations must `.use(requireScope)`, so every input extends `scopeInput`. */
export const scopedBase = protectedBase.errors({
  NOT_FOUND: { message: "The caller has no such record" },
});

/** How a call names whose rows it works on. The caller's own, so there is nothing to name. */
export const scopeInput = z.object({});
