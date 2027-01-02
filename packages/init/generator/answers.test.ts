import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { answersFrom, namesIn, recordIn, recordLines } from "./answers.ts";
import { FEATURE_NAMES } from "./features.ts";

const GIVEN = {
  about: "Tracks sourdough starters for home bakers",
  github: "none",
  name: "acme",
  with: "none",
};

const featuresOf = (list: string) => answersFrom({ ...GIVEN, with: list }).answers?.features;

const problemsWith = (given: Parameters<typeof answersFrom>[0]) =>
  answersFrom({ ...GIVEN, ...given }).problems;

describe(answersFrom.name, () => {
  it("takes names that work as a folder, a package and a repository", () => {
    for (const name of ["acme", "my-app", "app2"]) {
      assert.deepEqual(problemsWith({ name }), [], name);
    }

    for (const name of ["init", "My App", "-x", "a--b", "../up", "a/b", ""]) {
      assert.equal(problemsWith({ name }).length, 1, name);
    }
  });

  it("takes features in any order, all of them, or none", () => {
    assert.deepEqual(featuresOf("mcp, billing"), ["billing", "mcp"]);
    assert.deepEqual(featuresOf("all"), FEATURE_NAMES);
    assert.deepEqual(
      featuresOf("all,-mobile"),
      FEATURE_NAMES.filter((name) => name !== "mobile"),
    );
    assert.deepEqual(featuresOf("none"), []);
    assert.deepEqual(answersFrom({ ...GIVEN, with: undefined }).answers?.features, []);
  });

  it("names a feature that doesn't exist", () => {
    assert.match(problemsWith({ with: "payments" }).join("\n"), /there is no payments/u);
    assert.match(problemsWith({ with: "all,-mobil" }).join("\n"), /there is no -mobil/u);
  });

  it("takes a repository, or none", () => {
    assert.equal(answersFrom({ ...GIVEN, github: "none" }).answers?.github, undefined);
    assert.equal(answersFrom({ ...GIVEN, github: "kai/acme" }).answers?.github, "kai/acme");
  });

  it("refuses a repository that isn't owner/name", () => {
    for (const github of ["acme", "--public/acme"]) {
      assert.equal(problemsWith({ github }).length, 1, github);
    }
  });

  it("makes do without a description, and ends one with a period", () => {
    for (const about of [undefined, "", " "]) {
      assert.deepEqual(problemsWith({ about }), []);
      assert.equal(answersFrom({ ...GIVEN, about }).answers?.about, undefined);
    }

    assert.equal(answersFrom({ ...GIVEN, about: "Bakes bread" }).answers?.about, "Bakes bread.");
  });

  it("lists everything that is wrong at once", () => {
    const { problems } = answersFrom({ github: "acme", name: "init" });

    assert.equal(problems.length, 2);

    for (const flag of ["<name>", "--github"]) {
      assert.ok(
        problems.some((problem) => problem.startsWith(`${flag}: `)),
        flag,
      );
    }
  });
});

describe(recordIn.name, () => {
  it("reads back what recordLines wrote, between a commit message's other lines", () => {
    const answers = {
      about: `Bakers' "daily" log: #1`,
      features: ["billing"],
      github: "kai/acme",
      name: "acme",
    };

    const record = { answers, commit: "a".repeat(40) };
    const message = `Start acme\n\n${recordLines(record)}\nCo-Authored-By: someone`;

    assert.deepEqual(recordIn(message), record);
  });

  it("reads back a project that nobody described", () => {
    const record = { answers: { features: [], name: "acme" }, commit: "a".repeat(40) };

    assert.deepEqual(recordIn(recordLines(record)), record);
  });

  it("keeps a no to the cloud, and says nothing about a yes", () => {
    const { answers } = answersFrom({ ...GIVEN, cloud: "none", github: "kai/acme" });

    assert.ok(answers);

    const cloudIn = (cloud: "none" | "yes") =>
      recordIn(recordLines({ answers: { ...answers, cloud }, commit: "a".repeat(40) }))?.answers
        .cloud;

    assert.equal(cloudIn("none"), "none");
    assert.equal(cloudIn("yes"), undefined);
  });

  it("finds nothing in any other commit", () => {
    assert.equal(recordIn("Fix the build"), undefined);
  });
});

describe(namesIn.name, () => {
  it("reads a list, and names what isn't a feature", () => {
    assert.deepEqual(namesIn("mcp, billing"), ["mcp", "billing"]);
    assert.throws(() => namesIn("payments"), /there is no payments/u);
    assert.match(problemsWith({ with: "all,-mobil" }).join("\n"), /there is no -mobil/u);
  });
});
