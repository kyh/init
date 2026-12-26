import { useSuspenseQuery } from "@tanstack/react-query";

import type { QueryClient } from "@tanstack/react-query";
import { orpc } from "#/orpc/browser.ts";

/** The signed-in user. */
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
