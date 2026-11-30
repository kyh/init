# Practices

Every convention in this repo follows a tool's own documented practice. These files say which one, where it lives here, and link the page that backs it.

| File                             | Covers                                                          |
| -------------------------------- | --------------------------------------------------------------- |
| [tooling.md](tooling.md)         | pnpm, Turborepo, TypeScript, oxlint, GitHub Actions, agent docs |
| [drizzle.md](drizzle.md)         | Schema flow, connections, the Turso lane                        |
| [better-auth.md](better-auth.md) | Auth instance, base URL, rate limiting                          |
| [orpc.md](orpc.md)               | Contract, handler, clients, retries                             |
| [nextjs.md](nextjs.md)           | Typed routes, headers, content negotiation                      |
| [ui.md](ui.md)                   | Tailwind, shadcn, motion                                        |
| [testing.md](testing.md)         | Runner, database suites, helpers                                |

## Rules

- **No row without a link.** A practice is listed only with the upstream page that documents it. Where upstream is silent, the row says so and names what the choice rests on instead.
- **Change the row with the code.** Adopting, dropping or changing a convention changes its row in the same commit.
- **Upstream wins.** When a tool's guide and this repo disagree, the repo is wrong until a row here says why it differs.
- **Forks inherit this folder.** A project built from this template keeps these files and adds rows for what it adds.
