import { randomUUID } from "node:crypto";
import { db } from "@repo/db/drizzle-client";
import { member, organization, session, user } from "@repo/db/drizzle-schema-auth";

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

type SignedInContext = Awaited<ReturnType<typeof createSignedInContext>>;

export const createOrganization = async (slug: string, metadata?: string) => {
  const [created] = await db
    .insert(organization)
    .values({ createdAt: new Date(), id: randomUUID(), metadata, name: slug, slug })
    .returning();

  if (!created) {
    throw new Error("Organization was not inserted");
  }

  return created;
};

export const addMember = async (
  context: SignedInContext,
  organizationId: string,
  role = "owner",
) => {
  const [created] = await db
    .insert(member)
    .values({
      createdAt: new Date(),
      id: randomUUID(),
      organizationId,
      role,
      userId: context.session.user.id,
    })
    .returning();

  if (!created) {
    throw new Error("Member was not inserted");
  }

  return created;
};

/** A new organization `slug`, owned by a new signed-in user. */
export const createOwner = async (slug: string) => {
  const context = await createSignedInContext(`owner@${slug}.example`);
  const createdOrganization = await createOrganization(slug);
  const membership = await addMember(context, createdOrganization.id);

  return { context, membership, organization: createdOrganization };
};
