import assert from "node:assert/strict";
import { test } from "node:test";

import { ditherFrame, ditherGradient } from "./dither-field.ts";
import type { SceneAlign } from "./space-scene.ts";

const WIDTH = 400;
const HEIGHT = 150;

const litColumns = (seconds: number, align: SceneAlign = "right") =>
  [...ditherFrame({ align, height: HEIGHT, seconds, width: WIDTH })].flatMap((isLit, cell) =>
    isLit === 1 ? [cell % WIDTH] : [],
  );

const litIn = (cells: Uint8Array) => cells.filter((isLit) => isLit === 1).length / cells.length;

test("leaves the left third dark at any time", () => {
  for (let seconds = 0; seconds < 60; seconds += 7) {
    assert.ok(litColumns(seconds).every((column) => column > WIDTH / 3));
  }
});

test("centered, draws as much on the left as on the right", () => {
  const columns = litColumns(0, "center");
  const onLeft = columns.filter((column) => column < WIDTH / 2).length / columns.length;

  assert.ok(onLeft > 0.35 && onLeft < 0.65, `${onLeft} of it is on the left`);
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

test("the gradient is dark at the top and lit at the bottom", () => {
  const cells = ditherGradient({ height: HEIGHT, width: WIDTH });
  assert.equal(litIn(cells.subarray(0, WIDTH * 20)), 0);
  assert.ok(litIn(cells.subarray(-WIDTH * 20)) > 0.5);
});
