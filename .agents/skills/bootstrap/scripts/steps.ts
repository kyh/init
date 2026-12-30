import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { answersFrom, unwanted } from "./answers.ts";
import type { Answers } from "./answers.ts";
import type { Progress, StepName } from "./progress.ts";
import { docsHomeOf, readmeOf, renamed } from "./rename.ts";
import { git, output, pnpm, ROOT, run } from "./shell.ts";
import { isTarget } from "./trim-repo.ts";

const INIT_URL = "https://github.com/kyh/init";

const BRANCHES = { multi: "main", single: "single-tenant" };

const SCRIPT = ".agents/skills/bootstrap/scripts/bootstrap.ts";

const NOT_RENAMED = ["LICENSE", "pnpm-lock.yaml", ".agents/skills/bootstrap/"];

const TRIM = ".agents/skills/bootstrap/scripts/trim.ts";

const at = (file: string) => path.join(ROOT, file);

const isClean = () => output("git", ["status", "--porcelain"]) === "";

const commit = (message: string) => {
  git("add", "--all");

  if (output("git", ["diff", "--cached", "--quiet"]) === undefined) {
    git("commit", "--quiet", `--message=${message}`);
  }
};

const stashLeftovers = () => {
  if (!isClean()) {
    console.log(
      "Starting this step from the last commit again. git stash list shows what was not committed.",
    );
    git("stash", "push", "--quiet", "--include-untracked", "--message=bootstrap: cut off");
  }
};

const targetsOf = (answers: Answers) => [...unwanted(answers), "init"].filter(isTarget);

export const trimCommand = (answers: Answers) =>
  `pnpm exec node ${TRIM} ${targetsOf(answers).join(" ")}`;

const versionHere = () =>
  existsSync(at("packages/contract/src/organization")) ? "multi" : "single";

const takeVersion = ({ tenancy }: Answers) => {
  if (versionHere() === tenancy) {
    return "continue";
  }

  const branch = BRANCHES[tenancy];

  stashLeftovers();
  git("fetch", "--quiet", "--depth=1", INIT_URL, branch);

  if (output("git", ["cat-file", "-e", `FETCH_HEAD:${SCRIPT}`]) === undefined) {
    throw new Error(
      `init's ${branch} branch doesn't have this script yet, so this can't carry on there`,
    );
  }

  git("read-tree", "--reset", "-u", "FETCH_HEAD");
  commit(`Take the ${tenancy}-tenant version`);
  pnpm("install");

  return "relaunch";
};

const trackedFiles = () =>
  (output("git", ["ls-files", "-z"]) ?? "")
    .split("\0")
    .filter(
      (file) =>
        lstatSync(at(file), { throwIfNoEntry: false })?.isFile() === true &&
        !NOT_RENAMED.some((kept) => file.startsWith(kept)),
    );

const rename = (answers: Answers) => {
  for (const file of trackedFiles()) {
    const bytes = readFileSync(at(file));
    const text = bytes.includes(0) ? "" : bytes.toString("utf-8");
    const after = renamed(text, answers);

    if (after !== text) {
      writeFileSync(at(file), after);
    }
  }

  writeFileSync(at("README.md"), readmeOf(answers));

  const docs = "apps/web/content/docs";

  if (existsSync(at(docs)) && !existsSync(at(`${docs}/overview`))) {
    writeFileSync(
      at(`${docs}/index.mdx`),
      docsHomeOf(answers, new Date().toISOString().slice(0, 10)),
    );
  }
};

const trim = (targets: readonly string[], stdout: "ignore" | "inherit" = "ignore") => {
  const { status } = spawnSync(process.execPath, [at(TRIM), ...targets], {
    stdio: ["ignore", stdout, "inherit"],
  });

  if (status !== 0) {
    throw new Error("The removal script stopped before it changed anything");
  }
};

const remove = (answers: Answers) => {
  stashLeftovers();
  trim(targetsOf(answers));
  rename(answers);

  pnpm("install --no-frozen-lockfile");
  pnpm("typecheck");
  pnpm("format:fix");
  pnpm("lint:fix");
  pnpm("format:fix");
  commit(`Make it ${answers.name}`);
};

const hasOrigin = () => output("git", ["remote", "get-url", "origin"]) !== undefined;

const push = () => {
  git("push", "--set-upstream", "origin", "HEAD");
};

const publish = ({ about, github, visibility }: Answers, newRepo: boolean) => {
  if (github === undefined) {
    return;
  }

  if (newRepo && !hasOrigin()) {
    run("gh", [
      "repo",
      "create",
      github,
      `--${visibility}`,
      `--description=${about}`,
      `--source=${ROOT}`,
      "--remote=origin",
    ]);
  }

  push();
};

/** The last thing that ties the project to init goes: the bootstrap skill, this script with it. */
export const detach = () => {
  if (!isClean()) {
    throw new Error("Commit your changes first");
  }

  trim(["bootstrap"], "inherit");
  pnpm("format:fix");
  commit("Remove the bootstrap skill");

  if (hasOrigin()) {
    push();
  }
};

/** Does one step. "relaunch" means this script's own files changed under it. */
export const doStep = (step: StepName, { given, newRepo }: Progress) => {
  const answers = answersFrom(given);

  switch (step) {
    case "version": {
      return takeVersion(answers);
    }

    case "remove": {
      remove(answers);

      return "continue";
    }

    case "provision": {
      pnpm("bootstrap --yes");

      return "continue";
    }

    case "check": {
      pnpm("verify");

      return "continue";
    }

    case "github": {
      publish(answers, newRepo);

      return "continue";
    }

    default: {
      return step satisfies never;
    }
  }
};
