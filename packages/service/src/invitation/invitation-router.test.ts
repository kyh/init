import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import { invitation } from "@repo/db/drizzle-schema-auth";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { addMember, createOwner } from "../test-support/organization.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
import { invitationRouter } from "./invitation-router.ts";

const GUEST = "guest@example.com";

const callerOf = (context: Awaited<ReturnType<typeof createSignedInContext>>) =>
  createRouterClient(invitationRouter, { context });

const inviteGuest = async () => {
  const acme = await createOwner("acme");
  const owner = callerOf(acme.context);
  const { invitation: sent } = await owner.create({ email: GUEST, role: "admin", slug: "acme" });

  return { acme, owner, sent };
};

const statusOf = async (id: string) => {
  const stored = await db.query.invitation.findFirst({ where: { id } });

  return stored?.status;
};

describe("invitationRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("the person invited sees the invitation and joins in its role", async () => {
    const { acme, sent } = await inviteGuest();
    const guest = callerOf(await createSignedInContext(GUEST));

    const { invitations } = await guest.list();
    assert.deepEqual(
      invitations.map(({ id, inviterEmail, organization }) => ({ id, inviterEmail, organization })),
      [
        {
          id: sent.id,
          inviterEmail: "owner@acme.example",
          organization: { id: acme.organization.id, name: "acme", slug: "acme" },
        },
      ],
    );

    const { member } = await guest.accept({ invitationId: sent.id });
    assert.equal(member.role, "admin");
    assert.equal(member.organizationId, acme.organization.id);
    assert.deepEqual(await guest.list(), { invitations: [] });
  });

  test("the person invited declines", async () => {
    const { sent } = await inviteGuest();
    const guest = callerOf(await createSignedInContext(GUEST));

    const { invitation: declined } = await guest.decline({ invitationId: sent.id });

    assert.equal(declined.status, "rejected");
    assert.deepEqual(await guest.list(), { invitations: [] });
  });

  test("an invitation is for its own email alone", async () => {
    const { sent } = await inviteGuest();
    const stranger = callerOf(await createSignedInContext("stranger@example.com"));

    assert.deepEqual(await stranger.list(), { invitations: [] });
    await assert.rejects(stranger.accept({ invitationId: sent.id }), { code: "FORBIDDEN" });
    await assert.rejects(stranger.decline({ invitationId: sent.id }), { code: "FORBIDDEN" });
    assert.equal(await statusOf(sent.id), "pending");
  });

  test("an email nobody proved lists no invitation", async () => {
    await inviteGuest();
    const { db: connection, session } = await createSignedInContext(GUEST);

    const unproved = { ...session, user: { ...session.user, emailVerified: false } };

    const guest = createRouterClient(invitationRouter, {
      context: { db: connection, session: unproved },
    });

    assert.deepEqual(await guest.list(), { invitations: [] });
  });

  test("an expired invitation is not listed and can't be accepted", async () => {
    const { sent } = await inviteGuest();
    await db.update(invitation).set({ expiresAt: new Date("2020-01-01") });
    const guest = callerOf(await createSignedInContext(GUEST));

    assert.deepEqual(await guest.list(), { invitations: [] });
    await assert.rejects(guest.accept({ invitationId: sent.id }), { code: "BAD_REQUEST" });
  });

  test("cancel withdraws the organization's own pending invitation, once", async () => {
    const { owner, sent } = await inviteGuest();
    const globex = await createOwner("globex");
    const input = { invitationId: sent.id, slug: "acme" };

    await assert.rejects(callerOf(globex.context).cancel({ ...input, slug: "globex" }), {
      code: "NOT_FOUND",
    });

    await owner.cancel(input);
    assert.equal(await statusOf(sent.id), "canceled");
    await assert.rejects(owner.cancel(input), { code: "NOT_FOUND" });
  });

  test("a member invites no one, and an admin no owner", async () => {
    const acme = await createOwner("acme");
    const member = await createSignedInContext("member@acme.example");
    const admin = await createSignedInContext("admin@acme.example");
    await addMember(member, acme.organization.id, "member");
    await addMember(admin, acme.organization.id, "admin");

    await assert.rejects(callerOf(member).create({ email: GUEST, slug: "acme" }), {
      code: "FORBIDDEN",
    });
    await assert.rejects(callerOf(admin).create({ email: GUEST, role: "owner", slug: "acme" }), {
      code: "FORBIDDEN",
    });
  });
});
