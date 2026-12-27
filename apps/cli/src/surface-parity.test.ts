import assert from "node:assert/strict";
import { test } from "node:test";
import type { SurfaceExceptions } from "@repo/contract/surface-parity";
import { parityProblems } from "@repo/contract/surface-parity";

import { COMMAND_TOOLS } from "./command-tools.ts";

const EXCEPTIONS: SurfaceExceptions = { extras: {}, gaps: {} };

test("the command does what the contract does, or says why not", () => {
  const offered = COMMAND_TOOLS.map(({ path }) => path.join("."));

  assert.deepEqual(parityProblems(EXCEPTIONS, offered), []);
});
