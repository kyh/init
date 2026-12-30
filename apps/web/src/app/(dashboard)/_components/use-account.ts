import { useQuery, useSuspenseQuery } from "@tanstack/react-query";

import type { QueryClient } from "@tanstack/react-query";
import { orpc } from "#/orpc/browser.ts";

/** The signed-in user, and what their session has active. */
export const useAccount = () => useSuspenseQuery(orpc.account.get.queryOptions());

export const invalidateAccount = async (queryClient: QueryClient) => {
  await queryClient.invalidateQueries({ queryKey: orpc.account.key() });
};

/** Shows a saved name at once, ahead of the refetch that confirms it. */
export const renameAccount = (queryClient: QueryClient, name: string) => {
  queryClient.setQueryData(
    orpc.account.get.queryKey(),
    (current) => current && { ...current, user: { ...current.user, name } },
  );
};

// if: organizations
/** Not a suspense query: the sidebar still has to navigate and sign out when the list fails to load. */
export const useOrganizations = () => useQuery(orpc.organization.list.queryOptions());

/** Use when the user gains or loses an organization, or one is renamed: the active one can change too. */
export const invalidateOrganizations = async (queryClient: QueryClient) => {
  await Promise.all([
    invalidateAccount(queryClient),
    queryClient.invalidateQueries({ queryKey: orpc.organization.list.key() }),
  ]);
};
// end: organizations
