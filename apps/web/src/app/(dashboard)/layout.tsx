import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "#/lib/auth-server.ts";
import { HydrateClient, orpc, prefetch } from "#/orpc/server.tsx";

import { Sidebar, SidebarSkeleton } from "./_components/sidebar.tsx";

export const metadata: Metadata = {
  robots: {
    index: false,
  },
};

const SessionSidebar = async () => {
  const session = await getSession();

  if (!session) {
    return redirect("/auth/login");
  }

  prefetch(orpc.account.get.queryOptions());
  prefetch(orpc.organization.list.queryOptions()); // if: organizations

  return (
    <HydrateClient>
      <Sidebar />
    </HydrateClient>
  );
};

const Layout = (props: LayoutProps<"/">) => (
  <div className="flex min-h-dvh">
    <Suspense fallback={<SidebarSkeleton />}>
      <SessionSidebar />
    </Suspense>
    {props.children}
  </div>
);

export default Layout;
