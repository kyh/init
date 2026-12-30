import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { applyMarks } from "./marks.ts";

const withOnly =
  (...on: readonly string[]) =>
  (word: string) =>
    on.includes(word);

const BLOCK = `const a = 1;

// if: billing
const plan = "pro";
// else: const plan = "free";
// end: billing

export { a, plan };`;

describe(applyMarks.name, () => {
  it("keeps a block without its marks, or takes what stands in for it", () => {
    assert.equal(
      applyMarks("a.ts", BLOCK, withOnly("billing")),
      `const a = 1;\n\nconst plan = "pro";\n\nexport { a, plan };`,
    );
    assert.equal(
      applyMarks("a.ts", BLOCK, withOnly()),
      `const a = 1;\n\nconst plan = "free";\n\nexport { a, plan };`,
    );
  });

  it("closes the gap a block leaves", () => {
    assert.equal(applyMarks("a.ts", "a\n\n// if: x\nb\n// end: x\n\nc", withOnly()), "a\n\nc");
  });

  it("drops one marked line", () => {
    const text = "a,\nb, // if: x\nc,";

    assert.equal(applyMarks("a.ts", text, withOnly()), "a,\nc,");
    assert.equal(applyMarks("a.ts", text, withOnly("x")), "a,\nb,\nc,");
  });

  it("reads or, and and, and blocks within blocks", () => {
    const text = "# if: x or y\na\n# if: x and y\nb\n# end: x and y\n# end: x or y";

    assert.equal(applyMarks("a.yml", text, withOnly("x")), "a");
    assert.equal(applyMarks("a.yml", text, withOnly("x", "y")), "a\nb");
    assert.equal(applyMarks("a.yml", text, withOnly()), "");
  });

  it("knows each kind of file's comments, within a line of Markdown too", () => {
    const line = "Web<!-- if: x --> and mobile<!-- end: x -->.";

    assert.equal(applyMarks("a.md", line, withOnly()), "Web.");
    assert.equal(applyMarks("a.md", line, withOnly("x")), "Web and mobile.");
    assert.equal(applyMarks("a.mdx", "{/* if: x */}\na\n{/* end: x */}", withOnly()), "");
    assert.equal(applyMarks("a.css", "/* if: x */\na\n/* end: x */", withOnly("x")), "a");
  });

  it("takes the braces that a mark between JSX tags needs", () => {
    const text = "<a>\n  {\n    // if: x\n  }\n  <b />\n  {\n    // end: x\n  }\n</a>";

    assert.equal(applyMarks("a.tsx", text, withOnly("x")), "<a>\n  <b />\n</a>");
    assert.equal(applyMarks("a.tsx", text, withOnly()), "<a>\n</a>");
  });

  it("refuses marks that don't pair up", () => {
    for (const text of [
      "// if: x\na",
      "// if: x\na\n// end: y",
      "// if: x\n// end: x\n// else: a",
    ]) {
      assert.throws(() => applyMarks("a.ts", text, withOnly()), /a\.ts/u, text);
    }
  });
});
