import { checkbox, confirm, input, select } from "@inquirer/prompts";

import { ANSWERS, answersFrom } from "./answers.ts";
import { FEATURE_NAMES, FEATURES } from "./features.ts";
import { output } from "./shell.ts";

const valid = (question: "about" | "github" | "name" | "with") => (text: string) => {
  const { error } = ANSWERS[question].safeParse(text);

  return error === undefined || error.issues.map(({ message }) => message).join(". ");
};

const askFeatures = async () =>
  await checkbox({
    choices: FEATURE_NAMES.map((name) => ({
      description: `Take it ${FEATURES[name].suggest}`,
      name: `${name}: ${FEATURES[name].adds}`,
      value: name,
    })),
    loop: false,
    message: "What should it have, besides sign-in, an API, a dashboard and a database?",
    pageSize: FEATURE_NAMES.length,
    validate: (chosen) => valid("with")(chosen.map(({ value }) => value).join(",")),
  });

/** Asks a person everything `create` needs. */
export const interview = async () => {
  const name = await input({ message: "Name, as in my-app:", validate: valid("name") });

  const about = await input({
    message: "What does it do, and for whom?",
    validate: valid("about"),
  });

  const features = await askFeatures();
  const login = output("gh", ["api", "user", "--jq", ".login"]);

  if (login === undefined) {
    console.log("  gh isn't installed, or isn't signed in, so this can't create a repository.");
  }

  const github = await input({
    default: login === undefined ? "none" : `${login}/${name}`,
    message: "GitHub repository to create, or none:",
    validate: valid("github"),
  });

  const visibility =
    github === "none"
      ? undefined
      : await select({ choices: ["private", "public"], message: "Who can see it?" });

  const given = { about, github, name, visibility, with: features.join(",") };
  const { answers, problems } = answersFrom(given);

  if (answers === undefined) {
    throw new Error(problems.join("\n"));
  }

  return answers;
};

export const isSure = async () => await confirm({ message: "Make it?" });
