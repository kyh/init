import { useParams } from "next/navigation";
import { hasPermission } from "@repo/permissions";

import { useAccount, useOrganizations } from "#/app/(dashboard)/_components/use-account.ts";
import { useOrganizationId } from "#/app/(dashboard)/dashboard/[slug]/_components/organization-provider.tsx";
import { useOrganization } from "#/app/(dashboard)/dashboard/[slug]/_components/use-organization.ts";

/** Whose rows this page works on: goes into the input of every scoped procedure. */
export const useScope = () => ({ organizationId: useOrganizationId() });

export type Scope = ReturnType<typeof useScope>;

/** Whether the signed-in user may do this here. The server checks again. */
export const useCan = (permissions: Parameters<typeof hasPermission>[1]) => {
  const { data } = useOrganization();

  return hasPermission(data.currentUserMember.role, permissions);
};

/** Where the dashboard's pages live, or undefined until that is known. */
export const useDashboardUrl = () => {
  const params = useParams<{ slug: string | undefined }>();

  const {
    data: { activeOrganizationId },
  } = useAccount();

  const organizations = useOrganizations().data?.organizations ?? [];

  const fallback =
    organizations.find((organization) => organization.id === activeOrganizationId) ??
    organizations[0];

  const slug = params.slug ?? fallback?.slug;

  return slug === undefined ? undefined : `/dashboard/${slug}`;
};
