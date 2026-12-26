import { execSync, spawnSync } from "node:child_process";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../../../..");

/** Runs a fixed pnpm command in the repo, showing its output. Throws when it fails. */
export const pnpm = (command: string, cwd = ROOT) => {
  execSync(`pnpm ${command}`, { cwd, stdio: "inherit" });
};

/** A command's trimmed output, or undefined when it fails or isn't installed. */
export const output = (command: string, args: readonly string[], cwd = ROOT) => {
  const { status, stdout } = spawnSync(command, args, { cwd, encoding: "utf-8" });

  return status === 0 ? stdout.trim() : undefined;
};

/** Runs a command, showing its output. Throws when it fails. */
export const run = (command: string, args: readonly string[], cwd = ROOT) => {
  const { error, status } = spawnSync(command, args, { cwd, stdio: "inherit" });

  if (status !== 0) {
    throw new Error(`${command} ${args[0] ?? ""} failed`, { cause: error });
  }
};

export const git = (...args: readonly string[]) => {
  run("git", args);
};
