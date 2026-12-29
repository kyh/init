import { spawnSync } from "node:child_process";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { parseArgs } from "node:util";

import {
  answersFrom,
  givenSchema,
  openQuestions,
  problemWith,
  QUESTIONS,
  unwanted,
} from "./answers.ts";
import type { Answers, Given, Question } from "./answers.ts";
import { openAgent } from "./coding-agent.ts";
import { startedByAgent } from "./env.ts";
import { leftOf, readProgress, stepsOf, writeProgress } from "./progress.ts";
import type { Progress, StepName } from "./progress.ts";
import { ROOT } from "./shell.ts";
import {
  checkoutProblems,
  conflictWith,
  existingRepo,
  folderOf,
  githubLogin,
  start,
} from "./start.ts";
import { detach, doStep, trimCommand } from "./steps.ts";

const USAGE = `pnpm bootstrap          Make a project from init: asks what you want, then opens your coding agent
pnpm bootstrap --yes    Set up this checkout as it is: .env, database, schema, seed
pnpm bootstrap --status What a project made from init is made of, what is done and what is next
pnpm bootstrap --finish Once all is done: remove this script and its skill, which ends the tie to init
pnpm bootstrap <flags>  Make a project without questions. Needs every flag without a default:

${QUESTIONS.map(({ ask, flag, otherwise }) => `  --${flag.padEnd(11)} ${ask}${otherwise === undefined ? "" : ` [${otherwise}]`}`).join("\n")}

Stopped halfway? Run pnpm bootstrap again, without flags, in the project's folder.`;

const STEP_LABELS: Record<StepName, string> = {
  check: "Run pnpm verify",
  github: "Push to GitHub",
  provision: "Set up the local database, .env and a seeded login",
  remove: "Remove what it doesn't need, and rename the rest",
  version: "Take the version of init with the right tenancy",
};

const DOCS_LABELS: Record<Answers["docs"], string> = {
  init: "with init's pages",
  no: "off",
  yes: "on",
};

const CAN_WAIT: ReadonlySet<StepName> = new Set(["check", "github"]);

const isPerson = process.stdin.isTTY && process.stdout.isTTY && !startedByAgent();

const fail = (...lines: readonly string[]) => {
  console.error(lines.join("\n"));

  return 1;
};

const quitOnCtrlC = () => process.exit(130);

const ask = async (question: string) => {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });

  terminal.once("close", quitOnCtrlC);

  const answer = await terminal.question(question);

  terminal.off("close", quitOnCtrlC);
  terminal.close();

  return answer.trim();
};

const isYes = async (question: string) => !/^n/iu.test(await ask(`${question} [Y/n] `));

const problemIn = (flag: Question["flag"], text: string) =>
  problemWith(flag, text) ?? conflictWith(flag, text);

const askUntilValid = async ({ ask: text, flag }: Question, suggest?: string) => {
  for (;;) {
    // oxlint-disable-next-line no-await-in-loop -- each try waits for the person
    const typed = await ask(`${text}${suggest === undefined ? "" : ` [${suggest}]`}: `);
    const answer = typed === "" ? (suggest ?? "") : typed;
    const problem = problemIn(flag, answer);

    if (problem === undefined) {
      return answer;
    }

    console.log(`  ${problem}`);
  }
};

const suggestRepo = (name = "") => {
  const login = githubLogin();

  if (login === undefined) {
    console.log("  gh isn't installed, or isn't signed in, so this can't create a repository.");

    return "none";
  }

  return `${login}/${name}`;
};

const interview = async (given: Given): Promise<Given> => {
  const [question] = openQuestions(given);

  if (question === undefined) {
    return given;
  }

  const { flag, suggest } = question;

  const answer = await askUntilValid(
    question,
    flag === "github" ? suggestRepo(given.name) : suggest,
  );

  return await interview({ ...given, [flag]: answer });
};

const listOr = (items: readonly string[], none: string) =>
  items.length === 0 ? none : items.join(", ");

const repoLine = ({ github, visibility }: Answers) => {
  if (github === undefined) {
    return "none: push it yourself later";
  }

  return github === existingRepo() ? `push to ${github}` : `create ${github}, ${visibility}`;
};

const planOf = (answers: Answers) =>
  [
    `\n${answers.name}: ${answers.about}\n`,
    `  Folder     ${folderOf(answers.name)}`,
    `  From       init's ${answers.tenancy}-tenant version`,
    `  Apps       ${["web", ...answers.apps].join(", ")}`,
    `  Removed    ${listOr(unwanted(answers), "nothing")}`,
    `  GitHub     ${repoLine(answers)}`,
    "  Database   a local Postgres, with a seeded login",
    "  Then       your coding agent rewrites init's copy, and sets up the cloud",
    "",
  ].join("\n");

const statusOf = (progress: Progress) => {
  const answers = answersFrom(progress.given);
  const left = leftOf(progress);
  const { about, apps, billing, docs, github, legal, marketing, mcp, name, tenancy } = answers;

  return [
    `\n${name}: ${about}`,
    `  ${tenancy}-tenant · apps: ${["web", ...apps].join(", ")} · billing: ${billing ? "on" : "off"} · marketing site: ${marketing ? "on" : "off"} · MCP server: ${mcp ? "on" : "off"} · legal pages: ${legal ? "on" : "off"} · docs site: ${DOCS_LABELS[docs]} · GitHub: ${github ?? "none"}\n`,
    ...stepsOf(progress).map((step) => `  ${left.includes(step) ? "○" : "✓"} ${STEP_LABELS[step]}`),
    left.length === 0
      ? "\nThe script's part is done. The rest is for your coding agent: .agents/skills/bootstrap/SKILL.md"
      : "\nNot done yet: ○. Fix what stops it, commit the fix, and run pnpm bootstrap again, without flags.",
    ...(left.includes("remove")
      ? []
      : [`Prose that still mentions init, or what was removed: ${trimCommand(answers)}`]),
    "",
  ].join("\n");
};

const runScriptOf = (folder: string) => {
  const script = path.join(folder, path.relative(ROOT, import.meta.filename));

  return spawnSync(process.execPath, [script], { cwd: folder, stdio: "inherit" }).status ?? 1;
};

const carryOn = async (progress: Progress) => {
  for (const step of leftOf(progress)) {
    console.log(`\n▸ ${STEP_LABELS[step]}`);

    try {
      const outcome = doStep(step, progress);

      progress.done.push(step);
      writeProgress(progress);

      if (outcome === "relaunch") {
        return runScriptOf(ROOT);
      }
    } catch (error) {
      console.error(
        `\n✗ ${STEP_LABELS[step]}: ${error instanceof Error ? error.message : String(error)}`,
      );

      if (!CAN_WAIT.has(step)) {
        console.log(statusOf(progress));

        // oxlint-disable-next-line no-await-in-loop -- the loop ends here
        return isPerson && (await isYes("Open your coding agent to fix it?")) ? openAgent() : 1;
      }
    }
  }

  console.log(statusOf(progress));

  if (isPerson) {
    return openAgent();
  }

  return leftOf(progress).length === 0 ? 0 : 1;
};

const newProject = async (flags: Given) => {
  const existing = existingRepo();
  const given = existing === undefined ? flags : { github: existing, ...flags };

  const problems = [
    ...checkoutProblems(),
    ...QUESTIONS.flatMap(({ flag }) => {
      const text = given[flag];
      const problem = text === undefined ? undefined : problemIn(flag, text);

      return problem === undefined ? [] : [`--${flag}: ${problem}`];
    }),
  ];

  const open = openQuestions(given);

  if (!isPerson) {
    problems.push(...open.map(({ ask: text, flag }) => `--${flag} is missing. ${text}`));
  }

  if (problems.length > 0) {
    return fail("Nothing was made yet:", ...problems.map((problem) => `  ${problem}`));
  }

  const complete = await interview(given);
  const answers = answersFrom(complete);

  console.log(planOf(answers));

  if (open.length > 0 && !(await isYes("Make it?"))) {
    return 1;
  }

  return runScriptOf(start(complete, answers));
};

const provision = () =>
  spawnSync(process.execPath, [path.join(ROOT, "scripts/bootstrap.ts"), "--yes"], {
    stdio: "inherit",
  }).status ?? 1;

const finishProject = (progress: Progress | undefined) => {
  if (progress === undefined || leftOf(progress).length > 0) {
    return fail(progress === undefined ? "No project started here yet." : statusOf(progress));
  }

  try {
    detach();
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }

  return 0;
};

const parseFlags = () => {
  const { finish, help, status, yes, ...given } = parseArgs({
    options: {
      ...Object.fromEntries(QUESTIONS.map(({ flag }) => [flag, { type: "string" }] as const)),
      finish: { type: "boolean" },
      help: { type: "boolean" },
      status: { type: "boolean" },
      yes: { type: "boolean" },
    },
  }).values;

  return { finish, given: givenSchema.parse(given), help, status, yes };
};

const main = async () => {
  const { finish = false, given, help = false, status = false, yes = false } = parseFlags();
  const hasAnswers = Object.keys(given).length > 0;

  if (help || (yes && hasAnswers)) {
    console.log(USAGE);

    return help ? 0 : 2;
  }

  if (yes) {
    return provision();
  }

  const progress = readProgress();

  if (status) {
    console.log(progress === undefined ? "No project started here yet." : statusOf(progress));

    return 0;
  }

  if (finish) {
    return finishProject(progress);
  }

  if (progress !== undefined) {
    return hasAnswers
      ? fail("A project was already started here. Run pnpm bootstrap without flags to carry on.")
      : await carryOn(progress);
  }

  return hasAnswers || isPerson ? await newProject(given) : provision();
};

process.exitCode = await main();
