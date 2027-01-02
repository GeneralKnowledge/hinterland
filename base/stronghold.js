// The seat of sworn brothers (serfs.js) as it is drawn: a square of walls with one gate, a tower, a hall with a chapel at its end, and outside, the strips that are worked for it. In their own frame:
// the gate looks to -z. k: how far they have got with it; before the walls are up there are stakes and string, heaps of stone, and a ladder.
import { STONE, DAUB, WOOD, THATCH, STRAW, EARTH, IRON, windowOf } from './stuff.js';
import { signOf } from './sheathed.js';
import { corn } from './season.js';
import { hash } from './random.js';

const { max, min, floor, round, ceil } = Math;
export const W = 15,
  D = 13; // half of it, to the middle of the wall
const THICK = 1.3,
  HIGH = 5.2,
  GATE = 1.7; // half the way in
const part = (k, a, b) => max(0, min(1, (k - a) / (b - a)));

// The sign, flat on a wall that looks to -z: its middle, and how large.
function sign(b, to, x, y, z, size) {
  const { strips, one, dye } = signOf(to);
  for (const [u, v, h] of strips)
    b.block(x - ((u + v) / 2 - 0.5) * size, y + (h - 0.5) * size, z, (v - u) * size, one * size * 1.02, 0.03, { mat: 10 + dye, seed: 0.3, solid: false }); // prettier-ignore
}
// A roof with its ridge along x.
function roof(b, x, y, z, w, d, h, mat) {
  b.block(x, y, z, w, h, d, { mat, tz: 0.03, seed: 0.4 });
  b.block(x, y + h - 0.12, z, w + 0.1, 0.2, 0.34, { mat: mat === THATCH ? STRAW : WOOD, solid: false });
}
// One piece of wall along x or z from a to b, with the ground under it, and teeth on top once it is finished.
function wall(b, h, [x0, z0], [x1, z1], k) {
  const along = Math.abs(x1 - x0) > Math.abs(z1 - z0),
    L = Math.abs(along ? x1 - x0 : z1 - z0),
    n = max(1, round(L / 4)),
    top = HIGH * k;
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n,
      z = z0 + ((z1 - z0) * (i + 0.5)) / n,
      // it goes up in steps, and no two lengths of it are equally far
      t = k < 1 ? max(0.25, top * (0.7 + 0.6 * hash(round(x * 3), round(z * 3), 2141))) : HIGH,
      low = min(h(x - 2, z - 2), h(x + 2, z + 2), h(x + 2, z - 2), h(x - 2, z + 2)) - 0.9,
      l = L / n + 0.02;
    b.block(x, low, z, along ? l : THICK, t - low, along ? THICK : l, { mat: STONE, lay: true });
    if (k < 1) continue;
    for (const e of [-1, 1])
      b.block(x + (along ? (e * l) / 4 : 0), HIGH, z + (along ? 0 : (e * l) / 4), along ? l / 4 : 0.5, 0.75, along ? 0.5 : l / 4, { mat: STONE, tx: 0.95, tz: 0.95 }); // prettier-ignore
  }
}
export function fort(b, k, o, h) {
  const up = part(k, 0.1, 0.9),
    done = k >= 0.999;
  if (up < 1)
    for (const [x, z] of [
      [-W, -D],
      [W, -D],
      [W, D],
      [-W, D],
    ])
      // prettier-ignore
      b.block(x, h(x, z) - 0.3, z, 0.12, 1.5, 0.12, { mat: WOOD, solid: false });
  if (up > 0) {
    wall(b, h, [-W - THICK / 2, D], [W + THICK / 2, D], up);
    wall(b, h, [-W, -D], [-W, D - THICK / 2], up);
    wall(b, h, [W, -D], [W, D - THICK / 2], up);
    for (const e of [-1, 1]) wall(b, h, [e * (W + THICK / 2), -D], [e * (GATE + 1.6), -D], up);
  }
  // the gate: two stout towers of their own, and over the way in, their sign
  for (const e of [-1, 1]) {
    const t = max(0.4, 7.2 * up),
      x = e * (GATE + 1.1);
    b.block(x, h(x, -D) - 1, -D - 0.2, 2.2, t + 1, 2.6, { mat: STONE, tx: 0.97, tz: 0.97 });
    if (done) for (const q of [-1, 1]) b.block(x + q * 0.72, t, -D - 1.1, 0.6, 0.7, 0.5, { mat: STONE });
  }
  if (done) {
    b.block(0, 3.5, -D - 0.2, 2 * GATE + 0.2, 3.1, 2, { mat: STONE });
    // whitewash under the sign, so that it is seen from the road
    b.block(0, 3.85, -D - 1.22, 2.5, 2.5, 0.05, { mat: DAUB, course: 1, seed: 0.2, solid: false });
    sign(b, o.to, 0, 5.1, -D - 1.27, 2.3);
    for (const e of [-1, 1])
      b.block(e * (GATE - 0.08), h(0, -D), -D + 1.9, 0.12, 3.3, 1.66, { mat: WOOD, yaw: e * 0.12 }); // both leaves stand open by day
    for (const e of [-1, 1])
      b.block(e * (GATE - 0.2), 1.1, -D + 1.9, 0.03, 0.12, 1.5, { mat: IRON, yaw: e * 0.12, solid: false });
  }
  // what is inside: the tower first, because one can live in it
  const t = part(k, 0.3, 0.85),
    [tx, tz] = [W - 4.6, D - 4.6];
  if (t > 0) {
    const y = h(tx, tz),
      H = 12.5 * t;
    b.block(tx, y - 1, tz, 6.4, H + 1, 6.4, { mat: STONE, tx: 0.95, tz: 0.95 });
    if (t >= 1) {
      for (const [u, v] of [
        [-1, -1],
        [0, -1],
        [1, -1],
        [-1, 1],
        [0, 1],
        [1, 1],
        [-1, 0],
        [1, 0],
      ])
        // prettier-ignore
        b.block(tx + u * 2.7, y + H, tz + v * 2.7, 1.1, 0.85, 1.1, { mat: STONE, tx: 0.95, tz: 0.95 });
      for (let i = 0; i < 3; i++)
        b.block(tx - (i % 2 ? 1.2 : 0), y + 3.6 + 2.9 * i, tz - 3.14 + 0.02 * i, 0.3, 1, 0.14, { ...windowOf(0.37, 0.5, i / 3), solid: false }); // prettier-ignore
      b.block(tx, y, tz - 3.17, 1.15, 2.1, 0.14, { mat: WOOD, solid: false });
      // and their cloth from the top, with the sign on it
      b.block(tx, y + 7.6, tz - 3.2, 2.2, 4.3, 0.04, { mat: 10 + 5, seed: 0.4, solid: false });
      sign(b, o.to, tx, y + 10.1, tz - 3.24, 1.9);
    }
  }
  const l = part(k, 0.5, 1);
  if (l > 0) {
    const [x, z, w, d] = [-4.9, D - 4.3, 15.5, 6],
      y = h(x, z),
      H = 3.6 * l;
    b.block(x, y - 1, z, w, H + 1, d, { mat: STONE });
    if (l >= 1) {
      roof(b, x, y + H, z, w + 0.8, d + 1.2, 3.1, THATCH);
      b.block(x + 3.6, y, z - d / 2 - 0.02, 1.3, 2.2, 0.16, { mat: WOOD, solid: false });
      for (let i = 0; i < 4; i++)
        b.block(x - 6.2 + i * 2.4, y + 1.3, z - d / 2 - 0.02, 0.42, 1.35, 0.12, { ...windowOf(0.61, 0.5, i / 4), solid: false }); // prettier-ignore
      // the end of it is where they kneel
      b.block(x - w / 2 - 0.1, y + H + 2.1, z, 0.9, 2.3, 0.9, { mat: STONE, tx: 0.7, tz: 0.7, solid: false });
    }
    // a stable along the side wall, open to the yard
    if (l >= 1) {
      const X = W - 2.9,
        Z = -4.2,
        Y = h(X, Z);
      for (const q of [-1, 0, 1]) b.block(X - 1.7, Y - 0.2, Z + q * 3.6, 0.2, 2.5, 0.2, { mat: WOOD });
      b.block(X, Y + 2.25, Z, 4.3, 0.22, 8, { mat: THATCH, roll: 0.2, solid: false });
      for (let i = 0; i < 3; i++) b.block(X + 1, Y - 0.05, Z - 2.6 + i * 2.4, 1.5, 0.5, 1.4, { mat: STRAW, tx: 0.7, tz: 0.7, solid: false }); // prettier-ignore
    }
    // the well
    const q = [-W + 4.2, -3.5],
      Y = h(...q);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      b.block(q[0] + Math.cos(a) * 0.95, Y - 0.3, q[1] + Math.sin(a) * 0.95, 0.5, 1.1, 0.78, {
        mat: STONE,
        yaw: -a,
      });
    }
  }
  // what is still to go up
  if (!done) {
    const n = ceil(5 * (1 - k));
    for (let j = 0; j < n; j++)
      for (let i = 0; i < 7; i++) {
        const x = -9 + j * 4.3 + 1.5 * hash(i, j, 2142),
          z = -4 + 3 * hash(i, j, 2143) + 2 * (j % 2);
        b.block(x, h(x, z) - 0.05 + 0.34 * floor(i / 4), z, 0.7, 0.38, 0.5, { mat: STONE, yaw: 3 * hash(i, j, 2144), solid: i < 1 }); // prettier-ignore
      }
    if (up > 0.2)
      for (const e of [-0.28, 0.28]) b.block(-6 + e, h(-6, D - 2.4), D - 2.2, 0.08, HIGH * up + 1, 0.08, { mat: WOOD, pitch: 0.2, solid: false }); // prettier-ignore
  }
}
// What one or two households work: strips, side by side, each at another time of its year. 15 by 20 metres.
export const PLOT = { w: 15, d: 20 };
export const ripe = (day, i) => corn(day, i);
export function plot(b, k, o, h) {
  const n = 6,
    wide = PLOT.w / n;
  for (let r = 0; r < n; r++) {
    const c = corn(o.day ?? 0, floor(r / 2) + (o.turn ?? 0)),
      x = (r + 0.5) * wide - PLOT.w / 2,
      rows = 5,
      L = PLOT.d / rows;
    for (let i = 0; i < rows; i++) {
      const z = (i + 0.5) * L - PLOT.d / 2;
      b.block(x, h(x, z) - 0.3, z, wide * 0.84, 0.4, L + 0.05, { mat: EARTH, tx: 0.55, solid: false });
      const tall = 0.95 * c.tall,
        stubble = c.what === 'stubble',
        m = stubble ? 7 : tall > 0.08 ? round(11 * c.thick) : 0,
        stuff = c.ripe > 0.4 || stubble ? { mat: STRAW } : { mat: 10 + 2 };
      for (let q = 0; q < m; q++) {
        // three thin blades from one root, falling apart
        const u = x + wide * 0.56 * (hash(r * 9 + i, q, 2145) - 0.5),
          w = z + L * ((q + hash(r * 9 + i, q, 2146)) / m - 0.5),
          y = h(u, w) + 0.04;
        for (let e = 0; e < (stubble ? 1 : 3); e++) {
          const t = stubble ? 0.14 : tall * (0.75 + 0.35 * hash(q * 3 + e, r, 2147)),
            a = 6.283 * hash(q * 3 + e, i, 2148),
            out = 0.28 * t;
          b.block(u, y, w, 0.075, t, 0.03, { ...stuff, yaw: a, tx: c.ripe > 0.4 ? 1.3 : 0.25, dx: out * (e - 1), dz: 0.1 * t, seed: 0.25 + 0.5 * hash(q, e, 2149), solid: false }); // prettier-ignore
        }
      }
    }
  }
}
