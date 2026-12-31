import type { FeatureName } from "./features.ts";

/** The coding agents this can open, by their command. */
export type AgentCommand = "claude" | "codex";

interface Made {
  readonly about: string;
  readonly features: readonly FeatureName[];
  readonly folder: string;
  readonly github?: string | undefined;
  /** Commands that didn't run, because one before them failed. */
  readonly left?: readonly string[];
  readonly name: string;
}

type Part = string | false;

const joined = (between: string, parts: readonly Part[]) =>
  parts.filter((part) => part !== false).join(between);

const bullets = (...parts: readonly Part[]) =>
  joined(
    "\n",
    parts.map((part) => part !== false && `- ${part}`),
  );

const CLAUDE_CLOUD = `Two things, in this order: a cloud environment, the machine that sessions run on, and a Claude project, where the user hands Claude work. Both read the repository on GitHub, so the Claude GitHub App (https://github.com/apps/claude) must be allowed to read it: a new repository is covered only if the app was given all of them. Current docs, to trust over this text: https://code.claude.com/docs/en/cloud-environments and https://code.claude.com/docs/en/claude-projects

**The environment.** \`AGENTS.md\`, under Cloud sessions, describes the one init's owner uses for every repository. If this user has that one, or another that sets up the same, reuse it. Ask, unless you have a tool that lists them. Otherwise make one, named after the project:

- Setup script: add the system user that Postgres runs as, write \`.env\`, and install the packages in the repository's folder. It starts in the folder that holds the repository.
- Environment variable: the one that names that user.
- Network: package registries, \`nodejs.org\`, and GitHub with its release downloads. A new environment allows them through its package manager setting. Add only the hosts the product calls.
- Secrets: none. Local development needs no keys, and everyone who uses the environment can read its variables.

Make it in the first of these ways that works here:

1. You have a tool that creates an environment: run the setup lines here first, then propose it. The user approves it on a card.
2. You are on the user's computer, with \`claude\` signed in: run \`claude --cloud "<task>"\` in the project's folder. The task: run those setup lines, propose an environment with them under the name you chose, and stop. It prints a link, where the user approves the card. If you may not start it, give the user the command. They can delete that session afterwards.
3. Neither: give the user the four settings, ready to paste, and https://claude.ai/code, where the environment menu under the message box has **New environment**.

Then put its name in \`AGENTS.md\`, where init names its owner's, and rewrite the rest of that section to match.

**The project.** Only the user can create a Claude project. Say so, and hand them each field filled in:

1. Open https://claude.ai/code/projects/browse and choose **New project**.
2. Name: the project's name. Goal: what it does, plus the first thing they want built. Repository: the one you pushed.
3. In its settings, choose the environment from above. For its instructions, paste one line: read \`AGENTS.md\`, and run \`pnpm bootstrap --yes\` before running the app or the database tests.
4. Send you the project's address.`;

const CODEX_CLOUD = `A cloud environment is the prepared machine that Codex Cloud tasks start from. It needs the repository on GitHub, and the user's GitHub account connected to ChatGPT. Only the user can start one, on the web or in the desktop app. Current docs, to trust over this text: https://learn.chatgpt.com/docs/environments/cloud-environments

Hand them, in one message:

1. The docs' section on creating and publishing an environment, and the repository to select.
2. A first message to paste there. It asks Codex to follow \`AGENTS.md\`, install the packages, prove the setup with \`pnpm bootstrap --yes\` and \`pnpm verify\`, and record how to start the database for later tasks. If the machine runs as root, Postgres needs the system user and the variable that \`AGENTS.md\` describes: tell it to set up both.
3. The network it needs: the package manager domains, which include GitHub's release downloads, plus \`nodejs.org\`. Add only the hosts the product calls.
4. Secrets: none. Local development needs no keys.
5. A reminder to publish: an environment that isn't published can't be picked for new tasks.

Then rewrite the Cloud sessions section of \`AGENTS.md\`, which describes init's owner's Claude environment.`;

const failedPart = (left: readonly string[]) =>
  `## First: what failed

A step failed after the files were written. Run these in order, and fix and commit whatever stops one:

${left.map((command) => `    ${command}`).join("\n")}`;

const theirsPart = ({ features, github, name }: Made) => {
  const has = (feature: FeatureName) => features.includes(feature);
  const isPublic = has("marketing") || has("legal");

  return joined("\n\n", [
    `## 1. Make it theirs

The name, repository, bundle IDs, seeded email address and README are in place. What is left speaks for init's owner:

    git grep -niE "kyh|kaiyu|lorem|rocket|example\\.com|OWNER/" -- ':!pnpm-lock.yaml' ':!*.test.ts'`,

    bullets(
      `\`apps/web/src/lib/site-config.ts\` names init's owner: author, contact address and social links.${isPublic ? " Use the same contact address in `apps/web/content/pages`: tests keep some of them equal." : ""}`,
      has("marketing") &&
        "The marketing pages sell init, and their footer links to its owner. Rewrite them for this product. `site-pages.test.ts` pins some of the wording, so change it along with a page.",
      has("legal") &&
        "`privacy.mdx` and `terms.mdx` speak for init's owner. Put in the contact address, leave the rest to the user, and tell them that both must be replaced before launch. `legal-pages.test.ts` pins their headings, links and dates, and needs the same change then.",
      has("init-docs") &&
        "Every page in `apps/web/content/docs` describes init, features this project lacks included. Rewrite or delete each one.",
      (["cli", "desktop", "legal", "mobile"] as const).some(has) &&
        `\`${name}.example.com\` stands in for the production address. Put in the real one once they have it.`,
      github === undefined &&
        `\`OWNER/${name}\` stands in for a repository. Leave it until there is one, or remove the links.`,
      github !== undefined &&
        "If the repository is private, links to it are dead for everyone else: remove them.",
      "Icons and share images show init's rocket: `apps/web/public`, `apps/*/assets`, and the text in `site-config.ts` that describes them.",
      "The quote beside the sign-in form, in `apps/web/src/app/(auth)/layout.tsx`, is Lorem Ipsum. Write a line about the product, or remove the panel.",
      "Keep `LICENSE`: MIT requires init's notice to stay. `@kyh/tsconfig` is a published package, so it stays too.",
    ),

    !has("organizations") &&
      "Each person has their own rows. If everyone should see the same ones, as in an internal tool, leave `ownerId` out of the `where` clauses, and keep it only to say who made a row. Then ask who may sign up, because today anyone can.",

    !has("legal") &&
      "There are no terms and no privacy policy. Tell the user that they need both before anyone outside their own team signs up.",

    "Done when you can name a reason for every match that remains.",
  ]);
};

const PROVE = `## 2. Prove it runs

Run each gate \`AGENTS.md\` describes: \`pnpm verify\`, a production build, then \`pnpm smoke\` and every \`pnpm e2e\` flow this machine can drive against the dev server. Run them one after the other: a build and \`verify\` at once overwrite each other's types. \`e2e\` drives the Chromium that this version of \`playwright-core\` expects. If it isn't installed, set \`E2E_CHROMIUM\` to another, or ask before you run \`pnpm exec playwright-core install chromium\`.

Done when all of them pass. Show the user a screenshot of their app from \`.evidence/\`.`;

const localPart = (name: string) => `## 3. Commit

Commit. The project is complete on this machine: they chose to have no repository, so don't make one. If they want one later, replace \`OWNER/${name}\` in the project, commit, and run \`gh repo create <owner/name> --private --source=. --remote=origin --push\`.`;

const cloudPart = (agent: AgentCommand | undefined) =>
  joined("\n\n", [
    "## 3. Commit and push\n\nDone when your changes are on GitHub's default branch.",
    "## 4. Set up the cloud",
    agent !== "codex" && `### For Claude\n\n${CLAUDE_CLOUD}`,
    agent !== "claude" && `### For Codex\n\n${CODEX_CLOUD}`,
    agent === undefined && "Set it up for the agent you are, unless they asked for the other.",
  ]);

/**
 * What a coding agent does once the script has made a project: the part that takes judgment. It
 * says nothing about a feature the project lacks, except what the user has to know because of it.
 */
export const promptFor = (made: Made, agent?: AgentCommand) => {
  const { about, features, folder, github, left = [], name } = made;

  return joined("\n\n", [
    `init's script just made ${name}, in ${folder}, with ${features.join(", ") || "no optional features"}. What it is for: "${about}". The script did what is the same every time. Now do what takes judgment, in that folder, each step before the next. Commands are in its \`package.json\` and \`AGENTS.md\`.`,
    left.length > 0 && failedPart(left),
    theirsPart(made),
    PROVE,
    github === undefined ? localPart(name) : cloudPart(agent),
    `## Finish

Give the user one list, with links, of everything that now exists${github === undefined ? "" : ": the folder, the repository, and what you set up in the cloud"}. Add, briefly: which features it has, what each gate showed, and what is still theirs to do, such as hosting, the production address, and the production keys in \`.env.example\`. \`pnpm dlx @kyh/init add <feature> --project .\` adds a feature later.`,
  ]);
};

/** What an agent reads in the help, before there is a project. */
export const ASK_FIRST = `
FOR CODING AGENTS

Ask the user once for all of this, and skip what they told you already:

  - Its name, and one sentence on what it does and for whom.
  - Its features. "features" lists them. Say what each adds, and which you suggest for this
    product and why. Name one in --with only when they want it: "add" brings in the others later.
    Settle organizations now, because it decides who owns every row.
  - Whether to create a GitHub repository now. The default is no. If yes: under which account,
    and private or public.

Then run the line with --dry-run, and show them what it prints. Run it again without. That can
take ten minutes when it has to download Postgres, so run it in the background if your tool has a
limit. It writes outside of the folder you are in and installs packages: if you run in a sandbox,
ask to run it outside. It ends by printing the steps that are left for you, and "next" prints
them again.

This is the only way to make a project: don't clone init, or copy files out of it.`;

/** What is left once `add` has brought features in. */
export const afterAdding = (features: readonly FeatureName[]) =>
  joined("\n", [
    "  pnpm db:push && pnpm verify",
    "Then look at it with pnpm e2e, and tell the user which keys in .env.example it needs in production.",
    features.includes("organizations") &&
      "WARNING: organizations changes who owns every row. Data that is already there needs a plan first: an organization for each person, and each row's owner_id moved from the person to it. A schema push can't do that. Agree on it with the user before you touch a database with real rows.",
  ]);
