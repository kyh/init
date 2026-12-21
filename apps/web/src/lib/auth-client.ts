import { stripeClient } from "@better-auth/stripe/client";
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
 * Read a failure with `authFailureOf`, whose message is the server's.
 */
export const authClient = createAuthClient({
  fetchOptions: { throw: true },
  plugins: [
    adminClient(),
    deviceAuthorizationClient(),
    emailOTPClient(),
    organizationClient({ ac, roles }),
    stripeClient({ subscription: true }),
  ],
});
