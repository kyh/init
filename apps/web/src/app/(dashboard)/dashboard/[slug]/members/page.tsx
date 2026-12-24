import { Suspense } from "react";

import { PageHeader, SectionHeader } from "#/components/header.tsx";
import { orpc, prefetch } from "#/orpc/server.tsx";
import { OrganizationPage } from "../_components/organization-page.tsx";
import { InvitationsTable } from "./_components/invitations-table.tsx";
import { InviteMembersDialog } from "./_components/invite-members-form.tsx";
import { MembersTable, MembersTableSkeleton } from "./_components/members-table.tsx";

const MembersSection = (props: { children: React.ReactNode }) => (
  <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
    <SectionHeader title="Members" description="Manage the members of your organization." />
    <div className="md:col-span-2">{props.children}</div>
  </div>
);

const InvitationsSection = (props: { children: React.ReactNode }) => (
  <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
    <SectionHeader
      title="Pending Invites"
      description="Manage the pending invitations to your organization."
    />
    <div className="space-y-3 md:col-span-2">{props.children}</div>
  </div>
);

const MembersSkeleton = () => (
  <MembersSection>
    <MembersTableSkeleton />
  </MembersSection>
);

const prefetchOrganization = (organizationId: string) => {
  prefetch(orpc.organization.get.queryOptions({ input: { organizationId } }));
};

const Page = ({ params }: PageProps<"/dashboard/[slug]/members">) => (
  <main className="flex flex-1 flex-col px-5">
    <PageHeader>Organization Members</PageHeader>
    <section className="divide-border divide-y">
      <Suspense fallback={<MembersSkeleton />}>
        <OrganizationPage params={params} path="/members" prefetchData={prefetchOrganization}>
          <MembersSection>
            <MembersTable />
          </MembersSection>
          <InvitationsSection>
            <div className="flex justify-end">
              <InviteMembersDialog />
            </div>
            <InvitationsTable />
          </InvitationsSection>
        </OrganizationPage>
      </Suspense>
    </section>
  </main>
);

export default Page;
