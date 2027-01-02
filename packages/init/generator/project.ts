import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import path from "node:path";

import { consola } from "consola";

import { pnpmProblem } from "../../../scripts/pnpm-problem.ts";
import { ANSWERS, recordLines } from "./answers.ts";
import type { Answers, Given } from "./answers.ts";
import { FEATURE_NAMES } from "./features.ts";
import { standInFor } from "./rename.ts";
import { render, writeProject } from "./render.ts";
import { ask, githubLogin, output, run } from "./shell.ts";

/** Why a project has no repository although nobody said no to one. */
export const NO_GITHUB =
  "gh isn't installed, or isn't signed in, so the project stays on this machine. To have a GitHub repository, stop here and run gh auth login first.";

/** The repository a project gets when nobody names one, or undefined when gh can't make it. */
export const usualRepository = (name: string) => {
  const login = githubLogin();

  return login === undefined ? undefined : `${login}/${name}`;
};

/** A name for a project in `parent` that nobody named: free there, and as a repository under `login`. */
export const freeName = (parent: string, login: string | undefined) =>
  standInFor(
    (name) =>
      existsSync(path.join(parent, name)) ||
      (login !== undefined && output("gh", ["api", `repos/${login}/${name}`]) !== undefined),
  );

/** The name that the folder or the repository already gives a project, if it works as one. */
export const impliedName = ({ folder, github }: Pick<Given, "github"> & { folder?: string }) =>
  [folder === undefined ? undefined : path.basename(folder), github?.split("/")[1]].find(
    (name) => name !== undefined && ANSWERS.name.safeParse(name).success,
  );

/** The GitHub repository that the project in `folder` pushes to, if any. */
export const originOf = (folder: string) =>
  /github\.com[/:](?<repository>[\w-]+\/[\w.-]+?)(?:\.git)?$/u.exec(
    output("git", ["remote", "get-url", "origin"], { cwd: folder }) ?? "",
  )?.groups?.repository;

const githubProblem = (repo: string) => {
  if (githubLogin() === undefined) {
    return "--github: gh isn't installed, or isn't signed in. Run gh auth login, or say --github none";
  }

  return output("gh", ["api", `repos/${repo}`]) === undefined
    ? undefined
    : `--github: https://github.com/${repo} already exists. Name another, or say --github none`;
};

// WARNING: pnpm 11 adds itself to the lockfile of a repository that pins pnpm 12, on any command.
const LOCKFILE_ASIDE = ":!pnpm-lock.yaml";

/** What about this machine would stop the project, before anything is made. */
export const problemsHere = ({ github }: Answers, folder: string) => {
  const isDirty = output("git", ["status", "--porcelain", "--", ".", LOCKFILE_ASIDE]) !== "";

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
    pnpmProblem(),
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

  const description = about === undefined ? [] : [`--description=${about}`];
  const target = ["repo", "create", github, `--${visibility}`, ...description];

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

/** What `create` below would make: the same render, thrown away. */
export const planOf = (answers: Answers, folder: string) => ({
  about: answers.about,
  cloud: answers.github !== undefined && answers.cloud === "yes",
  features: answers.features,
  files: [...render(answers).keys()].toSorted(),
  folder,
  github: answers.github,
  leftOut: FEATURE_NAMES.filter((name) => !answers.features.includes(name)),
  name: answers.name,
  steps: stepsFor(answers).map((step) => ({ command: typed(step), what: step.what })),
  visibility: answers.github === undefined ? undefined : answers.visibility,
});

/** `planOf` for people. */
export const planText = (plan: ReturnType<typeof planOf>) =>
  [
    `\n${plan.name}: ${plan.about ?? "no description yet"}\n`,
    `  Folder    ${plan.folder}, ${plan.files.length} files`,
    `  With      ${plan.features.join(", ") || "nothing extra"}`,
    `  Without   ${plan.leftOut.join(", ") || "nothing left out"}`,
    `  GitHub    ${plan.github === undefined ? "none" : `${plan.github}, ${plan.visibility}`}`,
    `  Cloud     ${plan.cloud ? "an environment, which your agent sets up with you after" : "none"}`,
    `\n  Then it runs these, in that folder:`,
    ...plan.steps.map(({ command, what }) => `  - ${what}: ${command}`),
    "",
  ].join("\n");

const makeFolder = (answers: Answers, folder: string) => {
  const draft = `${folder}.unfinished-${process.pid}`;
  const commit = ask("git", ["rev-parse", "HEAD"]);

  try {
    mkdirSync(draft);
    writeProject(draft, render(answers));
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
 * Makes the project and finishes it. Returns the commands that are left, when a step fails. The folder comes with its
 * first commit or not at all: a draft beside it takes the name once that worked.
 */
export const create = (answers: Answers, folder: string) => {
  consola.start(`Write ${folder}`);
  makeFolder(answers, folder);

  const steps = stepsFor(answers);

  for (const [index, step] of steps.entries()) {
    consola.start(step.what);

    try {
      run(step.command, step.args, { cwd: folder });
    } catch {
      const left = steps.slice(index).map(typed);

      consola.error(
        [
          `${step.what}: see above. The project is there, so fix that, then run what is left:`,
          `cd ${quoted(folder)}`,
          ...left,
        ].join("\n  "),
      );

      return left;
    }
  }

  consola.success(`${answers.name} is ready in ${folder}`);

  return [];
};
