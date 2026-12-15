import { fileURLToPath } from "node:url";
import { push } from "drizzle-kit/cli";
import postgres from "postgres";

import { pointDrizzleKitAt, testPostgresUrl } from "./env.ts";

const url = testPostgresUrl();

if (url === undefined) {
  console.log("TEST_POSTGRES_URL is unset: no test database to push.");
  process.exit(0);
}

const maintenanceUrl = new URL(url);
const database = decodeURIComponent(maintenanceUrl.pathname.slice(1));

maintenanceUrl.pathname = "/postgres";

const sql = postgres(maintenanceUrl.toString(), { max: 1 });
const existing = await sql`select 1 from pg_database where datname = ${database}`;

if (existing.length === 0) {
  await sql`create database ${sql(database)}`;
  console.log(`Created test database "${database}".`);
}

await sql.end();

pointDrizzleKitAt(url);

const report = await push({
  config: fileURLToPath(new URL("../drizzle.config.ts", import.meta.url)),
  force: true,
});

if (report.status === "ok" || report.status === "no_changes") {
  console.log(`Test schema pushed to "${database}" (${report.status}).`);
} else {
  console.error(JSON.stringify(report, null, 2));
}

// WARNING: drizzle-kit's push keeps its connection open, so only an exit ends the script.
process.exit(report.status === "ok" || report.status === "no_changes" ? 0 : 1);
