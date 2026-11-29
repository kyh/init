import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

import { relations } from "./drizzle-relations.ts";

const client = postgres(
  process.env.POSTGRES_URL ?? "postgresql://postgres:postgres@127.0.0.1:1/postgres",
  {
    // WARNING: a serverless instance that keeps idle connections holds pooler slots it will never use again.
    idle_timeout: 10,
    max: 10,
    // WARNING: production POSTGRES_URL is a transaction-mode pooler, which breaks server-side prepared statements.
    prepare: false,
  },
);

export const db = drizzle({ client, relations });

export type Db = typeof db;

/** The handle a `db.transaction` callback receives. */
export type DbTransaction = Parameters<Parameters<Db["transaction"]>[0]>[0];

/** What a query helper takes so it runs inside a transaction or outside one. */
export type DbExecutor = Db | DbTransaction;
