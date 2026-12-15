import Constants from "expo-constants";

import { apiUrl } from "./env";

/** Use Metro’s host in development; standalone builds require EXPO_PUBLIC_API_URL. */
export const getBaseUrl = () => {
  if (apiUrl !== undefined) {
    return apiUrl;
  }

  const debuggerHost = Constants.expoConfig?.hostUri;
  const localhost = debuggerHost?.split(":")[0];

  if (localhost === undefined || localhost === "") {
    throw new Error("No dev server host found. Set EXPO_PUBLIC_API_URL for production builds.");
  }

  return `http://${localhost}:3000`;
};
