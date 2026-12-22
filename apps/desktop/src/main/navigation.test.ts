import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { classify } from "./navigation.ts";

const APP = "https://init.kyh.io";

describe("classify", () => {
  test("allows the app origin on any path", () => {
    assert.equal(classify("https://init.kyh.io/dashboard?tab=1", APP), "allow");
  });

  test("compares origins, not prefixes", () => {
    const local = "http://localhost:3000";
    assert.equal(classify("http://localhost:30001/", local), "open-externally");
    assert.equal(classify("https://localhost:3000/", local), "open-externally");
  });

  test("hands other web pages to the browser and refuses the rest", () => {
    assert.equal(classify("https://example.com/", APP), "open-externally");
    assert.equal(classify("file:///etc/passwd", APP), "deny");
    assert.equal(classify("data:text/html,hi", APP), "deny");
    assert.equal(classify("about:blank", APP), "deny");
    assert.equal(classify("not a url", APP), "deny");
  });
});
