import { spawnSync } from "node:child_process";
import path from "node:path";

/** The clone of init that this script is in. */
export const ROOT = path.resolve(import.meta.dirname, "../../../..");

interface Where {
  readonly cwd?: string;
}

const nameOf = (command: string, [first]: readonly string[]) =>
  first === undefined ? command : `${command} ${first}`;

/** A command's trimmed output, or undefined when it fails or isn't installed. */
export const output = (command: string, args: readonly string[], { cwd = ROOT }: Where = {}) => {
  const { status, stdout } = spawnSync(command, args, {
    cwd,
    encoding: "utf-8",
    maxBuffer: 64 * 1024 * 1024,
  });

  return status === 0 ? stdout.trim() : undefined;
};

/** Runs a command, showing its output. Throws when it fails. */
export const run = (command: string, args: readonly string[], { cwd = ROOT }: Where = {}) => {
  const { error, status } = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
  });

  if (status !== 0) {
    throw new Error(`${nameOf(command, args)} failed`, { cause: error });
  }
};

/** Runs a command and returns its trimmed output. Throws, with what it said, when it fails. */
export const ask = (command: string, args: readonly string[], { cwd = ROOT }: Where = {}) => {
  const { status, stderr, stdout } = spawnSync(command, args, {
    cwd,
    encoding: "utf-8",
    maxBuffer: 64 * 1024 * 1024,
  });

  if (status !== 0) {
    throw new Error(`${nameOf(command, args)} failed:\n${stderr}${stdout}`);
  }

  return stdout.trim();
};
