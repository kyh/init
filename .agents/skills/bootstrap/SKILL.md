---
name: bootstrap
description: Turns a fresh copy of init into the user's own project, from the first questions to its GitHub repo and cloud setup. Use when starting a new project from init, or when `pnpm bootstrap` opens you.
---

# Bootstrap a project from init

A script does what is the same every time, and you do what takes judgment. `pnpm bootstrap` takes the user's answers, makes a folder for the **project**, removes what they turned down, renames the rest, installs, sets up the database, runs `pnpm verify` and creates the GitHub repository. You then make it theirs: copy, whatever failed, and the cloud. At the end the project keeps nothing of init but its code. Finish each step before the next. Commands and flags live in `pnpm bootstrap --help`, `package.json`, `AGENTS.md` and the linked docs: read them there.

Your own sandbox may protect `.agents` and `.git`, or block the network, as Codex's does by default. The script writes to both and installs packages, so ask the user to approve running it outside the sandbox.

## What gets set up

| What                                           | Who makes it                                    |
| ---------------------------------------------- | ----------------------------------------------- |
| The folder: init's code, trimmed and renamed   | The script                                      |
| A local Postgres database, with a seeded login | The script                                      |
| A GitHub repository                            | The script, under the name they agreed to       |
| A cloud environment                            | You propose it, they approve; or they reuse one |
| A Claude project                               | The user, from the values you hand them         |

## 1. See where it stands

Run `pnpm install`, then `pnpm bootstrap --status`. It prints the answers, each of the script's steps with ✓ when it is done, and what comes next.

- **No project started here**: go on to step 2. If the user wants to work on init itself, run `pnpm bootstrap --yes` and stop.
- **A step has no ✓**: go to _When a step fails_, under step 3.
- **Every step has ✓**: the user ran the script and it opened you. Go to step 4.

## 2. Ask once

Ask everything in one go, with your question tool if you have one, and skip what they have already told you:

- **Name**, and one sentence on what it does and for whom.
- **Apps to keep**, besides the web app, which always stays because it serves the API: mobile (Expo), desktop (Electron), browser extension (WXT), command line (CLI). Suggest none unless the sentence calls for one: they can be copied back from init later.
- **Billing**, on or off: Stripe subscriptions, with a plan page, one Pro plan and its webhook. Suggest off unless they will charge at launch, and say that it can be copied back from init later.
- **Marketing site**, on or off: the home page, its waitlist, and the about and contact pages. Suggest on for a product that strangers will find, off for an internal tool. Off, `/` opens the dashboard, or sign-in for a visitor who is signed out.
- **MCP server**, on or off: `/mcp`, where Claude, ChatGPT and other AI apps sign a person in over OAuth and do what that person can. Suggest on if people would use the product from an AI app, off otherwise: it brings sign-in for outside apps, with eight tables of its own. Off, the web app, the API and the command still work.
- **Docs site**, on or off: `/docs`, with search. Suggest on for a product whose users or developers read docs, off otherwise. On, it starts with one empty page; `init` keeps init's own pages as a base instead, which only the multi-tenant version has. With docs, marketing and legal pages all off, no page is public, so `/llms.txt`, the sitemap and the Markdown versions of pages go too.
- **Legal pages**, on or off: terms and a privacy policy, which the sign-in forms link. Suggest on if anyone outside their own team will sign up, off for an internal tool. They are init's owner's, so the user must replace the text before launch.
- **Tenancy.** _Multi_: people share work in organizations, with roles, invitations and billing per organization. _Single_: each person has only their own data. Suggest single unless teams will share data. Going from single to multi later is a rewrite of every table and URL, so say that. If everyone should see the same rows, as in an internal tool, that is single too: step 4 says what to change.
- **GitHub**: which account or organization, and private (suggest this) or public.

Then show them the list above with their own names filled in, so they know what will exist.

_Done when_ you have an answer, or a default you told them about, for each one, and they have seen the list.

## 3. Run the script

Pass every answer as a flag: `pnpm bootstrap --name <name> --about "<sentence>" …`. `--help` lists them. It checks the answers before it makes anything, and names each one it can't use.

It can take ten minutes when it has to download Postgres, longer than some tools let a command run: run it in the background if yours has a limit. In a clone of init, it leaves the clone alone and makes the project beside it, in `../<name>`. **Work in that folder from here on.**

### When a step fails

The script keeps its progress, so nothing is lost. Read what it printed, fix the cause, **commit the fix**, and run `pnpm bootstrap` again in the project's folder, without flags: it goes on from the first step that isn't done. A step that was cut off starts again from the last commit, and what wasn't committed goes to `git stash`.

- **The removal** stops before it changes anything when init's code no longer has the text it looks for, and names the edit. Correct that edit in `scripts/targets.ts`.
- **`pnpm verify`** and **GitHub** don't hold up the rest. Fix what `verify` found. If the repository can't be created, give the user the exact commands.

_Done when_ `pnpm bootstrap --status` shows ✓ for every step.

## 4. Make it theirs

The script has already put the project's name, repository, bundle IDs, seeded email address and README in place, and removed the lines of `AGENTS.md` and the `practices-*` skills that were about init or about what they don't want. What is left takes judgment.

First the **prose**. `--status` prints a command that lists each line still mentioning init, its owner, or what was removed, outside tests. Expect a handful, more if they kept a marketing site, legal pages or init's docs. No check catches these, so read every one and fix what is no longer true. Some point at a file that is gone: point them at another example, or drop the pointer.

Then what only the user's answers can fill:

- **`apps/web/src/lib/site-config.ts`** still names init's owner: author, contact address and social links. So does the site's footer. If they kept the legal pages, put the new contact address in `privacy.mdx` and `terms.mdx` too: a test keeps them equal.
- **`<name>.example.com`** stands in for the production address, in the desktop and mobile apps, the CLI and the legal pages. Put in the real one once they have it.
- **`OWNER/<name>`** stands in for the repository, if they chose to have none.
- **Icons and share images** show init's rocket: `apps/web/public`, `apps/*/assets`, and the text in `site-config.ts` that describes them.
- **The quote beside the sign-in form**, in `apps/web/src/app/(auth)/layout.tsx`, is Lorem Ipsum. Write a line about the product, or remove the panel.
- **Links to a private repository** are dead for everyone else. Remove them, and have the contact page offer the email address alone.

Keep `LICENSE`: MIT requires init's notice to stay. `@kyh/tsconfig` is a published package, so it stays too.

If they kept the marketing site, its pages sell init: rewrite them from the user's sentence. `site-pages.test.ts` pins some of the wording, so change it along with a page.

If they kept the legal pages, `privacy.mdx` and `terms.mdx` speak for init's owner. Leave the rest of them to the user, and tell them that both must be replaced before launch. `legal-pages.test.ts` pins their headings, links and dates, and needs the same change then. If they removed them, tell the user that they need both before anyone outside their own team signs up.

If everyone should see the same rows in a single-tenant project, leave the person out of the `where` clauses, and keep `userId` only to say who made a row. Then ask who may sign up, because today anyone can.

_Done when_ every remaining match is one you can name a reason for.

## 5. Prove it runs

Run each gate `AGENTS.md` describes, on the project as it now is: `verify`, a production build, then `smoke` and every `e2e` flow this machine can drive against the dev server. Run them one after the other: a build and `verify` at once overwrite each other's types. `e2e` drives the Chromium that this version of `playwright-core` expects: if it isn't installed, set `E2E_CHROMIUM` to another, or ask before you run `pnpm exec playwright-core install chromium`.

_Done when_ all of them pass. Show the user a screenshot of their app from `.evidence/`.

## 6. Push

Commit and push. If the script couldn't make the repository, do that first.

_Done when_ your changes are on GitHub's default branch, or the user chose to have no repository.

## 7. Set up the cloud

Set it up for the agent you are, unless they asked for the other one or both:

- Claude: follow [references/claude-cloud.md](references/claude-cloud.md).
- Codex: follow [references/codex-cloud.md](references/codex-cloud.md).

_Done when_ the reference you followed says so.

## 8. Cut the tie to init

Commit everything, then run `pnpm bootstrap --finish`. It removes this skill and the script, commits and pushes. `pnpm bootstrap` stays, but only to provision a new clone or branch. It lists the lines that still mention the skill: fix them, run `pnpm verify` once more, commit and push.

_Done when_ the default branch on GitHub no longer has `.agents/skills/bootstrap`, and `git remote -v` names only the project's own repository.

## Finish

Give the user one list, with links, of everything that now exists: the folder, the repository, the cloud environment and the Claude project. Add, briefly: what was removed, what each gate showed, and what is still theirs to do (the legal pages, if they kept them, the production address, hosting, keys for production in `.env.example`).
