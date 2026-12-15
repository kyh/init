import { ORPCError } from "@orpc/server";

/**
 * A handler's client interceptor that logs what a procedure threw unexpectedly, then rethrows it. An
 * ORPCError is a deliberate answer (NOT_FOUND, FORBIDDEN), so it is not logged.
 */
export const logUnexpectedErrors = async <T>({ next }: { next: () => Promise<T> }) => {
  try {
    return await next();
  } catch (error) {
    if (!(error instanceof ORPCError)) {
      console.error(">>> oRPC Error", error);
    }

    throw error;
  }
};
