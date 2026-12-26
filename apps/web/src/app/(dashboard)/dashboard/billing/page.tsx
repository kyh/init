import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "#/lib/auth-server.ts";

import { PageHeader, SectionHeader } from "#/components/header.tsx";
import { BillingHistory, BillingPlan, BillingPlanSkeleton } from "./_components/billing-plan.tsx";

const Plan = async () => {
  const session = await getSession();

  if (!session) {
    return redirect("/auth/login?nextPath=/dashboard/billing");
  }

  return <BillingPlan />;
};

const Page = () => (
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
            <Plan />
          </Suspense>
        </div>
      </div>
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <SectionHeader
          title="Order History"
          description="Download invoices and view your order history."
        />
        <div className="space-y-3 md:col-span-2">
          <BillingHistory />
        </div>
      </div>
    </section>
  </main>
);

export default Page;
