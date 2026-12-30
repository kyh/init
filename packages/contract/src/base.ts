import { oc } from "@orpc/contract";
import { openapi } from "@orpc/openapi";

/** Declared codes reach /openapi.json and typed clients. A plain `throw new ORPCError` with a
 * declared code is reported as defined, so implementations need no `errors` helper.
 * @public */
export const publicBase = oc.errors({
  BAD_REQUEST: { message: "The input failed validation" },
});

const SIGNED_IN: Record<string, string[]>[] = [
  { session: [] },
  { bearer: [] }, // if: cli
];

const requireSession = openapi.spec((operation) => ({
  ...operation,
  security: SIGNED_IN,
}));

/** Implementers apply `os.<feature>.use(requireSession)`; the contract only declares the outcome. */
export const protectedBase = publicBase
  .errors({ UNAUTHORIZED: { message: "No signed-in session" } })
  .meta(requireSession);

// if: billing or organizations
/** For a procedure whose implementation is `.use(limitCalls(...))`. */
export const limitedErrors = {
  TOO_MANY_REQUESTS: { message: "Called too often. Wait a minute, then call again" },
};
// end: billing or organizations
