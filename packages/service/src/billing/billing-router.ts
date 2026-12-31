import { ORPCError } from "@orpc/server";
import { hasPermission } from "@repo/permissions";

import { asCaller } from "../auth/as-caller.ts";
import { getAuth } from "../auth/auth.ts";
import { limitCalls } from "../limit-calls.ts";
import { os, requireSession } from "../orpc.ts";
import { requireScope } from "../scope.ts";

const authed = os.billing.use(requireSession);

const billingPageOf = ({ page }: { page: string }) => `${page}/billing`;

// if: organizations
const requireManager = ({ role }: { role: string }) => {
  if (!hasPermission(role, { billing: ["manage"] })) {
    throw new ORPCError("FORBIDDEN", {
      message: "Only organization owners and admins can manage billing.",
    });
  }
};
// end: organizations

const stripePage = ({ url }: { url?: string | null }) => {
  if (url === undefined || url === null) {
    throw new Error("Stripe opened a page without an address");
  }

  return { url };
};

/** The billing procedures over the better-auth they are given. Everything but a test wants `billingRouter`. */
export const createBillingRouter = (auth: typeof getAuth) => ({
  get: authed.get.use(requireScope).handler(async ({ context }) => {
    const subscription = await context.db.query.subscription.findFirst({
      where: {
        referenceId: context.scope.id,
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
    .use(requireScope)
    .use(limitCalls("billing.portal"))
    .handler(async ({ context }) => {
      const { scope, session } = context;
      requireManager(context.membership); // if: organizations

      const opened = await asCaller(
        session,
        async () =>
          await auth().api.createBillingPortal({
            body: {
              customerType: "organization", // if: organizations
              referenceId: scope.id,
              returnUrl: billingPageOf(scope),
            },
            headers: new Headers(),
          }),
      );

      return stripePage(opened);
    }),
  upgrade: authed.upgrade
    .use(requireScope)
    .use(limitCalls("billing.upgrade"))
    .handler(async ({ context }) => {
      const { scope, session } = context;
      requireManager(context.membership); // if: organizations

      const opened = await asCaller(
        session,
        async () =>
          await auth().api.upgradeSubscription({
            body: {
              cancelUrl: billingPageOf(scope),
              customerType: "organization", // if: organizations
              plan: "pro",
              referenceId: scope.id,
              successUrl: billingPageOf(scope),
            },
            headers: new Headers(),
          }),
      );

      return stripePage(opened);
    }),
});

export const billingRouter = createBillingRouter(getAuth);
