import type { Config } from "drizzle-kit";

import { directPostgresUrl } from "./src/env.ts";

// WARNING: drizzle-kit stalls behind a transaction-mode pooler, so it needs the direct (non-pooling) URL.
const url = directPostgresUrl();

if (url === undefined) {
  throw new Error("Missing POSTGRES_URL");
}

// WARNING: without a lock timeout a push queues behind a long transaction and blocks every query on that table behind it.
const withLockTimeout = (connectionUrl: string) => {
  const parsed = new URL(connectionUrl);
  const options = parsed.searchParams.get("options");
  parsed.searchParams.set("options", [options, "-c lock_timeout=5s"].filter(Boolean).join(" "));

  return parsed.toString();
};

export default {
  dbCredentials: {
    url: withLockTimeout(url),
  },
  dialect: "postgresql",
  out: "./drizzle",
  schema: ["./src/drizzle-schema-auth.ts", "./src/drizzle-schema.ts"],
  schemaFilter: ["public"],
} satisfies Config;
