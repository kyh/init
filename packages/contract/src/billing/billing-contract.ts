import { openapi } from "@orpc/openapi";
import { z } from "zod";

import { limitedErrors } from "../base.ts";
import { scopedBase, scopeInput } from "../scope.ts";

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
  get: scopedBase
    .meta(
      openapi({
        description: "Returns the live subscription, or null on the free plan.",
        summary: "Get the subscription",
        tags: ["Billing"],
      }),
    )
    .input(scopeInput)
    .output(
      z.object({
        hasInvoices: z.boolean().describe("Whether Stripe has a portal page to open."),
        subscription: subscriptionSchema.nullable(),
        takesPayments: z.boolean().describe("Whether the site can sell the Pro plan yet."),
      }),
    ),
  portal: scopedBase
    .errors(limitedErrors)
    .meta(
      openapi({
        description:
          "Returns the Stripe page where a person changes or cancels the plan, its card and its invoices. Answers NOT_FOUND before the first subscription.",
        summary: "Manage the subscription",
        tags: ["Billing"],
      }),
    )
    .input(scopeInput)
    .output(stripePageOutput),
  upgrade: scopedBase
    .errors(limitedErrors)
    .meta(
      openapi({
        description:
          "Returns the Stripe page where a person pays for the Pro plan. Nothing is charged until they do.",
        summary: "Upgrade to Pro",
        tags: ["Billing"],
      }),
    )
    .input(scopeInput)
    .output(stripePageOutput),
};
