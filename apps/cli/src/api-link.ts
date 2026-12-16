import { RPCLink } from "@orpc/client/fetch";

import type { Held } from "./credentials.ts";

export const RPC_PATH = "/api/orpc";

/** The oRPC link to the site's `/api/orpc`, signed in by the bearer the device sign-in got. */
export const apiLink = (held: Held, network: { fetch: typeof fetch; userAgent: string }) =>
  new RPCLink({
    fetch: async (request, init) => await network.fetch(request, init),
    headers: { authorization: `Bearer ${held.bearer}`, "user-agent": network.userAgent },
    origin: held.site,
    url: RPC_PATH,
  });
