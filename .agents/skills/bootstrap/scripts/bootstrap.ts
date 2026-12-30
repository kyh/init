import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import { addFeatures } from "./add.ts";
import { answersFrom, namesIn, recordedSchema } from "./answers.ts";
import type { Answers } from "./answers.ts";
import { openAgent } from "./coding-agent.ts";
import { startedByAgent } from "./env.ts";
import { FEATURE_NAMES, FEATURES } from "./features.ts";
import { interview, isSure } from "./interview.ts";
import { create, planOf, planText, problemsHere } from "./project.ts";
import { render, writeProject } from "./render.ts";
import { ROOT } from "./shell.ts";

const USAGE = `Make a project from init, with the features you pick:

  pnpm bootstrap features [--json]     List the features
  pnpm bootstrap plan <name> <flags>   Say what create would make, and make nothing. --json lists every file
  pnpm bootstrap create <name> <flags> Make it: files, first commit, packages, database, checks, repository
  pnpm bootstrap add <features> --project <folder>
                                       Add features to a project that create made
  pnpm bootstrap                       In a terminal: ask, create, then open your coding agent

Flags for plan and create. Nothing is asked: what is missing or wrong is listed, all at once.

  --about "<sentence>"    What it does, and for whom
  --with <features>       ${FEATURE_NAMES.join(",")}
                          or all, or all,-mobile,-desktop, or none
  --github <owner/name>   The repository to create, or none
  --visibility public     The repository is private otherwise
  --folder <path>         Where it goes, ../<name> otherwise

Work on init itself:

  pnpm bootstrap --yes                 Set up this checkout: .env, database, schema, seed`;

const isPerson = process.stdin.isTTY && process.stdout.isTTY && !startedByAgent();

const text = { type: "string" } as const;

const fail = (heading: string, problems: readonly string[]) => {
  console.error([heading, ...problems.map((problem) => `  - ${problem}`)].join("\n"));

  return 1;
};

const listFeatures = (args: string[]) => {
  const { json } = parseArgs({ args, options: { json: { type: "boolean" } } }).values;

  const features = FEATURE_NAMES.map((name) => {
    const { adds, needs = [], suggest } = FEATURES[name];

    return { adds, name, needs, suggest };
  });

  console.log(
    json === true
      ? JSON.stringify(features, null, 2)
      : features
          .map(({ adds, name, needs, suggest }) => {
            const need = needs.length === 0 ? "" : ` Needs ${needs.join(" and ")}.`;

            return `${name}\n  Adds ${adds}.${need}\n  Suggest it ${suggest}.`;
          })
          .join("\n"),
  );

  return 0;
};

const folderFor = ({ name }: Answers, folder?: string) =>
  folder === undefined ? path.resolve(ROOT, "..", name) : path.resolve(folder);

const planOrCreate = (command: "create" | "plan", args: string[]) => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    args,
    options: {
      about: text,
      folder: text,
      github: text,
      json: { type: "boolean" },
      visibility: text,
      with: text,
    },
  });

  const { folder: asked, json, ...given } = values;
  const [name, ...extra] = positionals;
  const { answers, problems } = answersFrom({ ...given, name });

  if (answers === undefined || extra.length > 0) {
    return fail("Nothing was made. Fix these:", [
      ...problems,
      ...extra.map((word) => `${word}: put quotes around a sentence, and commas between features`),
    ]);
  }

  const folder = folderFor(answers, asked);
  const here = problemsHere(answers, folder);

  if (command === "plan") {
    const plan = { ...planOf(answers, folder), problems: here };

    console.log(json === true ? JSON.stringify(plan, null, 2) : planText(plan));

    return here.length === 0 ? 0 : fail("Fix these before create:", here);
  }

  if (here.length > 0) {
    return fail("Nothing was made. Fix these:", here);
  }

  return create(answers, folder) ? 0 : 1;
};

const add = (args: string[]) => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    args,
    options: { project: text },
  });

  const names = namesIn(positionals.join(","));

  if (values.project === undefined || names.length === 0) {
    return fail("Nothing was changed. Say both:", [
      "which features: pnpm bootstrap add billing,mcp --project ../my-app",
      "which project: the folder that create made",
    ]);
  }

  return addFeatures(path.resolve(values.project), names) ? 0 : 1;
};

const renderOnly = (args: string[]) => {
  const { answers: request = "{}", out = "" } = parseArgs({
    args,
    options: { answers: text, out: text },
  }).values;

  const { features, github = "none", ...rest } = recordedSchema.parse(JSON.parse(request));
  const { answers, problems } = answersFrom({ ...rest, github, with: features.join(",") });

  if (answers === undefined) {
    return fail("This init can't make that:", problems);
  }

  mkdirSync(out, { recursive: true });
  writeProject(ROOT, out, render(ROOT, answers.features, answers));

  return 0;
};

const interviewAndCreate = async () => {
  const answers = await interview();
  const folder = folderFor(answers);
  const here = problemsHere(answers, folder);

  if (here.length > 0) {
    return fail("Nothing was made. Fix these:", here);
  }

  console.log(planText(planOf(answers, folder)));

  if (!(await isSure())) {
    return 1;
  }

  create(answers, folder);

  return openAgent(folder);
};

const provision = () =>
  spawnSync(process.execPath, [path.join(ROOT, "scripts/bootstrap.ts"), "--yes"], {
    stdio: "inherit",
  }).status ?? 1;

const main = async ([command, ...args]: string[]) => {
  switch (command) {
    case "features": {
      return listFeatures(args);
    }

    case "create":
    case "plan": {
      return planOrCreate(command, args);
    }

    case "add": {
      return add(args);
    }

    case "render": {
      return renderOnly(args);
    }

    case "--yes": {
      return provision();
    }

    case undefined: {
      if (isPerson) {
        return await interviewAndCreate();
      }

      console.log(USAGE);

      return 2;
    }

    case "help":
    case "--help": {
      console.log(USAGE);

      return 0;
    }

    default: {
      return fail(`There is no ${command}.\n\n${USAGE}`, []);
    }
  }
};

const stopAfterCleanup = () => {
  process.exitCode = 130;
};

process.once("SIGINT", stopAfterCleanup);

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`\n✗ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
