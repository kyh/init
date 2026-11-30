import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { getAuth } from "@repo/service/auth/auth";

/** RSC-only: cache session and organization lookups within a request. */
export const getSession = cache(
  async () => await getAuth().api.getSession({ headers: await headers() }),
);

export const getOrganizationBySlug = cache(
  async (slug: string) =>
    await getAuth().api.getFullOrganization({
      headers: await headers(),
      query: { organizationSlug: slug },
    }),
);

export const getOrganizationById = cache(
  async (id: string) =>
    await getAuth().api.getFullOrganization({
      headers: await headers(),
      query: { organizationId: id },
    }),
);

export const listOrganizations = cache(
  async () => await getAuth().api.listOrganizations({ headers: await headers() }),
);
