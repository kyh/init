import { homedir } from "node:os";
import path from "node:path";

const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The app a script drives: SMOKE_URL, else the local dev server on PORT. */
export const appUrl = () =>
  text(process.env.SMOKE_URL) ?? `http://localhost:${text(process.env.PORT) ?? "3000"}`;

/** The database this process was pointed at, or undefined when unset or blank. */
export const databaseUrl = () => text(process.env.POSTGRES_URL);

/** A Chromium for `pnpm e2e` other than the one playwright-core installed, such as a system one. */
export const chromiumPath = () => text(process.env.E2E_CHROMIUM);

/** Whether Claude Code or Codex ran this command itself, rather than a person in a terminal. */
export const startedByAgent = () =>
  text(process.env.CLAUDE_CODE_CHILD_SESSION) !== undefined ||
  text(process.env.CODEX_THREAD_ID) !== undefined;

/** The Android SDK: ANDROID_HOME, else where Android Studio puts it. */
export const androidHome = () =>
  text(process.env.ANDROID_HOME) ??
  path.join(homedir(), process.platform === "darwin" ? "Library/Android/sdk" : "Android/Sdk");

/** This process's environment plus `extra`, for a child process. */
export const childEnv = (extra: Readonly<Record<string, string>>) => ({ ...process.env, ...extra });
