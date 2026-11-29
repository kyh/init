const testPostgresUrl = process.env.TEST_POSTGRES_URL;

/**
 * `skip` for a suite that needs a real database: it runs only when TEST_POSTGRES_URL names a
 * disposable Postgres with the schema pushed.
 */
export const dbSuiteSkip =
  testPostgresUrl === undefined || testPostgresUrl === "" ? "TEST_POSTGRES_URL is unset" : false;
