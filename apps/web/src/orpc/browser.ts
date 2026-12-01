import { createORPCClient, onError } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

import type { ContractClient } from "@repo/contract";

const getBrowserOrigin = () => {
  if (typeof window === "undefined") {
    throw new TypeError(
      "The browser RPC link does not run on the server: prefetch this query in the page (#/orpc/server.tsx).",
    );
  }

  return window.location.origin;
};

const link = new RPCLink({
  headers: () => ({ "x-orpc-source": "nextjs-react" }),
  interceptors: [
    // oxlint-disable-next-line promise/prefer-await-to-callbacks -- oRPC's interceptor hook takes the error as its argument
    onError((error) => {
      if (process.env.NODE_ENV === "development") {
        console.error(error);
      }
    }),
  ],
  origin: getBrowserOrigin,
  url: "/api/orpc",
});

const client: ContractClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
