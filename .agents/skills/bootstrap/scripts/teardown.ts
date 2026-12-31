import { spawnSync } from "node:child_process";
import { existsSync, realpathSync, rmSync } from "node:fs";
import path from "node:path";

import { defineCommand, runMain } from "citty";
import type { ArgsDef } from "citty";
import { consola } from "consola";

import { recordOf } from "./add.ts";
import type { ProjectRecord } from "./answers.ts";
import { attempt, refusal, showUsage, strays } from "./command-line.ts";
import { output, ROOT } from "./shell.ts";
import { deleteScope, listed, stacksIn } from "./teardown-plan.ts";

const ALLOW_DELETE = "gh auth refresh -h github.com -s delete_repo";

const DISALLOW_DELETE = "gh auth refresh -h github.com -r delete_repo";

const succeeds = (command: string, args: readonly string[]) =>
  spawnSync(command, args, { cwd: ROOT, stdio: "inherit" }).status === 0;

const supabase = (...args: readonly string[]) => [
  "--silent",
  "-F",
  "db",
  "exec",
  "supabase",
  ...args,
];

const lookUp = (repo: string) => output("gh", ["api", "--include", `repos/${repo}`]);

const removeGithub = (repo: string) => {
  if (lookUp(repo) === undefined) {
    consola.info(`${repo}: gh can't find it, so it is already gone or gh isn't signed in to it`);

    return output("gh", ["auth", "status"]) !== undefined;
  }

  if (succeeds("gh", ["repo", "delete", repo, "--yes"])) {
    consola.success(`${repo} is deleted`);

    return true;
  }

  consola.error(`${repo} is still there: gh says why above.`);

  return false;
};

const removeDatabases = (ids: readonly string[]) =>
  ids.length === 0 ||
  succeeds("pnpm", supabase("stack", "destroy", "--yes", ...ids.flatMap((id) => ["--stack", id])));

const trialIn = (folder: string, { answers: { github, name } }: ProjectRecord) => {
  const origin = output("git", ["remote", "get-url", "origin"], { cwd: folder }) ?? "";
  const isOurs = github !== undefined && origin.includes(github);

  return { folder, github: isOurs ? github : undefined, name };
};

const hasUnpushedWork = (folder: string) =>
  output("git", ["status", "--porcelain"], { cwd: folder }) !== "" ||
  output("git", ["log", "--branches", "--not", "--remotes", "--oneline"], { cwd: folder }) !== "";

const findTrial = (target: string) => {
  const asked = path.resolve(ROOT, target);
  const folder = existsSync(asked) ? realpathSync(asked) : asked;
  const record = folder === ROOT || !existsSync(folder) ? undefined : recordOf(folder);

  if (record === undefined) {
    throw new Error(`${folder} isn't a project that pnpm bootstrap made`);
  }

  return trialIn(folder, record);
};

const isConfirmed = async (name: string, confirm: string | undefined) => {
  if (confirm !== undefined || !process.stdin.isTTY || !process.stdout.isTTY) {
    return confirm === name;
  }

  const typed = await consola.prompt(`Type ${name} to delete these, or press Enter to stop:`, {
    cancel: "reject",
    type: "text",
  });

  return typed === name;
};

const teardown = async (target: string, confirm: string | undefined) => {
  const trial = findTrial(target);
  const list = output("pnpm", supabase("stack", "list", "--output-format", "json"));

  if (list === undefined) {
    throw new Error("Couldn't list the local databases. Run pnpm install, then this again.");
  }

  const stacks = stacksIn(list, path.join(trial.folder, "packages/db"));

  console.log(listed(trial, stacks, hasUnpushedWork(trial.folder)));

  if (!(await isConfirmed(trial.name, confirm))) {
    consola.info(`Nothing was deleted. To delete: pnpm teardown ${target} --confirm ${trial.name}`);
    process.exitCode = confirm === undefined ? 0 : 1;

    return;
  }

  const scope = trial.github === undefined ? "unknown" : deleteScope(lookUp(trial.github) ?? "");

  if (scope === "missing") {
    throw new Error(
      `Nothing was deleted: your GitHub login may not delete repositories yet. Allow it, then run this again:\n  ${ALLOW_DELETE}`,
    );
  }

  const results = [
    trial.github === undefined || removeGithub(trial.github),
    removeDatabases(stacks.map(({ id }) => id)),
  ];

  if (results.includes(false)) {
    throw new Error("Something is left. Fix what it says above and run this again.");
  }

  rmSync(trial.folder, { force: true, recursive: true });
  consola.success(`${trial.name} is gone`);

  if (scope === "granted") {
    consola.info(
      `Your GitHub login may still delete repositories. If you allowed that only for this, take it back:\n  ${DISALLOW_DELETE}`,
    );
  }
};

const FLAGS = {
  folder: { description: "The project's folder", required: true, type: "positional" },
  confirm: {
    description: "The project's name, to delete it. Without it, this only lists",
    type: "string",
    valueHint: "name",
  },
} satisfies ArgsDef;

const main = defineCommand({
  args: FLAGS,
  meta: { description: "Delete what pnpm bootstrap made for a project", name: "pnpm teardown" },
  run: async ({ args }) => {
    await attempt(async () => {
      const problems = strays(args, FLAGS);

      if (problems.length > 0) {
        throw refusal("Nothing was deleted. Fix these:", problems);
      }

      await teardown(args.folder, args.confirm);
    });
  },
});

await runMain(main, { showUsage });
