import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { deleteScope, listed, stacksIn } from "./teardown-plan.ts";

const TRIAL = { folder: "/code/acme", github: "kai/acme", name: "acme" };

const stackList = JSON.stringify({
  message: "",
  stacks: [
    { branch_context: "refs/heads/main", id: "a1", project_root: "/code/acme/packages/db" },
    { branch_context: "refs/heads/feat/x", id: "b2", project_root: "/code/acme/packages/db" },
    { branch_context: "refs/heads/main", id: "c3", project_root: "/code/acme-two/packages/db" },
    { branch_context: "refs/heads/main", id: "d4", project_root: "/code/other/packages/db" },
  ],
});

const stacks = stacksIn(stackList, "/code/acme/packages/db");

const answer = (scopes: string) => `HTTP/2.0 200 OK\r\n${scopes}\r\nVary: Accept\r\n\r\n{}`;

describe(stacksIn.name, () => {
  it("finds this folder's databases, one per branch, and no other project's", () => {
    assert.deepEqual(stacks, [
      { branch: "main", id: "a1" },
      { branch: "feat/x", id: "b2" },
    ]);
  });
});

describe(deleteScope.name, () => {
  it("knows only what the scopes GitHub names say", () => {
    assert.equal(deleteScope(answer("X-Oauth-Scopes: gist, repo, workflow")), "missing");
    assert.equal(deleteScope(answer("X-Oauth-Scopes: delete_repo, repo")), "granted");
    assert.equal(deleteScope(answer("X-Oauth-Scopes: ")), "unknown");
    assert.equal(deleteScope(answer("Server: github.com")), "unknown");
  });
});

describe(listed.name, () => {
  it("names each thing it deletes", () => {
    const [deleted = ""] = listed(TRIAL, stacks, false).split("Only you can remove");

    for (const text of ["https://github.com/kai/acme", "main", "feat/x", "/code/acme"]) {
      assert.ok(deleted.includes(text), text);
    }
  });

  it("names no repository the script didn't make, and warns about work that is nowhere else", () => {
    const list = listed({ ...TRIAL, github: undefined }, stacks, true);

    assert.doesNotMatch(list, /github\.com/u);
    assert.match(list, /on no remote/u);
  });
});
