import { spawnSync } from "node:child_process";
import path from "node:path";

/** The clone of init that this script is in. */
export const ROOT = path.resolve(import.meta.dirname, "../../..");

/** This tool's entry, from the root of a clone. `@kyh/init` and `add` run it by this path. */
export const CLI = "packages/init/generator/cli.ts";

interface Where {
  readonly cwd?: string;
}

const nameOf = (command: string, [first]: readonly string[]) =>
  first === undefined ? command : `${command} ${first}`;

const capture = (command: string, args: readonly string[], { cwd = ROOT }: Where = {}) =>
  spawnSync(command, args, { cwd, encoding: "utf-8", maxBuffer: 64 * 1024 * 1024 });

/** Runs a command, showing its output. Throws when it fails. */
export const run = (command: string, args: readonly string[], { cwd = ROOT }: Where = {}) => {
  const { error, status } = spawnSync(command, args, { cwd, stdio: "inherit" });

  if (status !== 0) {
    throw new Error(`${nameOf(command, args)} failed`, { cause: error });
  }
};

/** Runs a command and returns its trimmed output. Throws, with what it said, when it fails. */
export const ask = (command: string, args: readonly string[], where?: Where) => {
  const { error, status, stderr, stdout } = capture(command, args, where);

  if (status !== 0) {
    throw new Error(`${nameOf(command, args)} failed:\n${stderr}${stdout}`, { cause: error });
  }

  return stdout.trim();
};

/** A command's trimmed output, or undefined when it fails or isn't installed. */
export const output = (command: string, args: readonly string[], where?: Where) => {
  const { status, stdout } = capture(command, args, where);

  return status === 0 ? stdout.trim() : undefined;
};

/** Who gh is signed in as, or undefined when it isn't, or isn't installed. */
export const githubLogin = () => output("gh", ["api", "user", "--jq", ".login"]);
