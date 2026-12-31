import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { getAuth } from "@repo/service/auth/auth";

/** RSC-only: one lookup within a request. */
export const getSession = cache(
  async () => await getAuth().api.getSession({ headers: await headers() }),
);

// if: organizations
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
// end: organizations
