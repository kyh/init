import { after, beforeEach } from "node:test";
import { db } from "@repo/db/drizzle-client";
import { postgresUrl, testPostgresUrl as readTestPostgresUrl } from "@repo/db/env";
import * as schema from "@repo/db/drizzle-schema";
import * as schemaAuth from "@repo/db/drizzle-schema-auth";
import { drizzle } from "drizzle-orm/postgres-js";
import { reset } from "drizzle-seed";

import { runsInCi } from "./env.ts";

const testPostgresUrl = readTestPostgresUrl();
const isUnset = testPostgresUrl === undefined;

if (isUnset && runsInCi()) {
  throw new Error("CI must run the database suites: set TEST_POSTGRES_URL.");
}

// WARNING: fixtures and better-auth write through the app's connection, so under test it must be the test database.
if (!isUnset && postgresUrl() !== testPostgresUrl) {
  throw new Error("POSTGRES_URL must equal TEST_POSTGRES_URL under test: run `pnpm test`.");
}

/**
 * `skip` for a suite that needs a real database: it runs only when TEST_POSTGRES_URL names a
 * disposable Postgres with the schema pushed. CI must set it, so there an unset one throws.
 */
export const dbSuiteSkip = isUnset ? "TEST_POSTGRES_URL is unset" : false;

/**
 * Call once in a suite gated by `dbSuiteSkip`: every test starts from empty tables, and the suite
 * closes its connections. The reset runs on a connection opened from TEST_POSTGRES_URL itself, so
 * it can truncate no other database.
 */
export const resetDatabaseBeforeEach = () => {
  if (isUnset) {
    throw new Error("TEST_POSTGRES_URL is unset: gate the suite with dbSuiteSkip.");
  }

  const testDb = drizzle({ connection: { max: 1, url: testPostgresUrl } });

  beforeEach(async () => {
    await reset(testDb, { ...schemaAuth, ...schema });
  });

  after(async () => {
    await Promise.all([testDb.$client.end(), db.$client.end()]);
  });
};
