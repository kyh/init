import { AsyncLocalStorage } from "node:async_hooks";
import { ORPCError } from "@orpc/server";
import type { BetterAuthPlugin, Session, User } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { z } from "zod";

interface Caller {
  session: Session;
  user: User;
}

const caller = new AsyncLocalStorage<Caller>();

/** Gives better-auth's own endpoints the session `asCaller` runs under. */
export const callerSession = () =>
  ({
    hooks: {
      before: [
        {
          handler: createAuthMiddleware(async () => {
            const session = await Promise.resolve(caller.getStore());

            return { context: { context: { session } } };
          }),
          matcher: () => caller.getStore() !== undefined,
        },
      ],
    },
    id: "caller-session",
  }) satisfies BetterAuthPlugin;

const refusalSchema = z.object({ message: z.string().min(1) });

// WARNING: better-auth says UNAUTHORIZED of a member whose role is too low too. The clients take that as signed out, and the session was checked before the call.
const CODES = new Map([
  [400, "BAD_REQUEST"],
  [401, "FORBIDDEN"],
  [403, "FORBIDDEN"],
  [404, "NOT_FOUND"],
]);

/**
 * Runs a procedure's `getAuth().api` calls signed in as its caller, so better-auth's rules and hooks
 * decide here too. The caller comes from the procedure's context, not from a cookie, because an
 * /mcp caller has none. A refusal arrives as the ORPCError that says the same.
 */
export const asCaller = async <Result>(session: Caller, call: () => Promise<Result>) => {
  try {
    return await caller.run(session, call);
  } catch (error) {
    const code = error instanceof APIError ? CODES.get(error.statusCode) : undefined;

    if (code === undefined) {
      throw error;
    }

    const refusal = refusalSchema.safeParse(error);

    throw new ORPCError(code, {
      cause: error,
      message: refusal.success ? refusal.data.message : undefined,
    });
  }
};
