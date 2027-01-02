import { isFeature } from "./features.ts";
import type { FeatureName } from "./features.ts";
import { isStandIn } from "./rename.ts";

/** The coding agents this can open, by their command. */
export type AgentCommand = "claude" | "codex";

interface Made {
  readonly about?: string | undefined;
  readonly cloud?: "none" | "yes" | undefined;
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

const indented = (text: string) => text.replaceAll(/^(?=.)/gmu, "    ");

const POSTGRES_USER = "supabase-postgres";

const setupScript = (folder: string) => `#!/bin/bash
set -e
id ${POSTGRES_USER} > /dev/null 2>&1 || useradd --system --user-group ${POSTGRES_USER}
cd ${folder} 2> /dev/null || exit 0
npm install --global "$(grep -m1 -oE 'pnpm@[0-9.]+' package.json)"
[ -f .env ] || sed "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=\\"$(openssl rand -base64 32)\\"|" .env.example > .env
pnpm install --frozen-lockfile || true`;

const claudeCloud = (
  repository: string,
) => `Two things, in this order: a cloud environment, the machine that sessions run on, and a Claude project, where the user hands Claude work. Both read the repository on GitHub, so the Claude GitHub App (https://github.com/apps/claude) must be allowed to read it: a new repository is covered only if the app was given all of them. Current docs, to trust over this text: https://code.claude.com/docs/en/cloud-environments and https://code.claude.com/docs/en/claude-projects

**The environment.** If this user already has one that sets up what is below, reuse it. Ask, unless you have a tool that lists them. Otherwise make one, named after the project. Tell the user before they approve it that an environment can be archived, but not deleted.

- Setup script, which starts in the folder that holds the repository. It stops early when a session starts without the repository, because a setup script that fails stops the session. Keep the line that installs the pinned pnpm: an older one, as the image has, hands over to it in a way that breaks every \`turbo\` command:

${indented(setupScript(repository))}

- Environment variable: \`SUPABASE_NATIVE_POSTGRES_USER=${POSTGRES_USER}\`.
- Network: allow the package managers, plus \`nodejs.org\`, \`github.com\`, \`release-assets.githubusercontent.com\` and \`objects.githubusercontent.com\`. Add only the hosts the product calls.
- Secrets: none. Local development needs no keys, and everyone who uses the environment can read its variables.

Make it in the first of these ways that works here:

1. You have a tool that creates an environment: run the setup script here first, then propose it. The user approves it on a card.
2. \`claude\` is signed in on the user's computer: give the user \`claude --cloud "<task>"\`, to run in the project's folder in a terminal of their own. It refuses to start without one, so you can't run it. The task: run that setup script, propose an environment with these settings under the name you chose, and stop. The user answers up to three times: whether to trust the folder, then, at the link it prints, whether it may read environments, and the card itself. They can delete that session afterwards.
3. Neither: give the user the four settings, ready to paste, and https://claude.ai/code, where the environment menu under the message box has **New environment**.

Prove it once it exists: in a new session on it, run \`pnpm bootstrap --yes\` and \`pnpm verify\`. If you can't start one, give the user that line to paste into it.

Then name it in \`AGENTS.md\`, under Cloud sessions.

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

Then say in \`AGENTS.md\`, under Cloud sessions, that Codex tasks start on it.`;

const failedPart = (left: readonly string[]) =>
  `## First: what failed

A step failed after the files were written. Run these in order, and fix and commit whatever stops one:

${indented(left.join("\n"))}`;

const skippedPart = ({ about, features, name }: Made) => {
  const isUnnamed = isStandIn(name);

  const wanted = joined(", and ", [
    isUnnamed && `its name, because \`${name}\` is a stand-in`,
    about === undefined && "what it does and for whom, in one sentence",
  ]);

  const given = joined(" ", [isUnnamed && "<name>", about === undefined && `--about "<sentence>"`]);

  return (
    wanted !== "" &&
    joined("\n\n", [
      "## Ask first",
      `The user hasn't said everything yet. Before you change anything, ask for ${wanted}: the copy and the logo follow from it. Skip what they told you since. If they want to decide later, carry on, and list it at the end.`,
      `\`pnpm dlx @kyh/init rename ${given} --project .\` puts their answers everywhere, as one commit, and prints what to run after it.${isUnnamed ? " The folder keeps its name, because you are working in it." : ""}`,
      about === undefined &&
        features.length === 0 &&
        "Nobody picked features for it either. `pnpm dlx @kyh/init features` lists them: suggest the ones that fit what it does, if any, and bring in what the user wants with `pnpm dlx @kyh/init add <features> --project .`. Settle `organizations` now, because it decides who owns every row.",
    ])
  );
};

const LEGAL_TOPICS: Partial<Record<FeatureName, string>> = {
  billing: "subscriptions and Stripe",
  marketing: "the waitlist",
  mcp: "connected apps",
  organizations: "organizations and invitations",
};

const legalText = (has: (feature: FeatureName) => boolean) => {
  const absent = Object.entries(LEGAL_TOPICS).flatMap(([feature, topic]) =>
    isFeature(feature) && !has(feature) ? [topic] : [],
  );

  return joined(" ", [
    "`privacy.mdx` and `terms.mdx` are init's owner's own.",
    `Take out of both what isn't true of this app: ${[...absent, "sign-in with GitHub", "the live demo", "code that is open source"].join(", ")}. The sections refer to each other by number.`,
    has("billing") &&
      "Section 2.10 of the terms describes how init bills: check it against how this product will.",
    "Leave the rest to the user, and tell them that both need a lawyer's eye and their own name before launch. `legal-pages.test.ts` pins their headings, links and dates, so change it along with them.",
  ]);
};

const icons = (has: (feature: FeatureName) => boolean) =>
  joined(", ", [
    "`packages/ui/src/components/logo.tsx`, which sign-in and the sidebar show",
    "`apps/web/public`",
    has("mobile") && "`apps/mobile/src/components/logo.tsx`, `apps/mobile/assets`",
    has("extension") && "`apps/extension/public`",
    has("desktop") && "`apps/desktop/resources`",
  ]);

const theirsPart = ({ features, github, name }: Made) => {
  const has = (feature: FeatureName) => features.includes(feature);
  const linksToRepository = has("docs") || has("legal") || has("marketing");

  return joined("\n\n", [
    `## 1. Make it theirs

init's name, repository, bundle IDs, seeded email address and README are replaced. What is left speaks for init's owner:

    git grep -niE "kyh|kaiyu|lorem|rocket|starter kit|discord|example\\.com|OWNER/" -- ':!pnpm-lock.yaml' ':!*.test.ts'`,

    bullets(
      "`apps/web/src/lib/site-config.ts` names init's owner as the author. Put in the user, by the name in `git config user.name`.",
      `\`${name}.example.com\` stands in for the production address, and \`hello@${name}.example.com\` for the contact address. Put in the real ones if they told you. Otherwise leave both, and list them at the end: don't make one up.`,
      has("marketing") &&
        "The marketing pages sell init, and their footer links to its owner. Rewrite them for this product, and promise only what it does today. `site-pages.test.ts` pins some of the wording, so change it along with a page.",
      has("legal") && legalText(has),
      has("billing") &&
        "No page says what the Pro plan costs or includes, and nothing in the app is kept for it. Settle both with the user before you add their Stripe keys.",
      linksToRepository &&
        github === undefined &&
        `\`OWNER/${name}\` stands in for a repository. Leave it until there is one. To remove the links instead, change the tests that pin them.`,
      linksToRepository &&
        github !== undefined &&
        "If the repository is private, links to it are dead for everyone else. Remove them, on the legal pages too, along with `repository` and what uses it in `apps/web/src/lib`. Change the tests that pin them.",
      `init's rocket is the logo. It is drawn in ${icons(has)}. ` +
        "If the user has a logo, use it in all of these. Otherwise draw a plain mark from the product's initial, and list it at the end as a stand-in.",
      "The quote beside the sign-in form, in `apps/web/src/app/(auth)/layout.tsx`, is Lorem Ipsum. Write a line about the product, or remove the panel.",
      "There is no `LICENSE`, and init's owner asks for none: the code is the user's. Add one only if they want to share it. `@kyh/tsconfig` is a published package, so it stays.",
    ),

    !has("organizations") &&
      "Each person has their own rows. If everyone should see the same ones, as in an internal tool, leave `ownerId` out of the `where` clauses, and keep it only to say who made a row.",

    "Ask who may sign up. Today, anyone with an email address can.",

    !has("legal") &&
      "There are no terms and no privacy policy. Tell the user that they need both before anyone outside their own team signs up.",

    "Done when you can name a reason for every match that remains.",
  ]);
};

const proof = (has: (feature: FeatureName) => boolean) => `## 2. Prove it runs

Run each gate \`AGENTS.md\` describes: \`pnpm format:fix\` and \`pnpm verify\`, a production build, then \`pnpm smoke\` and every \`pnpm e2e\` flow this machine can drive against the dev server. Run them one after the other: a build and \`verify\` at once overwrite each other's types. \`e2e\` drives the Chromium that this version of \`playwright-core\` expects. If it isn't installed, set \`E2E_CHROMIUM\` to another, or ask before you run \`pnpm exec playwright-core install chromium\`.${has("mobile") ? " The mobile flows need `pnpm e2e:android` first. Without a device or an emulator, that downloads about 5 GB and accepts Google's licences, so ask before you run it." : ""}

Done when all of them pass. Show the user a screenshot of their app from \`.evidence/\`.`;

const localPart = (name: string) => `## 3. Commit

Commit. The project is complete on this machine. It has no repository because they didn't want one, or because \`gh\` isn't signed in here: don't make one unless they ask. Then replace any \`OWNER/${name}\` in the project, commit, and run \`gh repo create <owner/name> --private --source=. --remote=origin --push\`. After that, \`pnpm dlx @kyh/init next --project .\` prints how to set up the cloud.`;

const PUSH = "## 3. Commit and push\n\nDone when your changes are on GitHub's default branch.";

const cloudPart = (repository: string, agent: AgentCommand | undefined) =>
  joined("\n\n", [
    "## 4. Set up the cloud",
    agent !== "codex" && `### For Claude\n\n${claudeCloud(repository)}`,
    agent !== "claude" && `### For Codex\n\n${CODEX_CLOUD}`,
    agent === undefined && "Set it up for the agent you are, unless they asked for the other.",
  ]);

/**
 * What a coding agent does once the script has made a project: the part that takes judgment. It
 * says nothing about a feature the project lacks, except what the user has to know because of it.
 */
export const promptFor = (made: Made, agent?: AgentCommand) => {
  const { about, cloud, features, folder, github, left = [], name } = made;
  const isInCloud = github !== undefined && cloud !== "none";

  return joined("\n\n", [
    `init's script made ${name}, in ${folder}, with ${features.join(", ") || "no optional features"}. ${about === undefined ? "" : `What it is for: ${about} `}The script did what is the same every time. Now do what takes judgment, in that folder, each step before the next. Commands are in its \`package.json\` and \`AGENTS.md\`.`,
    left.length > 0 && failedPart(left),
    skippedPart(made),
    theirsPart(made),
    proof((feature) => features.includes(feature)),
    github === undefined ? localPart(name) : PUSH,
    isInCloud && cloudPart(github.split("/").at(-1) ?? name, agent),
    `## Finish

Tell the user first that ${name} is still init's sample, a todo list, under its new name: nothing they asked for is built yet. Then ask what to build first, and suggest it from what the project is for. If they told you already, build that next. The todos show how a feature goes through the contract, the service, the database and the pages; take them out once something replaces them. After you replace a table, run \`pnpm db:reset\`: \`pnpm db:push\` stops to ask whether it was renamed.

Give the user one list, with links, of everything that now exists${github === undefined ? "" : `: the folder${isInCloud ? ", the repository and what you set up in the cloud" : " and the repository"}`}. Add, briefly: which features it has, what each gate showed, and what is still theirs to do, such as hosting, the production address, and the production keys in \`.env.example\`. \`pnpm dlx @kyh/init add <feature> --project .\` adds a feature later.`,
  ]);
};

/** What an agent reads in the help, before there is a project. */
export const ASK_FIRST = `
FOR CODING AGENTS

Ask the user once for all of this, and skip what they told you already:

  - Its name, and one sentence on what it does and for whom. Both can wait: leave out what they
    haven't decided, and the project gets a stand-in.
  - Its features. "features" lists them. Say what each adds, and which you suggest for this
    product and why. Name one in --with only when they want it: "add" brings in the others later.
    Settle organizations now, because it decides who owns every row.
  - Whether these are fine, because they happen unless the user says no: a private GitHub repository
    with the project's name, under the account gh is signed in to, and a cloud environment, which you
    set up with them after. --github <owner/name> and --visibility public change the first,
    --cloud none leaves out the second, and --github none leaves out both.

Then run the line with --dry-run, and show them what it prints, the repository above all. Run it
again without. That can take ten minutes when it has to download Postgres, so run it in the
background if your tool has a limit. It writes outside of the folder you are in and installs packages: if you run in a sandbox,
ask to run it outside. It ends by printing the steps that are left for you, and
"next --project <its folder>" prints them again.

This is the only way to make a project: don't clone init, or copy files out of it.`;

/** What is left once `add` has brought features in. */
export const afterAdding = (features: readonly FeatureName[]) =>
  joined("\n", [
    "  pnpm db:push && pnpm verify",
    "Then look at it with pnpm e2e, and tell the user which keys in .env.example it needs in production.",
    features.includes("organizations") &&
      "WARNING: organizations changes who owns every row. Data that is already there needs a plan first: an organization for each person, and each row's owner_id moved from the person to it. A schema push can't do that. Agree on it with the user before you touch a database with real rows.",
  ]);

interface Renamed {
  /** The project has a repository, whose description is now out of date. */
  readonly isDescribedAnew: boolean;
  /** The new name of its repository, if that follows. */
  readonly repository: string | undefined;
}

/** What is left once `rename` is done. */
export const afterRenaming = ({ isDescribedAnew, repository }: Renamed) =>
  joined("\n", [
    repository !== undefined && `  gh repo rename ${repository} --yes`,
    isDescribedAnew && `  gh repo edit --description "<the same sentence>"`,
    "  pnpm bootstrap --yes && pnpm format:fix && pnpm verify",
    "The seeded user's address has the name in it, so it is a new one. The folder keeps its name.",
  ]);
