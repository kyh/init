import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { NextRequest } from "next/server.js";

import { config, proxy } from "./proxy.ts";

const APP_ORIGIN = "http://localhost:3000";

const request = (path: string, init: { accept?: string; method?: string } = {}) =>
  new NextRequest(`${APP_ORIGIN}${path}`, {
    headers: init.accept === undefined ? {} : { accept: init.accept },
    method: init.method ?? "GET",
  });

// if: docs or legal or marketing
describe("markdown negotiation", () => {
  test("rewrites a request that prefers markdown to the markdown route", () => {
    const response = proxy(request("/guides/crud?tab=a", { accept: "text/markdown" }));

    assert.equal(
      response.headers.get("x-middleware-rewrite"),
      `${APP_ORIGIN}/api/markdown/guides/crud?tab=a`,
    );
    assert.equal(response.headers.get("vary"), "Accept");
  });

  test("rewrites the home page to the route's root", () => {
    const response = proxy(request("/", { accept: "text/markdown, text/html;q=0.9" }));

    assert.equal(response.headers.get("x-middleware-rewrite"), `${APP_ORIGIN}/api/markdown`);
  });

  test("negotiates HEAD like GET", () => {
    const response = proxy(request("/about", { accept: "text/markdown", method: "HEAD" }));

    assert.equal(response.headers.get("x-middleware-rewrite"), `${APP_ORIGIN}/api/markdown/about`);
  });

  test("lets a request that prefers HTML through", () => {
    const response = proxy(request("/about", { accept: "text/html, text/markdown;q=0.5" }));

    assert.equal(response.headers.get("x-middleware-next"), "1");
    assert.equal(response.headers.get("vary"), "Accept");
  });

  test("answers 406 when the header rules out both HTML and markdown", async () => {
    const response = proxy(request("/about", { accept: "text/markdown;q=0" }));

    assert.equal(response.status, 406);
    assert.equal(response.headers.get("vary"), "Accept");
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.match(await response.text(), /^- text\/markdown$/mu);
  });

  test("does not negotiate a request that is neither GET nor HEAD", () => {
    const response = proxy(request("/about", { accept: "text/markdown;q=0", method: "POST" }));

    assert.equal(response.headers.get("x-middleware-next"), "1");
    assert.equal(response.headers.get("vary"), null);
  });
});
// end: docs or legal or marketing

describe("dashboard gate", () => {
  test("sends a signed-out dashboard request to login, keeping its destination", () => {
    const response = proxy(request("/dashboard/acme/members?tab=a", { accept: "text/markdown" }));

    assert.equal(response.status, 307);
    assert.equal(
      response.headers.get("location"),
      `${APP_ORIGIN}/auth/login?nextPath=%2Fdashboard%2Facme%2Fmembers%3Ftab%3Da`,
    );
  });
});

// if: docs or legal or marketing
describe("matcher", () => {
  const negotiated = config.matcher.flatMap((entry) =>
    entry instanceof Object && "source" in entry ? [entry.source] : [],
  );

  const source = new RegExp(`^${negotiated.join("|")}$`, "u");

  test("negotiates pages", () => {
    assert.match("/guides/crud", source);
    assert.match("/", source);
  });

  test("leaves single-representation endpoints alone", () => {
    for (const path of [
      "/mcp", // if: mcp
      "/llms.txt",
      "/openapi.json",
      "/api/rpc",
    ]) {
      assert.doesNotMatch(path, source);
    }
  });
});
// end: docs or legal or marketing
