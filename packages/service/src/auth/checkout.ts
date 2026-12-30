import { db } from "@repo/db/drizzle-client";
import { APIError, createAuthMiddleware } from "better-auth/api";
import type { Stripe } from "stripe";
import { z } from "zod";

const CHECKOUT_LIFETIME_SECONDS = 24 * 60 * 60;

const ENDED = new Set(["canceled", "incomplete_expired"]);

const paidSchema = z.object({ subscription: z.object({ status: z.string() }) });

const isSubscribed = (checkout: Stripe.Checkout.Session) => {
  const paid = paidSchema.safeParse(checkout);

  return paid.success && !ENDED.has(paid.data.subscription.status);
};

const checkoutSchema = z.object({ client_reference_id: z.string(), id: z.string() });

/**
 * Leaves `checkout` the only one its customer can pay, or none when it has no `id`: expires the
 * others still open, and throws when one is paid already. They are found by reference, not by
 * customer: two people who start its first checkout at once can each create a customer for it.
 * Stripe expires each checkout a day after it opened.
 */
export const closeOtherCheckouts = async (
  stripe: Stripe,
  checkout: { client_reference_id: string; id?: string },
) => {
  const others: Stripe.Checkout.Session[] = [];

  const recent = stripe.checkout.sessions.list({
    created: { gte: Math.floor(Date.now() / 1000) - CHECKOUT_LIFETIME_SECONDS },
    expand: ["data.subscription"],
    limit: 100,
  });

  for await (const other of recent) {
    if (other.client_reference_id === checkout.client_reference_id && other.id !== checkout.id) {
      others.push(other);
    }
  }

  if (others.some(isSubscribed)) {
    throw APIError.from("BAD_REQUEST", {
      code: "ALREADY_SUBSCRIBED_PLAN",
      message: "There is a subscription already. Reload the page to see the plan.",
    });
  }

  const open = others.filter((other) => other.status === "open");

  await Promise.all(open.map(async (other) => await stripe.checkout.sessions.expire(other.id)));
};

/**
 * `hooks.after` for better-auth: the Stripe plugin opens a new checkout on every upgrade until one
 * is paid. Its page is handed out only once no other can be paid, so two tabs or two people cannot
 * both subscribe one customer. Nor is it handed out once the customer is gone: one deleted while
 * its checkout was opening had nothing to expire yet.
 */
export const keepOneCheckout = (stripe: Stripe) =>
  createAuthMiddleware(async (ctx) => {
    if (ctx.path !== "/subscription/upgrade") {
      return;
    }

    const opened = checkoutSchema.safeParse(ctx.context.returned);

    if (!opened.success) {
      return;
    }

    // if: organizations
    const { client_reference_id: organizationId, id } = opened.data;
    const organization = await db.query.organization.findFirst({ where: { id: organizationId } });

    if (!organization) {
      await stripe.checkout.sessions.expire(id);

      throw APIError.from("BAD_REQUEST", {
        code: "ORGANIZATION_NOT_FOUND",
        message: "This organization has been deleted.",
      });
    }
    // end: organizations

    await closeOtherCheckouts(stripe, opened.data);
  });
