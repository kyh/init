import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";

import { renamed, titleOf } from "./rename.ts";
import { TARGETS } from "./targets.ts";
import type { TargetName } from "./targets.ts";
import { isTarget, trimRepo } from "./trim-repo.ts";

const ROOT = path.resolve(import.meta.dirname, "../../../..");

const IDENTITY = {
  about: `Bakers' "daily" log`,
  apps: ["desktop" as const],
  github: "kai/my-app",
  name: "my-app",
};

const read = (file: string) => readFileSync(path.join(ROOT, file), "utf-8");

const skip = read("package.json").includes(`"name": "init"`) ? false : "a project made from init";

const INIT =
  /kyh\/init|init\.kyh|\bInit\b|INIT_|\binit-(?:cli|command|e2e)|@init\.|"init"|com\.init\b|your\.bundle/u;

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT, encoding: "utf-8" })
  .split("\0")
  .filter((file) => file !== "" && !file.startsWith(".agents/skills/bootstrap/"))
  .filter((file) => lstatSync(path.join(ROOT, file), { throwIfNoEntry: false })?.isFile() === true);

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

  it("leaves init's name nowhere in the repo", { skip }, () => {
    const { files, paths } = trimRepo(["init"], read);

    const left = tracked
      .filter((file) => !paths.some((gone) => file === gone || file.startsWith(`${gone}/`)))
      .filter((file) => INIT.test(renamed(files.get(file) ?? read(file), IDENTITY)));

    assert.deepEqual(left, []);
  });
});

describe("the guides a project keeps", { skip }, () => {
  const guides = tracked.filter(
    (file) => /\/practices-|(?:^|\/)AGENTS\.md$|\/README\.md$/u.test(file) && file !== "README.md",
  );

  const choices = Object.keys(TARGETS)
    .filter(isTarget)
    .filter((name) => name !== "init" && name !== "bootstrap");

  for (const name of choices) {
    it(`say nothing about ${name} once it is removed: give it lines of its own, and cut them in targets.ts`, () => {
      const mention = new RegExp(TARGETS[name].mentions, "iu");
      const pages: TargetName[] = name === "docs-site" ? ["docs"] : [];
      const { files, paths } = trimRepo([name, ...pages, "init"], read);
      const kept = guides.filter((file) => !paths.some((gone) => file.startsWith(`${gone}/`)));

      const left = kept.flatMap((file) =>
        renamed(files.get(file) ?? read(file), { ...IDENTITY, apps: [] })
          .split("\n")
          .filter((line) => mention.test(line))
          .map((line) => `${file}: ${line}`),
      );

      assert.deepEqual(left, []);
    });
  }
});
