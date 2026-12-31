import { stripVTControlCharacters } from "node:util";

import { renderUsage } from "citty";
import type { ArgsDef, CommandDef } from "citty";
import { consola } from "consola";

interface Typed {
  readonly [flag: string]: boolean | number | string | string[] | undefined;
  readonly _: string[];
}

const dashed = (flag: string) => flag.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/** What is wrong with a command line that citty itself lets through: a flag or a word nobody reads. */
export const strays = (args: Typed, takes: ArgsDef) => {
  const { _: words, ...named } = args;
  const places = Object.values(takes).filter(({ type }) => type === "positional").length;

  return [
    ...Object.keys(named)
      .filter((flag) => !Object.hasOwn(takes, dashed(flag)))
      .map((flag) => `--${flag}: there is no such flag`),
    ...Object.entries(named)
      .filter(([flag, value]) => takes[flag]?.type === "string" && /^(?:--|$)/u.test(String(value)))
      .map(([flag]) => `--${flag}: give it a value`),
    ...words
      .slice(places)
      .map((word) => `${word}: put quotes around a sentence, and commas between features`),
  ];
};

/** An error that lists every problem at once, so they can be fixed in one go. */
export const refusal = (heading: string, problems: readonly string[]) =>
  new Error([heading, ...problems.map((problem) => `  - ${problem}`)].join("\n"));

/** Does `work`. When it throws, says why, without a stack, and lets the command exit with 1. */
export const attempt = async (work: () => Promise<void> | void) => {
  try {
    await work();
  } catch (error) {
    consola.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
};

/** Prints a command's help, in color only where that shows. */
export const showUsage = async <T extends ArgsDef>(
  command: CommandDef<T>,
  parent?: CommandDef<T>,
) => {
  const usage = await renderUsage(command, parent);

  console.log(process.stdout.isTTY ? usage : stripVTControlCharacters(usage));
};
