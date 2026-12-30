# @repo/cli

The `init-cli` command: every contract procedure with an OpenAPI summary, from a shell. How it works is
`apps/web/content/docs/architecture/folder-structure.mdx` → Command. <!-- if: init-docs -->

```sh
pnpm cli sign-in --site http://localhost:3000    # shows a code, opens /auth/device to allow it
pnpm cli tools                                   # what you can run (--json for a script)
pnpm cli todo-list --help                        # what a procedure takes
pnpm cli todo-list --slug acme --field todos[0].title
pnpm cli todo-create --input '{"slug":"acme","title":"Ship it"}'
pnpm cli whoami
pnpm cli sign-out
```

Exit codes: 0 answered, 1 refused or unreachable, 2 a usage error or signed out.
