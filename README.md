# Init

The AI-native boilerplate to build, launch, and scale your next project 🚀

One TypeScript codebase that ships to web, mobile, browser extension, and desktop — built to supercharge your dev workflow, and your coding agents':

1. **A stack AI already knows** — Tailwind, shadcn/ui, Drizzle, Postgres, pnpm, Stripe: the tools [Claude Code picks on its own](https://amplifying.ai/research/claude-code-picks), so agents complete them correctly instead of hallucinating APIs (we use Node's built-in test runner in place of Vitest)
2. **Idiomatic implementations** — auth, orgs, and billing built the way each library's docs say to; agents extend patterns that match their training
3. **Agent rules and surfaces built in** — `AGENTS.md` conventions, `llms.txt`, markdown content negotiation on every docs page, an API catalog, and an `@claude` GitHub action
4. **Rules as checks, not prose** — repo-specific lint rules, property tests and `pnpm e2e` (end-to-end tests of each feature in a real browser, which save screenshots as evidence) catch what an agent would otherwise have to remember

## Start a project

You need:

- Node 22 or later, [pnpm](https://pnpm.io/installation) 10.34.5 or later, and git
- macOS 14 or later on Apple silicon, or Linux, to run the [local database](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) without Docker
- For the GitHub repository and cloud environment, which are optional: [`gh`](https://cli.github.com), signed in

### With Claude or Codex

Tell your agent:

> Use https://github.com/kyh/init as the boilerplate for a new project.

It asks what you're building, runs the command below for you, and then does the rest: it rewrites the copy and runs the app to check it. Unless you say no, it also pushes to a new private GitHub repository, sets up a cloud environment with you, and walks you through making its Claude project.

### From a terminal

In the folder where the project should go:

```sh
pnpm dlx @kyh/init
```

It asks for a name, what the product does and which features to add. Then it makes the project, sets up the database, runs every check, and opens [Claude Code](https://code.claude.com/docs/en/setup), or [Codex](https://learn.chatgpt.com/docs/codex/cli) if you don't have it.

To skip the questions, give the answers as flags:

```sh
pnpm dlx @kyh/init my-app --about "Tracks sourdough starters" --with billing,marketing
```

`--dry-run` shows what that would make, and makes nothing. `--help` lists every flag.

**Coding agents:** run `pnpm dlx @kyh/init --help` first. It says what to ask the user, and the command prints what is left to do once the project is made.

### Then run it

```sh
cd my-app
pnpm dev:web       # http://localhost:3000
pnpm sign-in-code  # in a second terminal: the code to sign in as dev@my-app.local
```

The project is yours alone. It has its own README and git history, no remote that points here, and none of the tooling that made it.

### GitHub and the cloud

By default it creates a private repository with the project's name, under the account `gh` is signed in to, and pushes to it. Your agent then sets up a cloud environment, so that it can work on the project from anywhere. You approve the environment before it exists.

| To                              | Add                   |
| ------------------------------- | --------------------- |
| Pick another account or name    | `--github you/other`  |
| Make the repository public      | `--visibility public` |
| Leave out the cloud environment | `--cloud none`        |
| Keep it all on your machine     | `--github none`       |

Without `gh`, or signed out of it, the project stays on your machine, and it says so.

## Features

Every project has sign-in by email code, an API with its OpenAPI document, a dashboard with example todos, an account page and a Postgres database. That is about 40% of init's code.

Everything else is off until you ask for it:

| Feature         | What it adds                                                                                  | Take it                                                          |
| --------------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `organizations` | Shared data, with roles and invitations. Without it, each person has their own data           | If teams share data. Decide now, because adding it later is hard |
| `billing`       | Stripe subscriptions: a plan page, one Pro plan and its webhook                               | If you charge at launch                                          |
| `marketing`     | A home page with a waitlist, and about and contact pages. Without it, `/` opens the dashboard | If strangers should find it                                      |
| `legal`         | Terms and a privacy policy, to rewrite before launch                                          | If anyone outside your team will sign up                         |
| `docs`          | A docs site at `/docs`, with search, starting from one empty page                             | If people will read docs                                         |
| `init-docs`     | Init's own docs pages to start from. Needs `docs` and `organizations`                         | Rarely: every page needs a rewrite                               |
| `mcp`           | An MCP server, so that Claude, ChatGPT and other AI apps can act for the people who sign in   | If people would use it from an AI app                            |
| `mobile`        | An Expo app for iOS and Android                                                               | If you need it                                                   |
| `desktop`       | An Electron app for macOS and Windows, around the web app                                     | If you need it                                                   |
| `extension`     | A Chrome extension                                                                            | If you need it                                                   |
| `cli`           | A command for the shell that signs in and calls the whole API                                 | If developers or scripts will use it                             |

Name them in `--with`, with commas between them: `--with billing,mcp`. `all` takes every one, and `all,-mobile` leaves one out.

### Add one later

From the project's folder, with nothing uncommitted:

```sh
pnpm dlx @kyh/init add billing --project .
pnpm db:push && pnpm verify
```

It adds the feature to the code you have by then, as one commit.

## Project Structure

```
apps/
  web/         # Next.js web app
  mobile/      # Expo/React Native mobile app (optional)
  extension/   # WXT Chrome extension (optional)
  desktop/     # Electron desktop app (optional)
  cli/         # The init-cli command: the contract's procedures from a shell (optional)
packages/
  permissions/ # Client-safe auth helpers: role permissions, slugify
  contract/    # oRPC contract shared by server and clients
  service/     # oRPC implementation + better-auth
  db/          # Drizzle schema + local Supabase config
  ui/          # Shared React components
  init/        # @kyh/init, the command that makes projects. Not in yours
```

## Work on init itself

To run this repository with every feature on:

```sh
git clone https://github.com/kyh/init && cd init
pnpm install && pnpm bootstrap --yes  # writes .env, starts Postgres, pushes the schema, seeds a user
pnpm dev:web                          # http://localhost:3000
```

Sign in as `dev@init.local` with the code that `pnpm sign-in-code` prints. [`AGENTS.md`](./AGENTS.md) has the rest: the commands, how the code is laid out, and how to check a change.

[`packages/init/AGENTS.md`](./packages/init/AGENTS.md) says how to keep a feature optional, and how to make a trial project from your changes. `pnpm teardown ../my-app` deletes a trial: it lists the GitHub repository, local databases and folder, and deletes them once you type the name.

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

## License

Licensed under the [MIT license](https://github.com/kyh/init/blob/main/LICENSE).
