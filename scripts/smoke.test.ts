import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { before, describe, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractClient } from "@repo/contract";
import { z } from "zod";

import { mcpConformance } from "./mcp-conformance.ts";

const BASE_URL = (
  process.env.SMOKE_URL ?? `http://localhost:${process.env.PORT ?? "3000"}`
).replace(/\/$/u, "");

const EMAIL = "dev@init.local";

const deadline = () => AbortSignal.timeout(15_000);

const BOOT_BUDGET_MS = 90_000;

const url = (path: string) => `${BASE_URL}${path}`;

const BROWSER_HEADERS = { origin: BASE_URL };

let cookie = "";
let slug = "";

const link = new RPCLink({
  fetch: async (request, init) => await fetch(request, { ...init, signal: deadline() }),
  headers: () => (cookie ? { cookie } : {}),
  origin: BASE_URL,
  url: "/api/orpc",
});

const client: ContractClient = createORPCClient(link);

const describeResponse = async (response: Response) => {
  const body = await response.text().catch(() => "<unreadable body>");
  const trimmed = body.replaceAll(/\s+/gu, " ").trim();

  return `HTTP ${response.status} — ${trimmed.slice(0, 400) || "<empty body>"}`;
};

const waitForServer = async () => {
  const startedAt = performance.now();
  let lastSeen = "no response at all";
  let attempts = 0;

  while (performance.now() - startedAt < BOOT_BUDGET_MS) {
    attempts += 1;

    try {
      // oxlint-disable-next-line no-await-in-loop -- polls until the server answers
      const response = await fetch(url("/api/health"), { signal: deadline() });

      const body = z
        .object({ status: z.string().optional() })
        .catch({})
        // oxlint-disable-next-line no-await-in-loop -- polls until the server answers
        .parse(await response.json());

      if (response.ok && body.status === "ok") {
        return;
      }

      lastSeen = `HTTP ${response.status} ${JSON.stringify(body)}`;
    } catch (error) {
      lastSeen = error instanceof Error ? error.message : String(error);
    }

    // oxlint-disable-next-line no-await-in-loop -- polls until the server answers
    await sleep(250);
  }

  assert.fail(
    `server never became healthy at ${BASE_URL} within ${BOOT_BUDGET_MS / 1000}s ` +
      `(${attempts} attempts) — last saw: ${lastSeen}`,
  );
};

const mintSignInCode = () =>
  execFileSync("pnpm", ["sign-in-code", EMAIL], { encoding: "utf-8" }).trim();

const signIn = async () => {
  const response = await fetch(url("/api/auth/sign-in/email-otp"), {
    body: JSON.stringify({ email: EMAIL, otp: mintSignInCode() }),
    headers: { ...BROWSER_HEADERS, "content-type": "application/json" },
    method: "POST",
    signal: deadline(),
  });

  if (!response.ok) {
    assert.fail(
      `sign-in as ${EMAIL} failed: ${await describeResponse(response)}. ` +
        "Is the database seeded? (pnpm db:seed)",
    );
  }

  const cookies = response.headers.getSetCookie();

  assert.notEqual(cookies.length, 0, "sign-in succeeded but set no session cookie");

  return cookies.map((value) => value.split(";")[0]).join("; ");
};

const firstOrganizationSlug = async () => {
  const response = await fetch(url("/api/auth/organization/list"), {
    headers: { ...BROWSER_HEADERS, cookie },
    signal: deadline(),
  });

  if (!response.ok) {
    assert.fail(`organization list failed: ${await describeResponse(response)}`);
  }

  const organizations = z
    .array(z.object({ slug: z.string().optional() }))
    .parse(await response.json());

  const first = organizations[0]?.slug;

  assert.ok(
    first !== undefined,
    "signed-in user has no organization — the seed did not run correctly",
  );

  return first;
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

describe(`smoke → ${BASE_URL}`, () => {
  before(
    async () => {
      await waitForServer();
      cookie = await signIn();
      slug = await firstOrganizationSlug();
    },
    { timeout: BOOT_BUDGET_MS + 30_000 },
  );

  test("the seeded todos are readable through oRPC", async () => {
    const { todos } = await client.todo.list({ slug });

    assert.notEqual(todos.length, 0, "expected seeded todos, got none — run pnpm db:seed");
  });

  test("a todo is created, completed and deleted through oRPC", async () => {
    const title = `smoke-${Date.now()}`;
    const { todo } = await client.todo.create({ slug, title });

    assert.equal(todo.title, title, "todo.create did not return the created row");

    await client.todo.update({ completed: true, id: todo.id, slug });

    const updated = await client.todo.list({ slug });

    assert.equal(
      updated.todos.find((row) => row.id === todo.id)?.completed,
      true,
      "todo.update did not persist `completed`",
    );

    await client.todo.delete({ id: todo.id, slug });

    const remaining = await client.todo.list({ slug });

    assert.ok(
      !remaining.todos.some((row) => row.id === todo.id),
      "todo.delete left the row behind",
    );
  });

  test("/mcp passes MCPJam conformance on both protocol eras", async () => {
    const failed = await mcpConformance(url("/mcp"));

    assert.deepEqual(failed, [], `MCPJam failed on ${failed.join(", ")}`);
  });

  test("the authenticated dashboard renders the seeded todos", async () => {
    const { todos } = await client.todo.list({ slug });
    const title = todos[0]?.title;

    assert.ok(title !== undefined, "expected seeded todos, got none — run pnpm db:seed");

    const response = await fetch(url(`/dashboard/${slug}`), {
      headers: { ...BROWSER_HEADERS, cookie },
      signal: deadline(),
    });

    if (!response.ok) {
      assert.fail(`/dashboard/${slug} failed: ${await describeResponse(response)}`);
    }

    assert.ok(
      decodeEntities(await response.text()).includes(title),
      `dashboard rendered without the seeded todo "${title}"`,
    );
  });
});
