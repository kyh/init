import { existsSync, mkdirSync, realpathSync } from "node:fs";
import path from "node:path";

import { defineCommand, runMain } from "citty";
import type { ArgsDef } from "citty";
import { consola } from "consola";

import { answersFrom, namesIn, recordedSchema } from "./answers.ts";
import type { Answers, Given } from "./answers.ts";
import { addFeatures, recordOf, renameProject } from "./change.ts";
import { openAgent } from "./coding-agent.ts";
import { attempt, refusal, showUsage, strays } from "./command-line.ts";
import { calledFrom, callingAgent } from "./env.ts";
import { FEATURE_NAMES, FEATURES, isFeature } from "./features.ts";
import { interview, isSure } from "./interview.ts";
import {
  create,
  freeName,
  impliedName,
  NO_GITHUB,
  originOf,
  planOf,
  planText,
  problemsHere,
  usualRepository,
} from "./project.ts";
import { ASK_FIRST, promptFor } from "./prompt.ts";
import type { AgentCommand } from "./prompt.ts";
import { render, writeProject } from "./render.ts";
import { CLI, githubLogin, isWatched, output } from "./shell.ts";

const isPerson = process.stdin.isTTY && isWatched;

const FROM = realpathSync(calledFrom());

const COMMAND = "pnpm dlx @kyh/init";

const NOTHING_MADE = "Nothing was made. Fix these:";

const FEATURES_FLAGS = { json: { description: "Print JSON", type: "boolean" } } satisfies ArgsDef;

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
        const { adds, suggest } = FEATURES[name];

        return { adds, name, suggest };
      });

      console.log(
        args.json === true
          ? JSON.stringify(listed, null, 2)
          : listed
              .map(
                ({ adds, name, suggest }) => `${name}\n  Adds ${adds}.\n  Suggest it ${suggest}.`,
              )
              .join("\n"),
      );
    });
  },
});

const PROJECT_FLAGS = {
  name: {
    description:
      "What it's called, as in my-app. Otherwise the name of --folder or --github, or new-project until you pick one",
    required: false,
    type: "positional",
  },
  about: {
    description: "What it does, and for whom. Otherwise your agent asks you later",
    type: "string",
    valueHint: "sentence",
  },
  with: {
    description: `Its features: ${FEATURE_NAMES.join(",")}, or all, or all,-mobile,-desktop. None otherwise`,
    type: "string",
    valueHint: "features",
  },
  github: {
    description:
      "The repository to create and push to. Otherwise one with its name, under the account gh is signed in to. none keeps the project on this machine",
    type: "string",
    valueHint: "owner/name",
  },
  visibility: {
    description: "Who can see the repository: public, or private, which it is otherwise",
    type: "string",
    valueHint: "private|public",
  },
  cloud: {
    description:
      "none leaves out the cloud environment, which your agent sets up after the push otherwise",
    type: "string",
    valueHint: "none",
  },
  folder: {
    description: "Where it goes: a folder with its name, in the one you are in, otherwise",
    type: "string",
    valueHint: "path",
  },
  "dry-run": {
    description: "Check the answers and say what would be made, and make nothing",
    type: "boolean",
  },
  json: { description: "With --dry-run: print JSON, with every file", type: "boolean" },
} satisfies ArgsDef;

const readAnswers = (given: Given, alsoWrong: readonly string[] = []) => {
  const { answers, problems } = answersFrom(given);

  if (answers === undefined || alsoWrong.length > 0) {
    throw refusal(NOTHING_MADE, [...alsoWrong, ...problems]);
  }

  return answers;
};

const besideInit = () => {
  const checkout = output("git", ["rev-parse", "--show-toplevel"], { cwd: FROM });

  return checkout !== undefined && existsSync(path.join(checkout, CLI))
    ? path.dirname(checkout)
    : undefined;
};

const parentFolder = () => besideInit() ?? FROM;

const NEEDS_REPOSITORY = ["cloud", "visibility"] as const;

const readFlags = (args: Given & { folder?: string }, alsoWrong: readonly string[]) => {
  const name =
    args.name ??
    impliedName(args) ??
    freeName(parentFolder(), args.github === undefined ? githubLogin() : undefined);

  const github = args.github ?? usualRepository(name);

  const stranded = NEEDS_REPOSITORY.filter(
    (flag) => (github ?? "none") === "none" && (args[flag] ?? "none") !== "none",
  );

  const answers = readAnswers({ ...args, github, name }, [
    ...alsoWrong,
    ...stranded.map((flag) => `--${flag}: goes with a repository, and there is none`),
  ]);

  if (github === undefined) {
    consola.warn(NO_GITHUB);
  }

  return answers;
};

const folderFor = ({ name }: Answers, folder?: string) =>
  folder === undefined ? path.join(parentFolder(), name) : path.resolve(FROM, folder);

const make = (answers: Answers, folder: string) => {
  const here = problemsHere(answers, folder);

  if (here.length > 0) {
    throw refusal(NOTHING_MADE, here);
  }

  return create(answers, folder);
};

const makeAndHandOver = (answers: Answers, folder: string) => {
  const left = make(answers, folder);
  const promptOf = (agent?: AgentCommand) => promptFor({ ...answers, folder, left }, agent);
  const ownStatus = left.length === 0 ? 0 : 1;

  if (isPerson) {
    process.exitCode = openAgent(folder, promptOf, ownStatus);
  } else {
    console.log(`\n${promptOf(callingAgent())}`);
    process.exitCode = ownStatus;
  }
};

const preview = (answers: Answers, folder: string, json: boolean) => {
  const problems = problemsHere(answers, folder);
  const plan = { ...planOf(answers, folder), problems };

  console.log(json ? JSON.stringify(plan, null, 2) : planText(plan));

  if (problems.length > 0) {
    throw refusal("Fix these first:", problems);
  }
};

const project = defineCommand({
  args: PROJECT_FLAGS,
  meta: {
    description:
      "Make a project from init, with only the features you name: files, first commit, packages, database, checks. In a terminal, it then opens your coding agent, and with no words at all it asks first",
    name: COMMAND,
  },
  run: async ({ args }) => {
    await attempt(() => {
      const { "dry-run": isDry = false, json = false } = args;

      const answers = readFlags(args, [
        ...strays(args, PROJECT_FLAGS),
        ...(json && !isDry ? ["--json: goes with --dry-run"] : []),
      ]);

      const folder = folderFor(answers, args.folder);

      if (isDry) {
        preview(answers, folder, json);
      } else {
        makeAndHandOver(answers, folder);
      }
    });
  },
});

const ADD_FLAGS = {
  features: { description: "Which, as in billing,mcp", required: true, type: "positional" },
  project: {
    description: "The project's folder",
    required: true,
    type: "string",
    valueHint: "folder",
  },
} satisfies ArgsDef;

const add = defineCommand({
  args: ADD_FLAGS,
  meta: {
    description: "Add features to a project made before: add billing --project my-app",
    name: "add",
  },
  run: async ({ args }) => {
    await attempt(() => {
      const problems = strays(args, ADD_FLAGS);

      if (problems.length > 0) {
        throw refusal("Nothing was changed. Fix these:", problems);
      }

      if (!addFeatures(path.resolve(FROM, args.project), namesIn(args.features))) {
        process.exitCode = 1;
      }
    });
  },
});

const RENAME_FLAGS = {
  name: { ...PROJECT_FLAGS.name, description: "Its new name, as in my-app. The same otherwise" },
  about: { ...PROJECT_FLAGS.about, description: "What it does, and for whom. The same otherwise" },
  project: ADD_FLAGS.project,
} satisfies ArgsDef;

const rename = defineCommand({
  args: RENAME_FLAGS,
  meta: {
    description:
      "Change a project's name, its description, or both, everywhere: rename crumb --project my-app",
    name: "rename",
  },
  run: async ({ args }) => {
    await attempt(() => {
      const problems = strays(args, RENAME_FLAGS);

      if (problems.length > 0) {
        throw refusal("Nothing was changed. Fix these:", problems);
      }

      if (!renameProject(path.resolve(FROM, args.project), args)) {
        process.exitCode = 1;
      }
    });
  },
});

const NEXT_FLAGS = { project: ADD_FLAGS.project } satisfies ArgsDef;

const next = defineCommand({
  args: NEXT_FLAGS,
  meta: {
    description: "Print what is left to do in a project: next --project my-app",
    name: "next",
  },
  run: async ({ args }) => {
    await attempt(() => {
      const problems = strays(args, NEXT_FLAGS);

      if (problems.length > 0) {
        throw refusal("Fix these:", problems);
      }

      const folder = path.resolve(FROM, args.project);
      const { features: names, ...rest } = recordOf(folder).answers;

      console.log(
        promptFor(
          {
            ...rest,
            features: names.filter(isFeature),
            folder,
            github: rest.github ?? originOf(folder),
          },
          callingAgent(),
        ),
      );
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
      const { features: names, ...rest } = recorded;
      const answers = readAnswers({ ...rest, with: names.join(",") });

      mkdirSync(args.out, { recursive: true });
      writeProject(args.out, render(answers));
    });
  },
});

const subCommands = { add, features, next, rename, render: renderOnly };

const commands = defineCommand({ meta: { name: COMMAND }, subCommands });

const showHelp = async () => {
  await showUsage({ ...project, subCommands });
  console.log(ASK_FIRST);
};

const interviewAndCreate = async () => {
  const answers = readAnswers(await interview(parentFolder()));
  const folder = folderFor(answers);

  console.log(planText(planOf(answers, folder)));

  if (!(await isSure())) {
    process.exitCode = 1;

    return;
  }

  makeAndHandOver(answers, folder);
};

const stopAfterCleanup = () => {
  process.exitCode = 130;
};

process.once("SIGINT", stopAfterCleanup);

const [first] = process.argv.slice(2);

if (first !== undefined && Object.hasOwn(subCommands, first)) {
  await runMain(commands, { showUsage });
} else if (first !== undefined) {
  await runMain(project, { showUsage: showHelp });
} else if (isPerson) {
  await attempt(interviewAndCreate);
} else {
  await showHelp();
  process.exitCode = 2;
}
