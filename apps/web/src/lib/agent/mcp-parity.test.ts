import assert from "node:assert/strict";
import { test } from "node:test";
import { McpRegistrar } from "@orpc/mcp";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { parityProblems } from "@repo/contract/surface-parity";

import { docsTools } from "#/lib/agent/docs-tools.ts";
import { mcpClient } from "#/test-support/mcp.test-utils.ts";

const NO_SIGN_IN = "Not on /mcp yet: it has no sign-in, so no tool can act for an account.";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {
    docs_get: "The docs are the site's own pages, there for anyone with a browser.",
    docs_search: "The docs are the site's own pages, and the site searches them itself.",
  },
  gaps: {
    "account.get": NO_SIGN_IN,
    "account.update": NO_SIGN_IN,
    "billing.get": NO_SIGN_IN,
    "billing.portal": NO_SIGN_IN,
    "billing.upgrade": NO_SIGN_IN,
    "invitation.accept": NO_SIGN_IN,
    "invitation.cancel": NO_SIGN_IN,
    "invitation.create": NO_SIGN_IN,
    "invitation.decline": NO_SIGN_IN,
    "invitation.list": NO_SIGN_IN,
    "member.remove": NO_SIGN_IN,
    "member.update": NO_SIGN_IN,
    "organization.create": NO_SIGN_IN,
    "organization.delete": NO_SIGN_IN,
    "organization.get": NO_SIGN_IN,
    "organization.leave": NO_SIGN_IN,
    "organization.list": NO_SIGN_IN,
    "organization.update": NO_SIGN_IN,
    "todo.create": NO_SIGN_IN,
    "todo.delete": NO_SIGN_IN,
    "todo.list": NO_SIGN_IN,
    "todo.update": NO_SIGN_IN,
    "waitlist.join": NO_SIGN_IN,
  },
};

const { listTools } = mcpClient(
  new McpRegistrar(docsTools({ entries: () => [], read: async () => await Promise.resolve(null) })),
);

test("/mcp does what the contract does, or says why not", async () => {
  const tools = await listTools();
  const offered = tools.map(({ name }) => name);

  assert.deepEqual(parityProblems(EXCEPTIONS, offered), []);
});
