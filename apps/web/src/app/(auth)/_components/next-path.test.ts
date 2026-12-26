import assert from "node:assert/strict";
import { test } from "node:test";

import { safeNextPath } from "./next-path.ts";

test("preserves internal destinations, query parameters and fragments", () => {
  assert.equal(
    safeNextPath("/dashboard/billing?tab=invoices#latest"),
    "/dashboard/billing?tab=invoices#latest",
  );
  assert.equal(safeNextPath("/auth/device?user_code=ABCD"), "/auth/device?user_code=ABCD");
});

test("rejects external redirects after browser URL normalization", () => {
  for (const path of [
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/\n/evil.example",
    "/\t/evil.example",
    ["/dashboard/billing", "/dashboard/account"],
  ]) {
    assert.equal(safeNextPath(path), "/dashboard", `Unsafe destination: ${JSON.stringify(path)}`);
  }
});
