// How an arrow, a bolt or a thrown spear flies: its weight, the air it goes through, the wind, and the turning of the earth. Everything that is shot in a game goes
// through here (arrows.js, charge.js), so that nothing knows beforehand whether it will hit.
//   air = new Air(stage)                  the wind of that sky: air.at(x, z, high) => [x, z] in metres a second; it comes in gusts that travel over the land
//   flies(o, h, air, up)                  o: { x, y, z, vx, vy, vz, kind } goes on for h seconds; up: how high over the ground it is
//   lays(from, to, speed, { ... })        which way somebody has to let go of it who can judge that: { yaw, pitch, vx, vy, vz, t }
import { hash } from './random.js';

const { hypot, sin, cos, atan, atan2, sqrt, max, min, floor, PI } = Math;
export const G = 9.8,
  // how much the air holds them back, a metre: feathers and a thin shaft, a short thick bolt, a long spear with iron in front, a great stone, one that fits a hand
  DRAG = { shaft: 0.0021, bolt: 0.0015, dart: 0.0011, stone: 0.0003, pebble: 0.0024 };
// Twice what the earth turns in a second, as somebody in a green country notices it: a hand's breadth to the right over three hundred metres.
const TURNS = 2 * 7.292e-5 * sin((48 * PI) / 180),
  STILL = [0, 0],
  smooth = f => f * f * (3 - 2 * f);
const wave = (x, y, s) => {
  const i = floor(x),
    j = floor(y),
    u = smooth(x - i),
    v = smooth(y - j),
    a = hash(i, j, s),
    b = hash(i + 1, j, s),
    c = hash(i, j + 1, s),
    d = hash(i + 1, j + 1, s);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
};

// What nobody can see beforehand, in radians: how the string comes off the fingers, and that no two arrows are quite the same. shots: how many somebody has shot in their life.
export const rough = shots => 0.004 + 0.007 / (1 + shots / 90),
  strays = (much, r = Math.random) => (r() + r() + r() - 1.5) * 1.6 * much;

export class Air {
  constructor(stage) {
    this.stage = stage;
  }
  // The same gusts that go through the grass (glsl-green.js): they come from where the wind does, some short and some long, and none of them quite straight.
  at(x, z, high = 1.5) {
    const b = this.stage?.U?.uBreeze?.value;
    if (!b || !(b.z > 0)) return STILL;
    const l = hypot(b.x, b.y) || 1,
      ux = b.x / l,
      uz = b.y / l,
      far = b.w,
      X = x - ux * far,
      Z = z - uz * far,
      gust = 0.3 + 0.95 * wave(X / 61, Z / 61, 1231) + 0.45 * wave((x - ux * far * 1.35) / 19, (z - uz * far * 1.35) / 19, 1232), // prettier-ignore
      turn = 1.1 * (wave(X / 140, Z / 140, 1233) - 0.5),
      // trees and grass hold it back; up there it goes as it likes
      v = 6.5 * b.z * gust * min(1.9, 0.75 + 0.075 * max(0, high)),
      c = cos(turn),
      s = sin(turn);
    return [v * (ux * c - uz * s), v * (ux * s + uz * c)];
  }
}

export function flies(o, h, air, up = 1.5) {
  const [wx, wz] = air ? air.at(o.x, o.z, up) : STILL,
    drag = DRAG[o.kind] ?? DRAG.shaft,
    pulls = (vx, vy, vz) => {
      const ax = vx - wx,
        az = vz - wz,
        k = drag * hypot(ax, vy, az);
      return [-ax * k - TURNS * vz, -vy * k - G, -az * k + TURNS * vx];
    },
    [a, b, c] = pulls(o.vx, o.vy, o.vz),
    // as it goes halfway there: or long steps would bring it somewhere else than short ones
    [x, y, z] = pulls(o.vx + 0.5 * a * h, o.vy + 0.5 * b * h, o.vz + 0.5 * c * h);
  o.x += (o.vx + 0.5 * x * h) * h;
  o.y += (o.vy + 0.5 * y * h) * h;
  o.z += (o.vz + 0.5 * z * h) * h;
  o.vx += x * h;
  o.vy += y * h;
  o.vz += z * h;
}

// high: over the heads of those in between. wind: what they reckon with, [x, z], all the way. Beyond what it can reach it goes as far as it will.
export function lays(from, to, speed, { kind = 'shaft', high = false, wind = STILL, up = 1.5 } = {}) {
  const dx = to.x - from.x,
    dz = to.z - from.z,
    D = max(0.5, hypot(dx, dz)),
    H = to.y - from.y,
    vv = speed * speed,
    root = sqrt(max(0, vv * vv - G * (G * D * D + 2 * H * vv))),
    even = { at: () => wind },
    ux = dx / D,
    uz = dz / D,
    lets = (yaw, p) => {
      const o = { ...from, kind, vx: -sin(yaw) * cos(p) * speed, vy: sin(p) * speed, vz: -cos(yaw) * cos(p) * speed }, // prettier-ignore
        n = 24,
        h = (D / (speed * max(0.2, cos(p)))) / n; // prettier-ignore
      let t = 0,
        gone = 0;
      for (let i = 0; i < n * 2; i++) {
        const was = [gone, o.y, o.x, o.z];
        flies(o, h, even, up);
        gone = (o.x - from.x) * ux + (o.z - from.z) * uz;
        t += h;
        if (gone < D) continue;
        const k = (D - was[0]) / (gone - was[0]),
          x = was[2] + (o.x - was[2]) * k,
          z = was[3] + (o.z - was[3]) * k;
        return { y: was[1] + (o.y - was[1]) * k - to.y, side: (x - to.x) * uz - (z - to.z) * ux, t: t - h * (1 - k) }; // prettier-ignore
      }
      return { y: -(D - gone) - 1, side: 0, t };
    };
  let yaw = atan2(-dx, -dz),
    pitch = atan((vv + (high ? root : -root)) / (G * D)),
    got = lets(yaw, pitch);
  for (let i = 0; i < 4 && (Math.abs(got.y) > 0.02 || Math.abs(got.side) > 0.02); i++) {
    const e = 0.004,
      slope = (lets(yaw, pitch + e).y - got.y) / e;
    // at the very end of what it can reach a little more or less makes no difference
    if (Math.abs(slope) > D * 0.12)
      pitch = min(1.35, max(-1.3, pitch - max(-0.12, min(0.12, got.y / slope))));
    yaw -= atan2(got.side, D);
    got = lets(yaw, pitch);
  }
  return { yaw, pitch, t: got.t, vx: -sin(yaw) * cos(pitch) * speed, vy: sin(pitch) * speed, vz: -cos(yaw) * cos(pitch) * speed }; // prettier-ignore
}
