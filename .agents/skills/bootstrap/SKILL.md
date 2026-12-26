---
name: bootstrap
description: Turns a fresh copy of init into the user's own project. Asks for a name, the apps to keep, billing, a marketing site and single or multi-tenant, removes the rest, provisions and proves it, then creates its GitHub repo, cloud environment and Claude project, and lists it all. Use when starting a new project from init, or when `pnpm bootstrap` opens you.
---

# Bootstrap a project from init

You turn this copy of init into the user's **project**: their name on it, only the parts they want, proved to run, and ready for their coding agent to work on in the cloud. Finish each step before the next. Commands and flags live in `package.json`, `AGENTS.md` and the linked docs: read them there.

Your own sandbox may protect `.agents` and `.git`, or block the network, as Codex's does by default. These steps write to both and install packages, so ask the user to approve running them outside it. A removal that is cut off halfway leaves a broken copy: undo it with git and repeat the step.

## What you set up

| What                                           | Who makes it                                    | What removes it                                |
| ---------------------------------------------- | ----------------------------------------------- | ---------------------------------------------- |
| The folder: init's code, trimmed and renamed   | You                                             | The user, last                                 |
| A local Postgres database, with a seeded login | You, with `pnpm bootstrap --yes`                | `pnpm teardown`                                |
| A GitHub repository                            | You, once they have agreed to its name          | `pnpm teardown`                                |
| A cloud environment                            | You propose it, they approve; or they reuse one | The user, from the link `pnpm teardown` prints |
| A Claude project                               | The user, from the values you hand them         | The user, from the link `pnpm teardown` prints |

`setup.json`, at the root, records what exists outside the folder, so that `pnpm teardown` can list it and delete it. `scripts/teardown-plan.ts` has its shape: `github` is the repository as `owner/name`, and `byHand` holds each thing only the user can remove, with the page to open and what to click there. **Write each entry as soon as the thing exists**, and only for things this run made: a teardown must never reach something that other projects use.

## 1. Check that this is a copy

Look at `git remote -v` and `git log`. If `origin` is `kyh/init`, ask whether they want a new project or to work on init itself. For init itself, run `pnpm bootstrap --yes` and stop here. For a new project, put a copy of the files, without `.git`, in a new folder with its own `git init`, and work there.

Commit the untouched copy first, so every later step can be read as a diff and undone.

_Done when_ the folder has its own history, one clean commit, and no remote that points at `kyh/init`.

## 2. Ask once

Ask everything in one go, with your question tool if you have one, and skip what they have already told you:

- **Name**, and one sentence on what it does and for whom.
- **Apps to keep**, besides the web app, which always stays because it serves the API: mobile (Expo), desktop (Electron), browser extension (WXT), command line (CLI). Suggest none unless the sentence calls for one: git keeps init's versions within reach.
- **Billing**, on or off: Stripe subscriptions, with a plan page, one Pro plan and its webhook. Suggest off unless they will charge at launch, and say that it can be copied back from init later.
- **Marketing site**, on or off: the home page, its waitlist, and the about, contact, privacy and terms pages. Suggest on for a product that strangers will find, off for an internal tool. Off, `/` opens the dashboard, or sign-in for a visitor who is signed out.
- **Tenancy.** _Multi_: people share work in organizations, with roles, invitations and billing per organization. _Single_: each person has only their own data. Suggest single unless teams will share data. Going from single to multi later is a rewrite of every table and URL, so say that.
- **GitHub**: which account or organization, and private (suggest this) or public.

Then show them the list above with their own names filled in, so they know what will exist and that `pnpm teardown` undoes it.

_Done when_ you have an answer, or a default you told them about, for each one, and they have seen the list.

## 3. Take the version they chose

Init comes in two versions, each a branch of `https://github.com/kyh/init`: `main` is multi-tenant, `single-tenant` is the same app without organizations. A copy that has `packages/contract/src/organization` is the multi-tenant one. If that is what they chose, go on.

Otherwise swap every file for the other branch's. The untouched copy is committed, so nothing is lost:

```sh
git fetch --depth 1 https://github.com/kyh/init single-tenant
git read-tree --reset -u FETCH_HEAD
```

Commit it, and read this skill again from the new files. The single-tenant version comes without init's own documentation, so `docs` is not a target there.

If everyone should see the same rows, as in an internal tool, start from single-tenant too: leave the person out of the `where` clauses, and keep `userId` only to say who made a row. Then ask who may sign up, because today anyone can.

_Done when_ `packages/contract/src/organization` is there for multi-tenant, and gone for single.

## 4. Remove what they don't want

Change only the `name` in the root `package.json` first: the removal script's own test checks init, and skips itself under any other name. Leave every other edit until the script has run, because it finds what to remove by its exact text.

```sh
pnpm install
pnpm exec node .agents/skills/bootstrap/scripts/trim.ts <target...>
```

The targets are the keys of `TARGETS` in `scripts/targets.ts`: pass the apps they turned down, `billing` and `marketing` if they said off, and `docs`, init's own documentation, unless they want it as a base. Keep `bootstrap` for step 9. The script edits code and config only. It then prints the commands to run next, and each line whose **prose** still mentions what went: `AGENTS.md`, the `practices-*` skills, READMEs, page copy. No check catches these, so read every one and fix what is no longer true. Some point at a file that is gone: point them at another example, or drop the pointer.

If an edit no longer matches, the script stops before it writes anything and names the edit. Remove that part by hand from the same list.

_Done when_ `pnpm verify` passes and each line it listed is right.

## 5. Make it theirs

Find init's identity and replace all of it. `apps/web/src/lib/site-config.ts` is the centre; the rest turns up in `git grep -iw` for `init`, `kyh`, `kaiyu` and `kaiyuhsu`, and `git grep INIT_`. Look for: app names and bundle IDs, production URLs, contact details and social links, the seeded email address (scripts and tests share it), the CLI's name, `project_id` in the Supabase config, icons and share images. Keep `LICENSE`: MIT requires init's notice to stay. `@kyh/tsconfig` is a published package, so it stays too.

These are easy to miss, because every check passes with them in place:

- `.env.example` names init's own Blob store. Delete those lines, or put the project's own ids there: `AGENTS.md`, under Cloud sessions, says how.
- The quote beside the sign-in form, in `apps/web/src/app/(auth)/layout.tsx`, is Lorem Ipsum. Write a line about the product, or remove the panel.
- If the repository is private, the site's links to it and to its issues are dead for everyone else. Remove them, and have the contact page offer the email address alone.

If they kept the marketing site: its pages sell init, and `privacy.mdx` and `terms.mdx` speak for init's owner. Rewrite the marketing pages from the user's sentence. Leave the two legal pages to the user, and tell them that both must be replaced before launch. `site-pages.test.ts` pins init's wording of these pages: its headings, its repository links, its dates. Change the test along with a page, and tell the user that it will need the same when they replace the legal ones.

If they removed it, the sign-in forms no longer link any terms or privacy policy. Tell the user that they need both before anyone outside their own team signs up.

_Done when_ every remaining match is one you can name a reason for.

## 6. Prove it runs

Provision with `pnpm bootstrap --yes`, then run each gate `AGENTS.md` describes, on the project as it now is: `verify` again (now with the database tests), a production build, then `smoke` and every `e2e` flow this machine can drive against the dev server. Run them one after the other: a build and `verify` at once overwrite each other's types.

_Done when_ all of them pass. Show the user a screenshot of their app from `.evidence/`.

## 7. Push

If the project has no GitHub repository yet, create the one they described. Record it in `setup.json`, commit and push. If you can't create it, give them the exact commands.

_Done when_ the default branch is on GitHub, and `pnpm teardown` lists the repository.

## 8. Set up the cloud

Set it up for the agent you are, unless they asked for the other one or both:

- Claude: follow [references/claude-cloud.md](references/claude-cloud.md).
- Codex: follow [references/codex-cloud.md](references/codex-cloud.md).

_Done when_ `pnpm teardown` lists everything you or the user made there.

## 9. Remove this skill

Run the script with `bootstrap`, fix each file it lists, run `pnpm verify` once more, commit and push. `pnpm bootstrap` stays, to provision a new clone or branch, and so does `pnpm teardown`.

_Done when_ the default branch on GitHub no longer has `.agents/skills/bootstrap`.

## Finish

Run `pnpm teardown` without a name, which only lists, and give the user that list with its links: it is everything that now exists. Add, briefly: what was removed from init, what each gate showed, what is still theirs to do (the legal pages, if they kept them, hosting, keys for production in `.env.example`), and that `pnpm teardown` takes it all down again.

## If they want it gone

Asked to tear the project down, now or later, run `pnpm teardown` and show them the list. Pass `--confirm <name>` only after they have seen it and said yes: it deletes the GitHub repository. Then walk them through what only they can remove.
