import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import { subscription } from "@repo/db/drizzle-schema-auth";

import { createScope } from "../test-support/scope.test-utils.ts";
import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { addMember } from "../test-support/organization.test-utils.ts";
import { createSignedInContext, nextRequestOf } from "../test-support/session.test-utils.ts";
import { CHECKOUT_PATH, createStripe, PORTAL_PATH } from "../test-support/stripe.test-utils.ts";
import { createBillingRouter } from "./billing-router.ts";

const createBilling = async () => {
  const acme = await createScope("acme");
  const { auth, customers } = createStripe();
  const router = createBillingRouter(() => auth);

  return { acme, customers, owner: createRouterClient(router, { context: acme.context }), router };
};

describe("billingRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("get returns the live subscription, and null for an ended one", async () => {
    const { acme, owner } = await createBilling();
    const ended = { plan: "pro", referenceId: acme.ownerId, status: "canceled" };
    await db.insert(subscription).values({ ...ended, id: randomUUID() });

    assert.deepEqual(await owner.get(acme.scope), { subscription: null });

    const periodEnd = new Date("2099-01-01");
    await db
      .insert(subscription)
      .values({ ...ended, id: randomUUID(), periodEnd, status: "active" });

    assert.deepEqual(await owner.get(acme.scope), {
      subscription: { cancelAtPeriodEnd: false, periodEnd, plan: "pro", status: "active" },
    });
  });

  test("whoever manages billing gets Stripe's own pages", async () => {
    const { acme, customers, owner, router } = await createBilling();

    const upgrade = await owner.upgrade(acme.scope);
    const later = createRouterClient(router, { context: await nextRequestOf(acme.context) });
    const portal = await later.portal(acme.scope);

    const [customer] = customers;
    assert.ok(customer);
    assert.equal(upgrade.url, `https://stripe.example${CHECKOUT_PATH}/${customer.id}`);
    assert.equal(portal.url, `https://stripe.example${PORTAL_PATH}/${customer.id}`);
  });

  test("there is no portal before the first checkout", async () => {
    const { acme, owner } = await createBilling();

    await assert.rejects(owner.portal(acme.scope), { code: "NOT_FOUND" });
  });

  // if: organizations
  test("a member reads the plan but opens no Stripe page", async () => {
    const { acme, customers, router } = await createBilling();
    const context = await createSignedInContext("member@acme.example");
    await addMember(context, acme.ownerId, "member");
    const member = createRouterClient(router, { context });

    assert.deepEqual(await member.get(acme.scope), { subscription: null });
    await assert.rejects(member.upgrade(acme.scope), { code: "FORBIDDEN" });
    await assert.rejects(member.portal(acme.scope), { code: "FORBIDDEN" });
    assert.deepEqual(customers, []);
  });
  // end: organizations
});
