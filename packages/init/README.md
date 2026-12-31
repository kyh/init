# @kyh/init

Makes a project from [init](https://github.com/kyh/init), an AI-native TypeScript starter, with only the features you name. Name none, and it is sign-in, an API, a dashboard and a database.

```sh
pnpm dlx @kyh/init                  # asks, makes it, then opens your coding agent
pnpm dlx @kyh/init my-app --about "Tracks sourdough starters" --with billing,mcp
pnpm dlx @kyh/init features --json  # what a project can have
pnpm dlx @kyh/init add docs --project my-app
```

The project stays on your machine. `--github you/my-app` also creates a repository and pushes to it. `--dry-run` says what would be made, and makes nothing. `--help` lists the rest. You need [pnpm](https://pnpm.io/installation) and git.

It keeps a clone of init in `~/.cache/kyh-init`, brings it up to date, and passes your words to the script there. So init's features and flags change without a new release of this package. Release one, with `pnpm publish` in this folder, only when `src` changes.
