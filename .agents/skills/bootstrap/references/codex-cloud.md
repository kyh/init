# Set up Codex for the project

One thing: a **cloud environment**, the prepared machine that Codex Cloud tasks start from. It needs the project's repository on GitHub, and the user's GitHub account connected to ChatGPT. Current docs: [cloud environments](https://learn.chatgpt.com/docs/environments/cloud-environments). Trust them over this page.

**Only the user can start one**, on the web or in the desktop app. Codex then reads the repository, installs what it needs and tests it, in a conversation. Hand them, in one message:

1. The docs' section on creating and publishing an environment, and the repository to select.
2. A first message to paste there. It asks Codex to follow `AGENTS.md`, install the packages, prove the setup with `pnpm bootstrap --yes` and `pnpm verify`, and record how to start the database for later tasks. If the machine runs as root, Postgres needs the system user and the variable that `AGENTS.md` describes: tell it to set up both.
3. The network it needs: the package manager domains, which include the GitHub releases that the first `pnpm db:start` downloads Postgres from, plus `nodejs.org`, where `pnpm install` gets the Node version this repo pins. Add only the hosts the product calls.
4. Secrets: none. Local development needs no keys.
5. A reminder to publish: a saved environment that isn't published can't be picked for new tasks.

Once it exists, record it in `setup.json`: it is managed under **Settings** > **Codex Cloud** > **Environments**. Then rewrite the Cloud sessions section of `AGENTS.md`, which describes init's owner's Claude environment.

_Done when_ the user has the link and the message to paste.
