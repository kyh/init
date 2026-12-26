import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { getAuth } from "@repo/service/auth/auth";

/** RSC-only: cache the session lookup within a request. */
export const getSession = cache(
  async () => await getAuth().api.getSession({ headers: await headers() }),
);
