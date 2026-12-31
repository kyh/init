import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractClient } from "@repo/contract";
import { z } from "zod";

import { describeResponse, signIn } from "./app-session.ts";
import { appUrl } from "./env.ts";
import { scopeOf } from "./scope.ts";
import { mcpConformance } from "./mcp-conformance.ts"; // if: init
import { connectApp, discoverSignIn, toolCaller } from "./mcp-sign-in.ts";

const BASE_URL = appUrl().replace(/\/$/u, "");

const deadline = () => AbortSignal.timeout(15_000);

const BOOT_BUDGET_MS = 90_000;

const url = (path: string) => `${BASE_URL}${path}`;

const BROWSER_HEADERS = { origin: BASE_URL };

let cookie = "";
let scope: Awaited<ReturnType<typeof scopeOf>>;

const link = new RPCLink({
  fetch: async (request, init) => await fetch(request, { ...init, signal: deadline() }),
  headers: () => (cookie ? { cookie } : {}),
  origin: BASE_URL,
  url: "/api/orpc",
});

const client: ContractClient = createORPCClient(link);

const probeHealth = async () => {
  try {
    const response = await fetch(url("/api/health"), { signal: deadline() });

    const body = z
      .object({ status: z.string().optional() })
      .catch({})
      .parse(await response.json());

    return response.ok && body.status === "ok"
      ? null
      : `HTTP ${response.status} ${JSON.stringify(body)}`;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

const waitForServer = async (startedAt = performance.now(), attempts = 1) => {
  const lastSeen = await probeHealth();

  if (lastSeen === null) {
    return;
  }

  if (performance.now() - startedAt >= BOOT_BUDGET_MS) {
    assert.fail(
      `server never became healthy at ${BASE_URL} within ${BOOT_BUDGET_MS / 1000}s ` +
        `(${attempts} attempts) — last saw: ${lastSeen}`,
    );
  }

  await sleep(250);
  await waitForServer(startedAt, attempts + 1);
};

const HTML_ENTITIES = new Map([
  ["&#39;", "'"],
  ["&#x27;", "'"],
  ["&amp;", "&"],
  ["&gt;", ">"],
  ["&lt;", "<"],
  ["&quot;", '"'],
]);

const decodeEntities = (html: string) =>
  html.replaceAll(
    /&(?:amp|lt|gt|quot|#x27|#39);/gu,
    (entity) => HTML_ENTITIES.get(entity) ?? entity,
  );

// if: mcp
const compileRoute = async (path: string) => {
  const response = await fetch(url(path), { signal: AbortSignal.timeout(60_000) });
  await response.body?.cancel();
};
// end: mcp

describe(`smoke → ${BASE_URL}`, () => {
  before(
    async () => {
      await waitForServer();
      cookie = await signIn(BASE_URL);
      scope = await scopeOf(BASE_URL, cookie);
    },
    { timeout: BOOT_BUDGET_MS + 30_000 },
  );

  test("the seeded todos are readable through oRPC", async () => {
    const { todos } = await client.todo.list(scope.input);

    assert.notEqual(todos.length, 0, "expected seeded todos, got none — run pnpm db:seed");
  });

  test("a todo is created, completed and deleted through oRPC", async () => {
    const title = `smoke-${Date.now()}`;
    const { todo } = await client.todo.create({ ...scope.input, title });

    assert.equal(todo.title, title, "todo.create did not return the created row");

    await client.todo.update({ completed: true, id: todo.id, ...scope.input });

    const updated = await client.todo.list(scope.input);

    assert.equal(
      updated.todos.find((row) => row.id === todo.id)?.completed,
      true,
      "todo.update did not persist `completed`",
    );

    await client.todo.delete({ id: todo.id, ...scope.input });

    const remaining = await client.todo.list(scope.input);

    assert.ok(
      !remaining.todos.some((row) => row.id === todo.id),
      "todo.delete left the row behind",
    );
  });

  // if: mcp
  describe("/mcp", () => {
    let failed: readonly string[] = []; // if: init

    before(async () => {
      await compileRoute("/mcp");
      await compileRoute("/.well-known/oauth-protected-resource/mcp");
      failed = await mcpConformance(url("/mcp")); // if: init
    });

    test("an app signs a person in, acts for them, and stops once disconnected", async () => {
      const { clientId, token } = await connectApp(
        BASE_URL,
        cookie,
        await discoverSignIn(BASE_URL),
      );

      const call = toolCaller(BASE_URL, token);
      const { connections } = await client.connection.list();

      assert.ok(connections.some((connection) => connection.clientId === clientId));
      assert.equal(await call("todo_list", scope.input), 200);

      await client.connection.revoke({ clientId });

      assert.equal(await call("todo_list", scope.input), 401);
    });

    // if: init
    test("passes MCPJam conformance on both protocol eras", () => {
      assert.deepEqual(failed, [], `MCPJam failed on ${failed.join(", ")}`);
    });
    // end: init
  });
  // end: mcp

  test("the authenticated dashboard renders the seeded todos", async () => {
    const { todos } = await client.todo.list(scope.input);
    const title = todos[0]?.title;

    assert.ok(title !== undefined, "expected seeded todos, got none — run pnpm db:seed");

    const response = await fetch(url(scope.page), {
      headers: { ...BROWSER_HEADERS, cookie },
      signal: deadline(),
    });

    if (!response.ok) {
      assert.fail(`${scope.page} failed: ${await describeResponse(response)}`);
    }

    assert.ok(
      decodeEntities(await response.text()).includes(title),
      `dashboard rendered without the seeded todo "${title}"`,
    );
  });
});
