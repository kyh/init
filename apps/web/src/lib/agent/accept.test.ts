import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { negotiateMediaType, notAcceptableBody } from "./accept.ts";

const BROWSER_ACCEPT =
  "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8";

describe("negotiateMediaType", () => {
  test("serves HTML when the client states no constraint", () => {
    assert.equal(negotiateMediaType(null), "text/html");
    assert.equal(negotiateMediaType(""), "text/html");
    assert.equal(negotiateMediaType("   "), "text/html");
    assert.equal(negotiateMediaType("markdown"), "text/html");
  });

  test("serves Markdown when the client asks for it", () => {
    assert.equal(negotiateMediaType("text/markdown"), "text/markdown");
    assert.equal(negotiateMediaType("TEXT/MARKDOWN"), "text/markdown");
    assert.equal(negotiateMediaType("text/markdown; charset=UTF-8"), "text/markdown");
    assert.equal(negotiateMediaType("text/markdown, text/html;q=0.9"), "text/markdown");
  });

  test("keeps browsers and wildcards on HTML", () => {
    assert.equal(negotiateMediaType(BROWSER_ACCEPT), "text/html");
    assert.equal(negotiateMediaType("*/*"), "text/html");
    assert.equal(negotiateMediaType("text/*"), "text/html");
    assert.equal(negotiateMediaType("text/html; charset=utf-8"), "text/html");
  });

  test("ranks by q-value", () => {
    assert.equal(negotiateMediaType("text/html;q=0.5, text/markdown;q=0.9"), "text/markdown");
    assert.equal(negotiateMediaType("text/markdown;q=0.2, text/html;q=0.8"), "text/html");
    assert.equal(negotiateMediaType("text/markdown;q=0.5;charset=utf-8, text/html"), "text/html");
  });

  test("breaks a q-value tie on the more specific range, then on the client's order", () => {
    assert.equal(negotiateMediaType("*/*, text/markdown"), "text/markdown");
    assert.equal(negotiateMediaType("text/markdown, text/html"), "text/markdown");
    assert.equal(negotiateMediaType("text/html, text/markdown"), "text/html");
  });

  test("lets a specific range override a wildcard", () => {
    assert.equal(negotiateMediaType("text/html;q=0, */*"), "text/markdown");
    assert.equal(negotiateMediaType("text/html;q=0, text/*"), "text/markdown");
    assert.equal(negotiateMediaType("text/markdown;q=0, */*"), "text/html");
  });

  test("returns null only when the header rules out both representations", () => {
    assert.equal(negotiateMediaType("application/pdf"), null);
    assert.equal(negotiateMediaType("text/markdown;q=0"), null);
    assert.equal(negotiateMediaType("text/html;q=0, text/markdown;q=0"), null);
    assert.equal(negotiateMediaType("*/*;q=0"), null);
    assert.equal(negotiateMediaType("text/markdown;variant=GFM"), null);
  });

  test("never throws on a malformed header", () => {
    for (const accept of [",,,", ";;;", '"', "/", "text/", "a/b/c", 'text/markdown;a="open']) {
      assert.doesNotThrow(() => negotiateMediaType(accept));
    }
  });
});

describe("notAcceptableBody", () => {
  test("lists the available representations and echoes the request", () => {
    const body = notAcceptableBody("application/pdf");

    assert.match(body, /^- text\/html$/mu);
    assert.match(body, /^- text\/markdown$/mu);
    assert.match(body, /^You requested: application\/pdf$/mu);
  });

  test("survives a missing Accept header", () => {
    assert.match(notAcceptableBody(null), /\(no Accept header\)/u);
  });
});
