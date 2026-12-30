import type { Scope } from "./use-scope.ts";
import { OrganizationPage } from "./organization-page.tsx";

interface ScopePageProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
  /** The page's path below the dashboard. */
  path?: string;
  /** Starts the queries the children read. */
  prefetchData: (scope: Scope) => void;
}

/** The part of a dashboard page that needs the request, so it goes under `<Suspense>`. */
export const ScopePage = ({ prefetchData, ...props }: ScopePageProps) => (
  <OrganizationPage
    {...props}
    prefetchData={(organizationId) => {
      prefetchData({ organizationId });
    }}
  />
);
