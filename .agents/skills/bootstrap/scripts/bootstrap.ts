import { mkdirSync } from "node:fs";
import path from "node:path";

import { defineCommand, runMain } from "citty";
import type { ArgsDef } from "citty";

import { addFeatures } from "./add.ts";
import { answersFrom, namesIn, recordedSchema } from "./answers.ts";
import type { Answers, Given } from "./answers.ts";
import { openAgent } from "./coding-agent.ts";
import { attempt, refusal, showUsage, strays } from "./command-line.ts";
import { startedByAgent } from "./env.ts";
import { FEATURE_NAMES, FEATURES } from "./features.ts";
import { interview, isSure } from "./interview.ts";
import { create, planOf, planText, problemsHere } from "./project.ts";
import { render, writeProject } from "./render.ts";
import { ROOT, run } from "./shell.ts";

const isPerson = process.stdin.isTTY && process.stdout.isTTY && !startedByAgent();

const NOTHING_MADE = "Nothing was made. Fix these:";

const JSON_FLAG = { description: "Print JSON", type: "boolean" } as const;

const FEATURES_FLAGS = { json: JSON_FLAG } satisfies ArgsDef;

const features = defineCommand({
  args: FEATURES_FLAGS,
  meta: { description: "List the features a project can have", name: "features" },
  run: async ({ args }) => {
    await attempt(() => {
      const problems = strays(args, FEATURES_FLAGS);

      if (problems.length > 0) {
        throw refusal("Fix these:", problems);
      }

      const listed = FEATURE_NAMES.map((name) => {
        const { adds, needs = [], suggest } = FEATURES[name];

        return { adds, name, needs, suggest };
      });

      console.log(
        args.json === true
          ? JSON.stringify(listed, null, 2)
          : listed
              .map(({ adds, name, needs, suggest }) => {
                const need = needs.length === 0 ? "" : ` Needs ${needs.join(" and ")}.`;

                return `${name}\n  Adds ${adds}.${need}\n  Suggest it ${suggest}.`;
              })
              .join("\n"),
      );
    });
  },
});

const PROJECT_FLAGS = {
  name: {
    description: "What it's called, as in my-app. Needed",
    required: false,
    type: "positional",
  },
  about: {
    description: "What it does, and for whom. Needed",
    type: "string",
    valueHint: "sentence",
  },
  with: {
    description: `Its features: ${FEATURE_NAMES.join(",")}, or all, or all,-mobile,-desktop, or none. Needed`,
    type: "string",
    valueHint: "features",
  },
  github: {
    description: "The repository to create, or none. Needed",
    type: "string",
    valueHint: "owner/name",
  },
  visibility: {
    description: "public, or private, which it is otherwise",
    type: "string",
    valueHint: "public",
  },
  folder: {
    description: "Where it goes, ../<name> otherwise",
    type: "string",
    valueHint: "path",
  },
} satisfies ArgsDef;

const readAnswers = (given: Given, alsoWrong: readonly string[] = []) => {
  const { answers, problems } = answersFrom(given);

  if (answers === undefined || alsoWrong.length > 0) {
    throw refusal(NOTHING_MADE, [...alsoWrong, ...problems]);
  }

  return answers;
};

const folderFor = ({ name }: Answers, folder?: string) =>
  folder === undefined ? path.resolve(ROOT, "..", name) : path.resolve(folder);

const PLAN_FLAGS = { ...PROJECT_FLAGS, json: JSON_FLAG } satisfies ArgsDef;

const plan = defineCommand({
  args: PLAN_FLAGS,
  meta: {
    description: "Say what create would make, and make nothing. --json lists every file",
    name: "plan",
  },
  run: async ({ args }) => {
    await attempt(() => {
      const answers = readAnswers(args, strays(args, PLAN_FLAGS));
      const folder = folderFor(answers, args.folder);
      const here = problemsHere(answers, folder);
      const planned = { ...planOf(answers, folder), problems: here };

      console.log(args.json === true ? JSON.stringify(planned, null, 2) : planText(planned));

      if (here.length > 0) {
        throw refusal("Fix these before create:", here);
      }
    });
  },
});

const make = (answers: Answers, folder: string) => {
  const here = problemsHere(answers, folder);

  if (here.length > 0) {
    throw refusal(NOTHING_MADE, here);
  }

  return create(answers, folder);
};

const createProject = defineCommand({
  args: PROJECT_FLAGS,
  meta: {
    description: "Make it: files, first commit, packages, database, checks, repository",
    name: "create",
  },
  run: async ({ args }) => {
    await attempt(() => {
      const answers = readAnswers(args, strays(args, PROJECT_FLAGS));

      if (!make(answers, folderFor(answers, args.folder))) {
        process.exitCode = 1;
      }
    });
  },
});

const ADD_FLAGS = {
  features: { description: "Which, as in billing,mcp", required: true, type: "positional" },
  project: {
    description: "The folder that create made",
    required: true,
    type: "string",
    valueHint: "folder",
  },
} satisfies ArgsDef;

const add = defineCommand({
  args: ADD_FLAGS,
  meta: { description: "Add features to a project that create made", name: "add" },
  run: async ({ args }) => {
    await attempt(() => {
      const problems = strays(args, ADD_FLAGS);

      if (problems.length > 0) {
        throw refusal("Nothing was changed. Fix these:", problems);
      }

      if (!addFeatures(path.resolve(args.project), namesIn(args.features))) {
        process.exitCode = 1;
      }
    });
  },
});

const renderOnly = defineCommand({
  args: {
    answers: { required: true, type: "string" },
    out: { required: true, type: "string" },
  },
  meta: { description: "Write a project's files, for add", hidden: true, name: "render" },
  run: async ({ args }) => {
    await attempt(() => {
      const recorded = recordedSchema.parse(JSON.parse(args.answers));
      const { features: names, github = "none", ...rest } = recorded;
      const answers = readAnswers({ ...rest, github, with: names.join(",") });

      mkdirSync(args.out, { recursive: true });
      writeProject(args.out, render(answers));
    });
  },
});

const main = defineCommand({
  args: {
    yes: {
      description: "Work on init itself: set up this checkout's .env, database, schema and seed",
      type: "boolean",
    },
  },
  meta: {
    description:
      "Make a project from init, with the features you pick. Without a command, in a terminal, it asks, creates, then opens your coding agent",
    name: "pnpm bootstrap",
  },
  subCommands: { features, plan, create: createProject, add, render: renderOnly },
});

const interviewAndCreate = async () => {
  const answers = readAnswers(await interview());
  const folder = folderFor(answers);

  console.log(planText(planOf(answers, folder)));

  if (!(await isSure())) {
    process.exitCode = 1;

    return;
  }

  make(answers, folder);
  process.exitCode = openAgent(folder);
};

const provision = () => {
  const script = path.join(ROOT, "scripts/bootstrap.ts");

  run(process.execPath, [script, "--yes"]);
};

const stopAfterCleanup = () => {
  process.exitCode = 130;
};

process.once("SIGINT", stopAfterCleanup);

const [first] = process.argv.slice(2);

if (first === "--yes") {
  await attempt(provision);
} else if (first !== undefined) {
  await runMain(main, { showUsage });
} else if (isPerson) {
  await attempt(interviewAndCreate);
} else {
  await showUsage(main);
  process.exitCode = 2;
}
