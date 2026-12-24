import { Suspense } from "react";

import { PageHeader } from "#/components/header.tsx";
import { HydrateClient, orpc, prefetch } from "#/orpc/server.tsx";
import { resolveOrganizationPage } from "../_components/organization-page.ts";
import { InvitationsTable } from "./_components/invitations-table.tsx";
import { InviteMembersDialog } from "./_components/invite-members-form.tsx";
import { MembersTable, MembersTableSkeleton } from "./_components/members-table.tsx";

const MembersSection = (props: { children: React.ReactNode }) => (
  <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
    <div>
      <h2 className="text-primary text-base leading-7 font-light">Members</h2>
      <p className="text-muted-foreground mt-1 text-sm leading-6">
        Manage the members of your organization.
      </p>
    </div>
    <div className="md:col-span-2">{props.children}</div>
  </div>
);

const InvitationsSection = (props: { children: React.ReactNode }) => (
  <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
    <div>
      <h2 className="text-primary text-base leading-7 font-light">Pending Invites</h2>
      <p className="text-muted-foreground mt-1 text-sm leading-6">
        Manage the pending invitations to your organization.
      </p>
    </div>
    <div className="space-y-3 md:col-span-2">{props.children}</div>
  </div>
);

const MembersSkeleton = () => (
  <MembersSection>
    <MembersTableSkeleton />
  </MembersSection>
);

const Members = async ({ params }: Pick<PageProps<"/dashboard/[slug]/members">, "params">) => {
  const { slug } = await resolveOrganizationPage(params, "/members");
  prefetch(orpc.organization.get.queryOptions({ input: { slug } }));

  return (
    <HydrateClient>
      <MembersSection>
        <MembersTable slug={slug} />
      </MembersSection>
      <InvitationsSection>
        <div className="flex justify-end">
          <InviteMembersDialog slug={slug} />
        </div>
        <InvitationsTable slug={slug} />
      </InvitationsSection>
    </HydrateClient>
  );
};

const Page = ({ params }: PageProps<"/dashboard/[slug]/members">) => (
  <main className="flex flex-1 flex-col px-5">
    <PageHeader>Organization Members</PageHeader>
    <section className="divide-border divide-y">
      <Suspense fallback={<MembersSkeleton />}>
        <Members params={params} />
      </Suspense>
    </section>
  </main>
);

export default Page;
