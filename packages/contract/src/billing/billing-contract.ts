import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { limitedErrors, organizationBase } from "../base.ts";
import { organizationInput } from "../organization/organization-schema.ts";

const subscriptionSchema = z.object({
  cancelAtPeriodEnd: z.boolean(),
  periodEnd: z.date().nullable(),
  plan: z.string(),
  status: z.string(),
});

const stripePageOutput = z.object({
  url: z.url().describe("A page on Stripe for a person to open. It works for a short time."),
});

export const billingContract = {
  get: organizationBase
    .meta(
      openapi({
        description:
          "Returns the organization's live subscription, or null on the free plan. Any member may read it.",
        summary: "Get the subscription",
        tags: ["Billing"],
      }),
    )
    .input(organizationInput)
    .output(z.object({ subscription: subscriptionSchema.nullable() })),
  portal: organizationBase
    .errors(limitedErrors)
    .meta(
      openapi({
        description:
          "Returns the Stripe page where a person changes or cancels the organization's plan, its card and its invoices. Owners and admins only. Answers NOT_FOUND if the organization has never subscribed.",
        summary: "Manage the subscription",
        tags: ["Billing"],
      }),
    )
    .input(organizationInput)
    .output(stripePageOutput),
  upgrade: organizationBase
    .errors(limitedErrors)
    .meta(
      openapi({
        description:
          "Returns the Stripe page where a person pays for the Pro plan. Nothing is charged until they do. Owners and admins only.",
        summary: "Upgrade to Pro",
        tags: ["Billing"],
      }),
    )
    .input(organizationInput)
    .output(stripePageOutput),
};
