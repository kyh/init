import { consola } from "consola";
import { z } from "zod";

import { ANSWERS } from "./answers.ts";
import type { Given } from "./answers.ts";
import { FEATURE_NAMES, FEATURES } from "./features.ts";
import { githubLogin } from "./shell.ts";

const untilValid = async (
  question: keyof typeof ANSWERS,
  ask: () => Promise<string | undefined>,
): Promise<string | undefined> => {
  const answer = await ask();
  const { error } = ANSWERS[question].safeParse(answer);

  if (error === undefined) {
    return answer;
  }

  consola.warn(error.issues.map(({ message }) => message).join(". "));

  return await untilValid(question, ask);
};

const askText = async (question: "about" | "github" | "name", message: string, usual?: string) =>
  await untilValid(
    question,
    async () =>
      await consola.prompt(message, {
        cancel: "reject",
        default: usual,
        placeholder: usual,
        type: "text",
      }),
  );

const askFeatures = async () => {
  let chosen: string[] = [];

  return await untilValid("with", async () => {
    const picked = await consola.prompt(
      "What should it have, besides sign-in, an API, a dashboard and a database?",
      {
        cancel: "reject",
        initial: chosen,
        options: FEATURE_NAMES.map((name) => ({
          hint: `take it ${FEATURES[name].suggest}`,
          label: `${name}: ${FEATURES[name].adds}`,
          value: name,
        })),
        required: false,
        type: "multiselect",
      },
    );

    // WARNING: consola says this gives the options back, and gives their values.
    chosen = z.array(z.string()).parse(picked);

    return chosen.join(",");
  });
};

/** Asks a person everything `create` needs. */
export const interview = async () => {
  const name = await askText("name", "Name, as in my-app:");
  const about = await askText("about", "What does it do, and for whom?");
  const features = await askFeatures();
  const login = githubLogin();

  if (login === undefined) {
    consola.info("gh isn't installed, or isn't signed in, so this can't create a repository.");
  }

  const github = await askText(
    "github",
    "GitHub repository to create, or none:",
    login === undefined ? "none" : `${login}/${name}`,
  );

  const visibility =
    github === "none"
      ? undefined
      : await consola.prompt("Who can see it?", {
          cancel: "reject",
          options: ["private", "public"],
          type: "select",
        });

  return { about, github, name, visibility, with: features } satisfies Given;
};

export const isSure = async () =>
  await consola.prompt("Make it?", { cancel: "reject", initial: true, type: "confirm" });
