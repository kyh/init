import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

const read = async (file: string) =>
  await readFile(path.resolve(import.meta.dirname, file), "utf-8");

const tokensAfter = (css: string, selector: RegExp) => {
  const [, rest = ""] = css.split(selector);
  const [block = ""] = rest.split("}");

  return new Map(
    [...block.matchAll(/--(?<name>[\w-]+):\s*(?<value>[^;]+);/gu)].map(({ groups }) => [
      groups?.name ?? "",
      groups?.value ?? "",
    ]),
  );
};

const web = await read("../../../packages/ui/src/styles/globals.css");
const mobile = await read("styles.css");

const UNUSED_ON_MOBILE = /^(?:chart|sidebar)/u;

test("the tokens match the web's dark theme", () => {
  const expected = new Map([
    ...tokensAfter(web, /^:root \{/mu),
    ...tokensAfter(web, /^\.dark \{/mu),
  ]);

  const actual = tokensAfter(mobile, /^:root \{/mu);

  for (const name of expected.keys()) {
    if (UNUSED_ON_MOBILE.test(name)) {
      expected.delete(name);
    }
  }

  assert.ok(actual.size > 0);
  assert.deepEqual(Object.fromEntries(actual), Object.fromEntries(expected));
});
