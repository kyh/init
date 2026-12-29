import { ORPCError } from "@orpc/server";
import { hasPermission } from "@repo/permissions";

import { asCaller } from "../auth/as-caller.ts";
import { getAuth } from "../auth/auth.ts";
import { limitCalls } from "../limit-calls.ts";
import { os, requireOrganization, requireSession } from "../orpc.ts";

const authed = os.billing.use(requireSession);

const billingPageOf = ({ slug }: { slug: string }) => `/dashboard/${slug}/billing`;

const requireManager = ({ role }: { role: string }) => {
  if (!hasPermission(role, { billing: ["manage"] })) {
    throw new ORPCError("FORBIDDEN", {
      message: "Only organization owners and admins can manage billing.",
    });
  }
};

const stripePage = ({ url }: { url?: string | null }) => {
  if (url === undefined || url === null) {
    throw new Error("Stripe opened a page without an address");
  }

  return { url };
};

/** The billing procedures over the better-auth they are given. Everything but a test wants `billingRouter`. */
export const createBillingRouter = (auth: typeof getAuth) => ({
  get: authed.get.use(requireOrganization).handler(async ({ context }) => {
    const subscription = await context.db.query.subscription.findFirst({
      where: {
        referenceId: context.organization.id,
        status: { in: ["active", "trialing"] },
      },
    });

    return {
      subscription: subscription
        ? {
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd ?? false,
            periodEnd: subscription.periodEnd,
            plan: subscription.plan,
            status: subscription.status ?? "active",
          }
        : null,
    };
  }),
  portal: authed.portal
    .use(requireOrganization)
    .use(limitCalls("billing.portal"))
    .handler(async ({ context: { membership, organization, session } }) => {
      requireManager(membership);

      const opened = await asCaller(
        session,
        async () =>
          await auth().api.createBillingPortal({
            body: {
              customerType: "organization",
              referenceId: organization.id,
              returnUrl: billingPageOf(organization),
            },
            headers: new Headers(),
          }),
      );

      return stripePage(opened);
    }),
  upgrade: authed.upgrade
    .use(requireOrganization)
    .use(limitCalls("billing.upgrade"))
    .handler(async ({ context: { membership, organization, session } }) => {
      requireManager(membership);

      const opened = await asCaller(
        session,
        async () =>
          await auth().api.upgradeSubscription({
            body: {
              cancelUrl: billingPageOf(organization),
              customerType: "organization",
              plan: "pro",
              referenceId: organization.id,
              successUrl: billingPageOf(organization),
            },
            headers: new Headers(),
          }),
      );

      return stripePage(opened);
    }),
});

export const billingRouter = createBillingRouter(getAuth);
