---
name: single-tenant-sync
description: Merges init's main branch into its single-tenant branch and proves the result. Use when asked to sync, update or fix the `single-tenant` branch of kyh/init, or to resolve conflicts on it.
---

# Keep `single-tenant` up to date

`kyh/init` has two versions. `main` is multi-tenant: an **organization** owns the todos, the subscription and the URL. The `single-tenant` branch is the same app where the **person** owns them. New projects are copied straight from the tip of either, so a broken push breaks the next project.

Work goes one way. Features and fixes land on `main` and reach the branch by merge; the branch itself only gets merges and what they need to work. Never merge it into `main`.

`.github/workflows/single-tenant-sync.yml` starts a scheduled task that runs this skill after each push to `main`. The task also runs once a week, in case a push was missed. A sync by hand is only for when neither did it.

## 1. See if there is anything to do

Fetch both branches. If `git merge-base --is-ancestor origin/main origin/single-tenant` succeeds, stop: it is up to date.

## 2. Merge

Check out `single-tenant`, then `git merge origin/main`. Make a real merge commit, never a squash or a rebase: the next merge needs to know what this one brought.

Resolve each conflict by asking what `main` changed and why, then make that change to the single-tenant code:

- **A file the branch deleted** (organizations, members, invitations, settings, slugs, roles, init's docs): keep it deleted. If the change also matters elsewhere, make it there.
- **A file the branch moved**: `/dashboard/[slug]/...` on `main` is `/dashboard/...` here.
- **`pnpm-lock.yaml`**: take `main`'s, then run `pnpm install`.

A merge without conflicts can still be wrong. Read everything `main` brought (`git diff HEAD^1 HEAD` after the commit) and convert what is new to the shape below.

## The shape to keep

| On `main`                                                      | On `single-tenant`                                                                                                   |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| A feature's table has `organizationId`                         | `userId`, not null, cascading from `user`, with an index                                                             |
| `organizationBase`, `requireOrganization`, `organizationInput` | `protectedBase` and `requireSession`; inputs name no owner, and handlers use `context.session.user.id`               |
| `NOT_FOUND` declared on `organizationBase`                     | Declared by the procedures that take a row's id. Someone else's row answers `NOT_FOUND`                              |
| better-auth's `organization` plugin                            | Gone, with its tables, `activeOrganizationId`, the personal organization, slugs and roles                            |
| The organization is the Stripe customer                        | The person is, the Stripe plugin's default: no `organization`, `customerType`, `referenceId` or `authorizeReference` |
| `OrganizationPage` gates a page and prefetches                 | An async child under `<Suspense>` calls `getSession()`, redirects to login, and prefetches                           |
| `apps/web/content/docs` and the `docs` trim target             | Only `index.mdx`, and no such target: drop pages that `main` adds, and any pointer to them                           |
| `trim.ts` edits in the bootstrap skill                         | The same, adjusted where the text they match differs. `trim-repo.test.ts` names each one that no longer matches      |

Tests change with the code they cover. A test that keeps one organization out of another's rows becomes one that keeps one person out of another's: rewrite it, never delete it. `keepOneCheckout` stays, because two tabs can each open a checkout.

These differ from the single-tenant app on purpose, because bootstrap has each project replace them. Take `main`'s version: the README's pitch, the marketing pages, `whenToUse`, `about.mdx`, `privacy.mdx` and `terms.mdx`. `@repo/permissions` keeps its name too, though only the auth-failure and sign-in-code helpers are left in it, so that merges stay small.

## 3. Prove it

Run each gate `AGENTS.md` describes, one after the other: provision, `verify` with the database tests run and not skipped, a production build, then `smoke` and the `e2e` flows for whatever the merge touched. Then `git grep -iE 'organi[sz]ation|membership|invitation|tenant'` may find only schema.org's `Organization`, the pages listed above, and the bootstrap skill and this one.

Never skip a test or loosen a check to get through.

## 4. Push

Push the merge to `single-tenant`, then watch the CI run it starts. If CI fails, fix it with another commit.

If the push is rejected, another run got there first: drop your merge and start again from step 1. Never force it.

Don't push when a gate fails that you can't fix, or when a new feature on `main` has no obvious single-tenant form. Push the merge as `single-tenant-sync-<date>` instead, open a pull request into `single-tenant` that says what needs deciding, and tell the user. That request must be merged with a merge commit.

Vercel builds no branch whose name starts with `single-tenant` (`apps/web/vercel.json`): previews use production's database, whose schema is `main`'s. Never push this branch's schema anywhere but a local database.
