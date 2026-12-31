import type { ArgsDef, ParsedArgs } from "citty";
import { z } from "zod";

import type { CommandTool, InputProperty } from "./command-tools.ts";

export class UsageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UsageError";
  }
}

const INPUT_FLAG = "input";

const typesOf = (property: InputProperty) => {
  const listed = property.anyOf?.flatMap(({ type }) => (type === undefined ? [] : [type])) ?? [];

  if (listed.length > 0) {
    return listed;
  }

  return [property.type ?? []].flat();
};

const takesOnly = (property: InputProperty, kind: string) => {
  const types = typesOf(property).filter((type) => type !== "null");

  return types.length === 1 && types[0] === kind;
};

const kindOf = (property: InputProperty) => typesOf(property).join(" or ") || "any";

const firstLine = (text: string | undefined) => (text ?? "").split("\n", 1)[0] ?? "";

const dashed = (flag: string) => flag.replaceAll(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);

/** Refuses a flag or a word that `takes` doesn't name, which citty itself lets through. */
export const refuseStrays = ({ _: words, ...named }: ParsedArgs, takes: ArgsDef) => {
  const flags = Object.keys(named)
    .filter((flag) => !Object.hasOwn(takes, flag) && !Object.hasOwn(takes, dashed(flag)))
    .map((flag) => `--${flag}`);

  const [stray] = [...flags, ...words];

  if (stray !== undefined) {
    throw new UsageError(`It doesn't take ${stray}. Add --help for what it takes.`);
  }
};

export const toolFlags = (tool: CommandTool) => {
  const flags: ArgsDef = {};

  for (const [name, property] of Object.entries(tool.properties)) {
    const optional = tool.required.includes(name) ? "" : ", optional";
    const about = firstLine(property.description);
    const description = `${about === "" ? "" : `${about} `}(${kindOf(property)}${optional})`;

    flags[name] = takesOnly(property, "boolean")
      ? { description, type: "boolean" }
      : { description, type: "string", valueHint: takesOnly(property, "string") ? "text" : "json" };
  }

  flags[INPUT_FLAG] = {
    description: "Every argument at once, as one JSON object",
    type: "string",
    valueHint: "json",
  };

  return flags;
};

const argumentsSchema = z.record(z.string(), z.json());

const givenSchema = z.record(z.string(), z.union([z.string(), z.boolean()]).optional());

const valueOf = (raw: string, property: InputProperty) => {
  if (takesOnly(property, "string")) {
    return raw;
  }

  try {
    return z.json().parse(JSON.parse(raw));
  } catch {
    return raw;
  }
};

const wholeOf = (raw: string | boolean | undefined) => {
  if (raw === undefined) {
    return {};
  }

  try {
    return argumentsSchema.parse(JSON.parse(String(raw)));
  } catch {
    throw new UsageError(`--${INPUT_FLAG} takes one JSON object of arguments.`);
  }
};

export const toolArguments = (tool: CommandTool, flags: ParsedArgs) => {
  const { _: _words, ...named } = flags;
  const given = givenSchema.parse(named);
  const args = wholeOf(given[INPUT_FLAG]);

  for (const [name, property] of Object.entries(tool.properties)) {
    const value = given[name];

    if (value !== undefined) {
      args[name] = value === true || value === false ? value : valueOf(value, property);
    }
  }

  const checked = tool.input.safeParse(args);

  if (!checked.success) {
    throw new UsageError(`${tool.name} can't take that:\n${z.prettifyError(checked.error)}`);
  }

  return checked.data;
};
