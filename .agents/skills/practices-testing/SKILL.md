---
name: practices-testing
description: This repo's testing conventions, each with the upstream page it follows: the runner, database suites, test helpers. Use before writing or changing tests, database suites or test helpers.
---

# Testing practices

Each entry is a convention, where it lives, and the upstream page it follows. Read the page before you build on an entry: the page wins. `AGENTS.md` → Rules that matter says how to add or change one.

- Tests run on plain `node --test` with `node:assert/strict`: no tsx, loader, vitest, jest or runner config. [Node.js test runner](https://nodejs.org/api/test.html)
- Tests cover substantial logic only, never components or the DOM: rendering is left to Base UI and the browser. Node runs no JSX, so a test imports only `.ts` modules, and logic worth testing moves out of the component into a `.ts` beside it. `apps/web/src/orpc/browser.ts` · [Node.js: TypeScript](https://nodejs.org/api/typescript.html)
- A test sits beside its subject as `*.test.ts`; shared helpers are `src/test-support/<name>.test-utils.ts` and static test data `<name>.fixture.ts`. [Node.js test runner](https://nodejs.org/api/test.html)
- A protocol client or state machine is tested against a small model over generated inputs (`fast-check`), not a few hand-picked cases. <!-- if: cli -->`apps/cli/src/device-sign-in.test.ts`, <!-- end: cli --><!-- if: organizations -->`packages/permissions/src/permissions.test.ts`, <!-- end: organizations -->`packages/ui/src/components/otp-input-machine.test.ts` · [fast-check: model-based testing](https://fast-check.dev/docs/advanced/model-based-testing/)

## Database suites

Drizzle publishes no testing guide, so what its pages don't cover rests on the Node and Postgres pages linked here. The helpers are in `packages/service/src/test-support/`.

- A test that touches the database runs against a real Postgres whose schema was pushed, the path production takes: no in-memory database, no driver fake. It inserts its rows through Drizzle and asserts on what a procedure returns, throws and stores, never on SQL text. [Migrations](https://orm.drizzle.team/docs/migrations)
- Every database test starts from empty tables: `resetDatabaseBeforeEach` runs `drizzle-seed`'s `reset`. It opens its own connection from `TEST_POSTGRES_URL`, so it can truncate no other database, and throws if the app's own connection (`POSTGRES_URL`, set by the `test:node` script) differs. `db-suite.test-utils.ts` · [drizzle-seed](https://orm.drizzle.team/docs/seed-overview)
- The service suite runs one file at a time, because its files share the one test database and a reset empties all of it. `packages/service` `test:node` · [`--test-concurrency`](https://nodejs.org/api/cli.html#--test-concurrency)
- A database suite is gated by `{ skip: dbSuiteSkip }`: without `TEST_POSTGRES_URL` it is reported skipped, and in CI it throws instead. A test that needs no database sits in an ungated suite. `db-suite.test-utils.ts` · [Node.js test runner](https://nodejs.org/api/test.html)
- The test database is a second one, `test`, on the branch's local Postgres. `pnpm db:start` writes its URL into `.env.database`; `pnpm db:push`, in CI too, creates it when missing and pushes the schema to it. `packages/db/src/push-test.ts` · [Creating a database](https://www.postgresql.org/docs/current/manage-ag-createdb.html)
