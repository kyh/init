import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { parseArgs } from "citty";
import type { ArgsDef } from "citty";

import { strays } from "./command-line.ts";

const TAKES = {
  name: { required: false, type: "positional" },
  about: { type: "string" },
  "dry-run": { type: "boolean" },
  json: { type: "boolean" },
} satisfies ArgsDef;

const straysIn = (...typed: string[]) =>
  strays(parseArgs(typed, TAKES), TAKES).map((problem) => problem.split(":")[0]);

describe(strays.name, () => {
  it("lets through what the command takes", () => {
    assert.deepEqual(straysIn("acme", "--about", "Bakes bread - daily", "--json", "--dry-run"), []);
    assert.deepEqual(straysIn("--about=x"), []);
    assert.deepEqual(straysIn(), []);
  });

  it("names each flag that isn't one, has no value, or swallowed the next, and each extra word", () => {
    assert.deepEqual(straysIn("acme", "--abuot=x"), ["--abuot"]);
    assert.deepEqual(straysIn("acme", "--about"), ["--about"]);
    assert.deepEqual(straysIn("acme", "--about", "--json"), ["--about"]);
    assert.deepEqual(straysIn("acme", "bakes", "bread"), ["bakes", "bread"]);
  });
});
