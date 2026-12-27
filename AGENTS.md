# AGENTS.md

**init** is an agent-first, multi-platform TypeScript starter: one typed stack (oRPC · better-auth · Drizzle · Postgres) shipping to web (Next.js), mobile (Expo), extension (WXT), and desktop (Electron). This is the one instruction file for every coding agent; a workspace with rules of its own has a nested `AGENTS.md`. Don't add a `CLAUDE.md` or `CLAUDE.local.md`: Claude Code then reads that file instead of this one.

## How we work

The same text in every kyh repo: change it in `kyh/init` first, then copy it out. A stricter rule
elsewhere in this repo wins.

- **Test what you changed, once, as you go.** Run the full `pnpm verify` once, before you push, not
  before each commit. Re-run a passing check only when a later change could affect it. Don't
  benchmark or compare old and new unless asked.
- **Go deeper where a mistake is costly**: a schema change or migration, auth, payments, a release,
  or a bug that is hard to reproduce. Check those as much as they need.
- **Do what was asked.** List other problems you notice at the end, and leave them alone.
- **When a request is unclear, pick a sensible default, say which, and keep going.** Ask first only
  when a wrong guess would be hard to undo.
- **Visual work gets a fresh reviewer.** Before you call it done, have a subagent that hasn't seen
  the work critique screenshots of it. Fix what it finds, in two rounds at most.

## Starting a new project from init

Asked to use init as the boilerplate for a new project? Follow `.agents/skills/bootstrap/SKILL.md`, starting with a copy of this repo in a new folder.

Working on init itself, change `main` only: each push there starts an agent that merges it into the `single-tenant` branch (`.agents/skills/single-tenant-sync/SKILL.md`). `pnpm teardown ../<name>`, run here, lists what a trial of `pnpm bootstrap` made (its GitHub repository, databases and folder) and deletes it once given the name, typed or as `--confirm <name>`. **Pass `--confirm` only when the user has seen that list and said to delete it.**

The rest of this file is for working in a project that is already set up.

## Quickstart (headless)

```sh
pnpm install && pnpm bootstrap --yes  # writes .env, starts Postgres, pushes the schema, seeds a user
pnpm dev:web                          # http://localhost:3000 (/api/health answers {"status":"ok"})
```

`pnpm bootstrap --yes` is idempotent: re-run it any time. Run by a person at a terminal without `--yes`, or by anyone with flags such as `--name`, it makes a new project instead; `pnpm bootstrap --help` lists the flags.

- **Each checkout and git branch has its own local database**, on its own port. A new branch starts with an empty one: re-run `pnpm bootstrap --yes` there. Never pin a port in `packages/db/supabase/config.toml`, or a second branch's stack fails to bind.
- **`pnpm db:start` writes `.env.database`**, which wins over `.env`; delete it to use a `POSTGRES_URL` of your own. `pnpm db:stop` leaves it in place, so the database suites then fail to connect rather than skip.
- **The test suites use a second database** (`TEST_POSTGRES_URL`) and empty it before each test. The dev database keeps its rows.
- **Postgres refuses to run as root**, as cloud sessions do. Their environment names an unprivileged user in `SUPABASE_NATIVE_POSTGRES_USER`; anywhere else that runs as root, do the same.

### Signing in

The seeded user is `dev@init.local`, with three sample todos. Sign-in is an emailed code, never a password, and one form both signs in and signs up. `pnpm sign-in-code [email]` prints a fresh code for any address, so nothing needs an inbox; a new code replaces the last. Without a browser, exchange one for a session cookie:

```sh
curl -s -i -X POST localhost:3000/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' \
  -d "{\"email\":\"dev@init.local\",\"otp\":\"$(pnpm sign-in-code)\"}" | grep -i set-cookie
```

From your own Node `fetch`, send an `Origin` header matching the app: without one, better-auth answers 403 and logs nothing.

## Cloud sessions

The same text in every kyh repo: change it in `kyh/init` first, then copy it out.

Start cloud sessions, on this repo alone or in a project thread, on the "kyh" cloud environment; any
other sets nothing up. Its setup script installs dependencies, writes `.env` from each `.env.example`
with fresh secrets, adds the user Postgres runs as (sessions are root) and links the Vercel Blob
stores without a real key. It starts no process: carry on from the quickstart. Whatever else a cloud
session needs goes there, not in a `SessionStart` hook, which project threads never run.

An app with a Vercel Blob store names it in its `.env.example`: `BLOB_STORE_ID` and, commented out,
`VERCEL_PROJECT_ID`, `VERCEL_ORG_ID` and `VERCEL_GIT_REPO_SLUG` (this repo's name). They are ids, not
secrets. The setup script links every app that has all four, so a new store needs those lines and no
change to the environment. Cloud sessions then read and write the live store. The script skips ids
that name another repo, so a new repo made from `kyh/init` never writes to init's store: replace all
four values, or delete the lines. Never add them where this guide's own rules forbid it.

## Verify a change end-to-end

Don't stop at typecheck and tests: exercise the actual flow and observe the result. What each check proves, and which a PR needs, is in the `practices-development` skill.

- **While you edit**: `pnpm lint --type-check` checks lint and types together, fast. It misses the generated route types, so run `pnpm typecheck` once on a fresh clone first.
- **Before every push**: `pnpm verify`, the static CI gate.
- **After touching a page or layout**: `pnpm build` too. `verify` doesn't catch request data read outside `<Suspense>`.
- **Against a running server**: `pnpm smoke`, the runtime CI gate, over HTTP. For a deployment, set `SMOKE_URL`, and `POSTGRES_URL` to its database.
- **For anything a user can see**: `pnpm e2e <flow>` against `pnpm dev:web`. `--list` is the feature map. It writes `.evidence/<flow>/`: cite it in the PR. No flow covers the change: add one to `scripts/e2e/flows.ts`.

Run `smoke` and `e2e` one after the other, since both sign in as the seeded user. A 429 on sign-in is the auth rate limit (`rateLimit` in `auth.ts`): wait out the window. Where playwright-core's own Chromium is missing, set `E2E_CHROMIUM` to a Chromium binary.

## Platforms

- **Web** (Next.js): `pnpm dev:web`.
- **Command** (CLI): `pnpm cli`, against `pnpm dev:web`; `pnpm cli --help` lists every procedure.
- **Desktop** (Electron): `pnpm dev:desktop`. `pnpm e2e desktop-shell` builds the shell and drives it against `pnpm dev:web`; under root it runs as `nobody`, sandbox on.
- **Extension** (WXT): `pnpm dev:extension`. `pnpm e2e extension-popup` builds it and drives it, unpacked in Chromium, against `pnpm dev:web`.
- **Mobile** (Expo): `pnpm dev:mobile`. `pnpm e2e mobile-todos` drives the Android release app on any device adb reaches; `pnpm e2e:android` boots an emulator, in a cloud session too (`apps/mobile/AGENTS.md` → Verifying). iOS needs a Mac and has no harness: say in the PR that it went unchecked.

## Surface parity

The same text in every kyh repo with more than one way in, up to the list of surfaces: change it in
`kyh/init` first, then copy it out.

- **A capability ships on every surface in the same change.** A surface is a way in to the product:
  an app, a command, a tool, an API, a published package. Adding, renaming or removing something, go
  through the list below and say in the PR what changed on each.
- **Define it once, in the contract**: input, output, permission, errors. A command and a tool for
  the same thing share its name and field names.
- **The words move too**: docs, skills, tool descriptions, `--help`, `/llms.txt`.
- **A gap needs its reason, in the surface's parity test.** The test fails on a capability the
  surface lacks, or has alone, without one. Fix a gap your change caused; report any other.

The surfaces here, each held to `@repo/contract` by its parity test (`git ls-files '*parity.test.ts'`):

- `apps/web`: everything, built by hand. Only signing in, consent and the avatar upload go past the contract.
- `/api/v1` and `/openapi.json`: every procedure, straight from the contract.
- `apps/cli`: every procedure with an OpenAPI `summary`. One without a summary is left out silently, so give each one.
- `/mcp`: every procedure, made from the contract, plus the docs. A new one needs its hint in `apps/web/src/lib/agent/contract-tools.ts`, or it doesn't compile. The person signs in over OAuth.
- `apps/mobile`: sign-in and todos, built by hand.
- `apps/desktop`: the web app in a window, so a web change reaches it with no work.
- `apps/extension`: opens the web app and calls no procedure.

## Structure

```
apps/
  web/         # Next.js: the site, the dashboard, the API; docs in content/docs
  cli/         # The `init-cli` command: device sign-in + every procedure
  mobile/      # Expo (nativewind); own AGENTS.md
  extension/   # Chrome extension (WXT)
  desktop/     # Electron shell around the web app; own AGENTS.md
packages/
  contract/    # oRPC contract: zod inputs, outputs, errors, openapi meta
  service/     # Implements the contract; better-auth (src/auth/auth.ts), env, seed
  db/          # Drizzle schema (src/drizzle-schema.ts) and client, local Supabase config
  permissions/ # Client-safe auth helpers: role permissions, slugify
  ui/          # Shared React components (shadcn layout); own AGENTS.md
.agents/skills/ # practices-*: the upstream practice behind each convention
```

- **The contract is the source of truth.** `@repo/contract` declares each procedure and `@repo/service` implements it. Clients import the contract, never the service; only the service imports `@repo/db`. Lint holds these walls. Adding a procedure: the `practices-orpc` skill.
- **Mutations go through oRPC**, never Next Server Actions; signing in and out go through the better-auth client. Each one invalidates the queries it affects in its `onSuccess`; nothing else does.
- **Request data is read under `<Suspense>`** (`getSession()`, `params`, `searchParams`), so the rest of the route prerenders. Never plain-`"use cache"` per-user data. Pages, prefetching and the proxy: the `practices-nextjs` skill.
- **Machine-readable surfaces** (`/llms.txt`, `/.well-known/api-catalog`, `/openapi.json`, `/mcp`, Markdown per page) are built in `apps/web/src/lib/agent`.

## Rules that matter

- **Follow the upstream guide, and record it.** The `practices-*` skills, one per area, say how this repo does each thing and link the public page it follows. Read the linked page before building: it is the source of truth. Adding or changing a convention means adding or changing its entry in the same commit. No entry without a link; where upstream is silent, the entry says what the choice rests on.
- **Lint is the rulebook.** Fix the code, not `oxlint.config.ts`. A `// oxlint-disable-next-line rule -- why` needs its reason, and an unused one fails. A recurring review finding becomes a rule in `scripts/lint/repo-plugin.ts`, not a sentence here. Every TypeScript file belongs to a tsconfig, or it lints with `error` types.
- **Make illegal states unrepresentable.** No `any`, `!` or `as`. A switch that names every case ends `default: return x satisfies never`.
- **Env is read only in `env.ts` files**, one per runtime. A new server key goes in the schema in `packages/service/src/env.ts`, `turbo.json` `globalEnv` and `.env.example` together, or `env.test.ts` fails. A missing key turns its feature off and doesn't crash boot (avatar upload answers 501 without Vercel Blob). Without `RESEND_API_KEY`, mail is logged, sign-in codes included; a production deployment logs nothing and refuses sign-in by code.
- **The schema is pushed, never migrated.** `packages/db/src/drizzle-schema*.ts` is the source of truth; there are no migration files. `pnpm db:push-remote` changes production and is the owner's to run: agents are denied it.
- **Tests use real implementations**, database included: no mocks, no component tests. A test sits beside its subject as `*.test.ts`. The `practices-testing` skill has the helpers.
- **Node runs the TypeScript**: no tsx, loader or build step. Syntax must be erasable (no enums, no parameter properties), a test or script imports no JSX, and imports name the file (`.ts`/`.tsx`) everywhere but `apps/mobile`, whose Metro platform suffixes need extensionless imports.
- **`#/` subpath imports, never tsconfig `paths`.** Code in another workspace goes through that package's `exports` (`@repo/ui/components/button`).
- **knip is a gate.** An export meant for code yet to be written carries `@public` in its TSDoc.
- **New releases wait a day.** To take one sooner, list its exact version under `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`.
- **Actions are locked.** After changing a `uses:`, run `gh actions-lock` and commit `.github/workflows/actions.lock`.
- **The desktop app releases from the owner's machine**, never CI: `pnpm -F @repo/desktop package` signs with the local Developer ID.
- **The mobile app releases from the owner's machine**, never CI: `eas build` in `apps/mobile`, with a global EAS CLI.
- **The legal pages describe what the code does.** Change `apps/web/content/pages/privacy.mdx` and `terms.mdx` in the same commit as a product change that makes them untrue, and keep the terms' section numbers so cross-references hold.

## Commands

`pnpm run` lists every script. The ones to know:

```bash
pnpm bootstrap        # Make a new project from init, then open Claude or Codex for the rest; --yes provisions this one
pnpm verify           # typecheck · lint · format · knip · test (static CI gate)
pnpm lint:fix         # Autofix lint; pnpm format:fix does formatting
pnpm test             # node:test; without pnpm db:start the database suites skip
pnpm smoke            # Drive a running app over HTTP (runtime CI gate)
pnpm e2e <flow>       # Drive a feature on its real surface (--list, --all)
pnpm db:start         # Start local Postgres; db:stop keeps the data
pnpm db:push          # Push the schema to the local dev and test databases
pnpm db:reset         # Reset, push and re-seed
cd packages/ui && pnpm dlx shadcn@latest add <component>
```
