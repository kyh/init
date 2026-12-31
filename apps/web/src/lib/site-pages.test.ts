import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { describe, test } from "node:test";

import { siteConfig } from "#/lib/site-config.ts";

const PAGES_DIR = new URL("../../content/pages/", import.meta.url);

const readPage = (name: string) => readFileSync(new URL(`${name}.mdx`, PAGES_DIR), "utf-8");

describe("site pages", () => {
  // if: legal
  test("are the four files in content/pages", () => {
    // else: test("are the two files in content/pages", () => {
    // end: legal
    assert.deepEqual(readdirSync(PAGES_DIR).toSorted(), [
      "about.mdx",
      "contact.mdx",
      // if: legal
      "privacy.mdx",
      "terms.mdx",
      // end: legal
    ]);
  });

  test("each carries enough content to be a trust anchor", () => {
    for (const name of ["about", "contact"]) {
      assert.ok(readPage(name).length > 500, name);
    }
  });

  test("contact lists the email and the GitHub issues", () => {
    const contact = readPage("contact");

    assert.ok(contact.includes(siteConfig.email));
    assert.ok(contact.includes(`${siteConfig.repository}/issues`));
  });
});
