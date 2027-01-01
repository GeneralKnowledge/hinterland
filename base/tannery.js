// A tanner's place by the water: pits lined with boards, in which hides lie in bark and water for most of a year, a beam to scrape them over, frames on which
// they dry, a heap of bark, and a roof of a kind over what must not get wet. In its own frame the front is -z; g(x, z): how high the ground is there.
import { WOOD, DAUB, EARTH, STRAW, THATCH } from './homes.js';
import { drum } from './homestead.js';
import { stick, put, bucket } from './goods.js';
import { heap } from './handmade.js';
import { hash } from './random.js';
import { pelt } from './works.js';

const no = { solid: false },
  W = { mat: WOOD },
  w = { mat: WOOD, ...no },
  { max } = Math;
// How many pits there is room for, and where: [x, z] of the middle of each.
export const pits = ({ W, seed = 0 }) => {
  const n = W > 8.3 ? 4 : 3;
  return Array.from({ length: n }, (_, i) => [
    (i - (n - 1) / 2) * 1.72 - 0.6,
    0.12 * (hash(i, seed * 999, 2441) - 0.5),
  ]);
};
export function tannery(b, { W: wide, D: deep, seed = 0 }, g = () => 0) {
  const q = (i, k = 0) => hash(i + seed * 997, k, 2442),
    X = wide / 2,
    Z = deep / 2;
  // ---- the pits, along the front
  pits({ W: wide, seed }).forEach(([x, z], i) => {
    const p = put(b, x, g(x, z - Z + 1.5), z - Z + 1.5, 0.1 * (q(i, 1) - 0.5)),
      H = 0.34 + 0.1 * q(i, 2);
    for (const s of [-1, 1]) {
      p.block(s * 0.68, -0.4, 0, 0.09, H + 0.4, 1.7, { ...W, seed: q(i, 3 + s) });
      p.block(0, -0.4, s * 0.81, 1.36, H + 0.36 + 0.05 * q(i, 5 + s), 0.09, { ...W, seed: q(i, 7 + s) });
    }
    // brown water, and something under it
    p.block(0, 0.02, 0, 1.28, H - 0.14, 1.54, { mat: EARTH, seed: 0.1 + 0.1 * q(i, 9), ...no });
    for (let k = 0; k < 6; k++) p.block(1.1 * (q(i, 20 + k) - 0.5), H - 0.125, 1.3 * (q(i, 30 + k) - 0.5), 0.1 + 0.1 * q(i, 40 + k), 0.012, 0.08, { ...w, yaw: 6 * q(i, 50 + k), seed: 0.7 }); // prettier-ignore
    if (q(i, 10) < 0.6) {
      // one hangs over the edge and drips
      const s = q(i, 11) < 0.5 ? -1 : 1;
      p.block(s * 0.7, H + 0.01, 0.2, 0.34, 0.03, 0.8, { mat: DAUB, seed: 0.3, ...no }).block(s * 0.83, H - 0.3, 0.2, 0.03, 0.32, 0.72, { mat: DAUB, seed: 0.3, ...no }); // prettier-ignore
    }
  });
  stick(
    b,
    [-X + 0.5, g(-X + 0.5, -Z + 1) + 0.02, -Z + 0.9],
    [-X + 0.75, g(-X + 1, -Z + 2) + 1.7, -Z + 2.4],
    0.03,
    w,
  ); // the pole they are pushed under with
  // ---- behind: the beam with a hide over it
  {
    const x = X - 1.1,
      z = 0.2,
      y = g(x, z);
    drum(b, [x, y + 0.92, z - 0.5], [x, y + 0.1, z + 1.05], 0.13, { ...w, thin: 0.9 }, 8);
    for (const s of [-1, 1])
      stick(b, [x + s * 0.05, y + 0.84, z - 0.3], [x + s * 0.4, y - 0.15, z - 0.36], 0.045, w);
    for (const s of [-1, 0, 1]) b.block(x + s * 0.17, y + 0.62 - 0.1 * Math.abs(s), z + 0.1, 0.19, 0.04, 0.95, { mat: DAUB, seed: 0.75, pitch: 0.48, roll: -s * 0.75, ...no }); // prettier-ignore
  }
  // ---- frames with hides on them, some pale and some done
  for (let i = 0; i < 2; i++) {
    const x = -X + 1.35 + 2.35 * i,
      z = Z - 0.75 - 0.5 * q(i, 60),
      y = g(x, z),
      p = put(b, x, y, z, 0.5 * (q(i, 61) - 0.5));
    for (const s of [-1, 1]) stick(p, [s * 0.95, -0.2, 0.12], [s * 0.86, 2.1, -0.08], 0.042, w);
    for (const v of [0.24, 1.98]) stick(p, [-1.1, v, 0], [1.1, v, 0], 0.034, w);
    pelt(
      { r: () => q(i, 63), hex: (...a) => p.hex(...a) },
      (u, v, d) => [u, 1.12 - v, d],
      0.92,
      q(i, 62) < 0.5 ? DAUB : EARTH,
    );
  }
  // ---- the bark, under a lean-to so that it stays dry
  {
    const x = X - 1.25,
      z = Z - 0.95,
      y = g(x, z),
      p = put(b, x, y, z);
    for (const s of [-1, 1]) {
      p.block(s * 1.05, -0.3, -0.75, 0.1, 1.95, 0.1, W).block(s * 1.05, -0.3, 0.7, 0.1, 2.35, 0.1, W);
    }
    p.block(0, 1.86, 0, 2.5, 0.1, 1.9, { mat: seed < 0.5 ? THATCH : WOOD, pitch: -0.27, seed: q(3), ...no });
    heap(p, 0.1, 0, 0.1, 0.75, 0.55, q(4));
    for (let k = 0; k < 9; k++) p.block(1.5 * (q(k, 70) - 0.5), 0.3 + 0.25 * q(k, 71), 0.9 * (q(k, 72) - 0.4), 0.4, 0.03, 0.12, { ...w, yaw: 6 * q(k, 73), roll: 0.5 * (q(k, 74) - 0.5), seed: 0.3 }); // prettier-ignore
  }
  bucket(put(b, -X + 1.1, g(-X + 1.1, 0.1), 0.1, 1));
  b.block(0.4, max(0, g(0.4, 0.5)), 0.5, 0.7, 0.16, 0.5, { mat: STRAW, ...no, seed: q(5) }); // hair that was scraped off
}
