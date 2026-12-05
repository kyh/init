import assert from "node:assert/strict";
import { describe, test } from "node:test";

import type { DocEntry } from "./mcp-docs.ts";
import { MCP_SEARCH_LIMIT, searchDocs, searchGuidance } from "./mcp-docs.ts";

const docs: DocEntry[] = [
  { description: "Sign in by an emailed code.", path: "build/auth", title: "Auth" },
  { description: "Contract-first oRPC procedures.", path: "build/api", title: "API" },
  { description: "Push the Drizzle schema.", path: "build/database", title: "Database" },
];

const pathsOf = (found: readonly DocEntry[]) => found.map((doc) => doc.path);

describe("searchDocs", () => {
  test("no query lists every page by path, up to the limit", () => {
    assert.deepEqual(pathsOf(searchDocs(docs, undefined, 2)), ["build/api", "build/auth"]);
    assert.deepEqual(pathsOf(searchDocs(docs, "  ", 10)), [
      "build/api",
      "build/auth",
      "build/database",
    ]);
  });

  test("ranks pages by how many of the query's words they hold, and leaves out a page with none", () => {
    assert.deepEqual(pathsOf(searchDocs(docs, "drizzle schema", 10)), ["build/database"]);
    assert.deepEqual(pathsOf(searchDocs(docs, "contract oRPC code", 10)), [
      "build/api",
      "build/auth",
    ]);
    assert.deepEqual(pathsOf(searchDocs(docs, "to", 10)), [], "a word inside another is no match");
  });

  test("matches regardless of case and punctuation", () => {
    assert.deepEqual(pathsOf(searchDocs(docs, "SIGN-IN!", 10)), ["build/auth"]);
  });
});

describe("searchGuidance", () => {
  test("says nothing when every match was returned", () => {
    assert.equal(searchGuidance(3, 10), undefined);
    assert.equal(searchGuidance(10, 10), undefined);
  });

  test("suggests other words when nothing matched", () => {
    assert.match(searchGuidance(0, 10) ?? "", /^No page matched\./u);
  });

  test("names the limit that would return every match", () => {
    assert.equal(
      searchGuidance(14, 10),
      "4 more pages matched. Call again with limit 14 to see them, or narrow the query.",
    );
  });

  test("asks for a narrower query when more matched than one call returns", () => {
    assert.match(searchGuidance(MCP_SEARCH_LIMIT + 1, 10) ?? "", /Narrow the query/u);
    assert.match(searchGuidance(MCP_SEARCH_LIMIT + 1, MCP_SEARCH_LIMIT) ?? "", /Narrow the query/u);
  });
});
