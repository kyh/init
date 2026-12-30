import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";

import { recordLines } from "./answers.ts";
import type { Answers } from "./answers.ts";
import { FEATURE_NAMES } from "./features.ts";
import { render, writeProject } from "./render.ts";
import { ask, output, ROOT, run } from "./shell.ts";

const githubProblem = (repo: string) => {
  if (output("gh", ["api", "user", "--jq", ".login"]) === undefined) {
    return "--github: gh isn't installed, or isn't signed in. Run gh auth login, or answer none";
  }

  return output("gh", ["api", `repos/${repo}`]) === undefined
    ? undefined
    : `--github: https://github.com/${repo} already exists`;
};

/** What about this machine would stop the project, before anything is made. */
export const problemsHere = ({ github }: Answers, folder: string) => {
  const isDirty = output("git", ["status", "--porcelain"]) !== "";

  return [
    existsSync(folder) ? `<name>: ${folder} already exists` : undefined,
    existsSync(path.dirname(folder))
      ? undefined
      : `--folder: ${path.dirname(folder)} doesn't exist`,
    output("git", ["var", "GIT_COMMITTER_IDENT"]) === undefined
      ? "git doesn't know who you are: set user.name and user.email with git config --global"
      : undefined,
    isDirty
      ? "This clone of init has changes. Commit or stash them: a project records the commit it came from"
      : undefined,
    github === undefined ? undefined : githubProblem(github),
  ].filter((problem) => problem !== undefined);
};

interface Step {
  readonly args: readonly string[];
  readonly command: string;
  readonly what: string;
}

const LOCAL_STEPS: readonly Step[] = [
  { args: ["install"], command: "pnpm", what: "Install its packages" },
  {
    args: ["bootstrap", "--yes"],
    command: "pnpm",
    what: "Set up .env, a local database and a seeded login",
  },
  { args: ["verify"], command: "pnpm", what: "Check types, lint, unused code and tests" },
];

const stepsFor = ({ about, github, visibility }: Answers) => {
  if (github === undefined) {
    return LOCAL_STEPS;
  }

  const target = ["repo", "create", github, `--${visibility}`, `--description=${about}`];

  const publish: Step = {
    args: [...target, "--source=.", "--remote=origin", "--push"],
    command: "gh",
    what: `Create ${github} (${visibility}) and push`,
  };

  return [...LOCAL_STEPS, publish];
};

const quoted = (word: string) =>
  /^[\w./=:-]+$/u.test(word) ? word : `'${word.replaceAll("'", String.raw`'\''`)}'`;

const typed = ({ args, command }: Step) => [command, ...args].map(quoted).join(" ");

/** What `create` would make: the same render, thrown away. */
export const planOf = (answers: Answers, folder: string) => ({
  about: answers.about,
  features: answers.features,
  files: [...render(ROOT, answers.features, answers).keys()].toSorted(),
  folder,
  leftOut: FEATURE_NAMES.filter((name) => !answers.features.includes(name)),
  name: answers.name,
  steps: stepsFor(answers).map((step) => ({ command: typed(step), what: step.what })),
});

/** `planOf` for people. */
export const planText = (plan: ReturnType<typeof planOf>) =>
  [
    `\n${plan.name}: ${plan.about}\n`,
    `  Folder    ${plan.folder}, ${plan.files.length} files`,
    `  With      ${plan.features.join(", ") || "nothing extra"}`,
    `  Without   ${plan.leftOut.join(", ") || "nothing left out"}`,
    `\n  Then, in that folder:`,
    ...plan.steps.map(({ command, what }) => `  - ${what}: ${command}`),
    "",
  ].join("\n");

const makeFolder = (answers: Answers, folder: string) => {
  const draft = `${folder}.unfinished-${process.pid}`;
  const commit = ask("git", ["rev-parse", "HEAD"]);

  try {
    mkdirSync(draft);
    writeProject(ROOT, draft, render(ROOT, answers.features, answers));
    run("pnpm", ["install", "--lockfile-only", "--no-frozen-lockfile"], { cwd: draft });
    ask("git", ["init", "--quiet", "--initial-branch=main"], { cwd: draft });
    ask("git", ["add", "--all"], { cwd: draft });
    ask(
      "git",
      [
        "commit",
        "--quiet",
        `--message=Start ${answers.name}`,
        `--message=${recordLines({ answers, commit })}`,
      ],
      { cwd: draft },
    );
    renameSync(draft, folder);
  } catch (error) {
    rmSync(draft, { force: true, recursive: true });

    const reason = error instanceof Error ? error.message : String(error);

    throw new Error(`Nothing was made: ${reason}`, { cause: error });
  }
};

/**
 * Makes the project and finishes it. Returns whether every step worked. The folder comes with its
 * first commit or not at all: a draft beside it takes the name once that worked.
 */
export const create = (answers: Answers, folder: string) => {
  console.log(`\n▸ Write ${folder}`);
  makeFolder(answers, folder);

  const steps = stepsFor(answers);

  for (const [index, step] of steps.entries()) {
    console.log(`\n▸ ${step.what}`);

    try {
      run(step.command, step.args, { cwd: folder });
    } catch {
      const left = steps.slice(index).map(typed);

      console.error(
        `\n✗ ${step.what}: see above. The project is there, so fix that, then run what is left:\n`,
      );
      console.error([`cd ${quoted(folder)}`, ...left].map((line) => `  ${line}`).join("\n"));

      return false;
    }
  }

  console.log(`\n✓ ${answers.name} is ready in ${folder}`);

  return true;
};
