import { redirect } from "next/navigation";
import { getOrganizationById, getSession, listOrganizations } from "#/lib/auth-server.ts";

export const GET = async () => {
  const session = await getSession();

  if (!session) {
    return redirect("/auth/login");
  }

  if (
    session.session.activeOrganizationId !== undefined &&
    session.session.activeOrganizationId !== null
  ) {
    const organization = await getOrganizationById(session.session.activeOrganizationId);

    if (organization) {
      return redirect(`/dashboard/${organization.slug}`);
    }
  }

  const organizations = await listOrganizations();
  const firstSlug = organizations[0]?.slug;

  if (firstSlug !== undefined) {
    return redirect(`/dashboard/${firstSlug}`);
  }

  return redirect("/dashboard/account");
};
