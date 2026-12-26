import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { z } from "zod";

import { givenSchema } from "./answers.ts";
import { output, ROOT } from "./shell.ts";

const STEPS = ["version", "remove", "provision", "check", "github"] as const;

export type StepName = (typeof STEPS)[number];

const progressSchema = z.object({
  done: z.array(z.enum(STEPS)),
  given: givenSchema,
  newRepo: z.boolean(),
});

export type Progress = z.infer<typeof progressSchema>;

const progressFile = (root: string) => {
  const file = existsSync(path.join(root, ".git"))
    ? output("git", ["rev-parse", "--git-path", "bootstrap.json"], root)
    : undefined;

  return file === undefined ? undefined : path.resolve(root, file);
};

/**
 * The answers and the steps done so far. The file is inside .git: no commit carries it, and it
 * survives the swap to init's other version.
 */
export const readProgress = (root = ROOT) => {
  const file = progressFile(root);

  return file !== undefined && existsSync(file)
    ? progressSchema.parse(JSON.parse(readFileSync(file, "utf-8")))
    : undefined;
};

export const writeProgress = (progress: Progress, root = ROOT) => {
  const file = progressFile(root);

  if (file === undefined) {
    throw new Error(`${root} has no git history to keep the progress in`);
  }

  writeFileSync(file, `${JSON.stringify(progress, null, 2)}\n`);
};

/** This project's steps. One without a repository has nothing to push. */
export const stepsOf = ({ given }: Progress) =>
  STEPS.filter((step) => step !== "github" || given.github !== "none");

/** The steps still to do, in order. */
export const leftOf = (progress: Progress) =>
  stepsOf(progress).filter((step) => !progress.done.includes(step));
