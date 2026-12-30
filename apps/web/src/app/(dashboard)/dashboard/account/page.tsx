import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "#/lib/auth-server.ts";
import { HydrateClient, orpc, prefetch } from "#/orpc/server.tsx";

import { PageHeader, SectionHeader } from "#/components/header.tsx";
import { AppearanceForm } from "./_components/appearance-form.tsx";
import { ConnectedApps, ConnectedAppsSkeleton } from "./_components/connected-apps.tsx";
import { ProfileForm, ProfileFormSkeleton } from "./_components/profile-form.tsx";

const Profile = async () => {
  const session = await getSession();

  if (!session) {
    return redirect("/auth/login?nextPath=/dashboard/account");
  }

  prefetch(orpc.account.get.queryOptions());

  return (
    <HydrateClient>
      <ProfileForm />
    </HydrateClient>
  );
};

// if: mcp
const Apps = async () => {
  if (!(await getSession())) {
    return null;
  }

  prefetch(orpc.connection.list.queryOptions());

  return (
    <HydrateClient>
      <ConnectedApps />
    </HydrateClient>
  );
};
// end: mcp

const Page = () => (
  <main className="flex flex-1 flex-col px-5">
    <PageHeader>Profile</PageHeader>
    <section className="divide-border divide-y">
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <SectionHeader
          title="Personal Information"
          description="Use a permanent address where you can receive mail."
        />
        <div className="md:col-span-2">
          <Suspense fallback={<ProfileFormSkeleton />}>
            <Profile />
          </Suspense>
        </div>
      </div>
      {
        // if: mcp
      }
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <SectionHeader
          title="Connected Apps"
          description="Apps you allowed to act for you over MCP."
        />
        <div className="md:col-span-2">
          <Suspense fallback={<ConnectedAppsSkeleton />}>
            <Apps />
          </Suspense>
        </div>
      </div>
      {
        // end: mcp
      }
      <div className="grid max-w-7xl grid-cols-1 gap-x-8 gap-y-10 py-8 md:grid-cols-3">
        <SectionHeader title="Appearance" description="Select the theme for the dashboard." />
        <div className="md:col-span-2">
          <AppearanceForm />
        </div>
      </div>
    </section>
  </main>
);

export default Page;
