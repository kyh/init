import { randomUUID } from "node:crypto";
import { db } from "@repo/db/drizzle-client";
import { member, organization } from "@repo/db/drizzle-schema-auth";

import { createSignedInContext } from "./session.test-utils.ts";
import type { SignedInContext } from "./session.test-utils.ts";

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
