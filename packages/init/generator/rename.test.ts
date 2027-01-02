import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { isStandIn, NOT_DESCRIBED, renamed, standInFor, titleOf } from "./rename.ts";

const IDENTITY = {
  about: `Bakers' "daily" log`,
  features: [],
  github: "kai/my-app",
  name: "my-app",
};

describe(titleOf.name, () => {
  it("writes the name the way people read it", () => {
    assert.equal(titleOf("my-app"), "My App");
  });
});

describe(renamed.name, () => {
  it("keeps the sentence valid where code quotes it", () => {
    const line = `description: "An AI native starter kit to build, launch, and scale your next project.",`;

    assert.equal(renamed(line, IDENTITY), `description: ${JSON.stringify(IDENTITY.about)},`);
  });

  it("gives each app its own bundle ID, without the dashes Android refuses", () => {
    assert.equal(renamed("appId: com.init.desktop", IDENTITY), "appId: com.myapp.desktop");
    assert.equal(renamed(`"your.bundle.identifier"`, IDENTITY), `"com.myapp.mobile"`);
  });

  it("leaves the command that made the project", () => {
    assert.equal(renamed("pnpm dlx @kyh/init add", IDENTITY), "pnpm dlx @kyh/init add");
  });

  it("marks the repository as missing when there is none", () => {
    assert.equal(renamed("kyh/init", { ...IDENTITY, github: undefined }), "OWNER/my-app");
  });

  it("doesn't rename the new name when it looks like init's", () => {
    const identity = { ...IDENTITY, github: "kai/init-e2e-test", name: "init-e2e-test" };

    assert.equal(renamed("github.com/kyh/init", identity), "github.com/kai/init-e2e-test");
    assert.equal(renamed("https://init.kyh.io", identity), "https://init-e2e-test.example.com");
  });

  it("says that a project nobody described has no description", () => {
    const line = `"An AI native starter kit to build, launch, and scale your next project."`;

    assert.equal(renamed(line, { ...IDENTITY, about: undefined }), JSON.stringify(NOT_DESCRIBED));
  });

  it("leaves words that only look like the name", () => {
    const code = "fetch(input, init?: RequestInit); git init; initial";

    assert.equal(renamed(code, IDENTITY), code);
  });
});

describe(standInFor.name, () => {
  it("numbers the name until nothing has it", () => {
    const taken = new Set(["new-project", "new-project-2"]);

    assert.equal(
      standInFor(() => false),
      "new-project",
    );
    assert.equal(
      standInFor((name) => taken.has(name)),
      "new-project-3",
    );
  });
});

describe(isStandIn.name, () => {
  it("knows a stand-in, with or without its number, from a name", () => {
    assert.deepEqual(["new-project", "new-project-12", "new-projects", "my-app"].map(isStandIn), [
      true,
      true,
      false,
      false,
    ]);
  });
});
