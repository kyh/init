import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import {
  adminClient,
  deviceAuthorizationClient,
  emailOTPClient,
  organizationClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { ac, roles } from "@repo/permissions";

export { authFailureOf } from "@repo/permissions/auth-failure";

/**
 * Every call returns its data or throws, so a TanStack mutation's `onError` sees every failure.
 * Read a failure with `authFailureOf`, whose message is the server's. `oauthProviderClient` hands an
 * MCP client's request, in the login page's query, on to the sign-in that answers it.
 */
export const authClient = createAuthClient({
  fetchOptions: { throw: true },
  plugins: [
    adminClient(),
    deviceAuthorizationClient(),
    emailOTPClient(),
    organizationClient({ ac, roles }),
    oauthProviderClient(),
  ],
});
