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

It asks what you're building, then writes a project with sign-in, an API, a dashboard and a database, in under half of init's code. Everything else is off until you ask for it:

- **Organizations** with roles and invitations. Without them, each person has their own data
- **Billing** (Stripe), a **marketing site** with a waitlist, a **docs site**, **legal pages**
- An **MCP server**, so that Claude, ChatGPT and other AI apps can use your product
- A **mobile app**, a **desktop app**, a **browser extension**, a **command** for the shell

Your name is on it, the database is set up, the checks have passed and the GitHub repository exists. Your agent then rewrites the copy, creates the cloud environment, and walks you through making its Claude project.

What you end up with is yours alone. It has its own README and git history, no remote that points here, and none of the tooling that made it. Want billing after all? `pnpm dlx @kyh/init add billing --project my-app` adds it to the code you have by then, as one commit.

Your agent runs `@kyh/init` for that, and you can run it yourself. In a terminal it asks the same questions, then opens [Claude Code](https://code.claude.com/docs/en/setup) for the rest, or [Codex](https://learn.chatgpt.com/docs/codex/cli) if you don't have Claude Code:

```sh
pnpm dlx @kyh/init
```

**Coding agents:** read [`.agents/skills/bootstrap/SKILL.md`](https://github.com/kyh/init/blob/main/.agents/skills/bootstrap/SKILL.md) and follow it. `pnpm dlx @kyh/init features --json` lists the features, `--with` names the ones to add, and `--dry-run` checks your answers without making anything.

### Run init as it is

```sh
pnpm install && pnpm bootstrap --yes
```

That keeps every feature, writes your `.env`, starts local Postgres, pushes the schema, and seeds a dev user, with no questions. See [`AGENTS.md`](./AGENTS.md) for the full agent-driven workflow.

## Project Structure

```
apps/
  web/         # Next.js web app
  mobile/      # Expo/React Native mobile app
  extension/   # WXT Chrome extension
  desktop/     # Electron desktop app
  cli/         # The init-cli command: the contract's procedures from a shell
packages/
  permissions/ # Client-safe auth helpers: role permissions, slugify
  contract/    # oRPC contract shared by server and clients
  service/     # oRPC implementation + better-auth
  db/          # Drizzle schema + local Supabase config
  ui/          # Shared React components
```

## Trying out the bootstrap

Working on init itself? [`references/features.md`](./.agents/skills/bootstrap/references/features.md) says how to keep a feature optional. Make a throwaway project to try it, then delete it from here. This lists its GitHub repository, its local databases and its folder, and deletes them once you type its name:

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

The commands to know are in [`AGENTS.md` → Commands](./AGENTS.md#commands), and `pnpm run` lists every script.

## License

Licensed under the [MIT license](https://github.com/kyh/init/blob/main/LICENSE).
