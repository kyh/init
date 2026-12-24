import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import type { member } from "@repo/db/drizzle-schema-auth";
import { invitation } from "@repo/db/drizzle-schema-auth";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import {
  addMember,
  createOrganization,
  createOwner,
  createSignedInContext,
} from "../test-support/organization.test-utils.ts";
import { organizationRouter } from "./organization-router.ts";

const invite = async (
  inviter: typeof member.$inferSelect,
  values: Pick<typeof invitation.$inferInsert, "email" | "status">,
) => {
  const [created] = await db
    .insert(invitation)
    .values({
      ...values,
      expiresAt: new Date("2099-01-01"),
      id: randomUUID(),
      inviterId: inviter.userId,
      organizationId: inviter.organizationId,
      role: "member",
    })
    .returning();

  assert.ok(created);

  return created;
};

describe("organizationRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("get returns the organization, its members and its open invitations", async () => {
    const context = await createSignedInContext("owner@acme.example");
    const acme = await createOrganization("acme", '{"personal": false}');
    const membership = await addMember(context, acme.id);
    const colleague = await createSignedInContext("colleague@acme.example");
    const colleagueMembership = await addMember(colleague, acme.id, "member");
    const pending = await invite(membership, { email: "invited@example.com", status: "pending" });
    await invite(membership, { email: "canceled@example.com", status: "canceled" });
    const globex = await createOwner("globex");
    await invite(globex.membership, { email: "theirs@example.com", status: "pending" });
    const caller = createRouterClient(organizationRouter, { context });

    const result = await caller.get({ slug: "acme" });

    const { stripeCustomerId: _private, ...visible } = acme;
    assert.deepEqual(result.organization, visible);
    assert.deepEqual(result.organizationMetadata, { personal: false });
    assert.deepEqual(result.currentUserMember, membership);
    assert.deepEqual(result.invitations, [pending]);
    assert.deepEqual(
      result.members.toSorted((a, b) => a.role.localeCompare(b.role)),
      [
        {
          ...colleagueMembership,
          user: {
            email: "colleague@acme.example",
            id: colleague.session.user.id,
            image: null,
            name: "Test User",
          },
        },
        {
          ...membership,
          user: {
            email: "owner@acme.example",
            id: context.session.user.id,
            image: null,
            name: "Test User",
          },
        },
      ],
    );
  });

  test("get defaults absent metadata to an empty object", async () => {
    const acme = await createOwner("acme");
    const caller = createRouterClient(organizationRouter, { context: acme.context });

    const result = await caller.get({ slug: "acme" });

    assert.deepEqual(result.organizationMetadata, {});
    assert.deepEqual(result.invitations, []);
  });

  test("refuses a caller who is not a member", async () => {
    const acme = await createOwner("acme");
    await createOwner("globex");
    const caller = createRouterClient(organizationRouter, { context: acme.context });

    await assert.rejects(caller.get({ slug: "globex" }), { code: "UNAUTHORIZED" });
  });

  test("list returns the caller's organizations and no one else's", async () => {
    const context = await createSignedInContext("owner@acme.example");
    const acme = await createOrganization("acme");
    const initech = await createOrganization("initech");
    await addMember(context, initech.id, "member");
    await addMember(context, acme.id);
    await createOwner("globex");
    const caller = createRouterClient(organizationRouter, { context });

    const { stripeCustomerId: _acmeCustomer, ...visibleAcme } = acme;
    const { stripeCustomerId: _initechCustomer, ...visibleInitech } = initech;
    assert.deepEqual(await caller.list(), { organizations: [visibleAcme, visibleInitech] });
  });
});
