import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";

import { env } from "../env.ts";
import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createSignedInContext } from "../test-support/organization.test-utils.ts";
import { waitlistRouter } from "./waitlist-router.ts";

const anonymous = { db, session: null };
const source = env.VERCEL_PROJECT_PRODUCTION_URL ?? "";

const storedEntries = async () => await db.query.waitlist.findMany();

describe("waitlistRouter.join input", () => {
  test("rejects an invalid email", async () => {
    const caller = createRouterClient(waitlistRouter, { context: anonymous });

    await assert.rejects(caller.join({ email: "invalid" }), { code: "BAD_REQUEST" });
  });
});

describe("waitlistRouter.join", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("stores an anonymous signup", async () => {
    const caller = createRouterClient(waitlistRouter, { context: anonymous });

    const { waitlist: entry } = await caller.join({ email: "hello@example.com" });

    assert.ok(entry);
    assert.deepEqual(entry, { email: "hello@example.com", id: entry.id, source, userId: null });
    assert.deepEqual(await storedEntries(), [entry]);
  });

  test("attaches the signed-in user to their signup", async () => {
    const context = await createSignedInContext("user@example.com");
    const caller = createRouterClient(waitlistRouter, { context });

    const { waitlist: entry } = await caller.join({ email: "user@example.com" });

    assert.equal(entry?.userId, context.session.user.id);
    assert.deepEqual(await storedEntries(), [entry]);
  });

  test("answers null for an email already on the list, and keeps the first entry", async () => {
    const first = createRouterClient(waitlistRouter, { context: anonymous });
    const { waitlist: entry } = await first.join({ email: "hello@example.com" });

    const second = createRouterClient(waitlistRouter, {
      context: await createSignedInContext("user@example.com"),
    });

    assert.deepEqual(await second.join({ email: "hello@example.com" }), { waitlist: null });
    assert.deepEqual(await storedEntries(), [entry]);
  });

  test("stores nothing when the email is rejected", async () => {
    const caller = createRouterClient(waitlistRouter, { context: anonymous });

    await assert.rejects(caller.join({ email: "invalid" }), { code: "BAD_REQUEST" });

    assert.deepEqual(await storedEntries(), []);
  });
});
