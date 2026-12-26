import { randomUUID } from "node:crypto";
import { db } from "@repo/db/drizzle-client";
import { session, user } from "@repo/db/drizzle-schema-auth";

import type { ORPCContext } from "../orpc.ts";

/** Inserts a user and a live session for them, and returns the context a request of theirs carries. */
export const createSignedInContext = async (email: string) => {
  const [createdUser] = await db
    .insert(user)
    .values({ email, emailVerified: true, id: randomUUID(), name: "Test User" })
    .returning();

  if (!createdUser) {
    throw new Error("User was not inserted");
  }

  const [createdSession] = await db
    .insert(session)
    .values({
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      id: randomUUID(),
      token: randomUUID(),
      updatedAt: new Date(),
      userId: createdUser.id,
    })
    .returning();

  if (!createdSession) {
    throw new Error("Session was not inserted");
  }

  return { db, session: { session: createdSession, user: createdUser } } satisfies ORPCContext;
};
