import { randomUUID } from "node:crypto";
import { Stripe } from "stripe";

import { createAuth } from "../auth/auth.ts";

// if: organizations
export const PRICE = "price_pro";
// else: const PRICE = "price_pro";
// end: organizations

export const CHECKOUT_PATH = "/v1/checkout/sessions";
export const PORTAL_PATH = "/v1/billing_portal/sessions";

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

/** better-auth over a Stripe that lives in this process, and what that Stripe holds. */
export const createStripe = (subscriptions: { status: string }[] = []) => {
  const during = new Map<string, () => Promise<void>>();
  const checkouts: Checkout[] = [];
  const customers: Customer[] = [];

  const answer = async (request: Request) => {
    const { pathname } = new URL(request.url);
    const form = new URLSearchParams(await request.text());
    const meanwhile = during.get(`${request.method} ${pathname}`);
    during.delete(`${request.method} ${pathname}`);
    await meanwhile?.();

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
        : listOf(pathname === "/v1/subscriptions" ? subscriptions : []);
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

  return { auth: createAuth({ proPriceId: PRICE, stripeClient }), checkouts, customers, during };
};
