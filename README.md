# Init

The AI-native boilerplate to build, launch, and scale your next project 🚀

One TypeScript codebase that ships to web, mobile, browser extension, and desktop — built to supercharge your dev workflow, and your coding agents':

1. **A stack AI already knows** — Tailwind, shadcn/ui, Drizzle, Postgres, pnpm, Stripe: the tools [Claude Code picks on its own](https://amplifying.ai/research/claude-code-picks), so agents complete them correctly instead of hallucinating APIs (we use Node's built-in test runner in place of Vitest)
2. **Idiomatic implementations** — auth, orgs, and billing built the way each library's docs say to; agents extend patterns that match their training
3. **Agent rules and surfaces built in** — `AGENTS.md` conventions, `llms.txt`, markdown content negotiation on every docs page, an API catalog, and an `@claude` GitHub action
4. **Rules as checks, not prose** — repo-specific lint rules, property tests and `pnpm e2e` (end-to-end tests of each feature in a real browser, which save screenshots as evidence) catch what an agent would otherwise have to remember

## Getting Started

**Prerequisites**: [pnpm](https://pnpm.io/installation) at the version `packageManager` names in `package.json` (pnpm installs the Node that `devEngines.runtime` names), and a platform the Supabase CLI's [native runtime](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) supports, for the local database

### Start a project with Claude or Codex

Tell your agent:

> Use https://github.com/kyh/init as the boilerplate for a new project.

It copies init into a new folder and asks what you're building, which apps you want, whether you need billing, a marketing site and legal pages, and whether it's multi-tenant. A script then removes the rest, puts your name on what is left, sets up the database, checks the result and creates the GitHub repository. Your agent rewrites the copy, creates the cloud environment, and walks you through making its Claude project.

What you end up with is yours alone. It has its own README and git history, no remote that points here, and none of the tooling that made it.

Or start from a terminal. The script asks the same questions, then opens [Claude Code](https://code.claude.com/docs/en/setup) for the rest, or [Codex](https://learn.chatgpt.com/docs/codex/cli) if you don't have Claude Code. If it stops halfway, run it again to carry on:

```sh
gh repo create my-app --template kyh/init --private --clone && cd my-app
pnpm install && pnpm bootstrap
```

**Coding agents:** unpack [the archive](https://github.com/kyh/init/archive/refs/heads/main.zip) of this repo into a new folder, then read `.agents/skills/bootstrap/SKILL.md` in it and follow it.

### Run init as it is

```sh
pnpm install && pnpm bootstrap --yes
```

That keeps every app, writes your `.env`, starts local Postgres, pushes the schema, and seeds a dev user, with no questions. See [`AGENTS.md`](./AGENTS.md) for the full agent-driven workflow.

## Project Structure

```
apps/
  web/         # Next.js web app
  mobile/      # Expo/React Native mobile app
  extension/   # WXT Chrome extension
  desktop/     # Electron desktop app
  cli/         # The init-cli command: the contract's procedures from a shell
packages/
  permissions/ # Client-safe auth helpers: auth failures, sign-in codes
  contract/    # oRPC contract shared by server and clients
  service/     # oRPC implementation + better-auth
  db/          # Drizzle schema + local Supabase config
  ui/          # Shared React components
```

## Trying out the bootstrap

Working on init itself? Make a throwaway project, then delete it from here. This lists its GitHub repository, its local databases and its folder, and deletes them once you type its name:

```sh
pnpm teardown ../my-app
```

## Links

- [Next.js](https://nextjs.org)
- [Expo](https://expo.dev)
- [Chrome Extension (WXT)](https://wxt.dev)
- [Electron](https://www.electronjs.org)
- [Tailwind CSS](https://tailwindcss.com)
- [oRPC](https://orpc.dev)
- [Drizzle](https://orm.drizzle.team)
- [Supabase](https://supabase.com)
- [better-auth](https://www.better-auth.com)

## Scripts

Every command, and what each gate proves, is in [`AGENTS.md` → Commands](./AGENTS.md#commands). `pnpm run` lists the scripts themselves.

## License

Licensed under the [MIT license](https://github.com/kyh/init/blob/main/LICENSE).
