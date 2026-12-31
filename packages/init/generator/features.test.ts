import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { FEATURE_NAMES } from "./features.ts";
import { ROOT } from "./shell.ts";

describe("the README's table of features", () => {
  it("has a row for each one, and no other", () => {
    const readme = readFileSync(path.join(ROOT, "README.md"), "utf-8");
    const rows = [...readme.matchAll(/^\| `(?<name>[\w-]+)`/gmu)].map(({ groups }) => groups?.name);

    assert.deepEqual(new Set(rows), new Set<string | undefined>(FEATURE_NAMES));
  });
});
