import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { db } from "@repo/db/drizzle-client";
import { APIError } from "better-auth/api";
import { makeSignature } from "better-auth/crypto";
import { Stripe } from "stripe";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { addMember, createOrganization } from "../test-support/organization.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
import {
  CHECKOUT_PATH,
  createStripe,
  PORTAL_PATH,
  PRICE,
} from "../test-support/stripe.test-utils.ts";
import { APP_URL } from "./app-url.ts";
import { createAuth, getAuth } from "./auth.ts";

const headersOf = async ({ token }: { token: string }) => {
  const { authCookies, secret } = await getAuth().$context;
  const signed = `${token}.${await makeSignature(token, secret)}`;

  return new Headers({ cookie: `${authCookies.sessionToken.name}=${encodeURIComponent(signed)}` });
};

const joinAs = async (organizationId: string, email: string, role: string) => {
  const context = await createSignedInContext(email);
  await addMember(context, organizationId, role);

  return await headersOf(context.session.session);
};

const billing = (referenceId: string) => ({ customerType: "organization", referenceId }) as const;

const upgradeOf = (referenceId: string) => ({
  ...billing(referenceId),
  cancelUrl: "/billing",
  plan: "pro",
  successUrl: "/billing",
});

const assertRefused = async (call: Promise<unknown>, code: string) => {
  await assert.rejects(call, (error) => error instanceof APIError && error.body?.code === code);
};

describe("organization billing", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("the first upgrade makes the organization the Stripe customer, not the person", async () => {
    const { auth, customers } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");

    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });

    const [customer, ...others] = customers;
    assert.ok(customer);
    assert.deepEqual(others, []);
    assert.equal(customer.name, "acme");
    assert.deepEqual(customer.metadata, { customerType: "organization", organizationId: acme.id });

    const stored = await db.query.organization.findFirst({ where: { id: acme.id } });
    const people = await db.query.user.findMany();
    const [subscription] = await db.query.subscription.findMany();
    assert.equal(stored?.stripeCustomerId, customer.id);
    assert.equal(subscription?.stripeCustomerId, customer.id);
    assert.equal(subscription?.referenceId, acme.id);
    assert.deepEqual(
      people.map(({ stripeCustomerId }) => stripeCustomerId),
      [null],
    );
  });

  test("another admin's portal opens the organization's customer", async () => {
    const { auth, customers } = createStripe();
    const acme = await createOrganization("acme");
    const owner = await joinAs(acme.id, "owner@acme.example", "owner");
    const admin = await joinAs(acme.id, "admin@acme.example", "admin");
    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers: owner });

    const portal = await auth.api.createBillingPortal({
      body: { ...billing(acme.id), returnUrl: "/billing" },
      headers: admin,
    });

    assert.equal(portal.url, `https://stripe.example${PORTAL_PATH}/${customers[0]?.id}`);
  });

  test("one person's two organizations are two customers", async () => {
    const { auth, customers } = createStripe();
    const acme = await createOrganization("acme");
    const globex = await createOrganization("globex");
    const person = await createSignedInContext("owner@acme.example");
    await addMember(person, acme.id);
    await addMember(person, globex.id);
    const headers = await headersOf(person.session.session);

    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });
    await auth.api.upgradeSubscription({ body: upgradeOf(globex.id), headers });

    assert.deepEqual(
      customers.map(({ metadata }) => metadata.organizationId),
      [acme.id, globex.id],
    );
  });

  test("refuses a call that would bill the person for the organization", async () => {
    const { auth, customers } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");

    for (const customerType of [undefined, "user"] as const) {
      // oxlint-disable-next-line no-await-in-loop -- one refusal at a time, so a failure names its payload
      await assertRefused(
        auth.api.upgradeSubscription({ body: { ...upgradeOf(acme.id), customerType }, headers }),
        "ORGANIZATION_CUSTOMER_REQUIRED",
      );
    }

    headers.set("content-type", "application/json");
    headers.set("origin", APP_URL);

    const conflicting = await auth.handler(
      new Request(`${APP_URL}/api/auth/subscription/upgrade?customerType=organization`, {
        body: JSON.stringify({ ...upgradeOf(acme.id), customerType: "user" }),
        headers,
        method: "POST",
      }),
    );

    assert.equal(conflicting.status, 400);
    assert.match(await conflicting.text(), /ORGANIZATION_CUSTOMER_REQUIRED/u);

    assert.deepEqual(customers, []);
    assert.deepEqual(await db.query.subscription.findMany(), []);
  });

  test("a member sees the plan but cannot change it, and an outsider sees nothing", async () => {
    const { auth, customers } = createStripe();
    const acme = await createOrganization("acme");
    const globex = await createOrganization("globex");
    const member = await joinAs(acme.id, "member@acme.example", "member");
    const outsider = await joinAs(globex.id, "owner@globex.example", "owner");
    const query = billing(acme.id);

    assert.deepEqual(await auth.api.listActiveSubscriptions({ headers: member, query }), []);
    await assertRefused(
      auth.api.listActiveSubscriptions({ headers: outsider, query }),
      "UNAUTHORIZED",
    );

    for (const headers of [member, outsider]) {
      // oxlint-disable-next-line no-await-in-loop -- one refusal at a time, so a failure names its caller
      await assertRefused(
        auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers }),
        "UNAUTHORIZED",
      );
    }

    assert.deepEqual(customers, []);
  });

  test("an organization with a live subscription cannot be deleted; once it ends, it can", async () => {
    const subscription = { status: "active" };
    const { auth } = createStripe([subscription]);
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");
    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });
    const deletion = { body: { organizationId: acme.id }, headers };

    await assertRefused(
      auth.api.deleteOrganization(deletion),
      "ORGANIZATION_HAS_ACTIVE_SUBSCRIPTION",
    );
    subscription.status = "canceled";
    await auth.api.deleteOrganization(deletion);

    assert.deepEqual(await db.query.organization.findMany(), []);
  });

  test("deleting an organization expires its open checkout, so nobody pays for it after", async () => {
    const { auth, checkouts } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");
    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });

    await auth.api.deleteOrganization({ body: { organizationId: acme.id }, headers });

    assert.deepEqual(
      checkouts.map(({ status }) => status),
      ["expired"],
    );
    assert.deepEqual(await db.query.organization.findMany(), []);
  });

  test("an organization deleted while its checkout is opening leaves nothing to pay", async () => {
    const { auth, checkouts, during } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");
    during.set(`POST ${CHECKOUT_PATH}`, async () => {
      await auth.api.deleteOrganization({ body: { organizationId: acme.id }, headers });
    });

    await assertRefused(
      auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers }),
      "ORGANIZATION_NOT_FOUND",
    );

    assert.deepEqual(
      checkouts.map(({ status }) => status),
      ["expired"],
    );
  });

  test("a checkout opened while its organization is being deleted is expired too", async () => {
    const { auth, checkouts, during } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");
    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });
    during.set("GET /v1/subscriptions", async () => {
      await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });
    });

    await auth.api.deleteOrganization({ body: { organizationId: acme.id }, headers });

    assert.deepEqual(
      checkouts.map(({ status }) => status),
      ["expired", "expired"],
    );
  });

  test("a deletion stands when Stripe fails after it, and the log names the organization", async (t) => {
    const { auth, during } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");
    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });
    const { mock } = t.mock.method(console, "error", () => {});
    during.set("GET /v1/subscriptions", async () => {
      await Promise.resolve();
      during.set(`GET ${CHECKOUT_PATH}`, async () => {
        await Promise.reject(new Error("Stripe is down"));
      });
    });

    await auth.api.deleteOrganization({ body: { organizationId: acme.id }, headers });

    assert.deepEqual(await db.query.organization.findMany(), []);
    assert.match(String(mock.calls[0]?.arguments[0]), new RegExp(acme.id, "u"));
  });

  test("an organization whose checkout was just paid cannot be deleted", async () => {
    const { auth, checkouts } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");
    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });
    Object.assign(checkouts[0] ?? {}, { status: "complete", subscription: { status: "active" } });

    await assertRefused(
      auth.api.deleteOrganization({ body: { organizationId: acme.id }, headers }),
      "ALREADY_SUBSCRIBED_PLAN",
    );

    const kept = await db.query.organization.findMany();
    assert.deepEqual(
      kept.map(({ id }) => id),
      [acme.id],
    );
  });

  test("an organization that never opened a checkout is deleted without asking Stripe", async () => {
    const stripeClient = new Stripe("sk_test_placeholder", {
      httpClient: Stripe.createFetchHttpClient(async () => {
        await Promise.resolve();
        throw new Error("Stripe was asked");
      }),
      maxNetworkRetries: 0,
    });

    const auth = createAuth({ proPriceId: PRICE, stripeClient });
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");

    await auth.api.deleteOrganization({ body: { organizationId: acme.id }, headers });

    assert.deepEqual(await db.query.organization.findMany(), []);
  });

  test("renaming the organization renames its Stripe customer", async () => {
    const { auth, customers } = createStripe();
    const acme = await createOrganization("acme");
    const headers = await joinAs(acme.id, "owner@acme.example", "owner");
    await auth.api.upgradeSubscription({ body: upgradeOf(acme.id), headers });

    await auth.api.updateOrganization({
      body: { data: { name: "Acme Inc" }, organizationId: acme.id },
      headers,
    });

    assert.equal(customers[0]?.name, "Acme Inc");
  });
});
