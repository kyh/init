import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import type { member } from "@repo/db/drizzle-schema-auth";
import { invitation } from "@repo/db/drizzle-schema-auth";

import { organizationSchema } from "@repo/contract/organization/organization-schema";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import {
  addMember,
  createOrganization,
  createOwner,
} from "../test-support/organization.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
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
    await invite(membership, { email: "joined@example.com", status: "accepted" });
    const globex = await createOwner("globex");
    await invite(globex.membership, { email: "theirs@example.com", status: "pending" });
    const caller = createRouterClient(organizationRouter, { context });

    const result = await caller.get({ slug: "acme" });

    const visible = organizationSchema.parse(acme);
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

    await assert.rejects(caller.get({ slug: "globex" }), { code: "FORBIDDEN" });
  });

  test("list returns the caller's organizations and no one else's", async () => {
    const context = await createSignedInContext("owner@acme.example");
    const acme = await createOrganization("acme");
    const initech = await createOrganization("initech");
    await addMember(context, initech.id, "member");
    await addMember(context, acme.id);
    await createOwner("globex");
    const caller = createRouterClient(organizationRouter, { context });

    const visibleAcme = organizationSchema.parse(acme);
    const visibleInitech = organizationSchema.parse(initech);
    assert.deepEqual(await caller.list(), { organizations: [visibleAcme, visibleInitech] });
  });

  test("create makes the caller the owner, and names the slug from the name", async () => {
    const context = await createSignedInContext("owner@acme.example");
    const caller = createRouterClient(organizationRouter, { context });

    const { organization } = await caller.create({ name: "Acme Rockets" });
    const { currentUserMember } = await caller.get({ organizationId: organization.id });
    const session = await db.query.session.findFirst({ where: { id: context.session.session.id } });

    assert.equal(organization.slug, "acme-rockets");
    assert.equal(currentUserMember.role, "owner");
    assert.equal(session?.activeOrganizationId, organization.id);
  });

  test("create refuses a slug another organization has", async () => {
    await createOrganization("acme");
    const context = await createSignedInContext("owner@acme.example");
    const caller = createRouterClient(organizationRouter, { context });

    await assert.rejects(caller.create({ name: "Acme" }), {
      code: "BAD_REQUEST",
      message: "Organization already exists",
    });
  });

  test("create stops a person after ten in a minute, and no one else", async () => {
    const context = await createSignedInContext("owner@acme.example");
    const other = await createSignedInContext("other@acme.example");
    const caller = createRouterClient(organizationRouter, { context });

    for (const number of Array.from({ length: 10 }, (_, index) => index)) {
      // oxlint-disable-next-line no-await-in-loop -- one person's calls, one after another
      await caller.create({ name: `Acme ${number}` });
    }

    await assert.rejects(caller.create({ name: "Acme 10" }), { code: "TOO_MANY_REQUESTS" });
    await createRouterClient(organizationRouter, { context: other }).create({ name: "Globex" });
  });

  test("update changes what it is given and keeps the rest", async () => {
    const acme = await createOwner("acme");
    const caller = createRouterClient(organizationRouter, { context: acme.context });
    const organizationId = acme.organization.id;

    const renamed = await caller.update({ name: "Acme Rockets", organizationId });
    const moved = await caller.update({ newSlug: "rockets", organizationId });

    assert.deepEqual(
      [renamed.organization, moved.organization].map(({ name, slug }) => ({ name, slug })),
      [
        { name: "Acme Rockets", slug: "acme" },
        { name: "Acme Rockets", slug: "rockets" },
      ],
    );

    const stored = await caller.get({ slug: "rockets" });
    assert.deepEqual(stored.organization, moved.organization);
  });

  test("a member's role decides who updates and deletes", async () => {
    const acme = await createOwner("acme");
    const colleague = await createSignedInContext("colleague@acme.example");
    await addMember(colleague, acme.organization.id, "member");
    const caller = createRouterClient(organizationRouter, { context: colleague });

    await assert.rejects(caller.update({ name: "Mine", slug: "acme" }), {
      code: "FORBIDDEN",
      message: "You are not allowed to update this organization",
    });
    await assert.rejects(caller.delete({ confirmName: "acme", slug: "acme" }), {
      code: "FORBIDDEN",
    });
  });

  test("delete needs the organization's exact name", async () => {
    const acme = await createOwner("acme");
    const caller = createRouterClient(organizationRouter, { context: acme.context });

    await assert.rejects(caller.delete({ confirmName: "Acme", slug: "acme" }), {
      code: "BAD_REQUEST",
    });
    await caller.delete({ confirmName: "acme", slug: "acme" });

    assert.deepEqual(await caller.list(), { organizations: [] });
  });

  test("delete keeps a personal organization", async () => {
    const context = await createSignedInContext("owner@acme.example");
    const personal = await createOrganization("personal", '{"personal": true}');
    await addMember(context, personal.id);
    const caller = createRouterClient(organizationRouter, { context });

    await assert.rejects(caller.delete({ confirmName: "personal", slug: "personal" }), {
      code: "BAD_REQUEST",
    });
  });

  test("leave ends the caller's own membership, but not the only owner's", async () => {
    const acme = await createOwner("acme");
    const colleague = await createSignedInContext("colleague@acme.example");
    await addMember(colleague, acme.organization.id, "member");
    const caller = createRouterClient(organizationRouter, { context: colleague });

    await caller.leave({ slug: "acme" });

    assert.deepEqual(await caller.list(), { organizations: [] });
    await assert.rejects(
      createRouterClient(organizationRouter, { context: acme.context }).leave({ slug: "acme" }),
      { code: "BAD_REQUEST" },
    );
  });
});
