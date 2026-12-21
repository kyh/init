import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { db } from "@repo/db/drizzle-client";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { signInWithCode } from "./sign-in-code.ts";

const SIGN_UPS = 6;

describe("personal organization on sign-up", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("same-named people signing up at once each get their own personal organization", async () => {
    const emails = Array.from({ length: SIGN_UPS }, (_, index) => `ada${index}@example.com`);

    const settled = await Promise.allSettled(
      emails.map(async (email) => await signInWithCode(email, "Ada")),
    );

    const users = await db.query.user.findMany({
      with: { members: { with: { organization: true } } },
    });

    const slugs = users.flatMap((user) =>
      user.members.map((member) => member.organization?.slug ?? "<no organization>"),
    );

    for (const [index, outcome] of settled.entries()) {
      const user = users.find((candidate) => candidate.email === emails.at(index));

      if (outcome.status === "fulfilled") {
        assert.ok(user, `${emails.at(index)} signed up but has no user row`);
        assert.equal(user.members.length, 1);
      } else {
        assert.equal(user, undefined, `${emails.at(index)} failed but kept a user row`);
      }
    }

    assert.equal(new Set(slugs).size, slugs.length, `slugs collide: ${slugs.join(", ")}`);
    assert.deepEqual(
      settled.map((outcome) => outcome.status),
      emails.map(() => "fulfilled"),
    );
  });
});
