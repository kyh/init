---
name: practices-drizzle
description: How this repo does Drizzle and the public docs each convention follows (the schema flow, connections and the Turso lane). Use before changing the database schema, the drizzle config, connection options or the push scripts, so the change follows the current upstream guide.
---

# Drizzle practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

## Schema flow

| Practice                                                                                                                                                                   | Where                                                       | Upstream                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| **Migrations option 2: codebase first, push.** The TypeScript schema is the source of truth and `drizzle-kit push` applies it. No migration files exist.                   | `packages/db/src/drizzle-schema*.ts`, `pnpm db:push`        | [Migrations](https://orm.drizzle.team/docs/migrations)                                        |
| App tables are declared with `snakeCase.table`, which maps camelCase keys to snake_case columns; the auth tables name each column, as better-auth's generator writes them. | `packages/db/src/drizzle-schema.ts`                         | [Schema: casing](https://orm.drizzle.team/docs/sql-schema-declaration#camel-and-snake-casing) |
| A production push prints its plan first (`push --explain`, a dry run) and applies only after a typed `yes`.                                                                | `packages/db` `push:remote`                                 | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push)                            |
| CI pushes to an empty database, then proves a second push would change nothing. Push has no history to diff, so idempotence is the check.                                  | `packages/db/src/check-push.ts`, `.github/workflows/ci.yml` | [drizzle-kit push](https://orm.drizzle.team/docs/drizzle-kit-push)                            |

## Connections (Postgres lane)

| Practice                                                                                                                                                                                                               | Where                               | Upstream                                                                                           |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| The runtime client is postgres.js with `prepare: false` (production sits behind a transaction-mode pooler) and a capped pool (`max`, `idle_timeout`).                                                                  | `packages/db/src/drizzle-client.ts` | [postgres.js](https://github.com/porsager/postgres)                                                |
| drizzle-kit connects with a 5s `lock_timeout`, passed as a libpq `options` parameter, so a push fails fast instead of queueing behind a lock. Drizzle's docs are silent on session parameters; this rests on Postgres. | `packages/db/drizzle.config.ts`     | [libpq: options](https://www.postgresql.org/docs/current/libpq-connect.html#LIBPQ-CONNECT-OPTIONS) |

## Turso lane

Postgres is this template's default. A project built from it may use Turso instead; both are supported, and the rest of the stack (push-only schema, `packages/db` layout, service-only database access) stays the same.

| Practice                                                                                                                | Where (in a Turso project)          | Upstream                                                                                                                                 |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| The client is `@libsql/client` through `drizzle-orm/libsql`, configured by `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`. | `packages/db/src/drizzle-client.ts` | [Connect: Turso](https://orm.drizzle.team/docs/connect-turso), [Get started: Turso](https://orm.drizzle.team/docs/get-started/turso-new) |
| `drizzle.config.ts` uses `dialect: "turso"`; the schema is pushed, as on Postgres.                                      | `packages/db/drizzle.config.ts`     | [Get started: Turso](https://orm.drizzle.team/docs/get-started/turso-new)                                                                |
