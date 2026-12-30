import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { TARGETS } from "./targets.ts";
import type { TargetName } from "./targets.ts";
import { pruneCatalog, trimRepo } from "./trim-repo.ts";

const ROOT = path.resolve(import.meta.dirname, "../../../..");

const texts = new Map<string, string>();

const read = (file: string) => {
  const text = texts.get(file) ?? readFileSync(path.join(ROOT, file), "utf-8");

  texts.set(file, text);

  return text;
};

const readWithoutCliOrMarketing = (file: string) => {
  assert.ok(!file.startsWith("apps/cli/") && !file.includes("(marketing)"), `${file} is gone`);

  return read(file);
};

const NAMES: readonly TargetName[] = [
  "billing",
  "bootstrap",
  "cli",
  "desktop",
  "docs",
  "docs-site",
  "extension",
  "init",
  "legal",
  "marketing",
  "mcp",
  "mobile",
];

const skip = read("package.json").includes(`"name": "init"`) ? false : "a project made from init";

const SETS = Array.from({ length: 2 ** NAMES.length }, (_, set) =>
  NAMES.filter((_name, i) => Math.floor(set / 2 ** i) % 2 === 1),
);

describe(trimRepo.name, { skip }, () => {
  it("covers every target", () => {
    assert.deepEqual(NAMES, Object.keys(TARGETS).toSorted());
  });

  it("deletes only paths that exist", () => {
    for (const target of trimRepo(NAMES, read).paths) {
      assert.ok(existsSync(path.join(ROOT, target)), `${target} is gone: update targets.ts`);
    }
  });

  it("applies every edit to the repo as it is, for any set of targets in either order", () => {
    for (const set of SETS) {
      assert.deepEqual(
        trimRepo(set, read).files,
        new Map(trimRepo(set.toReversed(), read).files),
        set.join(" "),
      );
    }
  });

  it("skips files that went with a target removed earlier", () => {
    assert.ok(trimRepo(["docs"], readWithoutCliOrMarketing, ["cli", "marketing"]).files.size > 0);
  });

  it("removes shared code with the last target that uses it, in one run or two", () => {
    const first = trimRepo(["desktop"], read).files;
    const readAfter = (file: string) => first.get(file) ?? read(file);
    const second = trimRepo(["extension"], readAfter, ["desktop"]).files;
    const surfaces = "scripts/e2e/surfaces.ts";

    assert.match(readAfter(surfaces), /buildOnce/u);
    assert.equal(
      second.get(surfaces),
      trimRepo(["desktop", "extension"], read).files.get(surfaces),
    );
  });
});

describe("legal and marketing", { skip }, () => {
  const [sitePages, legalLayout] = [
    "apps/web/src/components/site-page-view.tsx",
    "apps/web/src/app/(legal)/layout.tsx",
  ];

  it("keep what they share until both are gone, in one run or two", () => {
    assert.ok(!trimRepo(["legal"], read).paths.includes(sitePages));
    assert.ok(!trimRepo(["marketing"], read).paths.includes(sitePages));
    assert.ok(trimRepo(["legal", "marketing"], read).paths.includes(sitePages));
    assert.ok(trimRepo(["marketing"], read, ["legal"]).paths.includes(sitePages));
  });

  it("leave the legal pages a layout of their own without the marketing site", () => {
    const layout = trimRepo(["marketing"], read).files.get(legalLayout) ?? "";

    assert.match(layout, /props\.children/u);
    assert.doesNotMatch(layout, /marketing/iu);
  });
});

describe(pruneCatalog.name, () => {
  it("drops the entries no manifest uses, and only from the default catalog", () => {
    const workspace = `packages:\n  - apps/*\n\ncatalog:\n  "@a/b": ^1.0.0\n  c: ^2.0.0\n\nallowBuilds:\n  d: true\n`;

    assert.equal(
      pruneCatalog(workspace, [`{ "@a/b": "catalog:" }`]),
      workspace.replace("  c: ^2.0.0\n", ""),
    );
  });
});
