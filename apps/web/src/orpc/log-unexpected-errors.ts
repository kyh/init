import { ORPCError } from "@orpc/server";

/**
 * A handler's client interceptor that logs what a procedure threw unexpectedly, then rethrows it. An
 * ORPCError is a deliberate answer (NOT_FOUND, FORBIDDEN), so it is not logged, except for
 * INTERNAL_SERVER_ERROR: oRPC throws that itself when a procedure's output fails its schema.
 */
export const logUnexpectedErrors = async <T>({ next }: { next: () => Promise<T> }) => {
  try {
    return await next();
  } catch (error) {
    if (!(error instanceof ORPCError) || error.code === "INTERNAL_SERVER_ERROR") {
      console.error(">>> oRPC Error", error);
    }

    throw error;
  }
};
