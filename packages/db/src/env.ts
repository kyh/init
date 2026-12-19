const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The app's database, or undefined when unset or blank. */
export const postgresUrl = () => text(process.env.POSTGRES_URL);

/** The direct, non-pooling URL drizzle-kit prefers, or the app's database without one. */
export const directPostgresUrl = () => text(process.env.POSTGRES_URL_NON_POOLING) ?? postgresUrl();

/** The disposable database the test suites run on, or undefined when unset or blank. */
export const testPostgresUrl = () => text(process.env.TEST_POSTGRES_URL);

/** Points the drizzle-kit config, loaded after this call, at `url` alone. */
export const pointDrizzleKitAt = (url: string) => {
  delete process.env.POSTGRES_URL_NON_POOLING;
  process.env.POSTGRES_URL = url;
};
