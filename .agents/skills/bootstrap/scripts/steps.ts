import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { answersFrom, unwanted } from "./answers.ts";
import type { Answers } from "./answers.ts";
import type { Progress, StepName } from "./progress.ts";
import { git, output, pnpm, ROOT, run } from "./shell.ts";
import { isTarget } from "./trim-repo.ts";

const INIT_URL = "https://github.com/kyh/init";

const BRANCHES = { multi: "main", single: "single-tenant" };

const SCRIPT = ".agents/skills/bootstrap/scripts/bootstrap.ts";

const TRIM = ".agents/skills/bootstrap/scripts/trim.ts";

const at = (file: string) => path.join(ROOT, file);

const isClean = () => output("git", ["status", "--porcelain"]) === "";

const commit = (message: string, ...paths: readonly string[]) => {
  git("add", "--all", "--", ...paths);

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

/** What trim.ts has to remove. The single-tenant version has no `docs` target. */
export const targetsOf = (answers: Answers) => unwanted(answers).filter(isTarget);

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
  commit(`Take init's ${tenancy}-tenant version`, ".");
  pnpm("install");

  return "relaunch";
};

const rename = (name: string) => {
  const manifest = readFileSync(at("package.json"), "utf-8");

  writeFileSync(at("package.json"), manifest.replace(`"name": "init"`, `"name": "${name}"`));
};

const remove = (answers: Answers) => {
  const targets = targetsOf(answers);

  stashLeftovers();
  rename(answers.name);

  if (targets.length > 0) {
    const { status } = spawnSync(process.execPath, [at(TRIM), ...targets], {
      stdio: ["ignore", "ignore", "inherit"],
    });

    if (status !== 0) {
      throw new Error("The removal script stopped before it changed anything");
    }
  }

  pnpm("install --no-frozen-lockfile");
  pnpm("typecheck");
  pnpm("lint:fix");
  pnpm("format:fix");
  commit(`Make ${answers.name} from init`, ".");
};

const publish = ({ about, github, visibility }: Answers, newRepo: boolean) => {
  if (github === undefined) {
    return;
  }

  if (newRepo) {
    if (output("git", ["remote", "get-url", "origin"]) === undefined) {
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

    writeFileSync(at("setup.json"), `${JSON.stringify({ github }, null, 2)}\n`);
    commit("Record the GitHub repository", "setup.json");
  }

  git("push", "--set-upstream", "origin", "HEAD");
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
