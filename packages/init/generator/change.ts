import { existsSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { consola } from "consola";

import { answersFrom, recordIn, recordLines } from "./answers.ts";
import type { Given, ProjectRecord } from "./answers.ts";
import { refusal } from "./command-line.ts";
import type { FeatureName } from "./features.ts";
import { afterAdding, afterRenaming } from "./prompt.ts";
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

interface Change {
  readonly after: string;
  readonly answers: ProjectRecord["answers"];
  readonly title: string;
}

const fetchChange = (
  project: string,
  { answers, commit }: ProjectRecord,
  { answers: changed, title }: Change,
) => {
  const temporary = mkdtempSync(path.join(tmpdir(), "init-add-"));
  const init = path.join(temporary, "init");
  const [before, after] = [path.join(temporary, "before"), path.join(temporary, "after")];

  const renderTo = (folder: string, request: ProjectRecord["answers"]) => {
    const flags = ["--answers", JSON.stringify(request), "--out", folder];

    const script = [CLI, OLD_CLI].find((file) => existsSync(path.join(init, file))) ?? CLI;

    ask(process.execPath, [path.join(init, script), "render", ...flags], { cwd: init });
  };

  try {
    checkOut(commit, init);
    renderTo(before, answers);
    renderTo(after, changed);

    ask("git", ["init", "--quiet"], { cwd: before });
    commitIn(before, project, "What init made");
    renameSync(path.join(before, ".git"), path.join(after, ".git"));

    commitIn(after, project, `${title}\n\n${recordLines({ answers: changed, commit })}`);
    ask("git", ["fetch", "--quiet", "--no-tags", after, "HEAD"], { cwd: project });
  } finally {
    output("git", ["worktree", "remove", "--force", init]);
    rmSync(temporary, { force: true, recursive: true });
  }
};

// WARNING: this calls `render` in the init the project came from, so its flags and the recorded answers can't change.
const applyChange = (folder: string, record: ProjectRecord, change: Change) => {
  const { after, title } = change;

  if (output("git", ["status", "--porcelain"], { cwd: folder }) !== "") {
    throw new Error(`${folder} has changes. Commit or stash them first`);
  }

  fetchChange(folder, record, change);

  if (output("git", ["cherry-pick", "FETCH_HEAD"], { cwd: folder }) === undefined) {
    consola.error(
      [
        `${title}: your changes and this one meet in these files:\n`,
        output("git", ["diff", "--name-only", "--diff-filter=U"], { cwd: folder }) ?? "",
        "\nSettle each one, keeping both sides' intent. Then, in that folder:",
        `  pnpm install --no-frozen-lockfile && git add --all && git cherry-pick --continue --no-edit`,
        after,
        "\nOr go back to how it was: git cherry-pick --abort",
      ].join("\n"),
    );

    return false;
  }

  run("pnpm", ["install", "--no-frozen-lockfile"], { cwd: folder });
  ask("git", ["add", LOCKFILE], { cwd: folder });
  ask("git", ["commit", "--quiet", "--amend", "--no-edit"], { cwd: folder });
  consola.success(`${title}: done, as one commit. Next, in ${folder}:\n${after}`);

  return true;
};

/**
 * Adds the features in `names` to the project in `folder`, as one commit. Returns whether it applied
 * cleanly. The init that the project came from renders it as it was and as it will be, and the
 * difference is merged: so nothing else that changed in init since comes along, and the project's
 * own changes stay.
 */
export const addFeatures = (folder: string, names: readonly FeatureName[]) => {
  const record = recordOf(folder);
  const { answers } = record;
  const added = names.filter((name) => !answers.features.includes(name));

  if (added.length === 0) {
    throw new Error(`${answers.name} has ${names.join(", ") || "all of that"} already`);
  }

  return applyChange(folder, record, {
    after: afterAdding(added),
    answers: { ...answers, features: [...answers.features, ...added] },
    title: `Add ${added.join(", ")}`,
  });
};

/**
 * Gives the project in `folder` another name, another description, or both, wherever init wrote the
 * old ones. It is merged the way `addFeatures` does it. Returns whether it applied cleanly.
 */
export const renameProject = (folder: string, given: Pick<Given, "about" | "name">) => {
  const record = recordOf(folder);
  const old = record.answers;
  const { about = old.about, name = old.name } = given;
  const { answers, problems } = answersFrom({ about, name });

  if (answers === undefined) {
    throw refusal("Nothing was changed. Fix these:", problems);
  }

  if (answers.name === old.name && answers.about === old.about) {
    throw new Error(`${old.name} is called and described like that already`);
  }

  const [owner, repository] = old.github?.split("/") ?? [];
  const isRepositoryToo = repository === old.name && name !== old.name;

  return applyChange(folder, record, {
    after: afterRenaming({
      isDescribedAnew: old.github !== undefined && answers.about !== old.about,
      repository: isRepositoryToo ? name : undefined,
    }),
    answers: {
      ...old,
      about: answers.about,
      github: isRepositoryToo ? `${owner}/${name}` : old.github,
      name,
    },
    title: name === old.name ? `Describe ${name}` : `Rename ${old.name} to ${name}`,
  });
};
