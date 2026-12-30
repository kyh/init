"use client";

import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQuery } from "@tanstack/react-query";

import { useCan, useScope } from "#/app/(dashboard)/dashboard/[slug]/_components/use-scope.ts";
import { formatDate } from "#/lib/format.ts";
import { orpc } from "#/orpc/browser.ts";

const useCanManage = () => useCan({ billing: ["manage"] }); // if: organizations

const openStripe = ({ url }: { url: string }) => {
  window.location.assign(url);
};

const onError = (error: { message: string }) => {
  toast.error(error.message);
};

const usePortal = () =>
  useMutation(
    orpc.billing.portal.mutationOptions({ networkMode: "always", onError, onSuccess: openStripe }),
  );

const useUpgrade = () =>
  useMutation(
    orpc.billing.upgrade.mutationOptions({ networkMode: "always", onError, onSuccess: openStripe }),
  );

export const BillingPlanSkeleton = () => (
  <div className="space-y-4">
    <Skeleton className="h-6 w-12" />
    <Skeleton className="h-9 w-32" />
  </div>
);

const PlanActions = ({ hasPlan }: { hasPlan: boolean }) => {
  const scope = useScope();
  const portal = usePortal();
  const upgrade = useUpgrade();

  return (
    <div className="flex gap-2">
      {hasPlan ? (
        <Button
          onClick={() => {
            portal.mutate(scope);
          }}
          loading={portal.isPending || portal.isSuccess}
        >
          Manage subscription
        </Button>
      ) : (
        <Button
          onClick={() => {
            upgrade.mutate(scope);
          }}
          loading={upgrade.isPending || upgrade.isSuccess}
        >
          Upgrade to Pro
        </Button>
      )}
    </div>
  );
};

export const BillingPlan = () => {
  const canManage = useCanManage(); // if: organizations
  const scope = useScope();
  const { data, isError, isPending } = useQuery(orpc.billing.get.queryOptions({ input: scope }));

  if (isPending) {
    return <BillingPlanSkeleton />;
  }

  if (isError && !data) {
    return <p className="text-muted-foreground text-sm">Couldn&apos;t load the subscription.</p>;
  }

  const { subscription } = data;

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
            {subscription.cancelAtPeriodEnd ? "Access until" : "Renews"}{" "}
            {formatDate(subscription.periodEnd)}
          </span>
        )}
      </div>
      {
        // if: organizations
      }
      {canManage ? (
        <PlanActions hasPlan={subscription !== null} />
      ) : (
        <p className="text-muted-foreground text-sm">
          Only organization owners and admins can manage billing.
        </p>
      )}
      {
        // else: <PlanActions hasPlan={subscription !== null} />
      }
      {
        // end: organizations
      }
    </div>
  );
};

export const BillingHistory = () => {
  const canManage = useCanManage(); // if: organizations
  const scope = useScope();
  const portal = usePortal();

  // if: organizations
  if (!canManage) {
    return null;
  }
  // end: organizations

  return (
    <div>
      <Button
        variant="outline"
        onClick={() => {
          portal.mutate(scope);
        }}
        loading={portal.isPending || portal.isSuccess}
      >
        View invoices in Stripe
      </Button>
    </div>
  );
};
