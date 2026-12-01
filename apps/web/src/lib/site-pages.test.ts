import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import { siteConfig } from "#/lib/site-config.ts";

const PAGES_DIR = new URL("../../content/pages/", import.meta.url);

const PRIVACY_URL = "https://init.kyh.io/privacy";

const readPage = (name: string) => {
  const text = readFileSync(new URL(`${name}.mdx`, PAGES_DIR), "utf-8");

  return text.slice(text.indexOf("\n---\n") + "\n---\n".length);
};

const groups = (text: string, pattern: RegExp, name: string) =>
  [...text.matchAll(pattern)].flatMap((match) => {
    const value = match.groups?.[name];

    return value === undefined ? [] : [value];
  });

const sectionHeadings = (body: string) => groups(body, /^## (?<heading>.+)$/gmu, "heading");

const anchorOf = (heading: string) =>
  heading
    .toLowerCase()
    .replaceAll(/[^a-z0-9 _-]/gu, "")
    .replaceAll(" ", "-");

const sectionAnchors = (body: string) => sectionHeadings(body).map(anchorOf);

const linkTargets = (body: string) => groups(body, /\]\((?<href>[^)]+)\)/gu, "href");

const tableCells = (line: string) =>
  line
    .slice(1, -1)
    .split(/(?<!\\)\|/u)
    .map((cell) => cell.trim());

const tables = (body: string) =>
  body
    .split(/\n\n+/u)
    .filter((block) => block.startsWith("|"))
    .map((block) => {
      const [columns = [], , ...rows] = block.split("\n").map(tableCells);

      return { columns, rows };
    });

const privacy = readPage("privacy");
const terms = readPage("terms");

const legalPages = [
  { body: privacy, name: "privacy" },
  { body: terms, name: "terms" },
];

describe("site pages", () => {
  test("are the four files in content/pages", () => {
    assert.deepEqual(readdirSync(PAGES_DIR).toSorted(), [
      "about.mdx",
      "contact.mdx",
      "privacy.mdx",
      "terms.mdx",
    ]);
  });

  test("each carries enough content to be a trust anchor", () => {
    for (const name of ["about", "contact", "privacy", "terms"]) {
      assert.ok(readPage(name).length > 500, name);
    }
  });

  test("contact lists the email and the GitHub issues", () => {
    const contact = readPage("contact");

    assert.ok(contact.includes(siteConfig.email));
    assert.ok(contact.includes(`${siteConfig.repository}/issues`));
  });
});

describe("privacy policy", () => {
  test("keeps the template's sections, in order", () => {
    assert.deepEqual(sectionHeadings(privacy), [
      "Personal information we collect",
      "Tracking & Other Technologies",
      "How we use your personal information",
      "Retention",
      "How we share your personal information",
      "Your choices",
      "Other sites and services",
      "Security",
      "International data transfer",
      "Children",
      "Changes to this Privacy Policy",
      "How to contact us",
      "State privacy rights notice",
      "Notice to European users",
    ]);
  });

  test("indexes every section, in order, by its anchor", () => {
    const preamble = privacy.slice(0, privacy.indexOf("\n## "));
    const anchors = linkTargets(preamble).filter((href) => href.startsWith("#"));
    const sections = sectionAnchors(privacy);

    assert.deepEqual(
      anchors.slice(-sections.length),
      sections.map((anchor) => `#${anchor}`),
    );
  });

  test("links its own history on GitHub, from the file that holds its text", () => {
    const history = linkTargets(privacy).find((href) => href.includes("/commits/main/"));
    const [, path] = history?.split(`${siteConfig.repository}/commits/main/`) ?? [];

    assert.ok(path !== undefined, "history link");
    assert.ok(fileURLToPath(new URL("privacy.mdx", PAGES_DIR)).endsWith(path));
  });

  test("gives every row of its tables a cell per column, and sells or shares nothing", () => {
    const found = tables(privacy);

    assert.deepEqual(
      found.map((table) => table.columns.length),
      [5, 3],
    );

    for (const table of found) {
      for (const row of table.rows) {
        assert.equal(row.length, table.columns.length, row.join(" | "));
      }
    }

    const [ccpa] = found;

    assert.ok(ccpa !== undefined && ccpa.rows.length > 0);
    assert.ok(ccpa.rows.every((row) => row.at(-1) === "None"));
  });
});

describe("terms of use", () => {
  test("keeps the template's numbered sections", () => {
    assert.deepEqual(sectionHeadings(terms), [
      "1. Accounts",
      "2. Access to the Site",
      "3. Privacy",
      "4. Indemnification",
      "5. Third-Party Services & Other Users",
      "6. Disclaimers",
      "7. Limitation of Liability",
      "8. Term and Termination",
      "9. State-Specific Legal Notices",
      "10. General",
      "11. Dispute Resolution",
    ]);
  });

  test("links the privacy policy", () => {
    assert.ok(linkTargets(terms).includes(PRIVACY_URL));
  });
});

describe("legal pages", () => {
  test("link only to anchors that exist", () => {
    for (const { body, name } of legalPages) {
      for (const href of linkTargets(body)) {
        const [target, anchor] = href.split("#");

        if (anchor === undefined) {
          continue;
        }

        const anchors = sectionAnchors(target === PRIVACY_URL ? privacy : body);

        assert.ok(anchors.includes(anchor), `${name} links to missing #${anchor}`);
      }
    }
  });

  test("are dated, give the contact email and end with the same template credit", () => {
    const credits = legalPages.map(({ body, name }) => {
      assert.ok(body.includes("October 3, 2026"), name);
      assert.ok(body.includes(`mailto:${siteConfig.email}`), name);

      return body.slice(body.lastIndexOf("\n---\n\n"));
    });

    assert.match(
      credits[0] ?? "",
      /^\n---\n\nThis template was prepared and made publicly available by General Legal, PC[^\n]+\n$/u,
    );
    assert.equal(credits[0], credits[1]);
  });

  test("leave no template placeholder or drafting note behind", () => {
    for (const { body } of legalPages) {
      const text = body.replaceAll(/\[(?<label>[^\]]*)\]\([^)]*\)/gu, "$<label>");

      for (const line of text.split("\n")) {
        assert.doesNotMatch(line, /[[\]]|<mark>|INSERT|\{\{|\bCompany\b|DecisionLayer/u, line);
      }
    }
  });
});
