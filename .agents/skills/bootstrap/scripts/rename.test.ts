import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { renamed, titleOf } from "./rename.ts";

const IDENTITY = {
  about: `Bakers' "daily" log`,
  features: ["desktop" as const],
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

  it("names only the platforms that were kept", () => {
    const line =
      "shipping to web (Next.js), mobile (Expo), extension (WXT), and desktop (Electron).";

    assert.equal(renamed(line, IDENTITY), "shipping to web (Next.js), desktop (Electron).");
  });

  it("marks the repository as missing when there is none", () => {
    assert.equal(renamed("kyh/init", { ...IDENTITY, github: undefined }), "OWNER/my-app");
  });

  it("leaves words that only look like the name", () => {
    const code = "fetch(input, init?: RequestInit); git init; initial";

    assert.equal(renamed(code, IDENTITY), code);
  });
});
