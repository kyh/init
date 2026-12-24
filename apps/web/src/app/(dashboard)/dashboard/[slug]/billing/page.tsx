import { Suspense } from "react";
import { Skeleton } from "@repo/ui/components/skeleton";

import { PageHeader, SectionHeader } from "#/components/header.tsx";
import { orpc, prefetch } from "#/orpc/server.tsx";
import { OrganizationPage } from "../_components/organization-page.tsx";
import { BillingHistory, BillingPlan, BillingPlanSkeleton } from "./_components/billing-plan.tsx";

const prefetchOrganization = (organizationId: string) => {
  prefetch(orpc.organization.get.queryOptions({ input: { organizationId } }));
};

const Page = ({ params }: PageProps<"/dashboard/[slug]/billing">) => (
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
            <OrganizationPage params={params} path="/billing" prefetchData={prefetchOrganization}>
              <BillingPlan />
            </OrganizationPage>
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
            <OrganizationPage params={params} path="/billing" prefetchData={prefetchOrganization}>
              <BillingHistory />
            </OrganizationPage>
          </Suspense>
        </div>
      </div>
    </section>
  </main>
);

export default Page;
