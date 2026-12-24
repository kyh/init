import { useSuspenseQuery } from "@tanstack/react-query";

import type { QueryClient } from "@tanstack/react-query";
import { orpc } from "#/orpc/browser.ts";
import { throwPermanentError } from "#/orpc/throw-permanent-error.ts";

export const useOrganization = (slug: string) =>
  throwPermanentError(useSuspenseQuery(orpc.organization.get.queryOptions({ input: { slug } })));

export const invalidateOrganization = async (queryClient: QueryClient, slug: string) => {
  await queryClient.invalidateQueries({ queryKey: orpc.organization.get.key({ input: { slug } }) });
};

const organizationKey = (slug: string) => orpc.organization.get.queryKey({ input: { slug } });

const todosKey = (slug: string) => orpc.todo.list.queryKey({ input: { slug } });

interface SlugChange {
  from: string;
  name: string;
  to: string;
}

/**
 * Carries an organization's cached data over to its new slug. The old slug keeps its entries: dropping
 * them would refetch the page still on screen into NOT_FOUND, and that error would wait there for
 * whoever takes the slug next.
 */
export const moveOrganization = async (
  queryClient: QueryClient,
  { from, name, to }: SlugChange,
) => {
  const cached = queryClient.getQueryData(organizationKey(from));

  if (cached) {
    queryClient.setQueryData(organizationKey(to), {
      ...cached,
      organization: { ...cached.organization, name, slug: to },
    });
  }

  queryClient.setQueryData(todosKey(to), queryClient.getQueryData(todosKey(from)));

  await Promise.all([
    invalidateOrganization(queryClient, to),
    queryClient.invalidateQueries({ queryKey: todosKey(to) }),
  ]);
};

/**
 * Drops what the cache holds under a slug that a new organization just took. True if there was
 * anything: then an earlier organization's pages are kept as well, and need a `router.refresh()`.
 */
export const discardSlug = (queryClient: QueryClient, slug: string) => {
  const keys = [
    orpc.organization.get.key({ input: { slug } }),
    orpc.todo.list.key({ input: { slug } }),
  ];

  const used = keys.some((queryKey) => queryClient.getQueriesData({ queryKey }).length > 0);

  for (const queryKey of keys) {
    queryClient.removeQueries({ queryKey });
  }

  return used;
};
