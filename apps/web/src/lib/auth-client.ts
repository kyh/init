import { stripeClient } from "@better-auth/stripe/client";
import {
  adminClient,
  deviceAuthorizationClient,
  emailOTPClient,
  organizationClient,
} from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { ac, roles } from "@repo/permissions";

export const authClient = createAuthClient({
  plugins: [
    adminClient(),
    deviceAuthorizationClient(),
    emailOTPClient(),
    organizationClient({ ac, roles }),
    stripeClient({ subscription: true }),
  ],
});
