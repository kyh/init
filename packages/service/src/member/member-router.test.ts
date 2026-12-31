import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { addMember, createOwner } from "../test-support/organization.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
import { memberRouter } from "./member-router.ts";

const createTeam = async () => {
  const acme = await createOwner("acme");
  const colleague = await createSignedInContext("colleague@acme.example");
  const membership = await addMember(colleague, acme.organization.id, "member");

  return {
    colleague: createRouterClient(memberRouter, { context: colleague }),
    membership,
    owner: createRouterClient(memberRouter, { context: acme.context }),
    ownership: acme.membership,
  };
};

const roleOf = async (id: string) => {
  const stored = await db.query.member.findFirst({ where: { id } });

  return stored?.role;
};

describe("memberRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("an owner changes a member's role, then removes them", async () => {
    const { membership, owner } = await createTeam();
    const input = { memberId: membership.id, slug: "acme" };

    const { member } = await owner.update({ ...input, role: "admin" });
    assert.equal(member.role, "admin");
    assert.equal(await roleOf(membership.id), "admin");

    await owner.remove(input);
    assert.equal(await roleOf(membership.id), undefined);
  });

  test("a member changes and removes no one", async () => {
    const { colleague, membership, ownership } = await createTeam();

    await assert.rejects(
      colleague.update({ memberId: membership.id, role: "owner", slug: "acme" }),
      { code: "FORBIDDEN" },
    );
    await assert.rejects(colleague.remove({ memberId: ownership.id, slug: "acme" }), {
      code: "BAD_REQUEST",
    });
    assert.equal(await roleOf(ownership.id), "owner");
  });

  test("another organization's member is not found", async () => {
    const { owner } = await createTeam();
    const globex = await createOwner("globex");

    await assert.rejects(owner.remove({ memberId: globex.membership.id, slug: "acme" }), {
      code: "NOT_FOUND",
    });
    assert.equal(await roleOf(globex.membership.id), "owner");
  });
});
