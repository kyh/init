---
name: practices-drizzle
description: This repo's Drizzle conventions, each with the upstream page it follows: the schema flow, JSONB columns, connections, the Turso lane. Use before changing the database schema, adding, querying or changing a json or jsonb column, or touching the drizzle config, connection options or push scripts.
---

# Drizzle practices

Each entry is a convention, where it lives, and the upstream page it follows. Read the page before you build on an entry: the page wins. `AGENTS.md` → Rules that matter says how to add or change one.

## Schema flow

- **Codebase first, push** (Drizzle's migrations option 2). The TypeScript schema is the source of truth and `drizzle-kit push` applies it; no migration files exist. `packages/db/src/drizzle-schema*.ts` · [Migrations](https://orm.drizzle.team/docs/migrations)
- App tables are declared with `snakeCase.table`, which maps camelCase keys to snake_case columns; the auth tables name each column, as better-auth's generator writes them. `packages/db/src/drizzle-schema.ts` · [Schema: casing](https://orm.drizzle.team/docs/sql-schema-declaration#camel-and-snake-casing)
- A production push prints its plan first and applies only after a typed `yes`. `packages/db` `push:remote` · [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push)
- CI pushes to an empty database, then proves a second push would change nothing: push has no history to diff, so idempotence is the check. `packages/db/src/check-push.ts` · [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push)

## JSONB columns

An unchecked or untyped `jsonb` column is a bug: one zod schema gives it its type, its database check and its API input. No table has one yet. **Read [references/jsonb.md](references/jsonb.md) before adding, querying or changing one**: it has the rules, the one-time setup, and the steps for a column that has rows, which a push alone gets wrong.

## Connections (Postgres lane)

- The runtime client is postgres.js with `prepare: false`, because production sits behind a transaction-mode pooler, and a capped pool. `packages/db/src/drizzle-client.ts` · [postgres.js](https://github.com/porsager/postgres)
- drizzle-kit connects with a 5s `lock_timeout`, passed as a libpq `options` parameter, so a push fails fast instead of queueing behind a lock. Drizzle's docs are silent on session parameters; this rests on Postgres. `packages/db/drizzle.config.ts` · [libpq: options](https://www.postgresql.org/docs/current/libpq-connect.html#LIBPQ-CONNECT-OPTIONS)

## Turso lane

Postgres is the default, and a project may use Turso instead. The rest of the stack stays the same: push-only schema, `packages/db` layout, service-only database access.

- The client is `@libsql/client` through `drizzle-orm/libsql`, configured by `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`; `drizzle.config.ts` uses `dialect: "turso"`. [Connect: Turso](https://orm.drizzle.team/docs/connect-turso), [Get started: Turso](https://orm.drizzle.team/docs/get-started/turso-new)
- SQLite has no JSON Schema check, so a JSON column keeps the zod type and parses on write, with `json_valid` as its only check. [json_valid](https://www.sqlite.org/json1.html#jvalid)
