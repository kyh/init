import { contract } from "@repo/contract";
import { ProcedureContract } from "@orpc/contract";
import type { AnyContractRouter, AnyProcedureContract } from "@orpc/contract";
import { getOpenAPIMeta } from "@orpc/openapi";
import { z } from "zod";

const jsonSchemaSchema = z.looseObject({
  properties: z
    .record(z.string(), z.looseObject({ description: z.string().optional() }))
    .optional(),
  required: z.array(z.string()).optional(),
});

const propertySchema = z.looseObject({
  anyOf: z.array(z.looseObject({ type: z.string().optional() })).optional(),
  description: z.string().optional(),
  type: z.union([z.string(), z.array(z.string())]).optional(),
});

export type InputProperty = z.infer<typeof propertySchema>;

export interface CommandTool {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly path: readonly string[];
  readonly input: z.ZodObject;
  readonly properties: Readonly<Record<string, InputProperty>>;
  readonly required: readonly string[];
}

type Found = readonly [readonly string[], AnyProcedureContract];

const collect = (router: AnyContractRouter, path: readonly string[], found: Found[]) => {
  if (router instanceof ProcedureContract) {
    found.push([path, router]);

    return found;
  }

  for (const [key, child] of Object.entries(router)) {
    collect(child, [...path, key], found);
  }

  return found;
};

const toolOf = (path: readonly string[], procedure: AnyProcedureContract) => {
  const meta = getOpenAPIMeta(procedure);
  const [input = z.strictObject({})] = procedure["~orpc"].inputSchemas ?? [];

  if (meta?.summary === undefined || !(input instanceof z.ZodObject)) {
    return [] satisfies CommandTool[];
  }

  const json = jsonSchemaSchema.parse(z.toJSONSchema(input, { io: "input" }));

  return [
    {
      description: meta.description ?? meta.summary,
      input,
      name: path.join("-"),
      path,
      properties: Object.fromEntries(
        Object.entries(json.properties ?? {}).map(([key, property]) => [
          key,
          propertySchema.parse(property),
        ]),
      ),
      required: json.required ?? [],
      title: meta.summary,
    },
  ] satisfies CommandTool[];
};

/** Every contract procedure with an OpenAPI summary, as a command named by its path: `todo-list`. */
export const COMMAND_TOOLS: readonly CommandTool[] = collect(contract, [], [])
  .flatMap(([path, procedure]) => toolOf(path, procedure))
  .toSorted((left, right) => left.name.localeCompare(right.name));
