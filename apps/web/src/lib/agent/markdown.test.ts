import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { renderHomeMarkdown, renderNotFoundMarkdown, renderSitePageMarkdown } from "./markdown.ts";

// if: marketing
const pages = ["/about", "/press"].map((url) => ({
  description: `What ${url} covers.`,
  title: url.slice(1),
  url,
}));

describe("renderHomeMarkdown", () => {
  test("starts with the product name and links the discovery surfaces", () => {
    const body = renderHomeMarkdown(pages);
    assert.equal(body.split("\n")[0], "# Init");

    for (const path of ["/llms.txt", "/sitemap.xml", "/openapi.json", "/about", "/press"]) {
      assert.ok(body.includes(`${path})`), `should link ${path}`);
    }
  });
});
// end: marketing

describe("renderNotFoundMarkdown", () => {
  test("names the missing path and points at recovery links", () => {
    const body = renderNotFoundMarkdown("/nope");
    assert.ok(body.startsWith("# 404"));
    assert.ok(body.includes("`/nope`"));
    assert.ok(body.includes("/llms.txt)"));
    assert.ok(body.includes("/sitemap.xml)"));
  });
});

// if: legal or marketing
describe("renderSitePageMarkdown", () => {
  test("leads with the title and description, then the page's own Markdown", () => {
    const body = renderSitePageMarkdown({
      body: "\n## First section\n\nText.\n\n",
      description: "A sample page.",
      title: "Sample",
    });

    assert.equal(body, "# Sample\n\n> A sample page.\n\n## First section\n\nText.\n");
  });
});
// end: legal or marketing
