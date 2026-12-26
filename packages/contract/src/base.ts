import { oc } from "@orpc/contract";
import { openapi } from "@orpc/openapi";

/** Declared codes reach /openapi.json and typed clients. A plain `throw new ORPCError` with a
 * declared code is reported as defined, so implementations need no `errors` helper. */
export const publicBase = oc.errors({
  BAD_REQUEST: { message: "The input failed validation" },
});

const requireSession = openapi.spec((operation) => ({
  ...operation,
  security: [{ session: [] }],
}));

/** Implementers apply `os.<feature>.use(requireSession)`; the contract only declares the outcome. */
export const protectedBase = publicBase
  .errors({ UNAUTHORIZED: { message: "No signed-in session" } })
  .meta(requireSession);
