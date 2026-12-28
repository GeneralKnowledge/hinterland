// Mending a roof: what the thatcher has in hand (entries for USES in uses.js), and what lies and leans about while it is done. The roof itself, and new straw
// on it: roofOf() in homes.js. New straw goes on in strips from the eaves up to the ridge, each one pinned with split sticks and beaten up tight.
import { WOOD, STRAW, THATCH } from './homes.js';
import { stick, put, bucket } from './goods.js';
import { rough } from './handmade.js';
import { hash } from './random.js';

const w = { mat: WOOD, solid: false },
  { cos, sin, PI, floor, max } = Math,
  FWD = [0, 0, 1];
// On a ladder that lies on the slope, the straw before them from the knee to the chest: the ends are beaten upwards with a flat bat, the other hand holds down.
export const USES = {
  thatch: { long: 1.15, lean: 0.26, rests: 0.18, things: [{ thing: 'bat', hands: [1], keys: [
    { u: 0, end: [0.1, 0.98, 0.72], from: [0.2, 0.88, 0.4], face: [0, 0.7, -0.7] },
    { u: 0.16, end: [0.1, 0.93, 0.66], from: [0.21, 0.86, 0.35] },
    { u: 0.55, end: [0.22, 0.78, 0.6], from: [0.3, 0.98, 0.22], face: [0, 0.5, -0.85] },
    { u: 0.64, end: [0.22, 0.77, 0.58], from: [0.3, 0.98, 0.21] },
    { u: 0.85, end: [0.1, 0.99, 0.72], from: [0.2, 0.88, 0.4], face: [0, 0.7, -0.7], hit: true },
  ] }], on: [null, { at: [-0.17, 0.88, 0.42], flat: [0, 0.7, -0.7] }] }, // prettier-ignore
  // a stick is bent double and pushed in with both hands
  pin: { long: 2.4, lean: 0.3, rests: 0.2, things: [1, -1].map(s => (
    { thing: 'hold', hands: [s], keys: [
      { u: 0, end: [s * 0.13, 1.08, 0.46], from: [s * 0.13, 0, 0.46], face: FWD },
      { u: 0.3, end: [s * 0.05, 1.0, 0.5], from: [s * 0.05, 0, 0.5] },
      { u: 0.55, end: [s * 0.05, 0.86, 0.58], from: [s * 0.05, 0, 0.58] },
      { u: 0.7, end: [s * 0.05, 0.84, 0.6], from: [s * 0.05, 0, 0.6] },
    ] })) }, // prettier-ignore
};

// Straw tied in bundles and thrown on a heap, about 0.6 high when full: 0 none left, 1 as it was brought.
export function bundles(b, full, k = 0) {
  const n = Math.ceil(9 * full);
  for (let i = 0; i < n; i++) {
    const h = q => hash(i, q, 2001 + k),
      row = i < 5 ? 0 : i < 8 ? 1 : 2,
      x = (row ? (i - 5 - row) * 0.4 : (i - 2) * 0.36) + 0.1 * (h(1) - 0.5),
      y = 0.13 + row * 0.2,
      a = 0.25 * (h(2) - 0.5) + (h(3) < 0.2 ? 0.7 : 0),
      L = 0.46 + 0.12 * h(4),
      z = 0.12 * (h(5) - 0.5),
      P = t => [x + sin(a) * L * t, y + 0.05 * h(6) * t, z + cos(a) * L * t];
    for (const [s, e, r, thin] of [[-1, -0.15, 0.15, 0.8], [1, -0.18, 0.15, 0.8]]) stick(b, P(s), P(e * s), r, { mat: STRAW, solid: false, thin, seed: h(7) }); // prettier-ignore
    stick(b, P(-0.2), P(-0.1), 0.125, { ...w, thin: 1 });
  }
}
// What was pulled off the roof: black and rotten, thrown down where it fell.
export function pulled(b, much, k = 0) {
  for (let i = 0; i < 4 + 12 * much; i++) {
    const h = q => hash(i, q, 2011 + k),
      a = h(1) * 6.28,
      r = 0.9 * Math.sqrt(h(2));
    b.block(cos(a) * r * 1.4, -0.06, sin(a) * r * 0.8, 0.5 + 0.4 * h(3), 0.1 + 0.16 * h(4) * (1.3 - r), 0.22 + 0.2 * h(5), { mat: THATCH, course: -0.8, solid: false, yaw: h(6) * 3, pitch: 0.2 * (h(7) - 0.5), tx: 0.7, tz: 0.5, seed: h(8) }); // prettier-ignore
  }
}
const rungs = (b, A, B, k) => {
  const L = Math.hypot(...A.map((v, i) => B[i] - v)),
    P = (t, x) => A.map((v, i) => v + (B[i] - v) * t + (i ? 0 : x));
  for (const e of [-1, 1]) stick(b, P(0, e * 0.21), P(1, e * 0.18), 0.03);
  for (let i = 1; i < L / 0.31; i++) {
    const t = (i * 0.31) / L,
      v = 0.03 * (hash(i, k, 2021) - 0.5);
    if (hash(i, k, 2022) < 0.06) continue; // that one broke, and there was no time
    stick(b, P(t + v, -0.24), P(t - v, 0.24), 0.018);
  }
};
// What stands about while the strip round x is laid. In the frame of the house. roof: roofOf() of it; e: which slope; side: on which side of the ladder the
// straw lies; full: how much of it is left; g(x, z): the ground.
//   worksite() says where: { foot: [x, z] below the ladder, heap, pass: [x, z] from where straw is thrown up }
export function worksite(p, e, x, side) {
  const Z = z => e * (p.d / 2 + z);
  return { foot: [x, Z(1.35)], pass: [x + side * 1.05, Z(2.15)], heap: [x + side * 2.0, Z(2.5)] };
}
export function site(b, p, roof, { e, x, side, full, k, g = () => 0 }) {
  const { foot, heap } = worksite(p, e, x, side),
    lip = roof.on(e, x, 0.04, 0.1),
    top = [x, lip[1] + 0.45, lip[2] - e * 0.02],
    from = roof.on(e, x, 0.02, 0.12),
    to = roof.on(e, x, 0.97, 0.12);
  rough(b, hash(k, 1, 2031), q => {
    rungs(q, [x, g(x, lip[2] + e * 0.75) - 0.05, lip[2] + e * 0.75], top, k);
    rungs(q, from, to, k + 3);
    // hooks over the ridge
    for (const s of [-0.19, 0.19]) stick(q, [to[0] + s, to[1], to[2]], [to[0] + s, to[1] - 0.05, to[2] - e * 0.45], 0.028); // prettier-ignore
    for (let i = 0; i < 9; i++) {
      const h = v => hash(i, v, 2041 + k),
        X = heap[0] + side * (0.75 + 0.2 * h(1)),
        Zz = heap[1] - e * (0.9 + 0.3 * h(2)),
        y = g(X, Zz) + 0.02 + 0.03 * floor(i / 4);
      stick(q, [X, y, Zz], [X + 0.5 * cos(h(3)), y + 0.01, Zz + 0.5 * sin(h(3))], 0.012); // split sticks to pin it with
    }
    bucket(put(q, heap[0] - side * 0.5, g(...heap), heap[1] + e * 0.75, k), hash(k, 2, 2031) < 0.2);
  });
  bundles(put(b, heap[0], g(...heap), heap[1], (e > 0 ? 0 : PI) + 0.5 * (hash(k, 3, 2031) - 0.5)), full, k);
  const off = [x - side * 1.5, foot[1] + e * 0.5];
  pulled(put(b, off[0], g(...off), off[1], hash(k, 4, 2031)), max(0, 1 - full * 0.6), k);
}
