import { Suspense } from "react";
import { Skeleton } from "@repo/ui/components/skeleton";

import { PageHeader } from "#/components/header.tsx";
import { HydrateClient, orpc, prefetch } from "#/orpc/server.tsx";
import { resolveOrganizationPage } from "../_components/organization-page.ts";
import { BillingHistory, BillingPlan, BillingPlanSkeleton } from "./_components/billing-plan.tsx";

interface SectionProps extends Pick<PageProps<"/dashboard/[slug]/billing">, "params"> {
  section: React.ComponentType<{ slug: string }>;
}

const BillingSection = async ({ params, section: Section }: SectionProps) => {
  const { slug } = await resolveOrganizationPage(params, "/billing");
  prefetch(orpc.organization.get.queryOptions({ input: { slug } }));

  return (
    <HydrateClient>
      <Section slug={slug} />
    </HydrateClient>
  );
};

const Page = ({ params }: PageProps<"/dashboard/[slug]/billing">) => (
  <main className="flex flex-1 flex-col px-5">
    <PageHeader>Billing</PageHeader>
    <section className="divide-border divide-y">
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <div>
          <h2 className="text-primary text-base leading-7 font-light">Your Plan</h2>
          <p className="text-muted-foreground mt-1 text-sm leading-6">
            Manage your subscription and billing details.
          </p>
        </div>
        <div className="md:col-span-2">
          <Suspense fallback={<BillingPlanSkeleton />}>
            <BillingSection params={params} section={BillingPlan} />
          </Suspense>
        </div>
      </div>
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <div>
          <h2 className="text-primary text-base leading-7 font-light">Order History</h2>
          <p className="text-muted-foreground mt-1 text-sm leading-6">
            Download invoices and view your order history.
          </p>
        </div>
        <div className="space-y-3 md:col-span-2">
          <Suspense fallback={<Skeleton className="h-9 w-44" />}>
            <BillingSection params={params} section={BillingHistory} />
          </Suspense>
        </div>
      </div>
    </section>
  </main>
);

export default Page;
