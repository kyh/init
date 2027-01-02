import { spaceScene } from "./space-scene.ts";
import type { Scene } from "./space-scene.ts";

const BAYER_SIZE = 8;

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((rank) => (rank + 0.5) / (BAYER_SIZE * BAYER_SIZE));

const thresholdAt = (x: number, y: number) =>
  BAYER[(y % BAYER_SIZE) * BAYER_SIZE + (x % BAYER_SIZE)] ?? 1;

const DARK_UNTIL = 0.46;

const FADE = 0.1;

/**
 * One frame of the space scene in 1-bit dither: for each cell of the grid, row by row, 1 when it
 * is lit. Ordered dithering (an 8 × 8 Bayer matrix) turns the light into dots. Aligned right, the
 * scene leaves the left of the grid dark, for text.
 */
export const ditherFrame = (scene: Scene) => {
  const { align, height, width } = scene;
  const light = spaceScene(scene);
  const lit = new Uint8Array(width * height);
  const start = align === "right" ? Math.floor(width * DARK_UNTIL) : 0;

  for (let x = start; x < width; x += 1) {
    const shown = align === "right" ? Math.min(1, (x / width - DARK_UNTIL) / FADE) : 1;

    for (let y = 0; y < height; y += 1) {
      const cell = y * width + x;

      lit[cell] = (light[cell] ?? 0) * shown > thresholdAt(x, y) ? 1 : 0;
    }
  }

  return lit;
};

/** A gradient in the same dots, from dark at the top to mostly lit at the bottom. */
export const ditherGradient = ({ height, width }: Pick<Scene, "height" | "width">) =>
  Uint8Array.from({ length: width * height }, (_, cell) => {
    const y = Math.floor(cell / width);
    const risen = Math.max(0, (y + 1) / height - 0.35) / 0.65;

    return risen ** 2 * 0.8 > thresholdAt(cell % width, y) ? 1 : 0;
  });
