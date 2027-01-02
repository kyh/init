import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { FEATURE_NAMES } from "./features.ts";
import type { FeatureName } from "./features.ts";
import { promptFor } from "./prompt.ts";
import { render } from "./render.ts";

const ABOUT = "Bakes bread";

const promptWith = (features: readonly FeatureName[], github?: string) =>
  promptFor({ about: ABOUT, features, folder: "/tmp/loaf", github, name: "loaf" });

const FILE = /`(?<file>[\w./()-]+\/[\w./()-]+|[\w-]+(?:\.test)?\.(?:mdx|ts))`/gu;

const PROJECTS = [[], FEATURE_NAMES, ...FEATURE_NAMES.map((name) => [name])].map((features) => ({
  features,
  files: [...render({ about: ABOUT, features, github: undefined, name: "loaf" }).keys()],
}));

describe(promptFor.name, () => {
  it("names only files that the project has", () => {
    for (const { features, files } of PROJECTS) {
      for (const { groups } of promptWith(features).matchAll(FILE)) {
        const named = groups?.file ?? "";

        assert.ok(
          /^(?:@|OWNER\/|\.evidence\/)/u.test(named) ||
            files.some((file) => `/${file}`.includes(`/${named}`)),
          `${named}, with ${features.join(", ") || "nothing"}`,
        );
      }
    }
  });

  it("leaves out the push and the cloud when there is no repository", () => {
    assert.doesNotMatch(promptWith([]), /## 4\. Set up the cloud/u);
    assert.match(promptWith([], "kai/loaf"), /set up the cloud/iu);
    assert.doesNotMatch(promptWith([], "kai/loaf"), /OWNER\/loaf/u);
  });

  it("pushes, and leaves out the cloud, when they said no to that alone", () => {
    const prompt = promptFor({
      about: ABOUT,
      cloud: "none",
      features: [],
      folder: "/tmp/loaf",
      github: "kai/loaf",
      name: "loaf",
    });

    assert.match(prompt, /Commit and push/u);
    assert.doesNotMatch(prompt, /cloud environment/u);
  });

  it("asks for what the user skipped, and for nothing else", () => {
    const made = { about: ABOUT, features: [], folder: "/tmp/loaf", name: "loaf" };

    assert.doesNotMatch(promptFor(made), /## Ask first/u);
    assert.match(promptFor({ ...made, name: "new-project" }), /rename <name> --project/u);
    assert.match(
      promptFor({ ...made, about: undefined }),
      /rename --about "<sentence>" --project/u,
    );
    assert.doesNotMatch(promptFor({ ...made, about: undefined }), /undefined/u);
  });

  it("starts with the commands that are left when one failed", () => {
    const made = { about: ABOUT, features: [], folder: "/tmp/loaf", name: "loaf" };

    assert.match(promptFor({ ...made, left: ["pnpm verify"] }), /what failed[^#]* pnpm verify/u);
    assert.doesNotMatch(promptFor(made), /what failed/u);
  });
});
