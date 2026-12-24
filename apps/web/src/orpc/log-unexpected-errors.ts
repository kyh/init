import { ORPCError, ValidationError } from "@orpc/server";

/**
 * A handler's client interceptor that logs what a procedure threw unexpectedly, then rethrows it. An
 * ORPCError is a deliberate answer (NOT_FOUND, FORBIDDEN), so it is not logged, except for
 * INTERNAL_SERVER_ERROR: oRPC throws that itself when a procedure's output fails its schema. Such an
 * error holds the whole output, people's data included, so only the path and message of each issue
 * are logged.
 */
export const logUnexpectedErrors = async <T>({
  next,
  path,
}: {
  next: () => Promise<T>;
  path: readonly string[];
}) => {
  try {
    return await next();
  } catch (error) {
    if (error instanceof ORPCError && error.cause instanceof ValidationError) {
      if (error.code === "INTERNAL_SERVER_ERROR") {
        const issues = error.cause.issues.map((issue) => ({
          message: issue.message,
          path: issue.path,
        }));

        console.error(">>> oRPC Error", path.join("."), error.message, JSON.stringify(issues));
      }
    } else if (!(error instanceof ORPCError) || error.code === "INTERNAL_SERVER_ERROR") {
      console.error(">>> oRPC Error", path.join("."), error);
    }

    throw error;
  }
};
