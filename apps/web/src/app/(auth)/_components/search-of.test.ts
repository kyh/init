import assert from "node:assert/strict";
import { test } from "node:test";

import { searchOf } from "./search-of.ts";

test("keeps every value, repeated ones in order, and leaves out what is unset", () => {
  assert.equal(
    searchOf({ client_id: "a b", nextPath: undefined, resource: ["https://x.test/mcp", "y"] }),
    "client_id=a+b&resource=https%3A%2F%2Fx.test%2Fmcp&resource=y",
  );
  assert.equal(searchOf({}), "");
});
