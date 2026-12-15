import { APIError } from "better-auth/api";
import { z } from "zod";

const pgUniqueViolationSchema = z.object({ code: z.literal("23505") });

const wrappedUniqueViolationSchema = z.object({ cause: pgUniqueViolationSchema });

/**
 * Retry slug collisions from better-auth or Postgres; propagate other failures. Drizzle wraps the
 * driver's error in a DrizzleQueryError, so the Postgres code sits on its `cause`.
 */
export const isSlugCollision = (cause: unknown) => {
  if (cause instanceof APIError) {
    return /slug|already (?:exists|taken)/iu.test(cause.message);
  }

  return (
    pgUniqueViolationSchema.safeParse(cause).success ||
    wrappedUniqueViolationSchema.safeParse(cause).success
  );
};
