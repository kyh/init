import * as SecureStore from "expo-secure-store";
import { expoClient } from "@better-auth/expo/client";
import { emailOTPClient, organizationClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

import { ac, roles } from "@repo/permissions";

import { getBaseUrl } from "./base-url";

export const authClient = createAuthClient({
  baseURL: getBaseUrl(),
  fetchOptions: { throw: true },
  plugins: [
    expoClient({
      scheme: "expo",
      storage: SecureStore,
      storagePrefix: "expo",
    }),
    emailOTPClient(),
    organizationClient({ ac, roles }),
  ],
});
