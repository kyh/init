import { randomUUID } from "node:crypto";
import { ORPCError, os as builder } from "@orpc/server";
import { rateLimit } from "@repo/db/drizzle-schema-auth";
import { sql } from "drizzle-orm";

import type { SessionContext } from "./orpc.ts";

const WINDOW_MS = 60 * 1000;
const CALLS_PER_WINDOW = 10;

/**
 * Lets each person call the procedure 10 times a minute, counted under `name`. For one that sends
 * mail, calls a paid service or claims a name: better-auth limits only what comes through its own route.
 * Needs `requireSession` first, and `limitedErrors` in the contract.
 */
export const limitCalls = (name: string) =>
  builder.$context<SessionContext>().middleware(async ({ context, next }) => {
    const now = Date.now();
    const expired = sql`${rateLimit.lastRequest} <= ${now - WINDOW_MS}`;

    const [counted] = await context.db
      .insert(rateLimit)
      .values({
        count: 1,
        id: randomUUID(),
        key: `${name}:${context.session.user.id}`,
        lastRequest: now,
      })
      .onConflictDoUpdate({
        set: {
          count: sql`case when ${expired} then 1 else ${rateLimit.count} + 1 end`,
          lastRequest: sql`case when ${expired} then ${now} else ${rateLimit.lastRequest} end`,
        },
        target: rateLimit.key,
      })
      .returning({ count: rateLimit.count });

    if (counted && counted.count > CALLS_PER_WINDOW) {
      throw new ORPCError("TOO_MANY_REQUESTS", {
        message: "Too many requests. Wait a minute, then try again.",
      });
    }

    return await next();
  });
