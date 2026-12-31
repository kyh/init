import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { createORPCContext } from "@repo/service";

import { callsAccountTool, registerContractTools } from "#/lib/agent/contract-tools.ts";
import { mcpClient } from "#/test-support/mcp.test-utils.ts";

const { callTool, listTools } = mcpClient({
  register: async (server) => {
    await registerContractTools(
      server,
      await createORPCContext({ headers: new Headers(), session: null }),
    );
  },
});

interface JsonRpc {
  id: number;
  method: string;
  params?: { arguments: Record<string, string>; name: string };
}

const post = (body: JsonRpc | JsonRpc[]) =>
  new Request("https://init.test/mcp", { body: JSON.stringify(body), method: "POST" });

const call = (name: string) => ({
  id: 1,
  method: "tools/call",
  params: { arguments: {}, name },
});

describe("the contract's tools", () => {
  test("each says what it does and whether it reads, destroys or reaches outside", async () => {
    for (const { annotations, description, name } of await listTools()) {
      assert.ok(annotations, `${name} leaves its hints out`);
      assert.notEqual(description ?? "", "", `${name} has no description`);
    }
  });

  test("one that acts for a person says it needs sign-in, and a public one doesn't", async () => {
    const tools = await listTools();
    const open = tools.flatMap(({ _meta, name }) => (_meta === undefined ? [name] : []));

    // if: marketing
    assert.deepEqual(open, ["waitlist_join"]);
    // else: assert.deepEqual(open, []);
    // end: marketing
  });

  test("one that acts for a person refuses a call from nobody", async () => {
    const { error } = await callTool("account_get", {});

    assert.equal(error?.code, "UNAUTHORIZED");
  });

  test("an argument the procedure doesn't take is refused", async () => {
    const { error } = await callTool("todo_list", { ownr: "acme" });

    assert.equal(error?.code, "BAD_REQUEST");
    assert.match(error.message, /ownr/u);
  });
});

describe("callsAccountTool", () => {
  test("a call to a tool that acts for a person, alone or in a batch", async () => {
    assert.equal(await callsAccountTool(post(call("todo_list"))), true);
    assert.equal(await callsAccountTool(post([call("tools_help"), call("account_get")])), true);
  });

  test("nothing else", async () => {
    assert.equal(await callsAccountTool(post(call("tools_help"))), false);
    assert.equal(await callsAccountTool(post({ id: 1, method: "tools/list" })), false);
    assert.equal(await callsAccountTool(new Request("https://init.test/mcp")), false);
    assert.equal(
      await callsAccountTool(new Request("https://init.test/mcp", { body: "{", method: "POST" })),
      false,
    );
  });
});
