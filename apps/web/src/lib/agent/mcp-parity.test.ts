import assert from "node:assert/strict";
import { test } from "node:test";
import { McpRegistrar } from "@orpc/mcp";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { parityProblems } from "@repo/contract/surface-parity";
import { createORPCContext } from "@repo/service";

import { registerContractTools } from "#/lib/agent/contract-tools.ts";
import { docsTools } from "#/lib/agent/docs-tools.ts";
import { mcpClient } from "#/test-support/mcp.test-utils.ts";

const EXCEPTIONS: SurfaceExceptions = {
  extras: {
    docs_get: "The docs are the site's own pages, there for anyone with a browser.",
    docs_search: "The docs are the site's own pages, and the site searches them itself.",
  },
  gaps: {},
};

const docs = new McpRegistrar(
  docsTools({ entries: () => [], read: async () => await Promise.resolve(null) }),
);

const { listTools } = mcpClient({
  register: async (server) => {
    const context = await createORPCContext({ headers: new Headers(), session: null });
    await docs.register(server);
    await registerContractTools(server, context);
  },
});

test("/mcp does what the contract does, or says why not", async () => {
  const tools = await listTools();

  const offered = tools.map(({ name }) =>
    name.startsWith("docs_") ? name : name.replace("_", "."),
  );

  assert.deepEqual(parityProblems(EXCEPTIONS, offered), []);
});
