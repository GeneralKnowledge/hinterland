// What people make to carry somebody on who cannot walk: two poles cut beside the road, or two spears, a cloak between them and a few cross ties. It lies along z, the
// feet towards -z, the way it is carried; y = 0 is the middle of the poles. pickup.js says where it is, carts.js how whoever lies on a cart goes with it.
import { WOOD } from './stuff.js';
import { stick, rag } from './goods.js';
import { cart } from './homes.js';
import { hash } from './random.js';

export const WIDE = 0.27, // from the middle to a pole
  LONG = 1.4, // from the middle to the end of one
  SAG = 0.07; // how far the cloak hangs through under somebody
const { sin, cos, PI, max } = Math;

export function litter(b, id, { dye = Math.floor(8 * hash(id, 1, 7411)) } = {}) {
  const h = n => hash(id, n, 7411),
    bark = { mat: WOOD, solid: false };
  for (const s of [-1, 1]) {
    // one is a little thicker, and neither is quite straight
    const bow = 0.02 * (h(3 + s) - 0.5),
      r = 0.021 + 0.007 * h(5 + s);
    stick(b, [s * WIDE, 0, -LONG], [s * WIDE + bow, 0.006, 0], r, bark);
    stick(b, [s * WIDE + bow, 0.006, 0], [s * WIDE, 0, LONG], r * 0.92, bark);
  }
  // the cloak: over the one pole, hanging through, and over the other
  const N = 10,
    row = k => {
      const z = -0.92 + (1.84 * k) / N,
        deep = SAG * (0.55 + 0.45 * sin((PI * (k + 1)) / (N + 2))) + 0.012 * sin(k * 2.3 + 6 * h(8)),
        drop = 0.1 + 0.07 * hash(id, 20 + k, 7411);
      return [[-WIDE - 0.05, -drop], [-WIDE - 0.035, 0.012], [-WIDE, 0.036], [-WIDE * 0.55, -deep * 0.8], [0, -deep], [WIDE * 0.55, -deep * 0.8], [WIDE, 0.036], [WIDE + 0.035, 0.012], [WIDE + 0.05, -drop * 0.8]].map(([x, y]) => [x, y, z]); // prettier-ignore
    };
  for (let k = 0; k < N; k++) {
    const a = row(k),
      c = row(k + 1);
    for (let i = 0; i < a.length - 1; i++) {
      const q = [a[i], a[i + 1], c[i + 1], c[i]],
        side = i === 0 ? [-0.012, 0] : i === a.length - 2 ? [0.012, 0] : [0, 0.012];
      b.hex([...q, ...q.map(p => [p[0] + side[0], p[1] + side[1], p[2]])], rag(dye));
    }
  }
  // tied on
  for (const s of [-1, 1])
    for (const z of [-0.8, 0.02, 0.8]) {
      const x = s * WIDE,
        at = z + 0.08 * (h(30 + 3 * s + z) - 0.5);
      stick(b, [x - 0.04, 0.034, at], [x + 0.04, 0.034, at + 0.03], 0.011, rag(4));
    }
  return b;
}

// A cart with room on it: what it carries lies lower, with a cloak over it. y of whoever lies on it is BED above the ground.
export const BED = 0.95;
export function sickcart(b, id, { dye = Math.floor(8 * hash(id, 1, 7411)) } = {}) {
  cart(b, 0, 0, 0, 0, { load: 4, seed: hash(id, 9, 831) });
  const n = 6,
    at = (u, k) => [u * 0.44, 0.985 + 0.012 * cos(k * 2.1 + u * 3) - 0.03 * max(0, Math.abs(u) - 0.8), -0.74 + (1.5 * k) / n]; // prettier-ignore
  for (let k = 0; k < n; k++)
    for (let i = 0; i < 4; i++) {
      const [u, v] = [-1 + i / 2, -1 + (i + 1) / 2],
        q = [at(u, k), at(v, k), at(v, k + 1), at(u, k + 1)];
      b.hex([...q.map(p => [p[0], p[1] - 0.014, p[2]]), ...q], rag(dye));
    }
  return b;
}
