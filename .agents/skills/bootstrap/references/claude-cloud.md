# Set up Claude for the project

Two things, in this order: a **cloud environment**, the machine that sessions run on, and a **Claude project**, the place where the user hands Claude work. Both need the project's repository on GitHub, with the Claude GitHub App allowed to read it. Current docs: [cloud environments](https://code.claude.com/docs/en/cloud-environments), [projects](https://code.claude.com/docs/en/claude-projects). Trust them over this page.

## The environment

What this repo needs from its machine is written in `.claude/settings.json`, under `SessionStart`: install the packages, and give Postgres a system user, because it refuses to run as root. A session on the repo runs that hook by itself. **A project's threads don't run the repo's hooks**, so the environment has to do the same:

- **Setup script**: create the hook's system user, then install the packages in the repo's folder. The script starts in the folder that _holds_ the repo.
- **Environment variable**: the one the hook exports.
- **Network**: package registries, `nodejs.org`, where `pnpm install` gets the Node version this repo pins, and GitHub with its release downloads, where the first `pnpm db:start` gets Postgres. A new environment allows all of them through its package manager setting. Add only the hosts the product calls.
- **Secrets**: none. Local development needs no keys, and everyone who uses the environment can read its variables.

If you have a tool that creates an environment, you are in a cloud session: run the setup lines here first, then propose the environment with it. The user approves it on a card. Without that tool, give the user the four settings above, filled in and ready to paste, and the link to https://claude.ai/code, where a new environment is made.

_Done when_ the environment exists, or the user has everything to paste.

## The project

**You can't create a Claude project; only the user can.** Say so, and hand them each field filled in:

1. Open https://claude.ai/code/projects/browse and choose **New project**.
2. Name: the project's name. Goal: their sentence from step 2, plus the first thing they want built.
3. Repository: the one you pushed.
4. In the project's settings, choose the environment from above.

For its instructions, suggest one line: read `AGENTS.md`, and run `pnpm bootstrap --yes` before running the app or the database tests.

_Done when_ the user has the link and all the values in one message.
