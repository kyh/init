import { z } from "zod";

import { FEATURE_NAMES, FEATURES, isFeature } from "./features.ts";

const featuresFrom = (list: string) => {
  const names = new Set<string>();

  for (const word of list.split(",").map((item) => item.trim())) {
    if (word === "all") {
      for (const name of FEATURE_NAMES) {
        names.add(name);
      }
    } else if (word.startsWith("-") && isFeature(word.slice(1))) {
      names.delete(word.slice(1));
    } else if (word !== "" && word !== "none") {
      names.add(word);
    }
  }

  return [...names];
};

const featureProblems = (names: readonly string[]) =>
  names.flatMap((name) => {
    if (!isFeature(name)) {
      return [`there is no ${name}: pick from ${FEATURE_NAMES.join(", ")}, or all, or none`];
    }

    const missing = (FEATURES[name].needs ?? []).filter((need) => !names.includes(need));

    return missing.length === 0 ? [] : [`${name} needs ${missing.join(" and ")} too`];
  });

const featureList = z
  .string()
  .default("none")
  .transform((list, ctx) => {
    const names = featuresFrom(list);

    for (const message of featureProblems(names)) {
      ctx.addIssue({ code: "custom", message });
    }

    return FEATURE_NAMES.filter((name) => names.includes(name));
  });

/** Each answer that makes a project, by its flag. `name` is a flag here and a word on the command line. */
export const ANSWERS = {
  about: z
    .string("Say what it does and for whom, in one sentence")
    .trim()
    .min(1, "Say what it does")
    .transform((about) => (/[.!?…]$/u.test(about) ? about : `${about}.`)),
  cloud: z.enum(["yes", "none"], "Answer yes or none").default("yes"),
  github: z
    .string()
    .regex(/^(?:none|[a-z\d][\w-]*\/[\w.-]+)$/iu, "Write it as owner/name, or none")
    .default("none")
    .transform((repo) => (repo === "none" ? undefined : repo)),
  name: z
    .string("Give it a name, as in my-app")
    .regex(
      /^[a-z][a-z\d]*(?:-[a-z\d]+)*$/u,
      "Use lowercase letters, digits and single dashes, starting with a letter",
    )
    .refine((name) => name !== "init", "init is the name of the boilerplate"),
  visibility: z.enum(["private", "public"], "Answer private or public").default("private"),
  with: featureList,
};

const answersSchema = z.object(ANSWERS).transform(({ with: features, ...rest }) => ({
  ...rest,
  features,
}));

export type Answers = z.infer<typeof answersSchema>;

/** The answers as typed, by flag. */
export type Given = Readonly<Partial<Record<keyof typeof ANSWERS, string | undefined>>>;

/** The answers, or every reason why `given` isn't enough to make a project. */
export const answersFrom = (given: Given) => {
  const { data, error } = answersSchema.safeParse(given);

  if (data !== undefined) {
    return { answers: data, problems: [] };
  }

  const problems = error.issues.map(({ message, path }) => {
    const flag = String(path[0]);

    return `${flag === "name" ? "<name>" : `--${flag}`}: ${message}`;
  });

  return { answers: undefined, problems };
};

/** The answers as a project keeps them. The init it came from knows its features, so they are only words here. */
export const recordedSchema = z.object({
  about: z.string(),
  cloud: z.enum(["yes", "none"]).optional(),
  features: z.array(z.string()),
  github: z.string().optional(),
  name: z.string(),
});

const recordSchema = z.object({
  answers: recordedSchema,
  commit: z.string().regex(/^[\da-f]{40}$/u),
});

/** What a commit in a project says about where it came from. */
export type ProjectRecord = z.infer<typeof recordSchema>;

const COMMIT = "Init-Commit";
const ANSWERED = "Init-Answers";

/** The lines of a commit message that `recordIn` reads back. */
export const recordLines = ({ answers, commit }: ProjectRecord) => {
  const { about, cloud, features, github, name } = answers;
  const choices = { about, cloud: cloud === "none" ? cloud : undefined, features, github, name };

  return `${COMMIT}: ${commit}\n${ANSWERED}: ${JSON.stringify(choices)}`;
};

const lineOf = (key: string, message: string) =>
  message
    .split("\n")
    .find((line) => line.startsWith(`${key}: `))
    ?.slice(key.length + 2);

/** The record in a commit message, or undefined when it has none. */
export const recordIn = (message: string) => {
  const commit = lineOf(COMMIT, message);
  const answered = lineOf(ANSWERED, message);

  return commit === undefined || answered === undefined
    ? undefined
    : recordSchema.parse({ answers: recordedSchema.parse(JSON.parse(answered)), commit });
};

/** The names in `list`, or why it can't be read. Used where other features are there already. */
export const namesIn = (list: string) => {
  const names = featuresFrom(list);
  const unknown = names.filter((name) => !isFeature(name));

  if (unknown.length > 0) {
    throw new Error(featureProblems(unknown).join("\n"));
  }

  return names.filter(isFeature);
};
