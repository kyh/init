import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, test } from "node:test";
import { db } from "@repo/db/drizzle-client";
import { APIError } from "better-auth/api";
import { makeSignature } from "better-auth/crypto";
import { Stripe } from "stripe";

import { dbSuiteSkip, resetDatabaseBeforeEach } from "../test-support/db-suite.test-utils.ts";
import { createSignedInContext } from "../test-support/session.test-utils.ts";
import { createAuth, getAuth } from "./auth.ts";

const PRICE = "price_pro";
const CHECKOUT_PATH = "/v1/checkout/sessions";
const PORTAL_PATH = "/v1/billing_portal/sessions";

interface Checkout {
  client_reference_id: string | null;
  id: string;
  status: "complete" | "expired" | "open";
  subscription: { status: string } | null;
}

interface Customer {
  id: string;
  metadata: Record<string, string>;
  name: string | null;
}

const listOf = (data: unknown[]) => Response.json({ data, has_more: false, object: "list" });

const metadataOf = (form: URLSearchParams) =>
  Object.fromEntries(
    [...form].flatMap(([key, value]) => {
      const name = /^metadata\[(?<name>\w+)\]$/u.exec(key)?.groups?.name;

      return name === undefined ? [] : [[name, value]];
    }),
  );

const createStripe = () => {
  const checkouts: Checkout[] = [];
  const customers: Customer[] = [];

  const answer = async (request: Request) => {
    const { pathname } = new URL(request.url);
    const form = new URLSearchParams(await request.text());

    if (request.method === "GET") {
      const customer = customers.find(({ id }) => pathname === `/v1/customers/${id}`);

      if (customer) {
        return Response.json(customer);
      }

      if (pathname === CHECKOUT_PATH) {
        return listOf(checkouts);
      }

      return pathname === `/v1/prices/${PRICE}`
        ? Response.json({ id: PRICE, recurring: { usage_type: "licensed" } })
        : listOf([]);
    }

    const url = `https://stripe.example${pathname}/${form.get("customer")}`;

    if (pathname === PORTAL_PATH) {
      return Response.json({ url });
    }

    if (pathname === CHECKOUT_PATH) {
      const checkout: Checkout = {
        client_reference_id: form.get("client_reference_id"),
        id: `cs_${randomUUID()}`,
        status: "open",
        subscription: null,
      };

      checkouts.push(checkout);

      return Response.json({ ...checkout, url });
    }

    const expiring = checkouts.find(({ id }) => pathname === `${CHECKOUT_PATH}/${id}/expire`);

    if (expiring) {
      expiring.status = "expired";

      return Response.json(expiring);
    }

    const known = customers.find(({ id }) => pathname === `/v1/customers/${id}`);
    const customer = known ?? { id: `cus_${randomUUID()}`, metadata: metadataOf(form), name: null };
    customer.name = form.get("name");

    if (!known) {
      customers.push(customer);
    }

    return Response.json(customer);
  };

  const stripeClient = new Stripe("sk_test_placeholder", {
    httpClient: Stripe.createFetchHttpClient(
      async (input, init) => await answer(new Request(input, init)),
    ),
    maxNetworkRetries: 0,
  });

  return { auth: createAuth({ proPriceId: PRICE, stripeClient }), checkouts, customers };
};

const headersOf = async ({ token }: { token: string }) => {
  const { authCookies, secret } = await getAuth().$context;
  const signed = `${token}.${await makeSignature(token, secret)}`;

  return new Headers({ cookie: `${authCookies.sessionToken.name}=${encodeURIComponent(signed)}` });
};

const signUp = async (email: string) => {
  const { session } = await createSignedInContext(email);

  return { headers: await headersOf(session.session), id: session.user.id };
};

const UPGRADE = { cancelUrl: "/billing", plan: "pro", successUrl: "/billing" };

const assertRefused = async (call: Promise<unknown>) => {
  await assert.rejects(
    call,
    (error) => error instanceof APIError && error.body?.code === "REFERENCE_ID_NOT_ALLOWED",
  );
};

describe("billing", { skip: dbSuiteSkip }, () => {
  resetDatabaseBeforeEach();

  test("the first upgrade makes the person the Stripe customer", async () => {
    const { auth, customers } = createStripe();
    const ada = await signUp("ada@example.com");
    await signUp("grace@example.com");

    await auth.api.upgradeSubscription({ body: UPGRADE, headers: ada.headers });

    const [customer, ...others] = customers;
    assert.ok(customer);
    assert.deepEqual(others, []);
    assert.equal(customer.metadata.userId, ada.id);

    const people = await db.query.user.findMany({ orderBy: { email: "asc" } });
    const [subscription] = await db.query.subscription.findMany();
    assert.deepEqual(
      people.map(({ stripeCustomerId }) => stripeCustomerId),
      [customer.id, null],
    );
    assert.equal(subscription?.stripeCustomerId, customer.id);
    assert.equal(subscription?.referenceId, ada.id);
  });

  test("the portal opens the caller's own customer", async () => {
    const { auth, customers } = createStripe();
    const ada = await signUp("ada@example.com");
    const grace = await signUp("grace@example.com");
    await auth.api.upgradeSubscription({ body: UPGRADE, headers: ada.headers });
    await auth.api.upgradeSubscription({ body: UPGRADE, headers: grace.headers });

    const portal = await auth.api.createBillingPortal({
      body: { returnUrl: "/billing" },
      headers: grace.headers,
    });

    const hers = customers.find(({ metadata }) => metadata.userId === grace.id);
    assert.ok(hers);
    assert.equal(portal.url, `https://stripe.example${PORTAL_PATH}/${hers.id}`);
  });

  test("a second upgrade expires the first checkout, so only one can be paid", async () => {
    const { auth, checkouts } = createStripe();
    const { headers } = await signUp("ada@example.com");

    await auth.api.upgradeSubscription({ body: UPGRADE, headers });
    await auth.api.upgradeSubscription({ body: UPGRADE, headers });

    assert.deepEqual(
      checkouts.map(({ status }) => status),
      ["expired", "open"],
    );
  });

  test("nobody can read, change or open the portal of another person's plan", async () => {
    const { auth, checkouts, customers } = createStripe();
    const ada = await signUp("ada@example.com");
    const { headers } = await signUp("grace@example.com");
    await auth.api.upgradeSubscription({ body: UPGRADE, headers: ada.headers });
    const referenceId = ada.id;

    await assertRefused(auth.api.listActiveSubscriptions({ headers, query: { referenceId } }));
    await assertRefused(
      auth.api.upgradeSubscription({ body: { ...UPGRADE, referenceId }, headers }),
    );
    await assertRefused(
      auth.api.createBillingPortal({ body: { referenceId, returnUrl: "/billing" }, headers }),
    );
    await assertRefused(
      auth.api.cancelSubscription({ body: { referenceId, returnUrl: "/billing" }, headers }),
    );

    assert.equal(customers.length, 1);
    assert.deepEqual(
      checkouts.map(({ status }) => status),
      ["open"],
    );
  });
});
