"use client";

import { hasPermission } from "@repo/permissions";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Skeleton } from "@repo/ui/components/skeleton";
import { toast } from "@repo/ui/components/sonner";
import { useMutation, useQuery } from "@tanstack/react-query";

import { useOrganization } from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";
import { formatDate } from "#/lib/format.ts";
import { orpc } from "#/orpc/browser.ts";

const useBillingAccess = () => {
  const { data } = useOrganization();

  return {
    canManage: hasPermission(data.currentUserMember.role, { billing: ["manage"] }),
    organization: data.organization,
  };
};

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

export const BillingPlan = () => {
  const { canManage, organization } = useBillingAccess();
  const input = { organizationId: organization.id };
  const { data, isError, isPending } = useQuery(orpc.billing.get.queryOptions({ input }));
  const portal = usePortal();
  const upgrade = useUpgrade();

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
      {canManage ? (
        <div className="flex gap-2">
          {subscription ? (
            <Button
              onClick={() => {
                portal.mutate(input);
              }}
              loading={portal.isPending || portal.isSuccess}
            >
              Manage subscription
            </Button>
          ) : (
            <Button
              onClick={() => {
                upgrade.mutate(input);
              }}
              loading={upgrade.isPending || upgrade.isSuccess}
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

export const BillingHistory = () => {
  const { canManage, organization } = useBillingAccess();
  const portal = usePortal();

  if (!canManage) {
    return null;
  }

  return (
    <div>
      <Button
        variant="outline"
        onClick={() => {
          portal.mutate({ organizationId: organization.id });
        }}
        loading={portal.isPending || portal.isSuccess}
      >
        View invoices in Stripe
      </Button>
    </div>
  );
};
