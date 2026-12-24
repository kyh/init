"use client";

import { hasPermission } from "@repo/permissions";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQuery } from "@tanstack/react-query";

import { useOrganization } from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";
import { authClient, authFailureOf } from "#/lib/auth-client.ts";
import { formatDate } from "#/lib/format.ts";

interface BillingPlanProps {
  slug: string;
}

const useBillingAccess = (slug: string) => {
  const { data } = useOrganization(slug);

  return {
    canManage: hasPermission(data.currentUserMember.role, { billing: ["manage"] }),
    organizationId: data.organization.id,
  };
};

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

export const BillingPlanSkeleton = () => (
  <div className="space-y-4">
    <Skeleton className="h-6 w-12" />
    <Skeleton className="h-9 w-32" />
  </div>
);

export const BillingPlan = ({ slug }: BillingPlanProps) => {
  const { canManage, organizationId } = useBillingAccess(slug);
  const { data: subscriptions, isError, isPending } = useSubscriptions(organizationId);
  const { go, redirecting } = useStripeRedirect(organizationId, slug);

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

export const BillingHistory = ({ slug }: BillingPlanProps) => {
  const { canManage, organizationId } = useBillingAccess(slug);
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
