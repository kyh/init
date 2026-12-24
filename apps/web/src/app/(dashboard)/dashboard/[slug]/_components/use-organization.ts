import { useSuspenseQuery } from "@tanstack/react-query";

import type { RouterOutputs } from "@repo/contract";
import type { QueryClient } from "@tanstack/react-query";
import { useOrganizationId } from "#/app/(dashboard)/dashboard/[slug]/_components/organization-provider.tsx";
import { orpc } from "#/orpc/browser.ts";
import { throwPermanentError } from "#/orpc/throw-permanent-error.ts";

/** The organization whose page this is, with its members and invitations. */
export const useOrganization = () => {
  const organizationId = useOrganizationId();

  return throwPermanentError(
    useSuspenseQuery(orpc.organization.get.queryOptions({ input: { organizationId } })),
  );
};

export const invalidateOrganization = async (queryClient: QueryClient, organizationId: string) => {
  await queryClient.invalidateQueries({
    queryKey: orpc.organization.get.key({ input: { organizationId } }),
  });
};

type Organization = RouterOutputs["organization"]["get"]["organization"];

/**
 * Shows a saved name and slug at once, ahead of the refetch that confirms them. Changing the slug in
 * the list is what moves an open page to the new URL (`OrganizationProvider`).
 * Another organization still listed under that slug has lost it since, so it leaves the list until the
 * refetch brings its new one.
 */
export const renameOrganization = (
  queryClient: QueryClient,
  { id, name, slug }: Pick<Organization, "id" | "name" | "slug">,
) => {
  queryClient.setQueryData(
    orpc.organization.get.queryKey({ input: { organizationId: id } }),
    (current) => current && { ...current, organization: { ...current.organization, name, slug } },
  );
  queryClient.setQueryData(
    orpc.organization.list.queryKey(),
    (current) =>
      current && {
        organizations: current.organizations
          .filter((organization) => organization.id === id || organization.slug !== slug)
          .map((organization) =>
            organization.id === id ? { ...organization, name, slug } : organization,
          ),
      },
  );
};

/**
 * Use when the user loses an organization (deleted, left): its kept pages check with the server when
 * next opened. Without `refetchType: "none"` the page still on screen would refetch into its error
 * page before the navigation away.
 */
export const retireOrganization = async (queryClient: QueryClient, organizationId: string) => {
  const input = { organizationId };

  await Promise.all(
    [orpc.organization.get.key({ input }), orpc.todo.list.key({ input })].map(async (queryKey) => {
      await queryClient.invalidateQueries({ queryKey, refetchType: "none" });
    }),
  );
};
