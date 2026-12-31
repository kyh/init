import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as fc from "fast-check";

import { hasPermission, ROLES } from "./permissions.ts";

const PERMISSIONS = [
  { billing: ["manage"] }, // if: billing
  { member: ["create"] },
  { member: ["delete"] },
  { organization: ["delete"] },
  { organization: ["update"] },
  { invitation: ["create"] },
] as const;

const notARole = fc.string().filter((role) => !ROLES.some((known) => known === role));

describe("hasPermission", () => {
  it("fails closed for any role the app does not define", async () => {
    await fc.assert(
      fc.property(
        fc.option(notARole, { nil: undefined }),
        fc.constantFrom(...PERMISSIONS),
        (role, permission) => {
          assert.equal(hasPermission(role, permission), false);
        },
      ),
    );
  });

  it("never lets a member do what an admin cannot", async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...PERMISSIONS), (permission) => {
        assert.ok(!hasPermission("member", permission) || hasPermission("admin", permission));
        assert.ok(!hasPermission("admin", permission) || hasPermission("owner", permission));
      }),
    );
  });

  // if: billing
  it("keeps billing from members", () => {
    assert.equal(hasPermission("member", { billing: ["manage"] }), false);
    assert.equal(hasPermission("admin", { billing: ["manage"] }), true);
  });
  // end: billing
});
