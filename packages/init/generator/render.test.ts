import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { FEATURE_NAMES, FEATURES, SHARED } from "./features.ts";
import type { FeatureName } from "./features.ts";
import { render } from "./render.ts";
import { ask, ROOT } from "./shell.ts";

const INIT =
  /(?<!@)kyh\/init|init\.kyh|\bInit\b|INIT_|\binit-(?:cli|command|e2e)|@init\.|"init"|com\.init\b|your\.bundle/u;

const INITS_OWN =
  /teardown|og[-:]?video|og\.jpg|"kyh"|kyh repo|conformance|claude-code-action|ISSUE_TEMPLATE/iu;

const IMPORT = /^import\b[^;]*;$/gmu;

const NOT_READ = /(?:^|\/)(?:pnpm-lock\.yaml|LICENSE)$/u;

const REWRITTEN = /^apps\/web\/(?:content\/(?:docs|pages)\/|src\/app\/\(marketing\)\/page\.tsx)/u;

const SCHEMA_ORG = /\/structured-data(?:\.test)?\.ts$/u;

const REPO_FILE = /(?:\.agents|apps|packages|scripts)\/[\w./()[\]-]+\.\w+/gu;

const linesOf = (features: readonly FeatureName[]) => {
  const files = render({
    about: "Bakes bread",
    features,
    github: "kai/loaf",
    name: "loaf",
  });

  return [...files].flatMap(([file, entry]) => {
    const text =
      "link" in entry || entry.bytes.includes(0) || NOT_READ.test(file)
        ? ""
        : entry.bytes.toString("utf-8").replaceAll(IMPORT, "");

    return ["", ...text.split("\n")].map((line) => ({ at: `${file}: ${line}`, file, line }));
  });
};

const matching = (lines: ReturnType<typeof linesOf>, pattern: RegExp) =>
  lines.flatMap(({ at }) => (pattern.test(at) ? [at] : []));

const mentions = (lines: ReturnType<typeof linesOf>, name: FeatureName) =>
  matching(
    lines.filter(({ file }) => !REWRITTEN.test(file) && !SCHEMA_ORG.test(file)),
    new RegExp(FEATURES[name].words, "iu"),
  );

const TRACKED = new Set(ask("git", ["ls-files"]).split("\n"));

const absent = (lines: ReturnType<typeof linesOf>) => {
  const files = new Set(lines.map(({ file }) => file));

  return lines.flatMap(({ at, file, line }) =>
    REWRITTEN.test(file)
      ? []
      : (line.match(REPO_FILE) ?? [])
          .filter((named) => !files.has(named) && TRACKED.has(named))
          .map(() => at),
  );
};

const EVERYTHING = linesOf(FEATURE_NAMES);

const NOTHING = linesOf([]);

const PROJECTS = FEATURE_NAMES.map((name) => ({
  alone: linesOf([name]),
  name,
  others: FEATURE_NAMES.filter((other) => other !== name),
  without: linesOf(FEATURE_NAMES.filter((other) => other !== name)),
}));

describe("features.ts", () => {
  it("names only files that exist", () => {
    const paths = [
      ...FEATURE_NAMES.flatMap((name) => FEATURES[name].owns),
      ...SHARED.flatMap((shared) => shared.paths),
    ];

    assert.deepEqual(
      paths.filter((owned) => !existsSync(path.join(ROOT, owned))),
      [],
    );
  });
});

describe(render.name, () => {
  it("leaves no mark, init's name nowhere, nothing only init uses, and no pointer to a file that isn't there", () => {
    for (const lines of [EVERYTHING, NOTHING]) {
      assert.deepEqual(matching(lines, /(?:\/\/|#|<!--|\*) (?:if|else|end): [a-z]/u), []);
      assert.deepEqual(matching(lines, INIT), []);
      assert.deepEqual(matching(lines, INITS_OWN), []);
      assert.deepEqual(absent(lines), []);
    }
  });

  it("locks the actions of the workflows a project has, and no others", () => {
    const inLock = NOTHING.filter(({ file }) => file === ".github/workflows/actions.lock");
    const named = inLock.map(({ line }) => /'(?<name>[^']+)':$/u.exec(line)?.groups?.name);

    assert.deepEqual(
      named.filter((name) => name !== undefined),
      [
        ".github/workflows/ci.yml",
        "actions/cache@v6.1.0",
        "actions/checkout@v7.0.1",
        "github/gh-actions-lock@verify/v0.5.1",
        "pnpm/setup@v3.2.0",
      ],
    );
  });

  for (const { alone, name, others, without } of PROJECTS) {
    it(`says nothing about ${name} without it: mark what is listed here, or reword it`, () => {
      assert.deepEqual(mentions(without, name), []);
      assert.deepEqual(absent(without), []);
      assert.deepEqual(mentions(NOTHING, name), []);
    });

    it(`says nothing about the others with only ${name}`, () => {
      assert.deepEqual(
        others.flatMap((other) => mentions(alone, other)),
        [],
      );
      assert.deepEqual(absent(alone), []);
    });
  }
});
