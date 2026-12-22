# AGENTS.md

**init** is an agent-first, multi-platform TypeScript starter: one typed stack (oRPC · better-auth · Drizzle · Postgres) shipping to web (Next.js), mobile (Expo), extension (WXT), and desktop (Electron). This is the one instruction file for every coding agent, meant to be run, not just read. Claude Code, Codex and the rest all load `AGENTS.md`, here and in the workspace directories that carry their own. Don't add a `CLAUDE.md` or `CLAUDE.local.md`: Claude Code then reads that file instead of this one.

## How we work

The same text in every kyh repo: change it in `kyh/init` first, then copy it out. A stricter rule
elsewhere in this repo wins.

- **Test what you changed, once, as you go.** Run the full `pnpm verify` once, before you push, not
  before each commit. Don't re-run a passing check, benchmark, or compare old and new unless asked.
- **Go deeper where a mistake is costly**: a schema change or migration, auth, payments, a release,
  or a bug that is hard to reproduce. Check those as much as they need.
- **Do what was asked.** List other problems you notice at the end, and leave them alone.
- **When a request is unclear, pick a sensible default, say which, and keep going.** Ask first only
  when a wrong guess would be hard to undo.
- **Visual work gets a fresh reviewer.** Before you call it done, have a subagent that hasn't seen
  the work critique screenshots of it. Fix what it finds, in two rounds at most.

## Quickstart (headless)

```sh
pnpm install && pnpm bootstrap --yes  # install, then provision everything non-interactively
pnpm dev:web                          # web app → http://localhost:3000
```

`pnpm bootstrap --yes` (or any piped / non-TTY run — e.g. an agent) keeps all apps, so it never hangs on the app picker, and: writes `.env` (a copy of `.env.example` with a fresh `BETTER_AUTH_SECRET`) → starts local Postgres → pushes the Drizzle schema → seeds a dev user → reports agent tooling. It's idempotent; re-run any time, or `pnpm db:reset` to rebuild + re-seed. `pnpm db:start` runs local Supabase on the CLI's native runtime — Postgres as a plain process ([which platforms it supports](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes)) — then has the CLI write its URL into `.env.database` (`supabase status --env`, `DB_URL` renamed to `POSTGRES_URL`). The `with-env` scripts load `.env.database` before `.env`, so it wins; delete it to use a `POSTGRES_URL` from `.env` instead. `pnpm db:stop` leaves it in place, so with the stack stopped the database suites fail to connect rather than skip: `pnpm db:start`.

The same start appends `TEST_POSTGRES_URL`: a second database, `test`, on that Postgres, which only the test suites use. `pnpm db:push` creates it when missing and pushes the schema to both, so after `pnpm bootstrap --yes` a plain `pnpm test` runs the database suites. They truncate every table of the database `TEST_POSTGRES_URL` names before each test and never open another: the dev database keeps its rows.

The CLI keeps one local database per checkout **and git branch**, each on its own port, so worktrees and parallel agents never share data or fight over a port. A new branch therefore starts with an empty database: re-run `pnpm bootstrap --yes` there. Never pin a port in `packages/db/supabase/config.toml`: a second branch's stack then fails to bind. The first start downloads Postgres (~400 MB from GitHub releases, then cached in `~/.supabase/cache`). Postgres refuses to run as root, which is how cloud sessions run: the SessionStart hook in `.claude/settings.json` creates a `supabase-postgres` system user and exports `SUPABASE_NATIVE_POSTGRES_USER` for the session; anywhere else that runs as root, do the same (the CLI's error says how).

Liveness: `curl -s localhost:3000/api/health` → `{"status":"ok"}`.

## Fresh clone & remote sessions

Everything an agent needs is committed — all config, the `practices-*` skills (`.agents/skills/`, linked from `.claude/skills/`), and `emulate.config.yaml`. Personal tooling (workflow skills, a browser agent) installs at user level, not here: the `practices-development` skill lists what's recommended. Scaffold a new project, or bring up any clone, with the same two commands:

```sh
gh repo create my-app --template kyh/init --clone && cd my-app   # new project from the template
pnpm install && pnpm bootstrap --yes                             # any clone: install + provision
```

A clone has everything except `node_modules` and `.env` (bootstrap writes `.env`). Local Postgres runs as a plain process, so a cloud sandbox runs the full stack — data, auth and all — the same way a laptop does. The committed `.codex` / `.superset` cloud-runner descriptors install deps on clone.

Headless auth (no browser) — sign-in is an emailed code (better-auth's `emailOTP`), never a password, and one form both signs in and signs up. Mint one straight into the database and exchange it for a session cookie to hand to a browser agent or curl:

```sh
curl -s -i -X POST localhost:3000/api/auth/sign-in/email-otp \
  -H 'content-type: application/json' \
  -d "{\"email\":\"dev@init.local\",\"otp\":\"$(pnpm sign-in-code)\"}" | grep -i set-cookie
```

`pnpm sign-in-code [email]` prints a fresh code for any address (default `dev@init.local`) through `getAuth().api.createVerificationOTP`, so nothing needs an inbox. Its lifetime and tries are better-auth's `emailOTP` defaults unless `auth.ts` sets them.

## Seeded login

```
dev@init.local  (no password: sign in with a code)
```

Created by `pnpm db:seed` with a personal organization and three sample todos. Use it to verify any authenticated flow — no signup step needed.

## Verify a change end-to-end

Static gate (mirrors CI — run before every push):

```sh
pnpm verify           # typecheck · lint · format · knip · test
```

Smoke gate (also in CI) — drives a **running** server over HTTP, no browser; what it checks is `scripts/smoke.test.ts`. It fails naming the step that broke:

```sh
pnpm dev:web &        # or a production build: pnpm -F @repo/web build && pnpm -F @repo/web start
pnpm smoke            # SMOKE_URL=https://<preview>.vercel.app pnpm smoke for a deployment, with its POSTGRES_URL: the sign-in code is minted into its database
```

When calling better-auth from your own Node `fetch`, send an `Origin` header matching the app: Node sends `Sec-Fetch-Mode: cors`, which makes better-auth reject an Origin-less request with a 403 it doesn't log. `curl` sends neither, so it needs no such header.

Evidence — drive the **real** UI (the site, the desktop shell or the extension) and keep what it showed:

```sh
pnpm prove --list         # the feature map: each flow, its route and the files behind it
pnpm prove todos          # or several names, or --all
```

Each flow starts signed in as the seeded user (or signs in itself), runs, and writes `.evidence/<flow>/` (`before.png`, `after.png`, `a11y.txt`, `result.json` with the words it saw and any console errors). Touched a feature? Run its flow and cite the evidence in the PR; no flow covers it? Add one to `scripts/prove/flows.ts`. Where playwright-core's own Chromium is missing, set `PROVE_CHROMIUM` to a Chromium binary. Auth is rate-limited per client (`rateLimit` in `auth.ts`). Each flow's browser sends its own `x-forwarded-for`, so one `--all` stays under it, but runs back to back can still get a 429 on the first sign-in: wait out the window. Poke around by hand with whatever browser agent you have installed, then turn what you checked into a flow: exploring finds a problem, a flow proves the fix. What each check proves, and which a PR needs, is in the `practices-development` skill.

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

| Platform           | Dev command          | Agent-verifiable at runtime?                             |
| ------------------ | -------------------- | -------------------------------------------------------- |
| Web (Next.js)      | `pnpm dev:web`       | **Yes** — `pnpm prove`, `pnpm smoke`                     |
| Command (CLI)      | `pnpm cli`           | **Yes** — run it against `pnpm dev:web`                  |
| Desktop (Electron) | `pnpm dev:desktop`   | **Yes** — `pnpm prove desktop-shell`, as a non-root user |
| Extension (WXT)    | `pnpm dev:extension` | **Yes** — `pnpm prove extension-popup`                   |
| Mobile (Expo)      | `pnpm dev:mobile`    | No — needs a simulator/device                            |

A desktop or extension flow builds its app, then drives it against `pnpm dev:web`: the shell through Playwright's Electron driver, the extension unpacked in Chromium (`scripts/prove/surfaces.ts`). The shell sandboxes every process, which Chromium refuses as root, so a container runs desktop flows as a regular user. Mobile has no harness: verify with `pnpm typecheck` and `pnpm build`, and say in the PR that the runtime went unchecked.

## Stack

- **Package manager**: pnpm with a workspace catalog · **Build**: Turborepo, Next.js Turbopack, Vite
- **Language**: TypeScript, React · **Styling**: Tailwind CSS, Base UI, shadcn/ui (`base-vega` registry)
- **Backend**: oRPC (contract-first), better-auth, Drizzle ORM · **Billing**: Stripe via `@better-auth/stripe`
- **Database**: Postgres — the Supabase CLI locally (native processes), Supabase in production by default; any Postgres works (auth is better-auth)
- **Email**: Resend REST API · **Storage**: Vercel Blob (avatars only; no local emulator, so that route 501s offline)

Versions live in `pnpm-workspace.yaml` (the catalog) and each `package.json`, not here.

## Structure

```
apps/
  web/         # Next.js web app (fumadocs for docs)
  cli/         # The `init-cli` command: device sign-in + every procedure (citty)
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

Mutations go through oRPC or the better-auth client — never Next Server Actions — so all four platforms share one typed surface. Each mutation invalidates the specific queries it affects in its `onSuccess` (e.g. `queryClient.invalidateQueries({ queryKey: orpc.todo.list.key({ input: { slug } }) })`); there is no global invalidate-everything cache. The better-auth client throws on failure (set once, where it is created), so wrap a call in a TanStack mutation and show `authFailureOf(error).message`. Queries retry through `shouldRetryQuery` (`@repo/contract/client/query-retry`), which never retries an answer the server would repeat.

### Rendering

`apps/web` runs Next with `cacheComponents` and `partialPrefetching` on (`next.config.ts`). Request data (`getSession()`, `params`, `searchParams`) is read under `<Suspense>` so the rest of each route prerenders into the App Shell that `<Link>` prefetches; a page stays synchronous and hands the `params` promise to an async child (`dashboard/[slug]/_components/organization-page.ts` resolves slug + session). Reading request data outside a boundary fails `pnpm build` (not `verify`), so build after touching a page or layout. Route segment config (`dynamic`, `revalidate`, …) is gone: use `connection()` or `"use cache"`. Never plain-`"use cache"` per-user data.

Page, layout and route props are Next's generated globals (`PageProps<"/route">`, `LayoutProps<"/route">`, `RouteContext<"/route">`), written by `next typegen`; turbo runs it as `generate` before `typecheck`. A query a client component reads with `useSuspenseQuery` is `prefetch`ed in its page (`#/orpc/server.tsx`): the browser oRPC link throws on the server rather than fetching the app over HTTP.

`src/proxy.ts` 307s a dashboard request with no session cookie to login (`nextPath` kept) before rendering; it's optimistic, and each page's `getSession()` stays the real gate. It also negotiates markdown: a request whose `Accept` prefers `text/markdown` is rewritten to `/api/markdown/[[...slug]]`. `next.config.ts` sends the security headers on every path. See `apps/web/content/docs/build/queries.mdx` → Rendering and Prefetching.

## Rules that matter

- **Follow the upstream guide, and record it.** A convention here follows a tool's own documented practice. The `practices-*` skills (`.agents/skills/`, one per area: development, tooling, drizzle, better-auth, orpc, nextjs, ui, testing) say how this repo does each thing and link the public page it follows; they load when you work in that area. Read the linked page before building, since the link is the source of truth. Adding or changing a convention means adding or changing its row in the same commit. No row without a link.
- **Lint is the rulebook.** `oxlint.config.ts` (ultracite presets plus `init/*` rules in `scripts/lint/init-plugin.ts`) enforces the type bans (`any`, `!`, `as`), the package walls, comments, test doubles and sleeps, env reads and the one auth call style; every rule is an error. Fix the code, not the config; a `// oxlint-disable-next-line rule -- why` needs its reason, and an unused one fails. A recurring review finding becomes a rule there, not a sentence here. Make illegal states unrepresentable; a switch that names every case ends `default: return x satisfies never`. Every TypeScript file belongs to a tsconfig, or it lints with `error` types. What the config adds to the presets, and why, is in the `practices-tooling` skill.

- **Env is read only in `env.ts` files** (lint-enforced), one per runtime; each turns a blank value into unset. The server's is `packages/service/src/env.ts`: a new key goes in its schema, `turbo.json` `globalEnv` and `.env.example` together, or `env.test.ts` fails. Missing keys (Stripe, Resend) disable a feature, they don't crash boot. Without `RESEND_API_KEY` mail is logged, sign-in codes included, outside production only; a production deployment sends and logs nothing, warns once at boot, and refuses sign-in by email code, leaving GitHub (`packages/service/src/email/send-email.ts`).
- **The schema is pushed, never migrated.** `packages/db/src/drizzle-schema*.ts` is the source of truth and `drizzle-kit push` applies it; there are no migration files. `pnpm db:push-remote` prints the plan and waits for a typed `yes`, and agents are denied it. CI proves a second push is a no-op (`push:check`).
- **Tests use real implementations.** A test sits beside its subject as `*.test.ts`; shared helpers live in `src/test-support/<name>.test-utils.ts`. A database test runs against a real, schema-pushed Postgres: gate its suite with `{ skip: dbSuiteSkip }`, call `resetDatabaseBeforeEach()`, insert rows through Drizzle and assert on what comes back and what is stored. Logic with many paths (a protocol client, a permission table) gets a `fast-check` property test against a model. See the `practices-testing` skill.
- **Node runs the TypeScript.** Every script and test runs on plain `node` (`node file.ts`, `node --test`): no tsx, no loader, no build step. Syntax must be erasable (no enums, no parameter properties), and imports name the file (`.ts`/`.tsx`; lint enforces it everywhere but `apps/mobile`, whose Metro platform suffixes need extensionless imports).
- **`#/` subpath imports, never tsconfig `paths`.** `"#/*": "./src/*"` in the workspace's `package.json` `imports`; code in another workspace goes through that package's `exports` (`@repo/ui/components/button`).
- **JSX stays out of Node-run paths.** A test imports only `.ts` modules, so logic a component needs lives in a `.ts` beside it. There are no component tests (no vitest).
- **knip is a gate.** An export meant for code yet to be written carries `@public` in its TSDoc.
- **New releases wait a day** (`minimumReleaseAge`). To take one sooner, list its exact version under `minimumReleaseAgeExclude`.
- **Actions are locked.** After changing a `uses:`, run `gh actions-lock` and commit `.github/workflows/actions.lock`; CI fails when it is out of step.
- **Native apps release from the owner's machine.** CI checks and tests only. Desktop: `pnpm -F @repo/desktop package` signs with the local Developer ID. Mobile: `eas build` from `apps/mobile` (the EAS CLI is global, not a dependency) (`apps/web/content/docs/launch/deployment.mdx`).
- **The trust pages describe what the code does.** `apps/web/content/pages/privacy.mdx` and `terms.mdx` adapt General Legal's templates (about and contact live beside them, as MDX with `title` and `description` frontmatter); change them in the same commit as a product change that makes them untrue (their git history is the policy's version history), and keep the terms' section numbers so cross-references hold.

## Commands

```bash
pnpm bootstrap        # First run: provision DB + .env + schema + seed (--yes = headless)
pnpm dev              # Run all apps
pnpm dev:web          # Next.js only (dev:mobile, dev:extension, dev:desktop likewise)
pnpm verify           # typecheck · lint · format · knip · test (static CI gate)
pnpm smoke            # Drive a running app end-to-end (runtime CI gate)
pnpm prove <flow>     # Drive a feature on the site, desktop or extension; evidence in .evidence/ (--list, --all)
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
