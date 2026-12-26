import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

import { deleteScope, listed, readSetup, stacksIn, withoutGithub } from "./teardown-plan.ts";

const { confirm } = parseArgs({ options: { confirm: { type: "string" } } }).values;

const ROOT = realpathSync(path.resolve(import.meta.dirname, ".."));

const at = (file: string) => path.join(ROOT, file);

const read = (file: string) => (existsSync(at(file)) ? readFileSync(at(file), "utf-8") : undefined);

const output = (command: string, args: readonly string[]) => {
  const { status, stdout } = spawnSync(command, args, { cwd: ROOT, encoding: "utf-8" });

  return status === 0 ? stdout.trim() : undefined;
};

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

const ALLOW_DELETE = "gh auth refresh -h github.com -s delete_repo";

const DISALLOW_DELETE = "gh auth refresh -h github.com -r delete_repo";

const lookUp = (repo: string) => output("gh", ["api", "--include", `repos/${repo}`]);

const removeGithub = (repo: string) => {
  if (lookUp(repo) === undefined) {
    console.log(`  ○ ${repo}: gh can't find it, so it is already gone or gh isn't signed in to it`);

    return output("gh", ["auth", "status"]) !== undefined;
  }

  if (succeeds("gh", ["repo", "delete", repo, "--yes"])) {
    writeFileSync(at("setup.json"), withoutGithub(read("setup.json") ?? "{}"));

    return true;
  }

  console.log(`  ✗ ${repo} is still there: gh says why above.`);

  return false;
};

const removeDatabases = (ids: readonly string[]) => {
  if (ids.length === 0) {
    return true;
  }

  const removed = succeeds(
    "pnpm",
    supabase("stack", "destroy", "--yes", ...ids.flatMap((id) => ["--stack", id])),
  );

  if (removed) {
    rmSync(at(".env.database"), { force: true });
  }

  return removed;
};

const askForName = async (name: string) => {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await terminal.question(`Type ${name} to delete these, or press Enter to stop: `);

  terminal.close();

  return answer.trim();
};

const main = async () => {
  const setup = readSetup(read("package.json") ?? "{}", read("setup.json"));

  const list = output("pnpm", supabase("stack", "list", "--output-format", "json"));

  if (list === undefined) {
    console.error("Couldn't list the local databases. Run pnpm install, then this again.");

    return 1;
  }

  const stacks = stacksIn(list, at("packages/db"));

  console.log(listed(setup, stacks, ROOT));

  if (setup.github === undefined && stacks.length === 0) {
    return 0;
  }

  const isTerminal = process.stdin.isTTY && process.stdout.isTTY;
  const answer = confirm ?? (isTerminal ? await askForName(setup.name) : "");

  if (answer !== setup.name) {
    console.log(`Nothing was deleted. To delete: pnpm teardown --confirm ${setup.name}`);

    return confirm === undefined ? 0 : 1;
  }

  const scope = setup.github === undefined ? "unknown" : deleteScope(lookUp(setup.github) ?? "");

  if (scope === "missing") {
    console.log(
      `Nothing was deleted: your GitHub login may not delete repositories yet. Allow it, then run this again:\n  ${ALLOW_DELETE}`,
    );

    return 1;
  }

  const results = [
    setup.github === undefined || removeGithub(setup.github),
    removeDatabases(stacks.map(({ id }) => id)),
  ];

  if (results.includes(false)) {
    console.log("\nSomething is left. Fix what it says above and run this again.");

    return 1;
  }

  console.log("\nDone. What is left is yours to remove, from the list above.");

  if (scope === "granted") {
    console.log(
      `\nYour GitHub login may still delete repositories. If you allowed that only for this, take it back:\n  ${DISALLOW_DELETE}`,
    );
  }

  return 0;
};

process.exitCode = await main();
