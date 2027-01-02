import type { FeatureName } from "./features.ts";

const APP_LINES: Partial<Record<FeatureName, string>> = {
  cli: "- `apps/cli`: a command for the shell (`pnpm cli`)",
  desktop: "- `apps/desktop`: an Electron desktop app (`pnpm dev:desktop`)",
  extension: "- `apps/extension`: a Chrome extension (`pnpm dev:extension`)",
  mobile: "- `apps/mobile`: an Expo app for iOS and Android (`pnpm dev:mobile`)",
};

const STAND_IN = "new-project";

/** The name of a project until somebody gives it one: the first that isn't taken. */
export const standInFor = (isTaken: (name: string) => boolean, number = 1): string => {
  const name = number === 1 ? STAND_IN : `${STAND_IN}-${number}`;

  return isTaken(name) ? standInFor(isTaken, number + 1) : name;
};

export const isStandIn = (name: string) => /^new-project(?:-\d+)?$/u.test(name);

/** What a project's text says it does, until somebody says what that is. */
export const NOT_DESCRIBED = "A new project, yet to be described.";

/** What a project is called and made of, as far as its text says so. */
export interface Identity {
  readonly about?: string | undefined;
  readonly features: readonly FeatureName[];
  /** `owner/name`, or undefined when it has no repository. */
  readonly github: string | undefined;
  readonly name: string;
}

/** `my-app` as people read it: My App. */
export const titleOf = (name: string) =>
  name
    .split("-")
    .map((word) => word.slice(0, 1).toUpperCase() + word.slice(1))
    .join(" ");

const siteOf = (name: string) => `${name}.example.com`;

const quoted = (text: string) => JSON.stringify(text);

const STARTER = " is an agent-first, multi-platform TypeScript starter: one typed stack";

const replacementsFor = ({ about = NOT_DESCRIBED, github, name }: Identity) => {
  const title = titleOf(name);
  const bundle = `com.${name.replaceAll("-", "")}`;

  return [
    [STARTER, `: ${about.replace(/\.$/u, "")}. One typed stack`],
    [`"An AI native starter kit to build, launch, and scale your next project."`, quoted(about)],
    [/(?<=tagline: )An AI native starter kit[^"]+/gu, quoted(about).slice(1, -1)],
    [/"Your AI-native starter kit [^"]+"/gu, quoted(about)],
    [/"Chrome extension for Init - [^"]+"/gu, quoted(about)],
    ["Init - AI Starter Kit", title],
    ["kai@kyh.io", `hello@${siteOf(name)}`],
    ["init.kyh.io", siteOf(name)],
    [/(?<!@)kyh\/init/gu, github ?? `OWNER/${name}`],
    [`"author": "kyh"`, `"author": ${quoted(title)}`],
    ["com.init.desktop", `${bundle}.desktop`],
    ["your.bundle.identifier", `${bundle}.mobile`],
    [`name: "expo"`, `name: ${quoted(title)}`],
    [`scheme: "expo"`, `scheme: ${quoted(name)}`],
    [`slug: "expo"`, `slug: ${quoted(name)}`],
    ["expo://", `${name}://`],
    ["INIT_SITE", `${name.replaceAll("-", "_").toUpperCase()}_SITE`],
    [/\binit(?=-(?:cli|command|e2e|git-branch)\b)/gu, name],
    [/\binit(?=\.(?:example|local|test)\b)/gu, name],
    [/(?<=["*])init(?=["*])|\binit(?= <)/gu, name],
    [/(?<=\bcd )init\b/gu, name],
    [/\bInit\b/gu, title],
  ] as const;
};

const sourceOf = (find: RegExp | string) =>
  find instanceof RegExp ? find.source : RegExp.escape(find);

/**
 * `text` with init's names, addresses and bundle IDs swapped for the project's own. In one pass, so
 * nothing in the new ones is taken for init's.
 */
export const renamed = (text: string, identity: Identity) => {
  const replacements = replacementsFor(identity);
  const any = new RegExp(replacements.map(([find]) => `(${sourceOf(find)})`).join("|"), "gu");

  return text.replaceAll(any, (found, ...groups) => {
    const index = groups.slice(0, replacements.length).findIndex((group) => group !== undefined);

    return replacements[index]?.[1] ?? found;
  });
};

/** The project's own README, in place of the one that sells init. */
export const readmeOf = ({ about = NOT_DESCRIBED, features, name }: Identity) =>
  `# ${titleOf(name)}

${about}

## Getting started

You need [pnpm](https://pnpm.io/installation), at the version \`packageManager\` names in \`package.json\`, and a platform the Supabase CLI's [native runtime](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) supports, for the local database.

\`\`\`sh
pnpm install && pnpm bootstrap --yes # writes .env, starts Postgres, pushes the schema, seeds a user
pnpm dev:web                         # http://localhost:3000
\`\`\`

Sign in as \`dev@${name}.local\` with the code that the dev server prints.

## What's inside

- \`apps/web\`: the Next.js web app, which also serves the API (\`pnpm dev:web\`)
${features
  .flatMap((feature) => APP_LINES[feature] ?? [])
  .map((line) => `${line}\n`)
  .join(
    "",
  )}- \`packages\`: the API contract and its implementation, the database schema, and the shared UI

[\`AGENTS.md\`](./AGENTS.md) has the rest: the commands, how the code is laid out, and how to check a change. It is written for coding agents, and people can read it too.
`;

/** The docs home for a project that kept none of init's pages, whose links would be dead. */
export const docsHomeOf = ({ about = NOT_DESCRIBED, name }: Identity, today: string) =>
  `---
title: ${quoted(`${titleOf(name)} Docs`)}
description: ${quoted(about)}
modified: ${today}
---

Nothing is written here yet. Each \`.mdx\` file in \`apps/web/content/docs\` becomes a page.
`;
