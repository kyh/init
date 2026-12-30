import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { protectedBase, publicBase } from "@repo/contract/base";
import { scopedBase, scopeInput } from "@repo/contract/scope";
import { db } from "@repo/db/drizzle-client";
import { createRouterClient, implement } from "@orpc/server";
import { z } from "zod";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { addMember, createOwner } from "../test-support/organization.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
import { signedInSession } from "../test-support/session.fixture.ts";
import type { ORPCContext } from "../orpc.ts";
import { requireSession } from "../orpc.ts";
import { requireScope } from "../scope.ts";

const testContract = {
  organizationQuery: scopedBase.input(scopeInput).output(z.unknown()),
  protectedQuery: protectedBase.output(z.string()),
  publicQuery: publicBase.output(z.boolean()),
};

const os = implement(testContract).$context<ORPCContext>();
const authed = os.use(requireSession);

const testRouter = os.router({
  organizationQuery: authed.organizationQuery.use(requireScope).handler(({ context }) => ({
    organizationId: context.organization.id,
    role: context.membership.role,
  })),
  protectedQuery: authed.protectedQuery.handler(({ context }) => context.session.user.id),
  publicQuery: os.publicQuery.handler(({ context }) => context.session !== null),
});

describe("procedure authorization without a database", () => {
  const signedIn = createRouterClient(testRouter, { context: { db, session: signedInSession } });
  const anonymous = createRouterClient(testRouter, { context: { db, session: null } });

  test("allows public access and passes authenticated sessions through", async () => {
    assert.equal(await signedIn.publicQuery(), true);
    assert.equal(await signedIn.protectedQuery(), signedInSession.user.id);
    assert.equal(await anonymous.publicQuery(), false);
    await assert.rejects(anonymous.protectedQuery(), { code: "UNAUTHORIZED" });
  });

  test("rejects unauthenticated callers before validating input", async () => {
    await assert.rejects(anonymous.organizationQuery({ slug: "acme" }), { code: "UNAUTHORIZED" });
    await assert.rejects(anonymous.organizationQuery({ slug: "" }), { code: "UNAUTHORIZED" });
  });

  test("rejects input that does not name one organization, by id or by slug", async () => {
    await assert.rejects(signedIn.organizationQuery({}), { code: "BAD_REQUEST" });
    await assert.rejects(signedIn.organizationQuery({ organizationId: "acme", slug: "acme" }), {
      code: "BAD_REQUEST",
    });
    await assert.rejects(signedIn.organizationQuery({ slug: "" }), { code: "BAD_REQUEST" });
    await assert.rejects(signedIn.organizationQuery({ organizationId: "" }), {
      code: "BAD_REQUEST",
    });
  });
});

describe("procedure authorization", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("resolves the organization the slug names and the caller's own membership of it", async () => {
    const acme = await createOwner("acme");
    const globex = await createOwner("globex");
    const colleague = await createSignedInContext("colleague@acme.example");
    await addMember(colleague, acme.organization.id, "member");

    assert.deepEqual(
      await createRouterClient(testRouter, { context: acme.context }).organizationQuery({
        slug: "acme",
      }),
      { organizationId: acme.organization.id, role: "owner" },
    );
    assert.deepEqual(
      await createRouterClient(testRouter, { context: colleague }).organizationQuery({
        slug: "acme",
      }),
      { organizationId: acme.organization.id, role: "member" },
    );
    assert.deepEqual(
      await createRouterClient(testRouter, { context: globex.context }).organizationQuery({
        slug: "globex",
      }),
      { organizationId: globex.organization.id, role: "owner" },
    );
  });

  test("resolves the organization by its id", async () => {
    const acme = await createOwner("acme");
    const caller = createRouterClient(testRouter, { context: acme.context });
    const organizationId = acme.organization.id;

    assert.deepEqual(await caller.organizationQuery({ organizationId }), {
      organizationId,
      role: "owner",
    });
  });

  test("rejects a member of another organization", async () => {
    const acme = await createOwner("acme");
    const globex = await createOwner("globex");
    const caller = createRouterClient(testRouter, { context: acme.context });

    await assert.rejects(caller.organizationQuery({ slug: "globex" }), { code: "FORBIDDEN" });
    await assert.rejects(caller.organizationQuery({ organizationId: globex.organization.id }), {
      code: "FORBIDDEN",
    });
  });

  test("rejects a signed-in user with no membership", async () => {
    await createOwner("acme");

    const caller = createRouterClient(testRouter, {
      context: await createSignedInContext("stranger@example.com"),
    });

    await assert.rejects(caller.organizationQuery({ slug: "acme" }), { code: "FORBIDDEN" });
  });

  test("reports a missing organization", async () => {
    const acme = await createOwner("acme");
    const caller = createRouterClient(testRouter, { context: acme.context });

    await assert.rejects(caller.organizationQuery({ slug: "missing" }), { code: "NOT_FOUND" });
    await assert.rejects(caller.organizationQuery({ organizationId: "missing" }), {
      code: "NOT_FOUND",
    });
  });
});
