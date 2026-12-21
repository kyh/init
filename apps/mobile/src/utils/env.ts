const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** True in a dev build; Metro inlines `NODE_ENV`. */
export const isDevelopment = process.env.NODE_ENV === "development";

/** The API origin a standalone build calls, or undefined when unset or blank. Expo inlines it. */
export const apiUrl = text(process.env.EXPO_PUBLIC_API_URL);
