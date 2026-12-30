import { redirect } from "next/navigation";

import { getSession } from "#/lib/auth-server.ts";
import { HydrateClient } from "#/orpc/server.tsx";
import type { Scope } from "./use-scope.ts";

interface ScopePageProps {
  children: React.ReactNode;
  /** The page's path below the dashboard. */
  path?: string;
  /** Starts the queries the children read. */
  prefetchData: (scope: Scope) => void;
}

/** The part of a dashboard page that needs the request, so it goes under `<Suspense>`. */
export const ScopePage = async ({ children, path = "", prefetchData }: ScopePageProps) => {
  const session = await getSession();

  if (!session) {
    return redirect(`/auth/login?nextPath=/dashboard${path}`);
  }

  prefetchData({});

  return <HydrateClient>{children}</HydrateClient>;
};
