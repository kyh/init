import { useSuspenseQuery } from "@tanstack/react-query";

import type { QueryClient } from "@tanstack/react-query";
import { orpc } from "#/orpc/browser.ts";

/** The signed-in user and the organization active in their session. */
export const useAccount = () => useSuspenseQuery(orpc.account.get.queryOptions());

export const invalidateAccount = async (queryClient: QueryClient) => {
  await queryClient.invalidateQueries({ queryKey: orpc.account.key() });
};

/** Every organization the user belongs to, for the sidebar. */
export const useOrganizations = () => useSuspenseQuery(orpc.organization.list.queryOptions());

/** Use when the user gains or loses an organization, or one is renamed: the active one can change too. */
export const invalidateOrganizations = async (queryClient: QueryClient) => {
  await Promise.all([
    invalidateAccount(queryClient),
    queryClient.invalidateQueries({ queryKey: orpc.organization.list.key() }),
  ]);
};
