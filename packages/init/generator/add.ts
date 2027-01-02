import { existsSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { consola } from "consola";

import { recordIn, recordLines } from "./answers.ts";
import type { ProjectRecord } from "./answers.ts";
import type { FeatureName } from "./features.ts";
import { afterAdding } from "./prompt.ts";
import { ask, CLI, output, run } from "./shell.ts";

const INIT_URL = "https://github.com/kyh/init";

const LOCKFILE = "pnpm-lock.yaml";

// WARNING: projects made before January 2027 came from an init that has `render` here.
const OLD_CLI = ".agents/skills/bootstrap/scripts/bootstrap.ts";

const recordFrom = (folder: string) =>
  recordIn(
    output("git", ["log", "-1", "--grep=^Init-Commit: ", "--format=%B"], { cwd: folder }) ?? "",
  );

/** What the project in `folder` was last made of, from its history. Throws when it doesn't say. */
export const recordOf = (folder: string) => {
  const record = existsSync(folder) ? recordFrom(folder) : undefined;

  if (record === undefined) {
    throw new Error(
      `${folder} has no commit that says what init made it of. A shallow clone hides it: git fetch --unshallow`,
    );
  }

  return record;
};

const checkOut = (commit: string, folder: string) => {
  if (output("git", ["cat-file", "-e", `${commit}^{commit}`]) === undefined) {
    ask("git", ["fetch", "--quiet", "--depth=1", INIT_URL, commit]);
  }

  ask("git", ["worktree", "add", "--quiet", "--detach", folder, commit]);
  ask(
    "pnpm",
    ["install", "--frozen-lockfile", "--ignore-scripts", "--filter=init", "--filter=@kyh/init"],
    { cwd: folder },
  );
};

const commitIn = (folder: string, project: string, message: string) => {
  const config = ["user.name", "user.email"].flatMap((key) => {
    const value = output("git", ["config", key], { cwd: project });

    return value === undefined ? [] : ["-c", `${key}=${value}`];
  });

  rmSync(path.join(folder, LOCKFILE), { force: true });
  ask("git", ["add", "--all", "--force"], { cwd: folder });
  ask("git", [...config, "commit", "--quiet", `--message=${message}`], { cwd: folder });
};

const fetchChange = (
  project: string,
  { answers, commit }: ProjectRecord,
  names: readonly string[],
) => {
  const temporary = mkdtempSync(path.join(tmpdir(), "init-add-"));
  const init = path.join(temporary, "init");
  const [before, after] = [path.join(temporary, "before"), path.join(temporary, "after")];
  const added = { ...answers, features: [...answers.features, ...names] };

  const renderTo = (folder: string, request: ProjectRecord["answers"]) => {
    const flags = ["--answers", JSON.stringify(request), "--out", folder];

    const script = [CLI, OLD_CLI].find((file) => existsSync(path.join(init, file))) ?? CLI;

    ask(process.execPath, [path.join(init, script), "render", ...flags], { cwd: init });
  };

  try {
    checkOut(commit, init);
    renderTo(before, answers);
    renderTo(after, added);

    ask("git", ["init", "--quiet"], { cwd: before });
    commitIn(before, project, "What init made");
    renameSync(path.join(before, ".git"), path.join(after, ".git"));

    const record = recordLines({ answers: added, commit });

    commitIn(after, project, `Add ${names.join(", ")}\n\n${record}`);
    ask("git", ["fetch", "--quiet", "--no-tags", after, "HEAD"], { cwd: project });
  } finally {
    output("git", ["worktree", "remove", "--force", init]);
    rmSync(temporary, { force: true, recursive: true });
  }
};

/**
 * Adds `names` to the project in `folder` as one commit. Returns whether it applied cleanly.
 * The init that the project came from renders it without them and with them, and the difference is
 * merged: so nothing else that changed in init since comes along, and the project's own changes stay.
 * This calls `render` in that older init: its flags and the recorded answers can't change.
 */
export const addFeatures = (folder: string, names: readonly FeatureName[]) => {
  const record = recordOf(folder);
  const added = names.filter((name) => !record.answers.features.includes(name));

  if (added.length === 0) {
    throw new Error(`${record.answers.name} has ${names.join(", ") || "all of that"} already`);
  }

  if (output("git", ["status", "--porcelain"], { cwd: folder }) !== "") {
    throw new Error(`${folder} has changes. Commit or stash them first`);
  }

  fetchChange(folder, record, added);

  if (output("git", ["cherry-pick", "FETCH_HEAD"], { cwd: folder }) === undefined) {
    consola.error(
      [
        `Your changes and ${added.join(", ")} meet in these files:\n`,
        output("git", ["diff", "--name-only", "--diff-filter=U"], { cwd: folder }) ?? "",
        "\nSettle each one, keeping both sides' intent. Then, in that folder:",
        `  pnpm install --no-frozen-lockfile && git add --all && git cherry-pick --continue --no-edit`,
        afterAdding(added),
        "\nOr go back to how it was: git cherry-pick --abort",
      ].join("\n"),
    );

    return false;
  }

  run("pnpm", ["install", "--no-frozen-lockfile"], { cwd: folder });
  ask("git", ["add", LOCKFILE], { cwd: folder });
  ask("git", ["commit", "--quiet", "--amend", "--no-edit"], { cwd: folder });
  consola.success(
    `Added ${added.join(", ")} as one commit. Next, in ${folder}:\n${afterAdding(added)}`,
  );

  return true;
};
