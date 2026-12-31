import { spawnSync } from "node:child_process";
import path from "node:path";

import { callingAgent } from "./env.ts";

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

/** Whether a person is watching a terminal. An agent, or a file, only gets what it has to read. */
export const isWatched = process.stdout.isTTY && callingAgent() === undefined;

const ENDING = 60;

/**
 * Runs a command, showing its output to a person as it comes, and to anyone else only the end of it
 * when it fails: a coding agent's tool cuts long output off, and what it is to do next comes last.
 * Throws when it fails.
 */
export const run = (command: string, args: readonly string[], where: Where = {}) => {
  const { cwd = ROOT } = where;

  const { error, status, stderr, stdout } = isWatched
    ? { ...spawnSync(command, args, { cwd, stdio: "inherit" }), stderr: "", stdout: "" }
    : capture(command, args, where);

  if (status !== 0) {
    console.error(`${stdout}${stderr}`.trimEnd().split("\n").slice(-ENDING).join("\n"));
  }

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
