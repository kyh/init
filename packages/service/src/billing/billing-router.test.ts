import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { createRouterClient } from "@orpc/server";
import { db } from "@repo/db/drizzle-client";
import { subscription } from "@repo/db/drizzle-schema-auth";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import {
  addMember,
  createOwner,
  createSignedInContext,
} from "../test-support/organization.test-utils.ts";
import { CHECKOUT_PATH, createStripe, PORTAL_PATH } from "../test-support/stripe.test-utils.ts";
import { createBillingRouter } from "./billing-router.ts";

const createBilling = async () => {
  const acme = await createOwner("acme");
  const { auth, customers } = createStripe();
  const router = createBillingRouter(() => auth);

  return { acme, customers, owner: createRouterClient(router, { context: acme.context }), router };
};

describe("billingRouter", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("get returns the live subscription, and null for an ended one", async () => {
    const { acme, owner } = await createBilling();
    const ended = { plan: "pro", referenceId: acme.organization.id, status: "canceled" };
    await db.insert(subscription).values({ ...ended, id: randomUUID() });

    assert.deepEqual(await owner.get({ slug: "acme" }), { subscription: null });

    const periodEnd = new Date("2099-01-01");
    await db
      .insert(subscription)
      .values({ ...ended, id: randomUUID(), periodEnd, status: "active" });

    assert.deepEqual(await owner.get({ slug: "acme" }), {
      subscription: { cancelAtPeriodEnd: false, periodEnd, plan: "pro", status: "active" },
    });
  });

  test("an owner gets Stripe's own pages for the organization", async () => {
    const { customers, owner } = await createBilling();

    const upgrade = await owner.upgrade({ slug: "acme" });
    const portal = await owner.portal({ slug: "acme" });

    const [customer] = customers;
    assert.ok(customer);
    assert.equal(upgrade.url, `https://stripe.example${CHECKOUT_PATH}/${customer.id}`);
    assert.equal(portal.url, `https://stripe.example${PORTAL_PATH}/${customer.id}`);
  });

  test("there is no portal before the first checkout", async () => {
    const { owner } = await createBilling();

    await assert.rejects(owner.portal({ slug: "acme" }), { code: "NOT_FOUND" });
  });

  test("a member reads the plan but opens no Stripe page", async () => {
    const { acme, customers, router } = await createBilling();
    const context = await createSignedInContext("member@acme.example");
    await addMember(context, acme.organization.id, "member");
    const member = createRouterClient(router, { context });

    assert.deepEqual(await member.get({ slug: "acme" }), { subscription: null });
    await assert.rejects(member.upgrade({ slug: "acme" }), { code: "FORBIDDEN" });
    await assert.rejects(member.portal({ slug: "acme" }), { code: "FORBIDDEN" });
    assert.deepEqual(customers, []);
  });
});
