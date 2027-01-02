import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { impliedName } from "./project.ts";

describe(impliedName.name, () => {
  it("takes the folder's name, or the repository's, where it works as one", () => {
    assert.equal(impliedName({ folder: "/code/crumb", github: "kai/loaf" }), "crumb");
    assert.equal(impliedName({ folder: "/code/My App", github: "kai/loaf" }), "loaf");
    assert.equal(impliedName({ github: "none" }), undefined);
    assert.equal(impliedName({}), undefined);
  });
});
