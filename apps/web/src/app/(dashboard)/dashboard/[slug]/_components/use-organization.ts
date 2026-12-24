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

/** Shows a saved name at once, ahead of the refetch that confirms it. */
export const renameOrganization = (queryClient: QueryClient, slug: string, name: string) => {
  queryClient.setQueryData(
    organizationKey(slug),
    (current) => current && { ...current, organization: { ...current.organization, name } },
  );
};

const todosKey = (slug: string) => orpc.todo.list.queryKey({ input: { slug } });

/**
 * Drops what the cache holds under a slug that now names another organization. True if there was
 * anything: then the earlier organization's pages are kept as well, and need a `router.refresh()`.
 */
export const discardSlug = (queryClient: QueryClient, slug: string) => {
  const queryKeys = [organizationKey(slug), todosKey(slug)];
  const isUsed = queryKeys.some((queryKey) => queryClient.getQueryState(queryKey) !== undefined);

  for (const queryKey of queryKeys) {
    queryClient.removeQueries({ queryKey });
  }

  return isUsed;
};

/**
 * Use when a slug stops naming the user's organization (renamed, deleted, left): its pages check with
 * the server when next opened. Without `refetchType: "none"` the page still on screen would refetch
 * into its error page before the navigation away.
 */
export const retireSlug = async (queryClient: QueryClient, slug: string) => {
  await Promise.all(
    [organizationKey(slug), todosKey(slug)].map(async (queryKey) => {
      await queryClient.invalidateQueries({ queryKey, refetchType: "none" });
    }),
  );
};

interface SlugChange {
  from: string;
  name: string;
  to: string;
}

/**
 * Carries an organization's cached data over to its new slug. Resolves true if another organization
 * had that slug before: its kept pages need a `router.refresh()`. A "not found" cached while nothing
 * had the new slug is dropped, as there may be no todos to replace it with.
 */
export const moveOrganization = async (
  queryClient: QueryClient,
  { from, name, to }: SlugChange,
) => {
  const current = queryClient.getQueryData(organizationKey(from));
  const previous = queryClient.getQueryData(organizationKey(to));

  const isReturning =
    previous !== undefined && previous.organization.id === current?.organization.id;

  const needsRefresh = !isReturning && discardSlug(queryClient, to);

  if (current) {
    queryClient.setQueryData(organizationKey(to), {
      ...current,
      organization: { ...current.organization, name, slug: to },
    });
  }

  queryClient.removeQueries({
    predicate: (query) => query.state.status === "error",
    queryKey: todosKey(to),
  });

  queryClient.setQueryData(todosKey(to), queryClient.getQueryData(todosKey(from)));

  await Promise.all([retireSlug(queryClient, from), retireSlug(queryClient, to)]);

  return needsRefresh;
};
