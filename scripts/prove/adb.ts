import { spawn } from "node:child_process";
import type { SpawnOptions } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import path from "node:path";
import { buffer, text } from "node:stream/consumers";

import { androidHome } from "../env.ts";

const ERROR_TAIL = 1500;

/** Runs a program to its end and returns what it printed; a failure carries the end of its output. */
export const run = async (file: string, args: readonly string[], options: SpawnOptions = {}) => {
  const child = spawn(file, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });

  const [stdout, stderr] = await Promise.all([
    buffer(child.stdout),
    text(child.stderr),
    once(child, "close"),
  ]);

  if (child.exitCode !== 0) {
    const said = `${stdout.toString("utf-8")}\n${stderr}`.trim().slice(-ERROR_TAIL);

    throw new Error(`${path.basename(file)} exited with ${child.exitCode}: ${said}`);
  }

  return stdout;
};

const adbBinary = () => {
  const bundled = path.join(androidHome(), "platform-tools/adb");

  return existsSync(bundled) ? bundled : "adb";
};

/** Runs one adb command and returns what it printed. */
export const adb = async (...args: readonly string[]) => {
  const stdout = await run(adbBinary(), args);

  return stdout.toString("utf-8").trim();
};

/** Runs one command on the device. */
export const shell = async (command: string) => await adb("shell", command);

/** The device's screen, as a PNG. */
export const screencap = async () => await run(adbBinary(), ["exec-out", "screencap", "-p"]);
