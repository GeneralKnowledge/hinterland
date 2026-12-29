// A fisherman's sailing boat, eight metres long and pointed at both ends, as a list of blocks for a Mason (blocks.js). Its bow looks to -z, y 0 is where the
// water stands on it when it floats, and it is DRAFT deep. sail: 'set' or 'furled'; k: a number of its own, for its colours and what lies in it.
import { rag, stick, put, barrel, basket } from './goods.js';
import { WOOD, BURNT, IRON } from './stuff.js';
import { hash } from './random.js';

const { min, max, abs, sin, floor, PI } = Math;
export const DRAFT = 0.62,
  LONG = 8.4;
const SECTIONS = 12,
  STRAKES = 6,
  PAINT = [5, 0, 12, 7],
  SAILS = [11, 0, 3, 5]; // rust, ochre, madder, bone
// Half as wide as it is at a height, and how high the side stands there. t: -1 at the bow, 1 at the stern.
const wide = t => 1.42 * max(0, 1 - abs(t) ** 2.6) ** 0.72,
  sheer = t => 0.62 + (t < 0 ? 0.62 : 0.36) * t * t,
  keel = t => -DRAFT + 0.16 * abs(t) ** 4;
// A point of the skin: u 0 at the keel, 1 at the edge.
const skin = (t, u, e) => {
  const w = wide(t) * (0.1 + 0.9 * sin(min(1, u * 1.12) * PI * 0.5) ** (0.8 + 0.7 * abs(t)));
  return [e * w, keel(t) + (sheer(t) - keel(t)) * u ** 1.25, (t * LONG) / 2];
};
export function smack(b, { sail = 'furled', k = 0, mast = true } = {}) {
  const h = q => hash(k, q, 1261),
    wood = { mat: WOOD, course: 0.25 + 0.3 * h(1) },
    tar = { mat: BURNT },
    lined = h(2) < 0.6 ? rag(PAINT[k % 4]) : wood; // the topmost plank is painted, if somebody had paint
  for (let i = 0; i < SECTIONS; i++) {
    const a = (i / SECTIONS) * 1.96 - 0.98,
      c = ((i + 1) / SECTIONS) * 1.96 - 0.98;
    for (const e of [-1, 1])
      for (let j = 0; j < STRAKES; j++) {
        const u0 = j / STRAKES - (j ? 0.025 : 0),
          u1 = (j + 1) / STRAKES,
          th = 0.05,
          P = [skin(a, u0, e), skin(c, u0, e), skin(a, u1, e), skin(c, u1, e)],
          out = 0.014 * j,
          q = ([x, y, z], d) => [x + e * d, y, z];
        b.hex([q(P[0], out + 0.012), q(P[1], out + 0.012), q(P[1], out - th), q(P[0], out - th), q(P[2], out), q(P[3], out), q(P[3], out - th), q(P[2], out - th)], { ...(j < 4 ? tar : j === 5 ? lined : wood), solid: false, seed: 0.1 + 0.13 * j }); // prettier-ignore
      }
    for (const e of [-1, 1]) {
      const p = skin(a, 1, e),
        q = skin(c, 1, e);
      stick(b, [p[0], p[1] + 0.03, p[2]], [q[0], q[1] + 0.03, q[2]], 0.045, { ...wood, thin: 1, solid: false });
    }
    // the boards one stands on
    const w0 = wide(a) * 0.72,
      w1 = wide(c) * 0.72;
    if (i && i < SECTIONS - 1)
      b.hex([[-w0, -0.2, (a * LONG) / 2], [w0, -0.2, (a * LONG) / 2], [w1, -0.2, (c * LONG) / 2], [-w1, -0.2, (c * LONG) / 2], [-w0, -0.12, (a * LONG) / 2], [w0, -0.12, (a * LONG) / 2], [w1, -0.12, (c * LONG) / 2], [-w1, -0.12, (c * LONG) / 2]], { ...wood, seed: 0.7, solid: false }); // prettier-ignore
  }
  // keel, stem and stern
  b.block(0, -DRAFT - 0.12, 0, 0.13, 0.2, LONG * 0.94, { ...tar, solid: false });
  stick(b, [0, -DRAFT - 0.05, -LONG * 0.46], [0, 1.5, -LONG * 0.53], 0.085, { ...tar, thin: 0.9, solid: false });
  stick(b, [0, -DRAFT - 0.05, LONG * 0.46], [0, 1.22, LONG * 0.515], 0.085, { ...tar, thin: 0.9, solid: false });
  for (const z of [-2.1, -0.4, 1.5, 2.75]) b.block(0, 0.24, z, wide(z / 4.2) * 1.94, 0.06, 0.3, { ...wood, seed: 0.4, solid: false }); // prettier-ignore
  // the rudder and its tiller
  b.block(0.02, -DRAFT, LONG * 0.515, 0.07, 1.5, 0.42, { ...wood, solid: false });
  stick(b, [0, 0.86, LONG * 0.52], [0.08, 0.8, LONG * 0.36], 0.035, { ...wood, solid: false });
  // what lies in it
  basket(put(b, 0.4, -0.12, 0.5));
  basket(put(b, -0.45, -0.12, 0.75, 1));
  if (h(3) < 0.6) barrel(put(b, -0.3, -0.12, -3), false);
  // and the net, thrown down in a heap
  for (let i = 0; i < 9; i++) b.block(0.1 + 0.55 * (hash(k, i, 1262) - 0.5), -0.12 + 0.04 * i, 2.1 + 0.3 * (hash(k, i, 1263) - 0.5), 0.9 - 0.07 * i, 0.09, 0.6 - 0.04 * i, { ...rag(8), yaw: hash(k, i, 1264) * 3, solid: false }); // prettier-ignore
  if (mast) {
    const z = -1.25,
      H = 6.6,
      dye = rag(SAILS[floor(h(4) * 4)]);
    stick(b, [0, -0.5, z], [0, H, z + 0.32], 0.085, { ...wood, thin: 0.55, solid: false });
    for (const e of [-1, 1]) stick(b, [0, H - 0.5, z + 0.28], [e * 1.3, 0.72, z + 0.9], 0.012, { ...rag(14), thin: 1, solid: false }); // prettier-ignore
    stick(b, [0, H - 0.4, z + 0.28], [0, 1.4, -LONG * 0.51], 0.012, { ...rag(14), thin: 1, solid: false });
    if (sail === 'set') {
      // a square of cloth on a slanting yard, filled by the wind from behind and to one side
      const at = (u, v) => {
          const y = 1.15 + v * (4.35 + 1.1 * u),
            w = (u - 0.32) * (3.6 - 0.75 * v),
            belly = 0.62 * sin(PI * min(1, max(0, u))) * sin(PI * (0.12 + 0.8 * v));
          return [w * 0.8 + 0.1, y, z + w * 0.62 - belly + 0.1];
        },
        n = 6;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const L = [at(i / n, j / n), at((i + 1) / n, j / n), at((i + 1) / n, (j + 1) / n), at(i / n, (j + 1) / n)],
            back = p => [p[0] - 0.012, p[1], p[2] - 0.02];
          b.hex([L[0], L[1], back(L[1]), back(L[0]), L[3], L[2], back(L[2]), back(L[3])], { ...dye, solid: false, seed: 0.3 + 0.05 * i }); // prettier-ignore
        }
      const [p, q] = [at(-0.04, 1.01), at(1.04, 1.01)];
      stick(b, p, q, 0.06, { ...wood, thin: 0.7, solid: false });
      stick(b, at(1, 0), [0.7, 0.8, 2.6], 0.014, { ...rag(14), thin: 1, solid: false });
    } else {
      // the yard lies along the boat with the sail rolled round it
      stick(b, [0.25, 0.95, -2.9], [0.3, 1.3, 2.6], 0.06, { ...wood, thin: 0.7, solid: false });
      for (let i = 0; i < 9; i++) {
        const t = i / 9,
          Z = -2.5 + 4.6 * t;
        b.block(0.26 + 0.05 * sin(i * 2.1), 0.84 + 0.055 * i * 0.6, Z, 0.3 + 0.05 * sin(i * 1.7), 0.27, 0.56, { ...dye, roll: 0.2 * sin(i), pitch: -0.06, solid: false }); // prettier-ignore
      }
    }
  }
  b.block(0, 0.75, -LONG * 0.47, 0.1, 0.1, 0.4, { mat: IRON, solid: false });
  // what one bumps into: its two sides and its ends
  for (const e of [-1, 1]) b.solidOnly([[e * 1.1, -0.6, -2.6], [e * 1.45, -0.6, -2.6], [e * 1.45, -0.6, 2.6], [e * 1.1, -0.6, 2.6], [e * 1.1, 0.7, -2.6], [e * 1.45, 0.7, -2.6], [e * 1.45, 0.7, 2.6], [e * 1.1, 0.7, 2.6]]); // prettier-ignore
  for (const e of [-1, 1]) b.solidOnly([[-0.7, -0.6, e * 2.6], [0.7, -0.6, e * 2.6], [0.2, -0.6, e * 4.1], [-0.2, -0.6, e * 4.1], [-1.1, 0.8, e * 2.6], [1.1, 0.8, e * 2.6], [0.2, 0.9, e * 4.1], [-0.2, 0.9, e * 4.1]]); // prettier-ignore
  return b;
}
