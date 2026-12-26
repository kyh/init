import { spawnSync } from "node:child_process";
import { existsSync, realpathSync, rmSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

import { answersFrom } from "./answers.ts";
import { readProgress } from "./progress.ts";
import type { Progress } from "./progress.ts";
import { output, ROOT } from "./shell.ts";
import { deleteScope, listed, stacksIn } from "./teardown-plan.ts";

const USAGE = `pnpm teardown <folder>                   List what pnpm bootstrap made for the project in <folder>
pnpm teardown <folder> --confirm <name>  Delete it`;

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
    console.log(`  ○ ${repo}: gh can't find it, so it is already gone or gh isn't signed in to it`);

    return output("gh", ["auth", "status"]) !== undefined;
  }

  if (succeeds("gh", ["repo", "delete", repo, "--yes"])) {
    console.log(`  ✓ ${repo} is deleted`);

    return true;
  }

  console.log(`  ✗ ${repo} is still there: gh says why above.`);

  return false;
};

const removeDatabases = (ids: readonly string[]) =>
  ids.length === 0 ||
  succeeds("pnpm", supabase("stack", "destroy", "--yes", ...ids.flatMap((id) => ["--stack", id])));

const askForName = async (name: string) => {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question(`Type ${name} to delete these, or press Enter to stop: `);

  terminal.close();

  return answer.trim();
};

const trialIn = (folder: string, { given, newRepo }: Progress) => {
  const { github, name } = answersFrom(given);
  const origin = output("git", ["remote", "get-url", "origin"], folder) ?? "";
  const isOurs = newRepo && github !== undefined && origin.includes(github);

  return { folder, github: isOurs ? github : undefined, name };
};

const hasUnpushedWork = (folder: string) =>
  output("git", ["status", "--porcelain"], folder) !== "" ||
  output("git", ["log", "--branches", "--not", "--remotes", "--oneline"], folder) !== "";

const main = async () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { confirm: { type: "string" } },
  });

  const [target] = positionals;

  if (target === undefined || positionals.length > 1) {
    console.error(USAGE);

    return 2;
  }

  const asked = path.resolve(ROOT, target);
  const folder = existsSync(asked) ? realpathSync(asked) : asked;
  const progress = folder === ROOT ? undefined : readProgress(folder);

  if (progress === undefined) {
    console.error(`${folder} isn't a project that pnpm bootstrap made on this machine`);

    return 1;
  }

  const trial = trialIn(folder, progress);
  const list = output("pnpm", supabase("stack", "list", "--output-format", "json"));

  if (list === undefined) {
    console.error("Couldn't list the local databases. Run pnpm install, then this again.");

    return 1;
  }

  const stacks = stacksIn(list, path.join(folder, "packages/db"));

  console.log(listed(trial, stacks, hasUnpushedWork(folder)));

  const isTerminal = process.stdin.isTTY && process.stdout.isTTY;
  const answer = values.confirm ?? (isTerminal ? await askForName(trial.name) : "");

  if (answer !== trial.name) {
    console.log(`Nothing was deleted. To delete: pnpm teardown ${target} --confirm ${trial.name}`);

    return values.confirm === undefined ? 0 : 1;
  }

  const scope = trial.github === undefined ? "unknown" : deleteScope(lookUp(trial.github) ?? "");

  if (scope === "missing") {
    console.log(
      `Nothing was deleted: your GitHub login may not delete repositories yet. Allow it, then run this again:\n  ${ALLOW_DELETE}`,
    );

    return 1;
  }

  const results = [
    trial.github === undefined || removeGithub(trial.github),
    removeDatabases(stacks.map(({ id }) => id)),
  ];

  if (results.includes(false)) {
    console.log("\nSomething is left. Fix what it says above and run this again.");

    return 1;
  }

  rmSync(folder, { force: true, recursive: true });
  console.log("\nDone.");

  if (scope === "granted") {
    console.log(
      `\nYour GitHub login may still delete repositories. If you allowed that only for this, take it back:\n  ${DISALLOW_DELETE}`,
    );
  }

  return 0;
};

process.exitCode = await main();
