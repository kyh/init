import { isPermanentError } from "@repo/contract/client/query-retry";
import { useSuspenseQuery } from "@tanstack/react-query";

import type { QueryClient } from "@tanstack/react-query";
import { orpc } from "#/orpc/browser.ts";

/**
 * Suspense queries keep showing cached data when a refetch fails. A permanent answer (removed from the
 * organization, organization gone) is thrown instead, so a kept page doesn't outlive the access.
 */
export const useOrganization = (slug: string) => {
  const query = useSuspenseQuery(orpc.organization.get.queryOptions({ input: { slug } }));

  if (query.error && !query.isFetching && isPermanentError(query.error)) {
    throw query.error;
  }

  return query;
};

export const invalidateOrganization = async (queryClient: QueryClient, slug: string) => {
  await queryClient.invalidateQueries({ queryKey: orpc.organization.get.key({ input: { slug } }) });
};

/** Use when a slug disappears; invalidation would refetch the old slug into NOT_FOUND. */
export const removeOrganization = (queryClient: QueryClient, slug: string) => {
  queryClient.removeQueries({ queryKey: orpc.organization.get.key({ input: { slug } }) });
};
