import { homedir } from "node:os";
import path from "node:path";

const text = (value: string | undefined) => {
  const trimmed = value?.trim();

  return trimmed === "" ? undefined : trimmed;
};

/** The app a script drives: SMOKE_URL, else the local dev server on PORT. */
export const appUrl = () =>
  text(process.env.SMOKE_URL) ?? `http://localhost:${text(process.env.PORT) ?? "3000"}`;

/** A Chromium for `pnpm prove` other than the one playwright-core installed, such as a system one. */
export const chromiumPath = () => text(process.env.PROVE_CHROMIUM);

/** The Android SDK: ANDROID_HOME, else where Android Studio puts it. */
export const androidHome = () =>
  text(process.env.ANDROID_HOME) ??
  path.join(homedir(), process.platform === "darwin" ? "Library/Android/sdk" : "Android/Sdk");

/** This process's environment plus `extra`, for a child process. */
export const childEnv = (extra: Readonly<Record<string, string>>) => ({ ...process.env, ...extra });
