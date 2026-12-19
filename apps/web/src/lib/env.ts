const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** True under `next dev`; Next inlines `NODE_ENV`, so this also holds in the browser bundle. */
export const isDevelopment = process.env.NODE_ENV === "development";

/** True in a production build or server. */
export const isProduction = process.env.NODE_ENV === "production";

/** The Vercel Blob token for avatar uploads, or undefined when unset or blank. */
export const blobToken = () => text(process.env.BLOB_READ_WRITE_TOKEN);

/** The site's own origin: SITE_URL, else the Vercel production host, else local dev. */
export const siteUrl = () => {
  const host = text(process.env.VERCEL_PROJECT_PRODUCTION_URL);

  return (
    text(process.env.SITE_URL) ?? (host === undefined ? "http://localhost:3000" : `https://${host}`)
  );
};
