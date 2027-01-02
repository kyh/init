import { consola } from "consola";
import { z } from "zod";

import { ANSWERS } from "./answers.ts";
import type { Given } from "./answers.ts";
import { FEATURE_NAMES, FEATURES } from "./features.ts";
import { freeName, NO_GITHUB, usualRepository } from "./project.ts";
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

const askRepository = async (name = "") => {
  const wanted = await consola.prompt("Create a GitHub repository for it too?", {
    cancel: "reject",
    initial: true,
    type: "confirm",
  });

  if (!wanted) {
    return { github: "none" };
  }

  const usual = usualRepository(name);

  if (usual === undefined) {
    consola.warn(NO_GITHUB);

    return { github: "none" };
  }

  const github = await askText("github", "Which one, as owner/name?", usual);

  const visibility = await consola.prompt("Who can see it?", {
    cancel: "reject",
    options: ["private", "public"],
    type: "select",
  });

  const isInCloud = await consola.prompt(
    "Set up a cloud environment too, so that your agent can work on it from anywhere?",
    { cancel: "reject", initial: true, type: "confirm" },
  );

  return { cloud: isInCloud ? "yes" : "none", github, visibility };
};

/** Asks a person everything `create` needs, for a project in `parent`. */
export const interview = async (parent: string) => {
  const name = await askText(
    "name",
    "Name, as in my-app (Enter to decide later):",
    freeName(parent, githubLogin()),
  );

  const about = await askText("about", "What does it do, and for whom? (Enter to say later)", "");
  const features = await askFeatures();
  const repository = await askRepository(name);

  return { about, name, with: features, ...repository } satisfies Given;
};

export const isSure = async () =>
  await consola.prompt("Make it?", { cancel: "reject", initial: true, type: "confirm" });
