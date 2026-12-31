import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "../../../..");

// WARNING: only here for @kyh/init 0.1.1 and older, which run this path in a clone of main.
const run = (command: string, args: readonly string[], stdio: "ignore" | "inherit") => {
  const { status } = spawnSync(command, args, { stdio });

  if (status !== 0) {
    process.exit(status ?? 1);
  }
};

const install = ["install", "--frozen-lockfile", "--ignore-scripts", "--filter=@kyh/init"];

run("pnpm", [`--dir=${ROOT}`, ...install], "ignore");

run(
  process.execPath,
  [path.join(ROOT, "packages/init/generator/cli.ts"), ...process.argv.slice(2)],
  "inherit",
);
