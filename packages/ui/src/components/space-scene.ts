export type SceneAlign = "center" | "right";

export interface Scene {
  readonly align: SceneAlign;
  readonly width: number;
  readonly height: number;
  readonly seconds: number;
}

interface Point {
  readonly x: number;
  readonly y: number;
}

interface Disc extends Point {
  readonly radius: number;
}

interface Canvas {
  readonly light: Float32Array;
  readonly width: number;
  readonly height: number;
}

type Paint = (across: number, down: number, under: number) => number;

const SUN = { x: -0.62, y: -0.5, z: 0.6 };

const RING = { inner: 1.3, outer: 1.95, squash: 0.26, tilt: -0.36 };

const ORBIT = { across: 2.02, down: 0.92, seconds: 48, tilt: 0.3 };

const NIGHT_SIDE = 0.16;

const SMALLEST_PLANET = 26;

const TRAIL_PUFFS = 26;

const CRATERS = [
  { radius: 0.17, x: -0.45, y: 0.1 },
  { radius: 0.13, x: -0.1, y: -0.45 },
  { radius: 0.12, x: 0.05, y: 0.3 },
];

const fraction = (value: number) => value - Math.floor(value);

const scatter = (seed: number) => fraction(Math.sin(seed * 127.1 + 11.7) * 43_758.5453);

const turnBy = (angle: number) => {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);

  return ({ x, y }: Point) => ({ x: x * cos + y * sin, y: y * cos - x * sin });
};

const toRing = turnBy(RING.tilt);

const fromOrbit = turnBy(-ORBIT.tilt);

const paint = ({ height, light, width }: Canvas, { radius, x, y }: Disc, color: Paint) => {
  const bottom = Math.min(height, Math.ceil(y + radius) + 1);
  const right = Math.min(width, Math.ceil(x + radius) + 1);

  for (let row = Math.max(0, Math.floor(y - radius)); row < bottom; row += 1) {
    for (let column = Math.max(0, Math.floor(x - radius)); column < right; column += 1) {
      const cell = row * width + column;

      light[cell] = color(column - x, row - y, light[cell] ?? 0);
    }
  }
};

const sunlight = (x: number, y: number) => {
  const facing = Math.sqrt(Math.max(0, 1 - x * x - y * y));

  return Math.max(0, x * SUN.x + y * SUN.y + facing * SUN.z);
};

const paintStars = ({ height, light, width }: Canvas, seconds: number) => {
  const count = Math.round((width * height) / 260);

  for (let index = 0; index < count; index += 1) {
    const column = Math.floor(scatter(index + 1) * width);
    const row = Math.floor(scatter(index + 5000) * height);
    const twinkle = Math.sin(seconds * (0.5 + scatter(index + 900) * 1.5) + index * 2.4);
    const isSparkle = index % 14 === 0;

    if (twinkle > -0.75) {
      light[row * width + column] = 2;
    }

    if (isSparkle && twinkle > 0.1) {
      const reach = twinkle > 0.7 ? 2 : 1;

      paint({ height, light, width }, { radius: reach, x: column, y: row }, (across, down, under) =>
        (across === 0 || down === 0) && Math.abs(across + down) <= reach ? 2 : under,
      );
    }
  }
};

const paintRing = (canvas: Canvas, planet: Disc, side: "back" | "front" | "over planet") => {
  const isFront = side !== "back";
  const radius = planet.radius * (side === "over planet" ? 1 : RING.outer);

  paint(canvas, { ...planet, radius }, (across, down, under) => {
    const { x, y } = toRing({ x: across, y: down });

    if (y > 0 !== isFront || Math.abs(y) > planet.radius * RING.outer * RING.squash) {
      return under;
    }

    const reach = Math.hypot(x, y / RING.squash) / planet.radius;

    if (
      reach < RING.inner ||
      reach > RING.outer ||
      (side === "over planet" && Math.hypot(x, y) > radius)
    ) {
      return under;
    }

    if (Math.abs(reach - 1.66) < 0.035) {
      return 0;
    }

    const isShaded = !isFront && x > 0 && x < planet.radius * 1.25;
    const grain = 0.1 * Math.sin(reach * 34);

    return isShaded ? 0.06 : (reach < 1.66 ? 0.62 : 0.4) + grain;
  });
};

const paintPlanet = (canvas: Canvas, planet: Disc, seconds: number) => {
  paint(canvas, planet, (across, down, under) => {
    const x = across / planet.radius;
    const y = down / planet.radius;

    if (Math.hypot(x, y) > 1) {
      return under;
    }

    const turned = toRing({ x, y });
    const facing = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const latitude = turned.y * 0.96 - facing * RING.squash;
    const longitude = Math.atan2(turned.x, facing) + seconds * 0.12;
    const swirl = 0.5 * Math.sin(longitude * 3 + latitude * 5) + 0.3 * Math.sin(longitude * 5);
    const bands = 0.16 * Math.sin(latitude * 13 + swirl);

    return sunlight(x, y) ** 1.25 * (0.84 + bands);
  });
};

const paintMoon = (canvas: Canvas, moon: Disc, craters: readonly Disc[] = []) => {
  paint(canvas, moon, (across, down, under) => {
    const x = across / moon.radius;
    const y = down / moon.radius;

    if (Math.hypot(x, y) > 1) {
      return under;
    }

    const isCratered = craters.some(
      (crater) => Math.hypot(x - crater.x, y - crater.y) < crater.radius,
    );

    return isCratered ? 0 : NIGHT_SIDE + sunlight(x, y);
  });
};

const halfWidthAt = (along: number) => {
  if (along > 0.5 || along < -0.5) {
    return 0;
  }

  const body = along > 0 ? 0.15 * Math.sqrt(1 - (along / 0.5) ** 2) : 0.15;
  const fins = along < -0.12 ? 0.15 + Math.min(0.2, (-0.12 - along) * 0.8) : 0;

  return Math.max(along < -0.36 ? 0.08 : body, fins);
};

const rocketLight = (along: number, aside: number, flame: number) => {
  const offset = Math.abs(aside);

  if (along < -0.5) {
    const burnt = (-0.55 - along) / flame;

    if (burnt < 0) {
      return offset < 0.1 ? 0 : undefined;
    }

    return burnt < 1 && offset < 0.12 * (1 - burnt * burnt) ? 0.85 - burnt * 0.5 : undefined;
  }

  const halfWidth = halfWidthAt(along);

  if (offset > halfWidth) {
    return offset < halfWidth + 0.08 && along < 0.5 ? 0 : undefined;
  }

  const fromWindow = Math.hypot(along - 0.12, aside);

  const isSeam = along < -0.12 && Math.abs(offset - 0.15) < 0.018;

  return fromWindow < 0.075 || isSeam ? 0 : 2;
};

const orbitAt = (planet: Disc, phase: number) => {
  const flat = {
    x: -Math.cos(phase) * ORBIT.across * planet.radius,
    y: Math.sin(phase) * ORBIT.down * planet.radius,
  };

  const { x, y } = fromOrbit(flat);

  return { nearness: Math.sin(phase), x: planet.x + x, y: planet.y + y };
};

const paintRocket = (
  canvas: Canvas,
  planet: Disc,
  scene: Scene,
  start: number,
  isFront: boolean,
) => {
  const phase = start + (scene.seconds / ORBIT.seconds) * Math.PI * 2;
  const here = orbitAt(planet, phase);
  const ahead = orbitAt(planet, phase + 0.01);
  const length = planet.radius * (0.7 + 0.18 * here.nearness);

  for (let puff = TRAIL_PUFFS; puff > 0; puff -= 1) {
    const age = puff / TRAIL_PUFFS;
    const at = orbitAt(planet, phase - 0.24 - age * 0.75);
    const radius = length * (0.05 + age * 0.13);

    if (at.nearness > 0 === isFront) {
      paint(canvas, { ...at, radius }, (across, down, under) =>
        Math.hypot(across, down) < radius ? Math.max(under, 0.5 * (1 - age)) : under,
      );
    }
  }

  if (here.nearness > 0 !== isFront) {
    return;
  }

  const toRocket = turnBy(Math.atan2(ahead.y - here.y, ahead.x - here.x));
  const flame = 0.45 + 0.12 * Math.sin(scene.seconds * 23 + start);

  paint(canvas, { radius: length, x: here.x, y: here.y }, (across, down, under) => {
    const { x, y } = toRocket({ x: across, y: down });

    return rocketLight(x / length, y / length, flame) ?? under;
  });
};

/**
 * How much light falls on each cell of a grid, row by row: a ringed planet with a moon and a
 * neighbor, two rockets that orbit it, and stars. 0 is dark and 1 or more is fully lit.
 */
export const spaceScene = (scene: Scene) => {
  const { align, height, seconds, width } = scene;
  const canvas = { height, light: new Float32Array(width * height), width };
  const isRight = align === "right";
  const room = width * (isRight ? 0.24 : 0.5);
  const fitted = Math.max(room * (isRight ? 0.46 : 0.41), SMALLEST_PLANET);
  const radius = Math.min(height * 0.3, fitted);
  const planet = { radius, x: width - room, y: height * 0.5 };

  const moon = {
    radius: radius * 0.3,
    x: planet.x + radius * 1.35,
    y: planet.y + radius * (1.15 + 0.04 * Math.sin(seconds * 0.3)),
  };

  const neighbor = {
    radius: radius * 0.2,
    x: planet.x - radius * 1.2,
    y: planet.y - radius * 1.3,
  };

  const rockets = [0.7, 0.7 + Math.PI];

  paintStars(canvas, seconds);
  paintMoon(canvas, moon, CRATERS);
  paintMoon(canvas, neighbor);
  paintRing(canvas, planet, "back");
  paintRing(canvas, planet, "front");

  for (const start of rockets) {
    paintRocket(canvas, planet, scene, start, false);
  }

  paintPlanet(canvas, planet, seconds);
  paintRing(canvas, planet, "over planet");

  for (const start of rockets) {
    paintRocket(canvas, planet, scene, start, true);
  }

  return canvas.light;
};
