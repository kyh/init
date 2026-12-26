# Set up Claude for the project

Two things, in this order: a **cloud environment**, the machine that sessions run on, and a **Claude project**, the place where the user hands Claude work. Both read the project's repository on GitHub, so the [Claude GitHub App](https://github.com/apps/claude) must be allowed to read it: a new repository is covered only if the app was given all of them. Current docs: [cloud environments](https://code.claude.com/docs/en/cloud-environments), [projects](https://code.claude.com/docs/en/claude-projects). Trust them over this page.

## The environment

**One the user already has may do.** `AGENTS.md`, under Cloud sessions, names the environment init's owner uses for every repository. If this user has that one, or another that sets up what is listed there, reuse it: there is nothing to create, and nothing to record in `setup.json`. Ask, unless you have a tool that lists them.

Otherwise make one, named after the project. What it needs is what that section says the setup script does, less the parts this project has no use for:

- **Setup script**: add the system user that Postgres runs as, write `.env`, and install the packages in the repository's folder. The script starts in the folder that _holds_ the repository.
- **Environment variable**: the one that names that user.
- **Network**: package registries, `nodejs.org`, where `pnpm install` gets the Node version this repo pins, and GitHub with its release downloads, where the first `pnpm db:start` gets Postgres. A new environment allows all of them through its package manager setting. Add only the hosts the product calls.
- **Secrets**: none. Local development needs no keys, and everyone who uses the environment can read its variables.

Make it in the first of these ways that works here:

1. **You have a tool that creates an environment**: you are in a cloud session. Run the setup lines here first, then propose the environment. The user approves it on a card.
2. **You are on the user's computer, with the `claude` command signed in**: start a cloud session from the project's folder with `claude --cloud "<task>"`. The task: run those setup lines, propose an environment with them under the name you chose, and stop. It prints a link; the user opens it and approves the card. If your permissions stop you from starting it, give the user the command to run. The session is only a messenger: tell the user they can delete it afterwards.
3. **Neither**: give the user the four settings, filled in and ready to paste, and https://claude.ai/code, where the environment menu under the message box has **New environment**.

Then put the environment's name in `AGENTS.md`, where init names its owner's, and rewrite the rest of that section to match.

An environment can be archived but not deleted: open it from the same menu, then **Archive environment**. Say that in its `setup.json` entry.

_Done when_ the environment exists and `AGENTS.md` names it, or the user has everything to paste.

## The project

**You can't create a Claude project; only the user can.** Say so, and hand them each field filled in:

1. Open https://claude.ai/code/projects/browse and choose **New project**.
2. Name: the project's name. Goal: their sentence on what it does, plus the first thing they want built. Repository: the one you pushed.
3. In the project's settings, choose the environment from above, and for its instructions paste one line: read `AGENTS.md`, and run `pnpm bootstrap --yes` before running the app or the database tests.
4. Send you the project's address, for `setup.json`. **Delete**, in the project's menu in the sidebar, removes it with its threads, files and memory.

_Done when_ the project is in `setup.json`, or the user has the link and all the values in one message.
