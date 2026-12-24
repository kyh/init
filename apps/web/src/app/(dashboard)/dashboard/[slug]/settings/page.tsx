import { Suspense } from "react";
import { Skeleton } from "@repo/ui/components/skeleton";

import { PageHeader } from "#/components/header.tsx";
import { HydrateClient, orpc, prefetch } from "#/orpc/server.tsx";
import { resolveOrganizationPage } from "../_components/organization-page.ts";
import { DeleteOrganizationForm } from "./_components/delete-organization-form.tsx";
import {
  UpdateOrganizationForm,
  UpdateOrganizationFormSkeleton,
} from "./_components/update-organization-form.tsx";

const DeleteOrganizationSkeleton = () => (
  <div className="flex flex-col gap-4">
    <div className="flex flex-col gap-1">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="max-w-fit text-sm">
        <span className="invisible">
          You are about to delete the organization Your Team. This action cannot be undone.
        </span>
      </Skeleton>
    </div>
    <Skeleton className="h-9 w-full" />
  </div>
);

interface SectionProps extends Pick<PageProps<"/dashboard/[slug]/settings">, "params"> {
  form: React.ComponentType<{ slug: string }>;
}

const OrganizationForm = async ({ params, form: Form }: SectionProps) => {
  const { slug } = await resolveOrganizationPage(params, "/settings");
  prefetch(orpc.organization.get.queryOptions({ input: { slug } }));

  return (
    <HydrateClient>
      <Form slug={slug} />
    </HydrateClient>
  );
};

const Page = ({ params }: PageProps<"/dashboard/[slug]/settings">) => (
  <main className="flex flex-1 flex-col px-5">
    <PageHeader>Organization Settings</PageHeader>
    <section className="divide-border divide-y">
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <div>
          <h2 className="text-primary text-base leading-7 font-light">Organization Information</h2>
          <p className="text-muted-foreground mt-1 text-sm leading-6">
            Update your organization&apos;s information
          </p>
        </div>
        <div className="md:col-span-2">
          <Suspense fallback={<UpdateOrganizationFormSkeleton />}>
            <OrganizationForm params={params} form={UpdateOrganizationForm} />
          </Suspense>
        </div>
      </div>
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <div>
          <h2 className="text-primary text-base leading-7 font-light">Danger Zone</h2>
          <p className="text-muted-foreground mt-1 text-sm leading-6">
            This section contains actions that are irreversible
          </p>
        </div>
        <div className="md:col-span-2">
          <Suspense fallback={<DeleteOrganizationSkeleton />}>
            <OrganizationForm params={params} form={DeleteOrganizationForm} />
          </Suspense>
        </div>
      </div>
    </section>
  </main>
);

export default Page;
