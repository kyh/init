---
name: bootstrap
description: Makes a new project from init with only the features it needs, up to its GitHub repo and cloud setup if they want those, or adds a feature to one made before. Use when starting a new project from init, when `@kyh/init` opens you, or when changing which features init offers.
---

# Make a project from init

A script does what is the same every time, and you do what takes judgment. `pnpm dlx @kyh/init <name>` writes a new folder, the **project**, with the user's name on it and no optional feature but the ones they asked for. It commits that, installs, sets up the database, and runs `pnpm verify`. It creates a GitHub repository only when asked to. You then make it theirs: copy, whatever failed, and the cloud. The project keeps nothing of init but its code. Finish each step before the next. Commands and flags live in `pnpm dlx @kyh/init --help`, `package.json`, `AGENTS.md` and the linked docs: read them there.

- **Adding a feature to a project made before?** Go to [Add a feature later](#add-a-feature-later).
- **Changing init itself?** [references/features.md](references/features.md) says how to keep a feature optional.
- **The script just opened you?** The project is made. If it printed commands that are left, fix the cause and run those first, then start at step 3.

Your own sandbox may protect `.git`, or block the network, as Codex's does by default. The script writes outside of this folder and installs packages, so ask the user to approve running it outside the sandbox.

This command is the only way to make a project: don't clone init, or copy files out of it.

## 1. Ask once

In the folder that the project should go in, list what it can have:

```sh
pnpm dlx @kyh/init features --json
```

Without any of them, a project is sign-in by email code, an API with its OpenAPI document, a dashboard with example todos, an account page and a database.

Ask everything in one go, with your question tool if you have one, and skip what they have already told you:

- **Name**, and one sentence on what it does and for whom.
- **Features.** Say what each adds, in the words of the list, and what you suggest for this product and why. The default is none: name one in `--with` only when they asked for it or said yes to it, because `add` can bring it in later. The exception is `organizations`, which decides who owns every row, so settle it now. If everyone should see the same rows, as in an internal tool, leave it out: step 3 says what to change.
- **GitHub**, whether they want a repository now. The default is no: everything up to step 5 works on this machine alone. If yes, which account or organization, and private (suggest this) or public.

_Done when_ you have an answer, or a default you told them about, for each one.

## 2. Make it

Check the answers first. This makes nothing, and names everything that is wrong or missing at once:

```sh
pnpm dlx @kyh/init <name> --about "<sentence>" --dry-run
```

Add `--with <features>`, with commas between them, when they want any, and `--github <owner/name>` when they want a repository.

Show the user what it prints: that is what will exist. Then run the same line without `--dry-run`. It can take ten minutes when it has to download Postgres, longer than some tools let a command run: run it in the background if yours has a limit. **Work in the folder it made from here on.** It keeps a clone of init in `~/.cache/kyh-init`, which has the files that this skill links to: leave it alone.

- **"Nothing was made"**: it left nothing behind. Fix what it says and run it again.
- **A later step failed**: the project is there and complete, and the script prints the commands that are left. Fix the cause in the project, commit, and run them.

_Done when_ it says the project is ready, or every command it left has passed.

## 3. Make it theirs

The script has already put the project's name, repository, bundle IDs, seeded email address and README in place, and nothing in it is about a feature they left out. What is left still speaks for init's owner:

```sh
git grep -niE "kyh|kaiyu|lorem|rocket|example\.com|OWNER/" -- ':!pnpm-lock.yaml' ':!*.test.ts'
```

- **`apps/web/src/lib/site-config.ts`** still names init's owner: author, contact address and social links. So does the site's footer. If they took the legal pages, put the new contact address in `privacy.mdx` and `terms.mdx` too: a test keeps them equal.
- **`<name>.example.com`** stands in for the production address, in the desktop and mobile apps, the CLI and the legal pages. Put in the real one once they have it.
- **`OWNER/<name>`** stands in for the repository, if they chose to have none.
- **Icons and share images** show init's rocket: `apps/web/public`, `apps/*/assets`, and the text in `site-config.ts` that describes them.
- **The quote beside the sign-in form**, in `apps/web/src/app/(auth)/layout.tsx`, is Lorem Ipsum. Write a line about the product, or remove the panel.
- **Links to a private repository** are dead for everyone else. Remove them, and have the contact page offer the email address alone.

Keep `LICENSE`: MIT requires init's notice to stay. `@kyh/tsconfig` is a published package, so it stays too.

If they took the marketing site, its pages sell init: rewrite them from the user's sentence. `site-pages.test.ts` pins some of the wording, so change it along with a page.

If they took the legal pages, `privacy.mdx` and `terms.mdx` speak for init's owner. Leave the rest of them to the user, and tell them that both must be replaced before launch. `legal-pages.test.ts` pins their headings, links and dates, and needs the same change then. If they left them out, tell the user that they need both before anyone outside their own team signs up.

If they took init's docs, every page describes init, features they left out included: rewrite or delete each one.

If everyone should see the same rows, leave `ownerId` out of the `where` clauses, and keep it only to say who made a row. Then ask who may sign up, because today anyone can.

_Done when_ every remaining match is one you can name a reason for.

## 4. Prove it runs

Run each gate `AGENTS.md` describes, on the project as it now is: `verify`, a production build, then `smoke` and every `e2e` flow this machine can drive against the dev server. Run them one after the other: a build and `verify` at once overwrite each other's types. `e2e` drives the Chromium that this version of `playwright-core` expects: if it isn't installed, set `E2E_CHROMIUM` to another, or ask before you run `pnpm exec playwright-core install chromium`.

_Done when_ all of them pass. Show the user a screenshot of their app from `.evidence/`.

## 5. Commit, and push if there is a repository

Commit. Without a repository, stop there: the project is complete on this machine, so skip step 6 too, which needs one.

With one, push. If the script couldn't make it, run the `gh repo create` line it printed first.

If they want one later, replace `OWNER/<name>` in the project, commit, and run `gh repo create <owner/name> --private --source=. --remote=origin --push`.

_Done when_ your changes are committed, and on GitHub's default branch if there is a repository.

## 6. Set up the cloud

Only with a repository. Set it up for the agent you are, unless they asked for the other one or both:

- Claude: follow [references/claude-cloud.md](references/claude-cloud.md).
- Codex: follow [references/codex-cloud.md](references/codex-cloud.md).

_Done when_ the reference you followed says so.

## Finish

Give the user one list, with links, of everything that now exists: the folder and, if they were made, the repository, the cloud environment and the Claude project. Add, briefly: which features it has, what each gate showed, and what is still theirs to do (the legal pages, if they took them, the production address, hosting, keys for production in `.env.example`).

## Add a feature later

On a branch of the project with nothing uncommitted:

```sh
pnpm dlx @kyh/init add billing --project .
```

It looks up which init the project came from, in the message of its first commit, makes the project from that init with and without the feature, and applies the difference as one commit. So the project's own changes stay, and nothing else that changed in init since comes along. When both touched the same lines, it lists the files, which hold git's usual conflict markers, and the commands to run once you have settled them: keep what the project does, and fit the feature in.

Then `pnpm db:push && pnpm verify` in the project, look at the feature with `pnpm e2e`, and say which keys in `.env.example` it needs in production.

**`organizations` changes who owns every row.** The code merges like any other feature, but a project with data needs a plan for it first: an organization for each person, and each row's `owner_id` moved from the person to that organization. A schema push can't do that. Agree on it with the user before you touch a database with real rows.

_Done when_ the project's gates pass with the feature on.
