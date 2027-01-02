const BAYER_SIZE = 8;

const BAYER = [
  0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28,
  52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7,
  39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21,
].map((rank) => (rank + 0.5) / (BAYER_SIZE * BAYER_SIZE));

const HEADING = { x: -0.857, y: 0.515 };

const METEORS = 9;

const DARK_UNTIL = 0.46;

const fraction = (value: number) => value - Math.floor(value);

const scatter = (seed: number) => fraction(Math.sin(seed * 127.1 + 11.7) * 43_758.5453);

const NOISE_SIZE = 64;

const NOISE = Float32Array.from({ length: NOISE_SIZE * NOISE_SIZE }, (_, index) => scatter(index));

const wrap = (place: number) => ((place % NOISE_SIZE) + NOISE_SIZE) % NOISE_SIZE;

const noiseAt = (column: number, row: number) => NOISE[wrap(row) * NOISE_SIZE + wrap(column)] ?? 0;

const ease = (value: number) => {
  const held = Math.min(1, Math.max(0, value));

  return held * held * (3 - 2 * held);
};

const cloud = (x: number, y: number) => {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const across = ease(x - column);
  const down = ease(y - row);

  const above = noiseAt(column, row) * (1 - across) + noiseAt(column + 1, row) * across;

  const below = noiseAt(column, row + 1) * (1 - across) + noiseAt(column + 1, row + 1) * across;

  return above * (1 - down) + below * down;
};

interface Frame {
  readonly width: number;
  readonly height: number;
  readonly seconds: number;
}

const meteorAt = (index: number, { height, seconds, width }: Frame) => {
  const isLarge = index % 3 === 0;
  const tail = (isLarge ? 150 : 60) + scatter(index + 20) * 50;
  const path = height / HEADING.y + tail * 1.4;
  const passes = (seconds * (10 + scatter(index + 1) * 16)) / path + scatter(index + 40);
  const travelled = fraction(passes) * path;
  const start = width * (0.55 + 0.75 * scatter(index * 7 + Math.floor(passes) * 3 + 60));

  return {
    spread: isLarge ? 0.11 : 0.04,
    tail,
    thickness: isLarge ? 2.2 : 0.9,
    x: start + HEADING.x * travelled,
    y: HEADING.y * travelled,
  };
};

const addMeteor = (light: Float32Array, index: number, frame: Frame) => {
  const { height, width } = frame;
  const { spread, tail, thickness, x: headX, y: headY } = meteorAt(index, frame);
  const top = Math.max(0, Math.floor(headY - HEADING.y * tail - tail * spread * 2));
  const bottom = Math.min(height, Math.ceil(headY + thickness * 3));

  for (let y = top; y < bottom; y += 1) {
    const middle = headX + ((y - headY) * HEADING.x) / HEADING.y;
    const reach = ((thickness + tail * spread) * 2.5) / HEADING.y;
    const left = Math.max(0, Math.floor(middle - reach));
    const right = Math.min(width, Math.ceil(middle + reach));

    for (let x = left; x < right; x += 1) {
      const behind = Math.max(0, (headX - x) * HEADING.x + (headY - y) * HEADING.y);
      const isAhead = (headX - x) * HEADING.x + (headY - y) * HEADING.y < -thickness;
      const aside = (x - headX) * HEADING.y - (y - headY) * HEADING.x;

      if (!isAhead && behind < tail) {
        const offset = aside / (thickness + behind * spread);

        light[y * width + x] =
          (light[y * width + x] ?? 0) + (1 - behind / tail) ** 1.6 * Math.exp(-(offset * offset));
      }
    }
  }
};

const glowAt = (x: number, y: number, { height, seconds, width }: Frame) => {
  const aside = (x / width - 0.98) / 0.6;
  const below = (y / height + 0.1) / 1.2;
  const nearness = 1 - Math.hypot(aside, below);

  if (nearness <= 0) {
    return 0;
  }

  const haze =
    cloud(x * 0.022 + seconds * 0.05, y * 0.03 - seconds * 0.03) * 0.65 +
    cloud(x * 0.06 - seconds * 0.04, y * 0.07) * 0.35;

  return Math.min(0.7, nearness * haze * haze * 2.6);
};

/**
 * One frame of a meteor shower in 1-bit dither: for each cell of the grid, row by row, 1 when it
 * is lit. Ordered dithering (an 8 × 8 Bayer matrix) turns the light into dots. The left of the
 * grid stays dark, for text.
 */
export const ditherFrame = (frame: Frame) => {
  const { height, width } = frame;
  const light = new Float32Array(width * height);
  const lit = new Uint8Array(width * height);

  for (let index = 0; index < METEORS; index += 1) {
    addMeteor(light, index, frame);
  }

  for (let x = Math.floor(width * DARK_UNTIL); x < width; x += 1) {
    const shown = ease((x / width - DARK_UNTIL) / 0.4);

    for (let y = 0; y < height; y += 1) {
      const cell = y * width + x;
      const threshold = BAYER[(y % BAYER_SIZE) * BAYER_SIZE + (x % BAYER_SIZE)] ?? 1;

      lit[cell] = ((light[cell] ?? 0) + glowAt(x, y, frame)) * shown > threshold ? 1 : 0;
    }
  }

  return lit;
};
