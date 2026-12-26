# Make it single-tenant

Init is multi-tenant: a person belongs to organizations, and an **organization** owns the todos, the subscription and the URL. Single-tenant means the **user** owns them. About 80 files change and most of the change is deletion. There is no script for it, because it reaches into code that changes often: the compiler, `knip` and the tests tell you what is left.

If everyone should see the same rows, as in an internal tool, do all of this, but leave the owner out of the `where` clauses and keep a `userId` only to say who made a row. Ask who may sign up: today anyone can.

## The shape to reach

| Today                                                                 | Single-tenant                                                                                                                                        |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| A feature's table has `organizationId`                                | `userId`, not null, cascading from `user`, with an index                                                                                             |
| `organizationBase`, `requireOrganization`, `organizationInput`        | `protectedBase` and `requireSession`; inputs name no owner, and handlers use `context.session.user.id`                                               |
| `NOT_FOUND` declared on `organizationBase`                            | Declared by the procedures that take a row's id. Someone else's row answers `NOT_FOUND`                                                              |
| better-auth's `organization` plugin, on the server and in each client | Gone, and with it the organization, member and invitation tables, `activeOrganizationId`, the personal organization made at sign-in, slugs and roles |
| The organization is the Stripe customer                               | The user is, which is the Stripe plugin's default: no `organization`, `customerType`, `referenceId` or `authorizeReference`                          |
| `/dashboard/[slug]/…`                                                 | `/dashboard/…`, with the todos at `/dashboard` itself, so its redirect route goes                                                                    |
| Members, settings and invitation pages, the organization switcher     | Gone. Account and billing stay                                                                                                                       |

## Order

Work from the bottom up and let `pnpm typecheck` lead: schema and relations, contract, service, web, the other apps, then `scripts/` (the smoke and e2e tests, and the session helper they share) and the seed. The schema is pushed, never migrated, so there is no migration to write; if a local database already has data, `pnpm db:reset`.

## Keep these

- **Isolation tests.** The tests that keep one organization out of another's rows become tests that keep one user out of another's. Rewrite them; don't delete them. Do the same for the tests that refuse a signed-out caller before validating its input.
- **One payable checkout.** `keepOneCheckout` still matters: two tabs can each open one. Its reference is now the user's id. Everything about deleting an organization goes.
- **The plugin's refusal.** With no `authorizeReference`, the Stripe plugin refuses any `referenceId` but the caller's own. Test it: one user can't read, change or open the portal of another's plan.
- **The sign-in gate.** A page that reads the session under `<Suspense>` still does so itself. `dashboard/account/page.tsx` already has the shape to copy.

## Traps

- The account's profile shape is defined with the organization's schemas. Move it to the account's contract before you delete them.
- `isPermanentError` handling and the auth-failure helper sound like tenancy and aren't: they stay.
- The e2e flow that revisits pages offline must first visit both pages **through links**: the page that a full load opened isn't kept.
- Flows and tests wait for `/dashboard/` with a slash after it. The home page no longer has one.
- After the code compiles, `pnpm knip` finds the dependencies, catalog entries and exports that only organizations used. Run it until it finds nothing: each removal can free another.
- Rows in the `practices-*` skills point at files that go: the dialog example in `practices-nextjs`, the property test in `practices-testing`. Give each another example.
- `@repo/permissions` is left with the auth-failure and sign-in-code helpers, so rename it after what it holds.
- The prose is the last part: `AGENTS.md`, the `practices-*` rows on Stripe, the site's pages, the e-mail warning, the device page's text.

_Done when_ `git grep -iE 'organi[sz]ation|membership|invitation|tenant'` finds only the schema.org `Organization` that describes the company behind the site, and the legal pages, which are the user's to replace; and step 6 passes, with the database tests **run**, not skipped.
