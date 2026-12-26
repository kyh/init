---
name: bootstrap
description: Turns a fresh copy of init into the user's own project. Asks for a name, the apps to keep and single or multi-tenant, removes the rest, provisions and proves it, then sets up its GitHub repo and its cloud environment for Claude or Codex. Use when starting a new project from init, or when `pnpm bootstrap` opens you.
---

# Bootstrap a project from init

You turn this copy of init into the user's **project**: their name on it, only the parts they want, proved to run, and ready for their coding agent to work on in the cloud. Finish each step before the next. Commands and flags live in `package.json`, `AGENTS.md` and the linked docs: read them there.

Your own sandbox may protect `.agents` and `.git`, or block the network, as Codex's does by default. These steps write to both and install packages, so ask the user to approve running them outside it. A removal that is cut off halfway leaves a broken copy: undo it with git and repeat the step.

## 1. Check that this is a copy

Look at `git remote -v` and `git log`. If `origin` is `kyh/init`, ask whether they want a new project or to work on init itself. For init itself, run `pnpm bootstrap --yes` and stop here. For a new project, put a copy of the files, without `.git`, in a new folder with its own `git init`, and work there.

Commit the untouched copy first, so every later step can be read as a diff and undone.

_Done when_ the folder has its own history, one clean commit, and no remote that points at `kyh/init`.

## 2. Ask once

Ask everything in one go, with your question tool if you have one, and skip what they have already told you:

- **Name**, and one sentence on what it does and for whom.
- **Apps to keep**, besides the web app, which always stays because it serves the API: mobile (Expo), desktop (Electron), browser extension (WXT), command line (CLI). Suggest none unless the sentence calls for one: git keeps init's versions within reach.
- **Tenancy.** _Multi_: people share work in organizations, with roles, invitations and billing per organization. _Single_: each person has only their own data. Suggest single unless teams will share data. Going from single to multi later is a rewrite of every table and URL, so say that.
- **GitHub**: which account or organization, and private (suggest this) or public.

_Done when_ you have an answer, or a default you told them about, for each one.

## 3. Remove what they don't want

Change only the `name` in the root `package.json` first: the removal script's own test checks init, and skips itself under any other name. Leave every other edit until the script has run, because it finds what to remove by its exact text.

```sh
pnpm install
pnpm exec node .agents/skills/bootstrap/scripts/trim.ts <target...>
```

The targets are the keys of `TARGETS` in `scripts/targets.ts`: pass the apps they turned down, and `docs`, init's own documentation, unless they want it as a base. Keep `bootstrap` for step 9. The script edits code and config only. It then prints the commands to run next, and each file whose **prose** still mentions what went: `AGENTS.md`, the `practices-*` skills, READMEs, page copy. Read every one and fix what is no longer true.

If an edit no longer matches, the script stops before it writes anything and names the edit. Remove that part by hand from the same list.

_Done when_ `pnpm verify` passes and each file it listed is right.

## 4. Make it theirs

Find init's identity and replace all of it. `apps/web/src/lib/site-config.ts` is the centre; the rest turns up in a case-insensitive `git grep` for `init`, `kyh` and `kaiyu`. Look for: app names and bundle IDs, production URLs, contact details and social links, the seeded email address (scripts and tests share it), the CLI's name, `project_id` in the Supabase config, icons and share images. Keep `LICENSE`: MIT requires init's notice to stay. `@kyh/tsconfig` is a published package, so it stays too.

The marketing pages sell init, and `privacy.mdx` and `terms.mdx` speak for init's owner. Rewrite the marketing pages from the user's sentence. Leave the two legal pages to the user, and tell them that both must be replaced before launch.

_Done when_ every remaining match is one you can name a reason for.

## 5. Single-tenant, if they chose it

Follow [references/single-tenant.md](references/single-tenant.md). It is a rewrite you do by hand, after the removals so that there is less of it.

## 6. Prove it runs

Provision with `pnpm bootstrap --yes`, then run each gate `AGENTS.md` describes, on the project as it now is: `verify` again (now with the database tests), a production build, then `smoke` and every `e2e` flow this machine can drive against the dev server. Run them one after the other: a build and `verify` at once overwrite each other's types.

_Done when_ all of them pass. Show the user a screenshot of their app from `.evidence/`.

## 7. Push

Commit. If the project has no GitHub repository yet, create the one they described, then push. If you can't create it, give them the exact commands.

_Done when_ the default branch is on GitHub.

## 8. Set up the cloud

Set it up for the agent you are, unless they asked for the other one or both:

- Claude: follow [references/claude-cloud.md](references/claude-cloud.md).
- Codex: follow [references/codex-cloud.md](references/codex-cloud.md).

## 9. Remove this skill

Run the script with `bootstrap`, fix each file it lists, run `pnpm verify` once more, commit and push. `pnpm bootstrap` stays: it provisions a new clone or branch.

_Done when_ the default branch on GitHub no longer has `.agents/skills/bootstrap`.

## Finish

Tell the user, briefly: what the project is and where, what was removed, what each gate showed, and what only they can do (the rest of the cloud setup, the legal pages, keys for production in `.env.example`).
