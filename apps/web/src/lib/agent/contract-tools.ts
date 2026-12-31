import type { McpServer, ToolAnnotations } from "@modelcontextprotocol/server";
import { McpRegistrar } from "@orpc/mcp";
import type { AnyProcedure } from "@orpc/server";
import { ZodToJsonSchemaConverter } from "@orpc/zod";
import type { contract } from "@repo/contract";
import { appRouter } from "@repo/service";
import type { ORPCContext } from "@repo/service";
import { z } from "zod";

import { SIGN_IN_REQUIRED } from "#/lib/agent/mcp-sign-in.ts";
import { toolInterceptors } from "#/lib/agent/tool-interceptors.ts";

type Contract = typeof contract;

type ToolName = {
  [Feature in keyof Contract]: `${Feature}_${Extract<keyof Contract[Feature], string>}`;
}[keyof Contract];

const reads = { destructiveHint: false, openWorldHint: false, readOnlyHint: true };
const adds = { destructiveHint: false, openWorldHint: false, readOnlyHint: false };
const overwrites = { destructiveHint: true, openWorldHint: false, readOnlyHint: false };

// WARNING: MCP takes a tool that leaves a hint out for a destructive one. `openWorldHint` is for what reaches someone or somewhere outside the app.
const HINTS = {
  account_get: reads,
  account_update: overwrites,
  // if: billing
  billing_get: reads,
  billing_portal: { ...adds, openWorldHint: true },
  billing_upgrade: { ...adds, openWorldHint: true },
  // end: billing
  connection_list: reads,
  connection_revoke: overwrites,
  // if: organizations
  invitation_accept: adds,
  invitation_cancel: overwrites,
  invitation_create: { ...adds, openWorldHint: true },
  invitation_decline: overwrites,
  invitation_list: reads,
  member_remove: overwrites,
  member_update: overwrites,
  organization_create: adds,
  organization_delete: overwrites,
  organization_get: reads,
  organization_leave: overwrites,
  organization_list: reads,
  organization_update: overwrites,
  // end: organizations
  todo_create: adds,
  todo_delete: overwrites,
  todo_list: reads,
  todo_update: overwrites,
  waitlist_join: adds, // if: marketing
} satisfies Record<ToolName, ToolAnnotations>;

const actsForPerson = (procedure: AnyProcedure) => "UNAUTHORIZED" in procedure["~orpc"].errorMap;

const procedures: Record<string, Record<string, AnyProcedure>> = appRouter;

const accountTools = new Set(
  Object.entries(procedures).flatMap(([feature, own]) =>
    Object.entries(own).flatMap(([name, procedure]) =>
      actsForPerson(procedure) ? [`${feature}_${name}`] : [],
    ),
  ),
);

const registrar = new McpRegistrar(appRouter, {
  clientInterceptors: toolInterceptors,
  converters: [new ZodToJsonSchemaConverter()],
});

/** Every procedure of the contract as a tool, run in `context`: `todo.create` is `todo_create`. */
export const registerContractTools = async (server: McpServer, context: ORPCContext) => {
  const { tools } = await registrar.register(server, { context });

  for (const [name, annotations] of Object.entries(HINTS)) {
    tools[name]?.update({
      annotations,
      ...(accountTools.has(name) && { _meta: SIGN_IN_REQUIRED }),
    });
  }
};

const toolCall = z.object({
  method: z.literal("tools/call"),
  params: z.object({ name: z.string() }),
});

/** Whether a request calls a tool that acts for a person, so the route can ask who it is first. */
export const callsAccountTool = async (request: Request) => {
  if (request.method !== "POST") {
    return false;
  }

  const body: unknown = await request
    .clone()
    .json()
    .catch(() => null);

  return (Array.isArray(body) ? body : [body]).some((message) => {
    const call = toolCall.safeParse(message);

    return call.success && accountTools.has(call.data.params.name);
  });
};
