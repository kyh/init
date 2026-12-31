# @repo/cli

The `init-cli` command: every contract procedure with an OpenAPI summary, from a shell.

<!-- if: init-docs -->

How it works is `apps/web/content/docs/architecture/folder-structure.mdx` → Command.

<!-- end: init-docs -->

```sh
pnpm cli sign-in --site http://localhost:3000    # shows a code, opens /auth/device to allow it
pnpm cli tools                                   # what you can run (--json for a script)
pnpm cli todo-list --help                        # what a procedure takes
pnpm cli todo-list --field todos[0].title
pnpm cli todo-create --input '{"title":"Ship it"}'
pnpm cli whoami
pnpm cli sign-out
```

<!-- if: organizations -->

Most tools also take the organization: `--slug acme`, or `slug` inside `--input`.

<!-- end: organizations -->

Exit codes: 0 answered, 1 refused or unreachable, 2 a usage error or signed out.
