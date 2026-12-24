import "server-only";

import { redirect } from "next/navigation";
import { noop } from "@tanstack/react-query";

import { getSession } from "#/lib/auth-server.ts";
import { fetchQuery, HydrateClient, orpc } from "#/orpc/server.tsx";
import { OrganizationProvider } from "./organization-provider.tsx";

interface OrganizationPageProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
  /** The page's path below the slug. */
  path?: string;
  /** Starts the queries the children read, by the organization's id. */
  prefetchData: (organizationId: string) => void;
}

/**
 * The part of an organization page that needs the request, so it goes under `<Suspense>`. Sends a
 * signed-out visitor to login with the page as `nextPath`, and gives the children the id of the
 * organization the slug names (`useOrganizationId`). If the server can't read the list, the browser
 * asks again, as for any failed prefetch.
 */
export const OrganizationPage = async ({
  children,
  params,
  path = "",
  prefetchData,
}: OrganizationPageProps) => {
  const { slug } = await params;
  const session = await getSession();

  if (!session) {
    return redirect(`/auth/login?nextPath=/dashboard/${slug}${path}`);
  }

  const list = await fetchQuery(orpc.organization.list.queryOptions()).catch(noop);
  const organizationId = list?.organizations.find((organization) => organization.slug === slug)?.id;

  if (organizationId !== undefined) {
    prefetchData(organizationId);
  }

  return (
    <HydrateClient>
      <OrganizationProvider path={path} renderedId={organizationId} slug={slug}>
        {children}
      </OrganizationProvider>
    </HydrateClient>
  );
};
