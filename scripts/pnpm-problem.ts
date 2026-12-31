import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PLACEHOLDER = "# pnpm's native binary replaces this file";

/**
 * Why turbo can't start pnpm here, or undefined when it can. A pnpm 10 from before 10.34.5 downloads the
 * version that package.json pins, and leaves a text file in place of its binary. Shells run that file, and
 * turbo stops at it with "Exec format error".
 */
export const pnpmProblem = () => {
  const command = execFileSync("sh", ["-c", "command -v pnpm"], { encoding: "utf-8" }).trim();

  return readFileSync(command).subarray(0, PLACEHOLDER.length).toString() === PLACEHOLDER
    ? "This pnpm is too old to run the version this repository pins. Update it the way you installed it, or with npm install --global pnpm@latest"
    : undefined;
};
