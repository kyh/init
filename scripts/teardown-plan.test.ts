import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { deleteScope, listed, readSetup, stacksIn, withoutGithub } from "./teardown-plan.ts";

const PACKAGE = `{ "name": "acme", "private": true }`;

const project = {
  name: "Claude project",
  remove: "Choose Delete in its sidebar menu",
  url: "https://claude.ai/code/project/chan_1",
};

const stackList = JSON.stringify({
  message: "",
  stacks: [
    { branch_context: "refs/heads/main", id: "a1", project_root: "/code/acme/packages/db" },
    { branch_context: "refs/heads/feat/x", id: "b2", project_root: "/code/acme/packages/db" },
    { branch_context: "refs/heads/main", id: "c3", project_root: "/code/acme-two/packages/db" },
    { branch_context: "refs/heads/main", id: "d4", project_root: "/code/other/packages/db" },
  ],
});

const answer = (scopes: string) => `HTTP/2.0 200 OK\r\n${scopes}\r\nVary: Accept\r\n\r\n{}`;

describe(readSetup.name, () => {
  it("records nothing outside the folder when there is no setup.json", () => {
    assert.deepEqual(readSetup(PACKAGE, undefined), { byHand: [], name: "acme" });
  });

  it("refuses a repository that isn't owner/name, and a field it doesn't know", () => {
    for (const setup of [`{ "github": "--yes" }`, `{ "github": "a/b/c" }`, `{ "repo": "a/b" }`]) {
      assert.throws(() => readSetup(PACKAGE, setup), setup);
    }
  });
});

describe(stacksIn.name, () => {
  it("finds this folder's databases, one per branch, and no other project's", () => {
    assert.deepEqual(stacksIn(stackList, "/code/acme/packages/db"), [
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

describe(withoutGithub.name, () => {
  it("forgets the repository and keeps what only the user can remove", () => {
    const after = withoutGithub(JSON.stringify({ byHand: [project], github: "kai/acme" }));

    assert.deepEqual(readSetup(PACKAGE, after), { byHand: [project], name: "acme" });
  });
});

describe(listed.name, () => {
  it("names each thing it deletes and each one the user must", () => {
    const setup = readSetup(PACKAGE, JSON.stringify({ byHand: [project], github: "kai/acme" }));
    const list = listed(setup, stacksIn(stackList, "/code/acme/packages/db"), "/code/acme");
    const [deleted = "", left = ""] = list.split("Only you can remove:");

    for (const text of ["https://github.com/kai/acme", "main", "feat/x"]) {
      assert.ok(deleted.includes(text), text);
    }

    for (const text of [project.name, project.url, project.remove, "/code/acme"]) {
      assert.ok(left.includes(text), text);
    }
  });
});
