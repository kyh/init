# Tooling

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
| The web build's cache key includes the root `.env` and `.env.local`, since the build loads them.                      | `apps/web/turbo.json`              | [Configuration: inputs](https://turborepo.dev/docs/reference/configuration)           |
| Server env keys are declared in `globalEnv`; `env.test.ts` holds the list equal to the env schema and `.env.example`. | `turbo.json`                       | [Configuration: globalEnv](https://turborepo.dev/docs/reference/configuration)        |

## TypeScript

| Practice                                                                                                              | Where                                              | Upstream                                                              |
| --------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------- |
| Every workspace tsconfig states `types`: `["node"]` where the program runs on Node, `[]` where it must not assume it. | each `tsconfig.json`                               | [TSConfig: types](https://www.typescriptlang.org/tsconfig/types.html) |
| The editor runs the TypeScript 7 native language server from the workspace.                                           | `.vscode/settings.json`, `.vscode/extensions.json` | [typescript-go](https://github.com/microsoft/typescript-go)           |

## Node as the TypeScript runner

| Practice                                                                                                                                                                                                                                                                                                                                              | Where                                                                 | Upstream                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Scripts and tests run on plain `node`; type stripping is on by default and stable since Node 24.12. No `tsx`, loader or build step.                                                                                                                                                                                                                   | root, `packages/*` and `apps/desktop` scripts                         | [Node.js: TypeScript](https://nodejs.org/api/typescript.html)             |
| Workspaces Node runs set `module` and `moduleResolution` to `NodeNext`, with `allowImportingTsExtensions`, `erasableSyntaxOnly` and `verbatimModuleSyntax`, from the tsconfig Node's guide recommends. `allowImportingTsExtensions` stands in for its `rewriteRelativeImportExtensions`, since nothing here is emitted. Relative imports carry `.ts`. | `tsconfig.json` in `packages/{contract,db,permissions,service}`, root | [Node.js: TypeScript](https://nodejs.org/api/typescript.html)             |
| `tsx` stays where Node cannot run the program: `.tsx` files and tsconfig `paths` aliases, both unsupported by type stripping. That is `apps/web` only.                                                                                                                                                                                                | `apps/web/package.json`                                               | [Node.js: TypeScript](https://nodejs.org/api/typescript.html)             |
| Scripts still load env files through `dotenv-cli`, not `node --env-file`: the non-node tools (`drizzle-kit`, `next`, `supabase`) need it anyway, and the two loaders order files oppositely.                                                                                                                                                          | `with-env` scripts                                                    | [Node.js CLI: --env-file](https://nodejs.org/api/cli.html#--env-filefile) |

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

| Practice                                                                                                                                             | Where                                       | Upstream                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------- |
| `AGENTS.md` is the only instruction file. There is no `CLAUDE.md`: Claude Code reads `AGENTS.md` natively, and ignores it when a `CLAUDE.md` exists. | `AGENTS.md`                                 | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
| A workspace with rules of its own carries a nested `AGENTS.md`, loaded when an agent works there.                                                    | `apps/*/AGENTS.md`, `packages/ui/AGENTS.md` | [Claude Code: memory](https://code.claude.com/docs/en/memory) |
