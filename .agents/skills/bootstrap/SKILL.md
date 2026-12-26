---
name: bootstrap
description: Turns a fresh copy of init into the user's own project. Asks for a name, the apps to keep, billing, a marketing site and single or multi-tenant, removes the rest, provisions and proves it, then creates its GitHub repo, cloud environment and Claude project, and lists it all. Use when starting a new project from init, or when `pnpm bootstrap` opens you.
---

# Bootstrap a project from init

A script does what is the same every time, and you do what takes judgment. `pnpm bootstrap` takes the user's answers, makes a folder for the **project**, removes what they turned down, installs, sets up the database, runs `pnpm verify` and creates the GitHub repository. You then make it theirs: names, copy, whatever failed, and the cloud. Finish each step before the next. Commands and flags live in `pnpm bootstrap --help`, `package.json`, `AGENTS.md` and the linked docs: read them there.

Your own sandbox may protect `.agents` and `.git`, or block the network, as Codex's does by default. The script writes to both and installs packages, so ask the user to approve running it outside the sandbox.

## What gets set up

| What                                           | Who makes it                                    | What removes it                                |
| ---------------------------------------------- | ----------------------------------------------- | ---------------------------------------------- |
| The folder: init's code, trimmed and renamed   | The script                                      | The user, last                                 |
| A local Postgres database, with a seeded login | The script                                      | `pnpm teardown`                                |
| A GitHub repository                            | The script, under the name they agreed to       | `pnpm teardown`                                |
| A cloud environment                            | You propose it, they approve; or they reuse one | The user, from the link `pnpm teardown` prints |
| A Claude project                               | The user, from the values you hand them         | The user, from the link `pnpm teardown` prints |

`setup.json`, at the root, records what exists outside the folder, so that `pnpm teardown` can list it and delete it. `scripts/teardown-plan.ts` has its shape: `github` is the repository as `owner/name`, and `byHand` holds each thing only the user can remove, with the page to open and what to click there. **Write each entry as soon as the thing exists**, and only for things this run made: a teardown must never reach something that other projects use.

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
- **Marketing site**, on or off: the home page, its waitlist, and the about, contact, privacy and terms pages. Suggest on for a product that strangers will find, off for an internal tool. Off, `/` opens the dashboard, or sign-in for a visitor who is signed out.
- **Tenancy.** _Multi_: people share work in organizations, with roles, invitations and billing per organization. _Single_: each person has only their own data. Suggest single unless teams will share data. Going from single to multi later is a rewrite of every table and URL, so say that. If everyone should see the same rows, as in an internal tool, that is single too: step 4 says what to change.
- **GitHub**: which account or organization, and private (suggest this) or public.

Then show them the list above with their own names filled in, so they know what will exist and that `pnpm teardown` undoes it.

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

First the **prose** that the script leaves alone. `--status` prints a command that lists each line still mentioning what was removed: `AGENTS.md`, the `practices-*` skills, READMEs, page copy. No check catches these, so read every one and fix what is no longer true. Some point at a file that is gone: point them at another example, or drop the pointer.

Find init's identity and replace all of it. `apps/web/src/lib/site-config.ts` is the centre; the rest turns up in `git grep -iw` for `init`, `kyh`, `kaiyu` and `kaiyuhsu`, and `git grep INIT_`. Look for: app names and bundle IDs, production URLs, contact details and social links, the seeded email address (scripts and tests share it), the CLI's name, `project_id` in the Supabase config, icons and share images. Keep `LICENSE`: MIT requires init's notice to stay. `@kyh/tsconfig` is a published package, so it stays too.

These are easy to miss, because every check passes with them in place:

- `.env.example` names init's own Blob store. Delete those lines, or put the project's own ids there: `AGENTS.md`, under Cloud sessions, says how.
- The quote beside the sign-in form, in `apps/web/src/app/(auth)/layout.tsx`, is Lorem Ipsum. Write a line about the product, or remove the panel.
- If the repository is private, the site's links to it and to its issues are dead for everyone else. Remove them, and have the contact page offer the email address alone.

If they kept the marketing site: its pages sell init, and `privacy.mdx` and `terms.mdx` speak for init's owner. Rewrite the marketing pages from the user's sentence. Leave the two legal pages to the user, and tell them that both must be replaced before launch. `site-pages.test.ts` pins init's wording of these pages: its headings, its repository links, its dates. Change the test along with a page, and tell the user that it will need the same when they replace the legal ones.

If they removed it, the sign-in forms no longer link any terms or privacy policy. Tell the user that they need both before anyone outside their own team signs up.

If everyone should see the same rows in a single-tenant project, leave the person out of the `where` clauses, and keep `userId` only to say who made a row. Then ask who may sign up, because today anyone can.

_Done when_ every remaining match is one you can name a reason for.

## 5. Prove it runs

Run each gate `AGENTS.md` describes, on the project as it now is: `verify`, a production build, then `smoke` and every `e2e` flow this machine can drive against the dev server. Run them one after the other: a build and `verify` at once overwrite each other's types.

_Done when_ all of them pass. Show the user a screenshot of their app from `.evidence/`.

## 6. Push

Commit and push. The script made the repository and recorded it in `setup.json`; one that the user had made themselves isn't recorded, so teardown leaves it alone.

_Done when_ your changes are on GitHub's default branch, or the user chose to have no repository.

## 7. Set up the cloud

Set it up for the agent you are, unless they asked for the other one or both:

- Claude: follow [references/claude-cloud.md](references/claude-cloud.md).
- Codex: follow [references/codex-cloud.md](references/codex-cloud.md).

_Done when_ `pnpm teardown` lists everything you or the user made there.

## 8. Remove this skill

Run `pnpm exec node .agents/skills/bootstrap/scripts/trim.ts bootstrap`, then the commands it prints. Fix each line it lists, run `pnpm verify` once more, commit and push. `pnpm bootstrap` stays, to provision a new clone or branch, and so does `pnpm teardown`.

_Done when_ the default branch on GitHub no longer has `.agents/skills/bootstrap`.

## Finish

Run `pnpm teardown` without a name, which only lists, and give the user that list with its links: it is everything that now exists. Add, briefly: what was removed from init, what each gate showed, what is still theirs to do (the legal pages, if they kept them, hosting, keys for production in `.env.example`), and that `pnpm teardown` takes it all down again.

## If they want it gone

Asked to tear the project down, now or later, run `pnpm teardown` and show them the list. Pass `--confirm <name>` only after they have seen it and said yes: it deletes the GitHub repository. Then walk them through what only they can remove.
