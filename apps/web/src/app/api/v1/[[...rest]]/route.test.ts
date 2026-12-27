import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { parityProblems } from "@repo/contract/surface-parity";
import { NextRequest } from "next/server.js";

import { generateOpenAPIDocument } from "#/orpc/openapi.ts";

import { GET, POST } from "./route.ts";

const APP_ORIGIN = "http://localhost:3000";

const EXCEPTIONS: SurfaceExceptions = { extras: {}, gaps: {} };

const rest = (path: string, headers: Record<string, string> = {}) =>
  new NextRequest(`${APP_ORIGIN}/api/v1${path}`, {
    body: JSON.stringify({ slug: "acme" }),
    headers: { "content-type": "application/json", ...headers },
    method: "POST",
  });

describe("rest endpoint", () => {
  test("answers an unauthenticated call with a JSON error", async () => {
    const response = await POST(rest("/todo/list"));

    assert.strictEqual(response.status, 401);
    assert.match(response.headers.get("content-type") ?? "", /json/u);
    assert.partialDeepStrictEqual(await response.json(), { code: "UNAUTHORIZED" });
  });

  test("refuses a cross-origin POST with a JSON error", async () => {
    const response = await POST(rest("/todo/list", { origin: "http://evil.localhost:3000" }));

    assert.strictEqual(response.status, 403);
    assert.partialDeepStrictEqual(await response.json(), { code: "FORBIDDEN" });
  });

  test("answers an unknown procedure with a JSON 404", async () => {
    const response = await GET(new NextRequest(`${APP_ORIGIN}/api/v1/nope`));

    assert.strictEqual(response.status, 404);
    assert.partialDeepStrictEqual(await response.json(), { code: "NOT_FOUND" });
  });
});

describe("openapi document", () => {
  test("describes every procedure under the REST prefix, or says why not", async () => {
    const document = await generateOpenAPIDocument();

    assert.ok(document.servers?.[0]?.url.endsWith("/api/v1") === true);

    const offered = Object.keys(document.paths ?? {}).map((path) =>
      path.slice(1).replaceAll("/", "."),
    );

    assert.deepEqual(parityProblems(EXCEPTIONS, offered), []);
  });
});
