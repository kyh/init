import { useQuery } from "@tanstack/react-query";

import { orpc } from "#/utils/api.ts";

export interface Scope {
  readonly slug: string;
}

/** Whose rows the app works on, or undefined until that is known. */
export const useScope = () => {
  const { data } = useQuery(orpc.organization.list.queryOptions());
  const slug = data?.organizations[0]?.slug;

  return slug === undefined ? undefined : ({ slug } satisfies Scope);
};
