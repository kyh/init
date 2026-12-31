import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";

import { createConsola } from "consola";

const REPOSITORY = "https://github.com/kyh/init";

const CLONE = path.join(homedir(), ".cache/kyh-init");

const SCRIPT = "packages/init/generator/cli.ts";

const say = createConsola({ stderr: process.stderr, stdout: process.stderr });

const run = (command: string, ...args: string[]) => {
  const { error, status, stderr, stdout } = spawnSync(command, args, {
    cwd: path.dirname(CLONE),
    encoding: "utf-8",
  });

  if (status !== 0) {
    throw new Error(
      `${command} ${error === undefined ? "failed" : "didn't start. Is it installed?"}\n${stderr ?? ""}${stdout ?? ""}\nIf this keeps happening, delete ${CLONE} and try again.`,
      { cause: error },
    );
  }
};

const getInit = () => {
  mkdirSync(path.dirname(CLONE), { recursive: true });

  if (existsSync(CLONE)) {
    say.start("Update init");
    run("git", "-C", CLONE, "fetch", "--quiet", "--depth=1", "origin", "main");
    run("git", "-C", CLONE, "reset", "--quiet", "--hard", "FETCH_HEAD");
  } else {
    say.start(`Get init, into ${CLONE}`);
    run("git", "clone", "--quiet", "--depth=1", REPOSITORY, CLONE);
  }

  run(
    "pnpm",
    `--dir=${CLONE}`,
    "install",
    "--frozen-lockfile",
    "--ignore-scripts",
    "--filter=init",
    "--filter=@kyh/init",
    "--config.confirm-modules-purge=false",
  );
};

// WARNING: pnpm tells init's script which folder it was run in, so run it here, not in the clone.
const bootstrap = (args: readonly string[]) =>
  spawnSync("pnpm", ["--silent", `--dir=${CLONE}`, "exec", "node", SCRIPT, ...args], {
    stdio: "inherit",
  }).status ?? 1;

const waitForBootstrap = () => {
  process.exitCode = 130;
};

process.once("SIGINT", waitForBootstrap);

try {
  getInit();
  process.exitCode = bootstrap(process.argv.slice(2));
} catch (error) {
  say.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
