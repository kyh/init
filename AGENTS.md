# AGENTS.md

**init** is an agent-first, multi-platform TypeScript starter: one typed stack (oRPC · better-auth · Drizzle · Postgres) shipping to web (Next.js), mobile (Expo), extension (WXT), and desktop (Electron). This is the one instruction file for every coding agent, meant to be run, not just read. Claude Code, Codex and the rest all load `AGENTS.md`, here and in the workspace directories that carry their own. Don't add a `CLAUDE.md` or `CLAUDE.local.md`: Claude Code then reads that file instead of this one.

## Quickstart (headless)

```sh
pnpm install && pnpm bootstrap --yes  # install, then provision everything non-interactively
pnpm dev:web                          # web app → http://localhost:3000
```

`pnpm bootstrap --yes` (or any piped / non-TTY run — e.g. an agent) keeps all apps, so it never hangs on the app picker, and: writes `.env` (a copy of `.env.example` with a fresh `BETTER_AUTH_SECRET`) → starts local Postgres → pushes the Drizzle schema → seeds a dev user → reports agent tooling. It's idempotent; re-run any time, or `pnpm db:reset` to rebuild + re-seed. `pnpm db:start` runs local Supabase on the CLI's native runtime — Postgres as a plain process, on macOS 14+ (Apple silicon) and Linux (glibc 2.35+) — then has the CLI write its URL into `.env.database` (`supabase status --env`, `DB_URL` renamed to `POSTGRES_URL`). The `with-env` scripts load `.env.database` before `.env`, so it wins; delete it to use a `POSTGRES_URL` from `.env` instead. `pnpm db:stop` leaves it in place, so with the stack stopped the database suites fail to connect rather than skip: `pnpm db:start`.

The same start appends `TEST_POSTGRES_URL`: a second database, `test`, on that Postgres, which only the test suites use. `pnpm db:push` creates it when missing and pushes the schema to both, so after `pnpm bootstrap --yes` a plain `pnpm test` runs the database suites. They truncate every table of the database `TEST_POSTGRES_URL` names before each test and never open another: the dev database keeps its rows.

The CLI keeps one local database per checkout **and git branch**, each on its own port, so worktrees and parallel agents never share data or fight over a port. A new branch therefore starts with an empty database: re-run `pnpm bootstrap --yes` there. Never pin a port in `packages/db/supabase/config.toml`: a second branch's stack then fails to bind. The first start downloads Postgres (~400 MB from GitHub releases, then cached in `~/.supabase/cache`). Postgres refuses to run as root, which is how cloud sessions run: the SessionStart hook in `.claude/settings.json` creates a `supabase-postgres` system user and exports `SUPABASE_NATIVE_POSTGRES_USER` for the session; anywhere else that runs as root, do the same (the CLI's error says how).

Liveness: `curl -s localhost:3000/api/health` → `{"status":"ok"}`.

## Fresh clone & remote sessions

Everything an agent needs is committed — all config, the `agent-browser` skill stub (`.claude/skills/`), and `emulate.config.yaml`. Scaffold a new project, or bring up any clone, with the same two commands:

```sh
gh repo create my-app --template kyh/init --clone && cd my-app   # new project from the template
pnpm install && pnpm bootstrap --yes                             # any clone: install + provision
```

A clone has everything except `node_modules` and `.env` (bootstrap writes `.env`). Local Postgres runs as a plain process, so a cloud sandbox runs the full stack — data, auth and all — the same way a laptop does. The committed `.codex` / `.superset` cloud-runner descriptors install deps on clone.

Headless auth (no browser) — sign-in is an emailed code (better-auth's `emailOTP`), never a password, and one form both signs in and signs up. Mint one straight into the database and exchange it for a session cookie to hand to agent-browser or curl:

```sh
curl -s -i -X POST localhost:3000/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' \
  -d "{\"email\":\"dev@init.local\",\"otp\":\"$(pnpm sign-in-code)\"}" | grep -i set-cookie
```

`pnpm sign-in-code [email]` prints a fresh code for any address (default `dev@init.local`) through `getAuth().api.createVerificationOTP`, so nothing needs an inbox. A code lasts five minutes and allows three tries.

## Seeded login

```
dev@init.local  (no password: sign in with a code)
```

Created by `pnpm db:seed` with a personal organization and three sample todos. Use it to verify any authenticated flow — no signup step needed.

## Verify a change end-to-end

Static gate (mirrors CI — run before every commit):

```sh
pnpm verify           # typecheck · lint · format · knip · test
```

Smoke gate (also in CI) — drives a **running** server end-to-end: health, seeded sign-in, the todo lifecycle through oRPC, MCPJam's conformance suites against `/mcp` on both MCP protocol eras (`@mcpjam/cli` fetched by `pnpm dlx`), and the authenticated dashboard render. It fails naming the step that broke:

```sh
pnpm dev:web &        # or a production build: pnpm -F @repo/web build && pnpm -F @repo/web start
pnpm smoke            # SMOKE_URL=https://<preview>.vercel.app pnpm smoke for a deployment, with its POSTGRES_URL: the sign-in code is minted into its database
```

When calling better-auth from your own Node `fetch`, send an `Origin` header matching the app: Node sends `Sec-Fetch-Mode: cors`, which makes better-auth reject an Origin-less request with a 403 it doesn't log. `curl` sends neither, so it needs no such header.

Interactive — drive the **real** web UI (the only headless-driveable surface) with [agent-browser](https://github.com/vercel-labs/agent-browser):

```sh
npm i -g agent-browser && agent-browser install   # once, if missing
agent-browser open http://localhost:3000
agent-browser snapshot            # accessibility tree with @eN refs
agent-browser fill @e1 dev@init.local
agent-browser click @e2           # continue with email: the code lands in pnpm dev:web's log
agent-browser snapshot
agent-browser fill @e1 <code>     # from the log, or a fresh one: pnpm sign-in-code
agent-browser click @e2           # sign in
agent-browser get text            # assert the seeded todos render
agent-browser screenshot /tmp/after.png
```

Agents working in parallel each pass their own `--session <name>` to `agent-browser`, or they share one browser. Locate by `snapshot -i` refs or `find role … --name`, never `find text`, which can match a hidden duplicate label. A background tab gets no animation frames, so menus won't open: `agent-browser tab keep live` fixes it.

Don't stop at typecheck/tests — exercise the actual flow and observe the result.

## OAuth without the internet

Email codes (above) need no external service: without `RESEND_API_KEY` they land in the server log. To exercise the **GitHub** button offline, use [emulate](https://github.com/vercel-labs/emulate), a local OAuth provider (fixtures in `emulate.config.yaml`). Uncomment `NEXT_PUBLIC_GITHUB_EMULATOR_URL` in `.env` (bootstrap wrote it commented), then:

```sh
pnpm emulate     # GitHub emulator on :4000
pnpm dev:web
```

With the var set, the shipped "Continue with GitHub" button routes through a dev-only `genericOAuth` provider aimed at the emulator — same button, no diverging prod path (unset ⇒ the real provider; see `packages/service/src/auth/auth.ts`). Open `/auth/login`, click the button, and the emulator's user-picker (octocat) completes sign-in — in the desktop shell's own window too, under `pnpm dev:desktop`.

(Pure HTTP: `POST /api/auth/sign-in/social {"provider":"github"}` returns the authorize URL directly — the same flow the button triggers.)

## Platform matrix

| Platform           | Dev command          | Agent-verifiable at runtime?         |
| ------------------ | -------------------- | ------------------------------------ |
| Web (Next.js)      | `pnpm dev:web`       | **Yes** — headless via agent-browser |
| Mobile (Expo)      | `pnpm dev:mobile`    | No — needs a simulator/device        |
| Extension (WXT)    | `pnpm dev:extension` | No — load-unpacked in real Chrome    |
| Desktop (Electron) | `pnpm dev:desktop`   | No — GUI window                      |

For the three non-web targets, verify with `pnpm typecheck` and `pnpm build`; a runtime check needs a human.

## Stack

- **Package manager**: pnpm 12 with a workspace catalog · **Build**: Turborepo, Next.js Turbopack, Vite
- **Language**: TypeScript 7, React 19 · **Styling**: Tailwind CSS 4, Base UI, shadcn/ui (`base-vega` registry)
- **Backend**: oRPC (contract-first), better-auth, Drizzle ORM · **Billing**: Stripe via `@better-auth/stripe`
- **Database**: Postgres — the Supabase CLI locally (native processes), Supabase in production by default; any Postgres works (auth is better-auth)
- **Email**: Resend REST API · **Storage**: Vercel Blob (avatars only; no local emulator, so that route 501s offline)

## Structure

```
apps/
  web/         # Next.js 16 web app (fumadocs for docs)
  mobile/      # Expo (nativewind) — has its own AGENTS.md
  extension/   # Chrome extension (WXT)
  desktop/     # Electron shell around the web app — has its own AGENTS.md
packages/
  permissions/ # Client-safe auth helpers: role permissions, slugify
  contract/    # oRPC contract: zod inputs, outputs, errors, openapi meta
  service/     # oRPC implementation of the contract + better-auth
  db/          # Drizzle schema + client, local Supabase config
  ui/          # Shared React components (shadcn layout) — has its own AGENTS.md
.agents/skills/ # practices-* skills: which upstream practice each convention follows, with the link
```

### Contract-first API

`@repo/contract` is the single source of truth: each feature has `<f>-schema.ts` (zod inputs and hand-written output shapes; org-scoped inputs extend `organizationInput`) and `<f>-contract.ts` (built on `publicBase` / `protectedBase` / `organizationBase` from `base.ts`), registered in `src/index.ts`. Name a procedure input `<verb><Noun>Input` and any other shape `<noun>Schema`. The contract ships to browsers and React Native, so it imports neither `@repo/db` nor Node built-ins.

`@repo/service` implements it with `os = implement(contract)` — org-scoped: `const authed = os.<f>.use(requireSession); export const <f>Router = { <proc>: authed.<proc>.use(requireOrganization).handler(...) }`; public procedures implement `os.<f>.<proc>` directly (see `waitlist-router.ts`). Mount in `root-router.ts`; `os.router` fails to compile if a procedure is missing or mistyped. Implementer-level `.use` runs before input validation (anonymous → UNAUTHORIZED); procedure-level `.use` runs after. Feature routers stay plain objects — `os.<f>.router()` re-applies implementer middleware, so it would run twice.

Clients type against `ContractClient` / `RouterInputs` / `RouterOutputs` from `@repo/contract` and use `@repo/permissions` for role checks; only server code (web route handlers, RSC) imports `@repo/service`, and only `@repo/service` imports `@repo/db`. The RPC route exports `POST` alone. Auth is `getAuth()` (built on first use), never a module-level instance.

### Mutation path

Mutations go through oRPC or the better-auth client — never Next Server Actions — so all four platforms share one typed surface. Each mutation invalidates the specific queries it affects in its `onSuccess` (e.g. `queryClient.invalidateQueries({ queryKey: orpc.todo.list.key({ input: { slug } }) })`); there is no global invalidate-everything cache. When wrapping better-auth in a TanStack mutation, set `fetchOptions: { throw: true }` so returned errors cannot trigger `onSuccess`. Queries retry through `shouldRetryQuery` (`@repo/contract/client/query-retry`), which never retries an answer the server would repeat.

### Rendering

`apps/web` runs Next 16.4 with `cacheComponents` and `partialPrefetching` on (`next.config.ts`). Request data (`getSession()`, `params`, `searchParams`) is read under `<Suspense>` so the rest of each route prerenders into the App Shell that `<Link>` prefetches; a page stays synchronous and hands the `params` promise to an async child (`dashboard/[slug]/_components/organization-page.ts` resolves slug + session). Reading request data outside a boundary fails `pnpm build` (not `verify`), so build after touching a page or layout. Route segment config (`dynamic`, `revalidate`, …) is gone: use `connection()` or `"use cache"`. Never plain-`"use cache"` per-user data.

Page, layout and route props are Next's generated globals (`PageProps<"/route">`, `LayoutProps<"/route">`, `RouteContext<"/route">`), written by `next typegen`; turbo runs it as `generate` before `typecheck`. A query a client component reads with `useSuspenseQuery` is `prefetch`ed in its page (`#/orpc/server.tsx`): the browser oRPC link throws on the server rather than fetching the app over HTTP.

`src/proxy.ts` 307s a dashboard request with no session cookie to login (`nextPath` kept) before rendering; it's optimistic, and each page's `getSession()` stays the real gate. It also negotiates markdown: a request whose `Accept` prefers `text/markdown` is rewritten to `/api/markdown/[[...slug]]`. `next.config.ts` sends the security headers on every path. See `apps/web/content/docs/build/queries.mdx` → Rendering and Prefetching.

## Rules that matter

- **Follow the upstream guide, and record it.** A convention here follows a tool's own documented practice. The `practices-*` skills (`.agents/skills/`, one per area: tooling, drizzle, better-auth, orpc, nextjs, ui, testing) say how this repo does each thing and link the public page it follows; they load when you work in that area. Read the linked page before building, since the link is the source of truth. Adding or changing a convention means adding or changing its row in the same commit. No row without a link.
- **No `any`, no non-null `!`, no `as`.** Lint bans type assertions outright (`as const` and `satisfies` remain). Kebab-case filenames. Make illegal states unrepresentable.
- **Lint is a clean gate.** `oxlint.config.ts` extends the ultracite presets (core, react, anti-slop, landmines; next for `apps/web`) and every rule is an error. Fix the code, not the config; a `// oxlint-disable-next-line rule -- why` needs its reason, and an unused one fails. Landmines bans prose comments (allowed: lint and TypeScript directives, a single-line `// WARNING:` for a dangerous recurring footgun, TSDoc on exported API), so a decision goes in these docs, not beside the code. It also bans annotated return types on functions with a body: pin a contract with `satisfies` or a typed variable. A sequential await in a loop (a retry, a poll, ordered frames) carries a per-line disable that says why. Check env strings with `=== undefined || === ""` so an empty value counts as unset, and end a switch that names every case with `default: return unreachable(x)` (`#/lib/unreachable.ts`). A file no tsconfig includes lints with `error` types, so every TypeScript file belongs to one (dot folders such as `.well-known` need an explicit include). What the config adds to the presets, and why, is in the `practices-tooling` skill.
- **Package walls are lint-enforced.** Only `@repo/service` imports `@repo/db`. Mobile, extension, desktop and `packages/ui` import neither `@repo/service` nor `@repo/db`. `@repo/contract` imports neither, nor a Node built-in outside its tests.
- **Server env is read in one place.** `packages/service/src/env.ts` parses it; nothing else in service touches `process.env`. A new key goes in the schema, `turbo.json` `globalEnv` and `.env.example` together, or `env.test.ts` fails. A blank value reads as unset. Missing keys (Stripe, Resend) disable a feature, they don't crash boot. Without `RESEND_API_KEY` mail is logged, sign-in codes included, outside production only; a production deployment sends and logs nothing, warns once at boot, and refuses sign-in by email code, leaving GitHub (`packages/service/src/email/send-email.ts`).
- **The schema is pushed, never migrated.** `packages/db/src/drizzle-schema*.ts` is the source of truth and `drizzle-kit push` applies it; there are no migration files. `pnpm db:push-remote` prints the plan and waits for a typed `yes`, and agents are denied it. CI proves a second push is a no-op (`push:check`).
- **Tests use real implementations.** No module mocks, stubbed globals or fixed sleeps; a test sits beside its subject as `*.test.ts`, and shared helpers live in `src/test-support/<name>.test-utils.ts` (static data in `<name>.fixture.ts`). A test that touches the database runs against a real, schema-pushed Postgres: gate its suite with `{ skip: dbSuiteSkip }`, call `resetDatabaseBeforeEach()` in it, insert its rows through Drizzle (`test-support/organization.test-utils.ts`) and assert on what comes back and what is stored, never on SQL text or query order. A test that needs no database goes in an ungated suite, so it runs everywhere. See the `practices-testing` skill.
- **Node runs the TypeScript.** Every script and test runs on plain `node` (`node file.ts`, `node --test`): no tsx, no loader, no build step. Type stripping resolves nothing for you, so an import names the file: relative and `#/` imports carry `.ts`/`.tsx` (`import/extensions` and `tsc` enforce it in every workspace but `apps/mobile`, whose Metro platform suffixes need extensionless relative imports), and syntax must be erasable (no enums, no parameter properties). A package with no `exports` map needs its file path where Node loads it: `next/server.js` in `apps/web/src/proxy.ts` and the route tests.
- **`#/` subpath imports, never tsconfig `paths`.** An alias is `"#/*": "./src/*"` in the workspace's `package.json` `imports` (`apps/{web,extension,mobile}`, `packages/ui`); code imports `#/lib/foo.ts`, `#/components/x.tsx`. Node, TypeScript, Turbopack, Vite, Metro, knip and the shadcn CLI all read that one map. Code in another workspace goes through that package's `exports` (`@repo/ui/components/button`). `#/` needs Node 24.14 / 25.4+ and TypeScript 6.0+ ([Node: subpath imports](https://nodejs.org/api/packages.html#subpath-imports), [shadcn: package imports](https://ui.shadcn.com/docs/package-imports)).
- **JSX stays out of Node-run paths.** Node runs no `.tsx`. A test imports only `.ts` modules, so logic a component needs lives in a `.ts` beside it (`apps/web/src/orpc/browser.ts` holds the RPC link; `react.tsx` only the provider). A script that renders React builds elements with `createElement` (`apps/web/scripts/og-video/scene.ts`). Nothing renders a component under test, so there is no vitest; add it, beside `node:test`, only for a test that must.
- **knip is a gate.** `pnpm knip` (in `verify` and CI) fails on an unused file, export or dependency. Entry-file exports are checked too (`includeEntryExports`), so an export meant for code a project has yet to write, like `caller` or `RouterInputs`, carries `@public` in its TSDoc; the shadcn components in `packages/ui` and the framework entry files in `apps/extension` and `apps/mobile` opt out; the rest of `knip.json` names entries knip cannot find (wxt entrypoints) and dependencies it cannot see (Tailwind's CSS import, Metro's cache).
- **New releases wait a day.** pnpm refuses a version published under 24 hours ago (`minimumReleaseAge`). To take one sooner, list its exact version under `minimumReleaseAgeExclude`; the entry prunes itself.
- **Actions are locked.** Workflows reference actions by full semver tag; `.github/workflows/actions.lock` pins each to its commit. After changing a `uses:`, run `gh actions-lock` (`gh extension install github/gh-actions-lock`) and commit the lockfile; CI's `lockfile` job fails when it is out of step. Bumps are by hand; there is no Dependabot.
- **Native apps release from the owner's machine.** CI checks and tests only. Desktop: `pnpm -F @repo/desktop package` signs with the local Developer ID. Mobile: `eas build` from `apps/mobile` (the EAS CLI is global, not a dependency) (`apps/web/content/docs/launch/deployment.mdx`).
- **The trust pages describe what the code does.** `apps/web/content/pages/privacy.mdx` and `terms.mdx` adapt General Legal's templates (about and contact live beside them, as MDX with `title` and `description` frontmatter); change them in the same commit as a product change that makes them untrue (their git history is the policy's version history), and keep the terms' section numbers so cross-references hold.

## Commands

```bash
pnpm bootstrap        # First run: provision DB + .env + schema + seed (--yes = headless)
pnpm dev              # Run all apps
pnpm dev:web          # Next.js only (dev:mobile, dev:extension, dev:desktop likewise)
pnpm verify           # typecheck · lint · format · knip · test (static CI gate)
pnpm smoke            # Drive a running app end-to-end (runtime CI gate)
pnpm build            # Build all packages
pnpm typecheck        # tsc, after turbo's generate (next typegen, wxt prepare)
pnpm lint             # oxlint (lint:fix to autofix)
pnpm format           # oxfmt --check (format:fix to write)
pnpm test             # node:test; database suites run on TEST_POSTGRES_URL (.env.database, from
                      # pnpm db:start) and skip without it; in CI they fail instead
pnpm knip             # Unused files, exports and dependencies

pnpm db:start         # Start local Postgres (Supabase); writes POSTGRES_URL and TEST_POSTGRES_URL into .env.database
pnpm db:stop          # Stop local Postgres; keeps the data and .env.database
pnpm db:push          # Push the Drizzle schema to the local dev and test databases
pnpm db:reset         # Reset, push and re-seed
pnpm db:seed          # Seed dev user (dev@init.local) + sample data
pnpm sign-in-code     # Print a fresh sign-in code for dev@init.local (or the email given)
pnpm -F @repo/db push:check   # Fail unless a second push would change nothing

pnpm emulate          # Local GitHub OAuth emulator (offline auth tests)
pnpm cli sign-in      # The command against pnpm dev:web (apps/cli; `pnpm cli --help` lists every procedure)
pnpm -F @repo/desktop package  # Package and sign the desktop app locally (releases never run in CI)
cd packages/ui && pnpm dlx shadcn@latest add <component>
```

## Map

- `apps/{web,mobile,extension,desktop,cli}` · `packages/{contract,service,permissions,db,ui}`
- `.agents/skills/practices-*` — the upstream practice behind each convention, with its link
- `apps/{mobile,desktop}/AGENTS.md`, `packages/ui/AGENTS.md` — what only matters inside that workspace
- `apps/web/content/docs` — full docs (served at `/docs`, and as raw markdown per page)
- `/llms.txt`, `/.well-known/api-catalog`, `/openapi.json`, `/mcp` — machine-readable surfaces · `apps/web/src/lib/agent` — their builders + the trust pages
- `packages/service/src/auth/auth.ts` — auth config · `packages/service/src/env.ts` — server env · `packages/db/src/drizzle-schema.ts` — app tables · `packages/service/src/seed.ts` — the seed
