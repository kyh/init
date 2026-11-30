---
name: practices-tooling
description: How this repo does Tooling and the public docs each convention follows (pnpm, Turborepo, TypeScript and tsconfig, Node as the script runner, oxlint, GitHub Actions and agent instruction files). Use before changing package.json scripts, pnpm-workspace.yaml, turbo.json, a tsconfig, the lint config, a workflow or AGENTS.md, so the change follows the current upstream guide.
---

# Tooling practices

How this repo does it, and the public guide each choice follows. Each row is a convention, where it lives, and the upstream page that documents it.

- **Read the linked page before you build.** The link is the source of truth, not the row. If upstream has moved on, follow upstream and update the row.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **No row without a link.** Where upstream is silent, the row says what the choice rests on instead.

## pnpm

| Practice                                                                                                                           | Where                 | Upstream                                                                                                                |
| ---------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| One default catalog holds every version two or more workspaces share. `catalogPrune` drops an entry no manifest uses.              | `pnpm-workspace.yaml` | [Settings: catalogPrune](https://pnpm.io/settings/other#catalogprune)                                                   |
| Releases wait 24 hours. The age is set explicitly, which makes it strict: pnpm fails rather than fall back to a too-new version.   | `pnpm-workspace.yaml` | [Settings: minimumReleaseAgeStrict](https://pnpm.io/settings/dependency-resolution#minimumreleaseagestrict)             |
| An exception is an exact version under `minimumReleaseAgeExclude`. `minimumReleaseAgeExcludePrune` removes it once it has aged in. | `pnpm-workspace.yaml` | [Settings: minimumReleaseAgeExcludePrune](https://pnpm.io/settings/dependency-resolution#minimumreleaseageexcludeprune) |

## Turborepo

| Practice                                                                                                              | Where                              | Upstream                                                                              |
| --------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------- |
| Code generation is its own cached task, `generate`, that `typecheck` depends on (`next typegen`, `wxt prepare`).      | `turbo.json`, per-app `turbo.json` | [Package configurations](https://turborepo.dev/docs/reference/package-configurations) |
| The web build's cache key includes the root `.env` and `.env.database`, since the build loads them.                   | `apps/web/turbo.json`              | [Configuration: inputs](https://turborepo.dev/docs/reference/configuration)           |
| Server env keys are declared in `globalEnv`; `env.test.ts` holds the list equal to the env schema and `.env.example`. | `turbo.json`                       | [Configuration: globalEnv](https://turborepo.dev/docs/reference/configuration)        |

## TypeScript

| Practice                                                                                                              | Where                                              | Upstream                                                              |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------- |
| Every workspace tsconfig states `types`: `["node"]` where the program runs on Node, `[]` where it must not assume it. | each `tsconfig.json`                               | [TSConfig: types](https://www.typescriptlang.org/tsconfig/types.html) |
| The editor runs the TypeScript 7 native language server from the workspace.                                           | `.vscode/settings.json`, `.vscode/extensions.json` | [typescript-go](https://github.com/microsoft/typescript-go)           |

## Node as the TypeScript runner

| Practice                                                                                                                                                                                                                                                                                      | Where                                                                                                                | Upstream                                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `engines.node` names one major, `26.x`, the current LTS. Vercel reads only the major and deploys its latest release; CI installs the same major.                                                                                                                                              | `package.json`, `.github/workflows/*.yml`                                                                            | [Vercel: Node.js versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) |
| pnpm installs that Node itself and runs scripts on it, so a machine's default Node doesn't matter: `devEngines.runtime` names it with `onFail: "warn"` (npm reads the field too, and would refuse to run), and `runtimeOnFail: download` makes pnpm fetch it.                                 | `package.json`, `pnpm-workspace.yaml`                                                                                | [package.json: devEngines.runtime](https://pnpm.io/package_json#devenginesruntime)              |
| Scripts and tests run on plain `node`; type stripping is on by default and stable since Node 24.12. No `tsx`, loader or build step.                                                                                                                                                           | root, `packages/*` and `apps/desktop` scripts                                                                        | [Node.js: TypeScript](https://nodejs.org/api/typescript.html)                                   |
| Workspaces Node runs extend `@kyh/tsconfig/node.json`: the tsconfig Node's guide recommends (`NodeNext`, `rewriteRelativeImportExtensions`, `erasableSyntaxOnly`, `verbatimModuleSyntax`). Relative imports carry `.ts`. Browser workspaces extend `@kyh/tsconfig/dom.json` for the DOM libs. | `tsconfig.json` in `packages/{contract,db,permissions,service}`, root; `apps/{web,extension,desktop}`, `packages/ui` | [Node.js: TypeScript](https://nodejs.org/api/typescript.html)                                   |
| `tsx` stays where Node cannot run the program: `.tsx` files and tsconfig `paths` aliases, both unsupported by type stripping. That is `apps/web` only.                                                                                                                                        | `apps/web/package.json`                                                                                              | [Node.js: TypeScript](https://nodejs.org/api/typescript.html)                                   |
| Scripts still load env files through `dotenv-cli`, not `node --env-file`: the non-node tools (`drizzle-kit`, `next`, `supabase`) need it anyway, and the two loaders order files oppositely.                                                                                                  | `with-env` scripts                                                                                                   | [Node.js CLI: --env-file](https://nodejs.org/api/cli.html#--env-filefile)                       |

## oxlint

| Practice                                                                                                                                                                                            | Where              | Upstream                                                                                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Type assertions are banned (`assertionStyle: "never"`); `as const` and `satisfies` remain. The preset's safety-comment rule is off because every assertion it would comment on is already an error. | `oxlint.config.ts` | [consistent-type-assertions](https://oxc.rs/docs/guide/usage/linter/rules/typescript/consistent-type-assertions.html)   |
| A `switch` over a union is exhaustive when it names every member or has a `default`.                                                                                                                | `oxlint.config.ts` | [switch-exhaustiveness-check](https://oxc.rs/docs/guide/usage/linter/rules/typescript/switch-exhaustiveness-check.html) |
| Strictness lives in config `options` (`denyWarnings`, `reportUnusedDisableDirectives`, `typeAware`), so the CLI, `lint:fix` and the editor agree.                                                   | `oxlint.config.ts` | [Config file reference](https://oxc.rs/docs/guide/usage/linter/config-file-reference.html)                              |
| Package walls are `no-restricted-imports` overrides per directory.                                                                                                                                  | `oxlint.config.ts` | [no-restricted-imports](https://oxc.rs/docs/guide/usage/linter/rules/eslint/no-restricted-imports.html)                 |
| Relative imports carry their extension where Node runs the source (`import/extensions`, type imports included).                                                                                     | `oxlint.config.ts` | [import/extensions](https://oxc.rs/docs/guide/usage/linter/rules/import/extensions.html)                                |

## GitHub Actions

| Practice                                                        | Where                      | Upstream                                                                                                                       |
| --------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| CI runs with a read-only token (`permissions: contents: read`). | `.github/workflows/ci.yml` | [Workflow syntax: permissions](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax#permissions) |
| Checkout does not persist credentials; no CI step pushes.       | `.github/workflows/ci.yml` | [actions/checkout](https://github.com/actions/checkout)                                                                        |

## Agent instructions

| Practice                                                                                                                                                                                                                                                                                                          | Where                                       | Upstream                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------- |
| `AGENTS.md` is the only instruction file. There is no `CLAUDE.md`: Claude Code reads `AGENTS.md` natively (v2.1.277 or later), and ignores it when a `CLAUDE.md`, `.claude/CLAUDE.md` or `CLAUDE.local.md` sits in the working directory or above, so a personal `CLAUDE.local.md` stops `AGENTS.md` loading too. | `AGENTS.md`                                 | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
| A workspace with rules of its own carries a nested `AGENTS.md`, loaded when an agent works there.                                                                                                                                                                                                                 | `apps/*/AGENTS.md`, `packages/ui/AGENTS.md` | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
