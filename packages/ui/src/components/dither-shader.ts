/** How many ripples the sky shows at once. */
export const RIPPLES = 6;

/** One triangle that covers the canvas. */
export const VERTEX_SHADER = `#version 300 es
void main() {
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}
`;

/**
 * A ringed planet in a night sky, in 1-bit dither: each pixel of the canvas is lit or clear. The
 * sphere and its ring are worked out for each pixel, with the shadows they cast on each other. The
 * clouds and the sky's mist are noise. An 8 x 8 Bayer matrix turns the light into dots, and the
 * mist has one value for each tile of it. Left of `textUntil`, a share of the width, the middle of
 * the sky is clear for text. At 0 there is no text, and the sky thins out at the bottom.
 */
export const FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform vec2 grid;
uniform vec2 center;
uniform float radius;
uniform float seconds;
uniform float textUntil;
uniform vec3 color;
uniform vec3 ripples[${RIPPLES}];

out vec4 shown;

const vec3 SUN = normalize(vec3(-0.58, 0.42, 0.7));
const vec3 POLE = normalize(vec3(0.33, 0.87, 0.34));
const float LIT = 2.0;
const float SKY_INK = 0.55;

float bayer2(vec2 cell) {
  vec2 corner = mod(floor(cell), 2.0);

  return mod(corner.x * 2.0 + corner.y * 3.0, 4.0) / 4.0;
}

float threshold(vec2 cell) {
  return bayer2(cell) + bayer2(cell / 2.0) / 4.0 + bayer2(cell / 4.0) / 16.0 + 0.5 / 64.0;
}

float scatter(vec3 seed) {
  vec3 p = fract(seed * vec3(0.1031, 0.1030, 0.0973));

  p += dot(p, p.yxz + 33.33);

  return fract((p.x + p.y) * p.z);
}

float noise(vec3 at) {
  vec3 i = floor(at);
  vec3 f = fract(at);
  vec2 o = vec2(0.0, 1.0);

  f = f * f * (3.0 - 2.0 * f);

  vec4 near = vec4(scatter(i), scatter(i + o.yxx), scatter(i + o.xyx), scatter(i + o.yyx));
  vec4 far = vec4(scatter(i + o.xxy), scatter(i + o.yxy), scatter(i + o.xyy), scatter(i + o.yyy));
  vec4 deep = mix(near, far, f.z);
  vec2 row = mix(deep.xy, deep.zw, f.y);

  return mix(row.x, row.y, f.x);
}

float cloud(vec3 at) {
  float sum = 0.0;
  float size = 0.5;

  for (int octave = 0; octave < 5; octave++) {
    sum += size * noise(at);
    at = at * 2.03 + 17.0;
    size *= 0.5;
  }

  return sum;
}

float ringAt(float reach) {
  if (reach < 1.28 || reach > 2.26) {
    return 0.0;
  }

  float body = smoothstep(1.28, 1.34, reach) * (1.0 - smoothstep(2.2, 2.26, reach));
  float gap = 1.0 - smoothstep(0.0, 0.012, 0.035 - abs(reach - 1.93));
  float bands = 0.325 + 0.75 * noise(vec3(reach * 26.0, 3.0, 1.0));
  float grooves = 0.35 * (noise(vec3(reach * 90.0, 7.0, 2.0)) - 0.5);

  return body * gap * clamp(bands + grooves, 0.08, 1.0) * mix(0.55, 1.0, smoothstep(1.34, 1.6, reach));
}

float surfaceAt(vec3 at) {
  vec3 bend = vec3(cloud(at * 3.0 + 4.0), cloud(at * 3.0 + 31.0), cloud(at * 3.0 + 57.0)) - 0.5;
  float latitude = at.y + bend.y * 0.16;
  float belts = mix(sin(latitude * 15.0 + 0.6), sin(latitude * 37.0 + 2.0), 0.35) * 0.5 + 0.5;
  float streaks = cloud(vec3(at.x * 3.5, latitude * 30.0, at.z * 3.5) + bend * 3.0) - 0.5;
  float tone = 0.28 + belts * 0.42 + streaks * 1.5;

  vec2 storm = vec2(atan(at.x, at.z), at.y + 0.33) / vec2(0.34, 0.13);
  float eye = length(storm + bend.xy * 0.5);
  float swirl = 0.5 + 0.5 * sin(eye * 9.0 - atan(storm.y, storm.x) * 2.0);
  float isStorm = (1.0 - smoothstep(0.75, 1.15, eye)) * step(0.0, at.z);

  return clamp(mix(tone, 0.45 + swirl * 0.55, isStorm), 0.06, 1.1);
}

float openAt(vec2 cell) {
  vec2 share = cell / grid;

  return textUntil > 0.0
    ? max(smoothstep(textUntil, textUntil + 0.12, share.x), smoothstep(0.25, 0.4, abs(share.y - 0.5)))
    : smoothstep(0.02, 0.25, share.y);
}

float skyAt(vec2 cell) {
  vec2 tile = floor(cell / 8.0) * 8.0 + 4.0;
  vec2 fromCenter = (tile - center) / grid.y;
  float lane = 1.0 - smoothstep(0.0, 0.75, abs(dot(fromCenter, normalize(vec2(-0.45, 1.0))) + 0.1));
  float mist = smoothstep(0.4, 0.85, cloud(vec3(tile / 88.0, seconds * 0.03)));
  float light = mist * (0.08 + lane * 0.3) * smoothstep(0.95, 1.6, distance(tile, center) / radius);

  for (int index = 0; index < ${RIPPLES}; index++) {
    vec3 ripple = ripples[index];

    if (ripple.z >= 0.0) {
      float away = distance(tile, ripple.xy) / grid.y;
      float wave = (away - ripple.z * 0.45) / 0.07;

      light = max(light, exp(-wave * wave - ripple.z * 1.1 - away * 1.6) * 0.8);
    }
  }

  return light * openAt(cell) - 0.03;
}

bool isStar(vec2 cell, float spacing, float share, float reach) {
  vec2 box = floor(cell / spacing);
  float chance = scatter(vec3(box, spacing));

  if (chance > share) {
    return false;
  }

  vec2 place = 0.15 + 0.7 * vec2(scatter(vec3(box, 5.0)), scatter(vec3(box, 9.0)));
  vec2 away = abs(cell - floor((box + place) * spacing));
  float pulse = 0.5 + 0.5 * sin(seconds * (0.5 + chance * 3.0) + chance * 90.0);

  return pulse > 0.15 && min(away.x, away.y) == 0.0 && max(away.x, away.y) <= floor(pulse * reach);
}

float planetAt(vec3 at) {
  vec3 side = normalize(cross(POLE, vec3(0.0, 0.0, 1.0)));
  vec3 turned = vec3(dot(at, side), dot(at, POLE), dot(at, cross(side, POLE)));
  float turn = seconds * 0.05 + 0.5;

  turned.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * turned.xz;

  float facing = dot(at, SUN);
  float day = smoothstep(-0.08, 1.0, facing) * 1.35;
  float toRing = -dot(POLE, at) / dot(POLE, SUN);

  if (toRing > 0.0) {
    day *= 1.0 - 0.85 * ringAt(length(at + SUN * toRing));
  }

  float limb = pow(1.0 - at.z, 3.0);

  return surfaceAt(turned) * day + limb * max(0.0, facing + 0.25) * 0.5 + limb * limb * 0.4;
}

void main() {
  vec2 cell = floor(gl_FragCoord.xy);
  vec2 at = (cell + 0.5 - center) / radius;
  float open = openAt(cell);
  bool isLit = isStar(cell, 15.0, 0.5 * open, 0.99) || isStar(cell, 71.0, 0.45 * step(0.5, open), 4.0);
  float light = isLit ? LIT : skyAt(cell);
  float ink = isLit ? 1.0 : SKY_INK;
  float front = -LIT;

  if (dot(at, at) < 1.0) {
    front = sqrt(1.0 - dot(at, at));
    light = planetAt(vec3(at, front));
    ink = 1.0;
  }

  vec3 onRing = vec3(at, -dot(POLE.xy, at) / POLE.z);
  float ring = ringAt(length(onRing));

  if (ring > 0.0 && onRing.z > front) {
    float sunward = dot(onRing, SUN);
    float clearance = sqrt(max(0.0, dot(onRing, onRing) - sunward * sunward));
    float sunlit = sunward < 0.0 ? smoothstep(0.85, 1.3, clearance) : 1.0;
    float ice = ring * (0.8 + 0.4 * scatter(vec3(cell, 2.0))) * (0.28 + sunlit * 0.71);

    light = mix(front > -LIT ? light : 0.0, ice, min(1.0, ring * 1.5));
    ink = 1.0;
  }

  shown = vec4(color, 1.0) * ink * step(threshold(cell), light);
}
`;
