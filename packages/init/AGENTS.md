# packages/init

`@kyh/init`, the command that makes projects from init. Root `AGENTS.md` holds everything shared; this file is what only matters here, and how to keep a feature of init optional.

- `src/main.ts` is all that is published. It keeps a clone of init's `main` and runs `generator/cli.ts` there, so a change to anything else reaches people once it is on `main`.
- `generator/` asks or reads the answers, writes the project, and hands it to a coding agent. `prompt.ts` has every word an agent gets: what to ask first, which `--help` prints, and what is left once the project is made. The CLI opens Claude Code or Codex with that, or prints it when an agent or a script ran it. Keep it true for a project without each feature.
- `without/` has the files that replace another when a feature is off.

## How a project is made

init is one app that runs with everything on. `pnpm dlx @kyh/init <name>` copies it from `main`, leaves out what a project didn't ask for, and renames the rest. So the code you edit here is the code projects get, and nothing is a template. `generator/features.ts` lists the features: what each adds, when to suggest it, and which files are its own.

## Where a feature's code goes

Put it in the first of these that fits:

1. **A folder or file of its own**, listed under the feature's `owns`. It needs no marks, so aim for this.
2. **One entry in a list** that the app loops over: a sidebar page, a router, a plugin, an e2e flow. Mark that line.
3. **A marked block** in a shared file.
4. **A variant**, when a file reads differently without the feature from top to bottom: `without/<feature>/<same path>` replaces it. Few files should need this, because nothing keeps the two alike but the checks.

A file that several features need goes in `SHARED`, with the features that keep it. JSON has no comments, so its keys and list items go in `JSON_RULES`. Unused catalog entries, and imports that nothing uses any more, are dropped for you.

## Marks

A mark is a comment that says which feature a line is for:

```ts
billing: billingContract, // if: billing

// if: organizations
const owner = organization;
// else: const owner = user;
// end: organizations
```

- `if:` at the end of a line covers that line. On its own line it covers everything down to its `end:`, which repeats the same words.
- `else:` lines, inside a block, are what a project without the feature gets in its place. They are comments here, so nothing checks them until a project is made.
- `or` and `and` combine features: `if: docs or marketing`. There is no `not`: init has every feature on, so code for when one is off is an `else:`.
- Every kind of file uses its own comments: `# if: x` in YAML and `.env.example`, `/* if: x */` in CSS, `<!-- if: x -->` in Markdown, `{/* if: x */}` in MDX. Markdown can mark part of a line too: `Web<!-- if: mobile --> and mobile<!-- end: mobile -->`.
- Between JSX tags, wrap the comment in braces on lines of their own: `{`, `// if: x`, `}`.
- Don't put a mark inside a TSDoc block or a template literal. Reword the text so that it is true either way, or move that line to a list.
- `if: init` is for what no project gets, such as this package. Projects carry nothing that only init's owner uses. A path of init's own goes under `init` in `SHARED`, and a file that stands in for it in `without/init/`.

`organizations` is the one that reaches into the data. The `scope.ts` files, in `packages/contract/src` and `packages/service/src`, are where a request learns whose rows it works on: an organization's, or a person's own. Code for a feature reads `context.scope.id` and `useScope()`, writes `ownerId`, and never asks which it is.

## Add a feature

1. Build it in init, following the list above, and mark as you go.
2. Add it to `DEFINED` in `generator/features.ts`. If an agent has something to do about it in a new project, say so in `generator/prompt.ts`. `words` is a pattern for lines about it, and a project without it may have none.
3. Add it to the list of projects in `.github/workflows/ci.yml`, and to the table in `README.md`.
4. Run `pnpm test`. It makes every project with one feature only, and with one left out, in memory. It fails on a mark that doesn't pair up, a path or JSON key that is gone, and a line about a feature that isn't there.
5. Make the two that matter and let them check themselves. Commit, then `pnpm exec node packages/init/generator/cli.ts trial --with <feature> --github none …` does what `@kyh/init` does with the code of this checkout. Run it again with `--with all,-<feature>`. Types, lint, unused code and tests all run there. Look at the pages with `pnpm e2e` when the feature has any. Then, in the trial, `pnpm -F db exec supabase stack destroy --yes` deletes its local database, and the folder can go.

## What stays the same

`@kyh/init`, `add` and `rename` run `generator/cli.ts` by its path, so that can't move. `add` and `rename` check out the init that a project came from and run `render` there, with the answers that the project's history records. So the flags of `render`, the `Init-Commit:` and `Init-Answers:` lines, and the answers' shape have to keep working in every later version.

It moved once, in January 2027, from `.agents/skills/bootstrap/scripts/bootstrap.ts`. `add` still looks there, in the older inits that projects came from. `@kyh/init` 0.1.1 and older run that path in a clone of main, so they no longer work.
