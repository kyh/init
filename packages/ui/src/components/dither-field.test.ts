import assert from "node:assert/strict";
import { test } from "node:test";

import { ditherFrame } from "./dither-field.ts";

const WIDTH = 400;
const HEIGHT = 150;

const litColumns = (seconds: number) =>
  [...ditherFrame({ height: HEIGHT, seconds, width: WIDTH })].flatMap((isLit, cell) =>
    isLit === 1 ? [cell % WIDTH] : [],
  );

test("leaves the left third dark at any time", () => {
  for (let seconds = 0; seconds < 60; seconds += 7) {
    assert.ok(litColumns(seconds).every((column) => column > WIDTH / 3));
  }
});

test("lights some of the right half, never all of it", () => {
  for (let seconds = 0; seconds < 60; seconds += 7) {
    const share = litColumns(seconds).length / ((WIDTH * HEIGHT) / 2);

    assert.ok(share > 0.05 && share < 0.6, `${share} of it is lit at ${seconds}s`);
  }
});

test("draws the same frame for the same time, and another one later", () => {
  assert.deepEqual(litColumns(3), litColumns(3));
  assert.notDeepEqual(litColumns(3), litColumns(4));
});
