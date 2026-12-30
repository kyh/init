import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { answersFrom, openQuestions, problemWith, unwanted } from "./answers.ts";

const GIVEN = {
  about: "Tracks sourdough starters for home bakers",
  apps: "none",
  billing: "no",
  docs: "no",
  github: "none",
  legal: "no",
  marketing: "no",
  mcp: "no",
  name: "acme",
  tenancy: "multi",
};

describe(problemWith.name, () => {
  it("takes names that work as a folder, a package and a repository", () => {
    for (const name of ["acme", "my-app", "app2"]) {
      assert.equal(problemWith("name", name), undefined, name);
    }

    for (const name of ["init", "My App", "-x", "a--b", "../up", "a/b", ""]) {
      assert.notEqual(problemWith("name", name), undefined, name);
    }
  });

  it("refuses an app that doesn't exist, and a repository that isn't owner/name", () => {
    assert.notEqual(problemWith("apps", "mobile,web"), undefined);
    assert.notEqual(problemWith("github", "acme"), undefined);
    assert.notEqual(problemWith("github", "--public/acme"), undefined);
  });
});

describe(openQuestions.name, () => {
  it("leaves nothing open once every flag without a fallback is given", () => {
    assert.deepEqual(openQuestions(GIVEN), []);
  });

  it("names each answer that is missing", () => {
    const { billing: _billing, tenancy: _tenancy, ...rest } = GIVEN;

    assert.deepEqual(
      openQuestions(rest).map(({ flag }) => flag),
      ["tenancy", "billing"],
    );
  });
});

describe(unwanted.name, () => {
  it("removes everything that was turned down", () => {
    assert.deepEqual(unwanted(answersFrom(GIVEN)), [
      "mobile",
      "desktop",
      "extension",
      "cli",
      "billing",
      "marketing",
      "mcp",
      "legal",
      "docs",
      "docs-site",
    ]);
  });

  it("keeps the docs site without init's pages", () => {
    const { docs: _docs, ...rest } = GIVEN;
    const removed = unwanted(answersFrom({ ...rest, docs: "yes" }));

    assert.ok(removed.includes("docs"));
    assert.ok(!removed.includes("docs-site"));
  });

  it("removes nothing that was kept", () => {
    const all = {
      apps: "mobile, desktop,extension,cli",
      billing: "y",
      docs: "init",
      legal: "yes",
      marketing: "yes",
      mcp: "yes",
    };

    assert.deepEqual(unwanted(answersFrom({ ...GIVEN, ...all })), []);
  });
});
