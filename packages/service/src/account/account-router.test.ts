import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
import { accountRouter } from "./account-router.ts";

describe("accountRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("returns the caller's public profile and nothing else about them", async () => {
    const context = await createSignedInContext("me@acme.example");
    const caller = createRouterClient(accountRouter, { context });

    assert.deepEqual(await caller.get(), {
      activeOrganizationId: null, // if: organizations
      user: {
        email: "me@acme.example",
        id: context.session.user.id,
        image: null,
        name: "Test User",
      },
    });
  });

  test("refuses a caller with no session", async () => {
    const caller = createRouterClient(accountRouter, { context: { db, session: null } });

    await assert.rejects(caller.get(), { code: "UNAUTHORIZED" });
  });

  test("update changes the caller's name and nobody else's", async () => {
    const context = await createSignedInContext("me@acme.example");
    await createSignedInContext("other@acme.example");

    const { user } = await createRouterClient(accountRouter, { context }).update({ name: "Ada" });
    const people = await db.query.user.findMany({ orderBy: { email: "asc" } });

    assert.equal(user.name, "Ada");
    assert.deepEqual(
      people.map(({ name }) => name),
      ["Ada", "Test User"],
    );
  });
});
