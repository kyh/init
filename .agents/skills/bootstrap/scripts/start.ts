import { existsSync } from "node:fs";
import path from "node:path";

import type { Answers, Given } from "./answers.ts";
import { writeProgress } from "./progress.ts";
import { output, pnpm, ROOT, run } from "./shell.ts";

const INIT = "kyh/init";

const hasHistory = () => existsSync(path.join(ROOT, ".git"));

const hasCommit = (folder: string) =>
  output("git", ["rev-parse", "--verify", "HEAD"], folder) !== undefined;

const originRepo = () => {
  const url = hasHistory() ? output("git", ["remote", "get-url", "origin"]) : undefined;

  return /[/:](?<repo>[\w-]+\/[\w.-]+?)(?:\.git)?\/?$/u.exec(url ?? "")?.groups?.repo;
};

const isCloneOfInit = () => originRepo()?.toLowerCase() === INIT;

/** The repository this copy already pushes to, as one made from init's template does. */
export const existingRepo = () => (isCloneOfInit() ? undefined : originRepo());

/** Where the project named `name` will be: a clone of init is left alone, and gets a sibling. */
export const folderOf = (name: string) => (isCloneOfInit() ? path.resolve(ROOT, "..", name) : ROOT);

export const githubLogin = () => output("gh", ["api", "user", "--jq", ".login"]);

const repoConflict = (repo: string) => {
  const existing = existingRepo();
  const isNew = repo !== "none" && repo !== existing;

  if (isNew && existing !== undefined) {
    return `This copy already pushes to ${existing}: leave the flag out to use that, or pass none`;
  }

  if (isNew && githubLogin() === undefined) {
    return "gh isn't installed, or isn't signed in: run gh auth login, or answer none";
  }

  return isNew && output("gh", ["api", `repos/${repo}`]) !== undefined
    ? `https://github.com/${repo} already exists`
    : undefined;
};

/** Why a well-formed answer can't be used here: something by that name is already there. */
export const conflictWith = (flag: string, text: string) => {
  if (flag === "github") {
    return repoConflict(text);
  }

  const folder = folderOf(text);

  return flag === "name" && folder !== ROOT && existsSync(folder)
    ? `${folder} already exists: to carry on with it, run pnpm bootstrap there`
    : undefined;
};

/** What about this machine or checkout would stop a project halfway. */
export const checkoutProblems = () => [
  ...(output("git", ["var", "GIT_COMMITTER_IDENT"]) === undefined
    ? ["git doesn't know who you are: set user.name and user.email with git config --global"]
    : []),
  ...(hasHistory() && hasCommit(ROOT) && output("git", ["status", "--porcelain"]) !== ""
    ? ["Commit or stash your changes first: a project starts from the last commit"]
    : []),
];

/** Gives the project a folder with one commit and the answers in it. Returns the folder. */
export const start = (given: Given, { github, name }: Answers) => {
  const folder = folderOf(name);
  const newRepo = github !== undefined && github !== existingRepo();

  if (folder !== ROOT) {
    run("git", ["checkout-index", "--all", `--prefix=${folder}/`]);
  }

  if (folder !== ROOT || !hasHistory()) {
    run("git", ["init", "--quiet", "--initial-branch=main"], folder);
  }

  if (!hasCommit(folder)) {
    run("git", ["add", "--all"], folder);
    run("git", ["commit", "--quiet", "--message=Start from init"], folder);
  }

  writeProgress({ done: [], given, newRepo }, folder);

  if (folder !== ROOT) {
    pnpm("install", folder);
  }

  return folder;
};
