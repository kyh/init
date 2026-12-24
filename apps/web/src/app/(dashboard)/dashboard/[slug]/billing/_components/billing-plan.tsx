"use client";

import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQuery } from "@tanstack/react-query";

import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { formatDate } from "#/lib/format.ts";

interface BillingPlanProps {
  organizationId: string;
  slug: string;
  canManage: boolean;
}

const useSubscriptions = (organizationId: string) =>
  useQuery({
    queryFn: async () =>
      await authClient.subscription.list({
        query: { customerType: "organization", referenceId: organizationId },
      }),
    queryKey: ["subscriptions", organizationId],
  });

type StripeDestination = "checkout" | "portal";

const useStripeRedirect = (organizationId: string, slug: string) => {
  const returnUrl = `/dashboard/${slug}/billing`;

  const redirect = useMutation({
    mutationFn: async (destination: StripeDestination) =>
      destination === "checkout"
        ? await authClient.subscription.upgrade({
            cancelUrl: returnUrl,
            customerType: "organization",
            plan: "pro",
            referenceId: organizationId,
            successUrl: returnUrl,
          })
        : await authClient.subscription.billingPortal({
            customerType: "organization",
            referenceId: organizationId,
            returnUrl,
          }),
    networkMode: "always",
    onError: (error) => {
      toast.error(authFailureOf(error).message);
    },
  });

  return {
    go: redirect.mutate,
    redirecting: redirect.isPending || redirect.isSuccess ? redirect.variables : undefined,
  };
};

export const BillingPlan = ({ organizationId, slug, canManage }: BillingPlanProps) => {
  const { data: subscriptions, isError, isPending } = useSubscriptions(organizationId);
  const { go, redirecting } = useStripeRedirect(organizationId, slug);

  const subscription = subscriptions?.find(
    (sub) => sub.status === "active" || sub.status === "trialing",
  );

  if (isPending) {
    return <p className="text-muted-foreground text-sm">Loading subscription…</p>;
  }

  if (isError && !subscriptions) {
    return <p className="text-muted-foreground text-sm">Couldn&apos;t load the subscription.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <span className="text-base font-medium capitalize">{subscription?.plan ?? "Free"}</span>
        {subscription && (
          <Badge className="capitalize" variant="secondary">
            {subscription.status}
          </Badge>
        )}
        {subscription?.cancelAtPeriodEnd === true && (
          <Badge variant="destructive">Cancels soon</Badge>
        )}
      </div>
      {subscription?.periodEnd && (
        <p className="text-muted-foreground text-sm">
          {subscription.cancelAtPeriodEnd === true ? "Access until" : "Renews"}{" "}
          {formatDate(subscription.periodEnd)}
        </p>
      )}
      {canManage ? (
        <div className="flex gap-2">
          {subscription ? (
            <Button
              onClick={() => {
                go("portal");
              }}
              loading={redirecting === "portal"}
            >
              Manage subscription
            </Button>
          ) : (
            <Button
              onClick={() => {
                go("checkout");
              }}
              loading={redirecting === "checkout"}
            >
              Upgrade to Pro
            </Button>
          )}
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          Only organization owners and admins can manage billing.
        </p>
      )}
    </div>
  );
};

export const BillingHistory = ({ organizationId, slug, canManage }: BillingPlanProps) => {
  const { go, redirecting } = useStripeRedirect(organizationId, slug);

  if (!canManage) {
    return null;
  }

  return (
    <div>
      <Button
        variant="outline"
        onClick={() => {
          go("portal");
        }}
        loading={redirecting === "portal"}
      >
        View invoices in Stripe
      </Button>
    </div>
  );
};
