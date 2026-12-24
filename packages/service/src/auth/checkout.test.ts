import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { APIError } from "better-auth/api";
import { Stripe } from "stripe";

import { closeOtherCheckouts } from "./checkout.ts";

const ORGANIZATION = "org-1";

interface Checkout {
  client_reference_id: string;
  id: string;
  status: "complete" | "expired" | "open";
  subscription: { id: string; status: string } | null;
}

const checkoutOf = (id: string, changes: Partial<Checkout> = {}) =>
  ({
    client_reference_id: ORGANIZATION,
    id,
    status: "open",
    subscription: null,
    ...changes,
  }) satisfies Checkout;

const paidWith = (status: string) =>
  ({ status: "complete", subscription: { id: "sub_1", status } }) satisfies Partial<Checkout>;

const EXPIRE_PATH = /^\/v1\/checkout\/sessions\/(?<id>[^/]+)\/expire$/u;

const stripeWith = (checkouts: Checkout[], onExpire: () => void = () => {}) =>
  new Stripe("sk_test_placeholder", {
    httpClient: Stripe.createFetchHttpClient(async (input, init) => {
      const request = new Request(input, init);
      const { pathname } = new URL(request.url);

      if (pathname === "/v1/checkout/sessions") {
        return await Promise.resolve(
          Response.json({ data: checkouts, has_more: false, object: "list", url: pathname }),
        );
      }

      onExpire();
      const expiring = checkouts.find(({ id }) => id === EXPIRE_PATH.exec(pathname)?.groups?.id);

      if (expiring?.status !== "open") {
        return Response.json({ error: { type: "invalid_request_error" } }, { status: 400 });
      }

      expiring.status = "expired";

      return Response.json(expiring);
    }),
    maxNetworkRetries: 0,
  });

const statusesOf = (checkouts: Checkout[]) =>
  Object.fromEntries(checkouts.map(({ id, status }) => [id, status]));

describe("closeOtherCheckouts", () => {
  test("a second checkout expires the organization's first, so only one can be paid", async () => {
    const checkouts = [
      checkoutOf("cs_2"),
      checkoutOf("cs_1"),
      checkoutOf("cs_theirs", { client_reference_id: "org-2" }),
    ];

    await closeOtherCheckouts(stripeWith(checkouts), {
      client_reference_id: ORGANIZATION,
      id: "cs_2",
    });

    assert.deepEqual(statusesOf(checkouts), { cs_1: "expired", cs_2: "open", cs_theirs: "open" });
  });

  test("without a checkout to keep, expires every one the organization has open", async () => {
    const checkouts = [
      checkoutOf("cs_2"),
      checkoutOf("cs_1"),
      checkoutOf("cs_theirs", { client_reference_id: "org-2" }),
    ];

    await closeOtherCheckouts(stripeWith(checkouts), { client_reference_id: ORGANIZATION });

    assert.deepEqual(statusesOf(checkouts), {
      cs_1: "expired",
      cs_2: "expired",
      cs_theirs: "open",
    });
  });

  test("refuses a checkout once the first is paid, before Stripe's webhook has told the app", async () => {
    const stripe = stripeWith([checkoutOf("cs_2"), checkoutOf("cs_1", paidWith("active"))]);

    await assert.rejects(
      closeOtherCheckouts(stripe, { client_reference_id: ORGANIZATION, id: "cs_2" }),
      (error) => error instanceof APIError && error.body?.code === "ALREADY_SUBSCRIBED_PLAN",
    );
  });

  test("fails when the first is paid while it is being expired", async () => {
    const first: Checkout = checkoutOf("cs_1");

    const stripe = stripeWith([checkoutOf("cs_2"), first], () => {
      Object.assign(first, paidWith("active"));
    });

    await assert.rejects(
      closeOtherCheckouts(stripe, { client_reference_id: ORGANIZATION, id: "cs_2" }),
    );
  });

  test("lets an organization subscribe again after its subscription ended", async () => {
    const stripe = stripeWith([checkoutOf("cs_2"), checkoutOf("cs_1", paidWith("canceled"))]);

    await assert.doesNotReject(
      closeOtherCheckouts(stripe, { client_reference_id: ORGANIZATION, id: "cs_2" }),
    );
  });
});
