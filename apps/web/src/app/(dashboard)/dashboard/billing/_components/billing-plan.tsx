"use client";

import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQuery } from "@tanstack/react-query";

import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { formatDate } from "#/lib/format.ts";

const useSubscriptions = () =>
  useQuery({
    queryFn: async () => await authClient.subscription.list(),
    queryKey: ["subscriptions"],
  });

type StripeDestination = "checkout" | "portal";

const RETURN_URL = "/dashboard/billing";

const useStripeRedirect = () => {
  const redirect = useMutation({
    mutationFn: async (destination: StripeDestination) =>
      destination === "checkout"
        ? await authClient.subscription.upgrade({
            cancelUrl: RETURN_URL,
            plan: "pro",
            successUrl: RETURN_URL,
          })
        : await authClient.subscription.billingPortal({ returnUrl: RETURN_URL }),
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

export const BillingPlanSkeleton = () => (
  <div className="space-y-4">
    <Skeleton className="h-6 w-12" />
    <Skeleton className="h-9 w-32" />
  </div>
);

export const BillingPlan = () => {
  const { data: subscriptions, isError, isPending } = useSubscriptions();
  const { go, redirecting } = useStripeRedirect();

  const subscription = subscriptions?.find(
    (sub) => sub.status === "active" || sub.status === "trialing",
  );

  if (isPending) {
    return <BillingPlanSkeleton />;
  }

  if (isError && !subscriptions) {
    return <p className="text-muted-foreground text-sm">Couldn&apos;t load the subscription.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-base font-medium capitalize">{subscription?.plan ?? "Free"}</span>
        {subscription && (
          <Badge className="capitalize" variant="secondary">
            {subscription.status}
          </Badge>
        )}
        {subscription?.cancelAtPeriodEnd === true && (
          <Badge variant="destructive">Cancels soon</Badge>
        )}
        {subscription?.periodEnd && (
          <span className="text-muted-foreground text-sm">
            {subscription.cancelAtPeriodEnd === true ? "Access until" : "Renews"}{" "}
            {formatDate(subscription.periodEnd)}
          </span>
        )}
      </div>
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
    </div>
  );
};

export const BillingHistory = () => {
  const { go, redirecting } = useStripeRedirect();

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
