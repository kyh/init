# @kyh/init

Makes a project from [init](https://github.com/kyh/init), an AI-native TypeScript starter, with only the features you name. Name none, and it is sign-in, an API, a dashboard and a database.

```sh
pnpm dlx @kyh/init                  # asks, makes it, then opens your coding agent
pnpm dlx @kyh/init my-app           # the same, and asks nothing
pnpm dlx @kyh/init my-app --about "Tracks sourdough starters" --with billing,mcp
pnpm dlx @kyh/init features --json  # what a project can have
pnpm dlx @kyh/init add docs --project my-app
pnpm dlx @kyh/init rename crumb --project my-app
```

It also creates a private GitHub repository with the project's name, under the account [`gh`](https://cli.github.com) is signed in to, and your agent then sets up a cloud environment with you. `--github you/other` picks another repository, `--cloud none` leaves out the environment, and `--github none` leaves out both. Without `gh`, the project stays on your machine. `--dry-run` says what would be made, and makes nothing. `--help` lists the rest. You need [pnpm](https://pnpm.io/installation) 10.34.5 or later, and git.

It keeps a clone of init in `~/.cache/kyh-init`, brings it up to date, and passes your words to the script there. So init's features and flags change without a new release of this package. Release one only when `src` changes.

When it's made, it opens Claude Code or Codex with what is left to do: the copy, the icons, and proving that the app runs. It starts with asking for the name and the description, if nobody gave them. An agent or a script that runs it gets the same text printed, and `next --project my-app` prints it again.

## Releasing

A pushed tag publishes, from CI, over npm trusted publishing: no token, provenance attached. Never publish from a machine.

1. Bump `version` in `package.json` in a PR, and merge it to `main`.
2. Tag that commit `@kyh/init@<version>` and push the tag:

   ```sh
   git tag -a '@kyh/init@0.1.1' -m '@kyh/init@0.1.1' && git push origin '@kyh/init@0.1.1'
   ```

3. `.github/workflows/publish.yml` checks that the tag matches `package.json` on `main`, builds and publishes. A version already on npm is skipped, so a failed run can be re-run.

The package trusts `kyh/init`'s `publish.yml`. A trust config that publishes nothing within two days expires, and a run then fails with `ENEEDAUTH`. Delete it on npmjs.com, re-create it (the package owner, with 2FA) and re-run the failed run:

```sh
npx -y npm@latest trust github @kyh/init --repo kyh/init --file publish.yml --env npm --allow-publish -y
```
