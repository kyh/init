import { Suspense } from "react";
import { Skeleton } from "@repo/ui/components/skeleton";

import { PageHeader, SectionHeader } from "#/components/header.tsx";
import { orpc, prefetch } from "#/orpc/server.tsx";
import { ScopePage } from "../_components/scope-page.tsx";
import type { useScope } from "../_components/use-scope.ts";
import { BillingHistory, BillingPlan, BillingPlanSkeleton } from "./_components/billing-plan.tsx";

const prefetchPlan = (scope: ReturnType<typeof useScope>) => {
  prefetch(orpc.organization.get.queryOptions({ input: scope })); // if: organizations
  prefetch(orpc.billing.get.queryOptions({ input: scope }));
};

const Page = (props: PageProps<"/dashboard/[slug]/billing">) => (
  <main className="flex flex-1 flex-col px-5">
    <PageHeader>Billing</PageHeader>
    <section className="divide-border divide-y">
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <SectionHeader
          title="Your Plan"
          description="Manage your subscription and billing details."
        />
        <div className="md:col-span-2">
          <Suspense fallback={<BillingPlanSkeleton />}>
            <ScopePage {...props} path="/billing" prefetchData={prefetchPlan}>
              <BillingPlan />
            </ScopePage>
          </Suspense>
        </div>
      </div>
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <SectionHeader
          title="Order History"
          description="Download invoices and view your order history."
        />
        <div className="space-y-3 md:col-span-2">
          <Suspense fallback={<Skeleton className="h-9 w-44" />}>
            <ScopePage {...props} path="/billing" prefetchData={prefetchPlan}>
              <BillingHistory />
            </ScopePage>
          </Suspense>
        </div>
      </div>
    </section>
  </main>
);

export default Page;
