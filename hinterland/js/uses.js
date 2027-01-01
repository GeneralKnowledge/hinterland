// What one sees from the street of the work done in the rooms between the houses (infill.js, USES): a counter let down, casks, wet cloth, a fire at the back.
// Drawn against the front, in its own frame: x along the wall from one corner, z out of the street into the wall, the ground at 0. Nothing stands out
// further than somebody's elbow, because the ways here have no room for more; what is wider hangs over people's heads.
import { WOOD, IRON, STRAW, DAUB, GLOW, BURNT } from 'base/homes.js';
import { put, stick, sack, bucket, rag } from 'base/goods.js';
import { cask, woven, FRUIT } from 'base/stores.js';
import { sign } from 'base/oldways.js';
import { USES } from './infill.js';

const { floor, min, max, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  dark = { mat: BURNT, seed: 0.2, ...no };
// Boards over an opening: as wide as W, from y0 to y1; open: whether one looks in.
const hole = (f, x, W, y0, y1, mat = dark) => {
  f.block(x, y0, -0.03, W, y1 - y0, 0.08, mat);
  for (const e of [-1, 1]) f.block(x + (e * W) / 2, y0 - 0.06, -0.06, 0.1, y1 - y0 + 0.12, 0.12, w);
  f.block(x, y1, -0.07, W + 0.24, 0.12, 0.14, w);
};
const planks = (f, x, W, y0, y1, q, z = -0.08) => {
  f.block(x, y0, z, W, y1 - y0, 0.06, { ...w, course: 0.24, seed: q(40) });
  for (const v of [0.2, 0.78]) f.block(x, y0 + v * (y1 - y0), z - 0.05, W * 0.94, 0.11, 0.05, { ...w, seed: q(41) }); // prettier-ignore
};
// A counter: the lower shutter let down on two chains, the upper one held up by a stick, and what is for sale on it.
function counter(f, x, W, q, dyes, what) {
  hole(f, x, W, 0.92, 1.95);
  f.block(x, 0.88, -0.24, W, 0.06, 0.46, { ...w, course: 0.23 });
  for (const e of [-1, 1]) stick(f, [x + (e * W) / 2.1, 0.92, -0.44], [x + (e * W) / 2.1, 1.7, -0.06], 0.012, { mat: IRON, ...no }); // prettier-ignore
  const cloth = q(1) < 0.55;
  f.block(x, 2.02, -0.42, W + 0.1, 0.05, 0.85, { ...(cloth ? rag(dyes[floor(q(2) * dyes.length)]) : w), pitch: -0.3, ...no }); // prettier-ignore
  const n = max(2, floor(W / 0.42));
  for (let i = 0; i < n; i++) {
    const p = put(f, x - W / 2 + ((i + 0.5) * W) / n, 0.94, -0.25, 0.6 * (q(50 + i) - 0.5));
    if (q(60 + i) < 0.15) continue;
    if (what === 'food') woven(p, q(70 + i), { form: ['punnet', 'flat', 'trug'][floor(3 * q(75 + i))], holds: FRUIT.autumn[floor(3 * q(80 + i))], size: 0.75, plain: true }); // prettier-ignore
    else if (what === 'bread') p.block(0, 0, 0, 0.3, 0.13, 0.2, { ...rag(0), tx: 0.7, tz: 0.6 }).block(0.04, 0.12, 0.02, 0.26, 0.11, 0.18, { ...rag(14), tx: 0.6, tz: 0.6 }); // prettier-ignore
    else if (q(3) < 0.5) p.block(0, 0, 0, 0.32, 0.08 + 0.18 * q(85 + i), 0.3, rag(dyes[floor(q(90 + i) * dyes.length)])); // prettier-ignore
    else p.block(0, 0, 0, 0.17, 0.16 + 0.1 * q(85 + i), 0.17, { mat: DAUB, ...no, tx: 1.35, tz: 1.35 }).block(0, 0.16 + 0.1 * q(85 + i), 0, 0.22, 0.1, 0.22, { mat: DAUB, ...no, tx: 0.55, tz: 0.55 }); // prettier-ignore
  }
}
const DRAW = {
  // two leaves of a door that is wider than it is high, and over it a beam to haul things up with
  store(b, f, { x, W, q, H, floors }) {
    const D = min(W - 0.1, 1.5);
    if (D > 0.9) {
      planks(f, x, D, 0, 1.75, q);
      f.block(x, 0, -0.13, 0.05, 1.75, 0.04, dark);
      f.block(x, 0.85, -0.15, D * 0.7, 0.1, 0.07, { mat: q(5) < 0.5 ? IRON : WOOD, ...no });
    }
    if (floors > 1) {
      planks(f, x, min(1.1, W), H + 0.15, H + 1.65, q);
      f.block(x, H + 1.95, -0.55, 0.14, 0.14, 1.3, w);
      stick(f, [x, H + 1.95, -1.05], [x + 0.03, q(6) < 0.5 ? 1.9 : H + 0.7, -1.05], 0.015, {
        mat: STRAW,
        ...no,
      });
      if (q(6) < 0.5) sack(put(f, x, 1.45, -1.05), 5);
    }
  },
  shop: (b, f, o) => counter(f, o.x, min(o.W - 0.1, 1.9), o.q, o.dyes, 'goods'),
  // the upper half of the door stands open, and there is straw on the sill
  stable(b, f, { x, W, q }) {
    const D = min(W - 0.1, 1.3);
    hole(f, x, D, 0, 2.05);
    planks(f, x, D, 0, 1.1, q, -0.12);
    for (let i = 0; i < 5; i++) f.block(x + (q(10 + i) - 0.5) * W, -0.02, -0.14 - 0.14 * q(20 + i), 0.45, 0.06, 0.16, { mat: STRAW, ...no, yaw: 3 * q(30 + i) }); // prettier-ignore
    if (W > 1.8) bucket(put(f, x + D / 2 + 0.28, 0, -0.2), q(9) < 0.5);
  },
  cook(b, f, o) {
    const W = min(o.W - 0.1, 1.7);
    counter(f, o.x, W, o.q, o.dyes, o.q(4) < 0.5 ? 'bread' : 'food');
    f.block(o.x + 0.15, 1.02, -0.05, 0.6, 0.38, 0.09, { mat: GLOW, seed: o.q(8), ...no, tx: 0.7 });
  },
  // a few together, wherever they were rolled to
  cooper(b, f, { x, W, q }) {
    const n = min(4, floor(W / 0.62)),
      from = x - W / 2 + 0.32 + q(9) * (W - n * 0.62);
    for (let i = 0; i < n; i++) if (q(40 + i) < 0.8) cask(put(f, from + i * 0.62 + 0.1 * (q(50 + i) - 0.5), 0, -0.3 - 0.06 * q(60 + i), PI + q(70 + i)), q(10 + i), { holds: ['water', 'beer', 'meal'][floor(3 * q(20 + i))], solid: false, plain: true, high: 0.62 + 0.2 * q(80 + i) }); // prettier-ignore
  },
  // lengths of cloth over a pole, up where they get the wind
  weaver: (b, f, o) => hung(f, o, min(o.H - 0.1, 2.55), 0.45, 1),
  // the same, wet, one colour next to another and nearly across the way
  dyer(b, f, o) {
    hung(f, o, min(o.H, 3.1), 0.8, 1.6);
    f.block(o.x, 0, -0.26, 0.6, 0.62, 0.5, { mat: WOOD, ...no, tx: 1.15, course: 0.2 });
    f.block(o.x, 0.55, -0.26, 0.5, 0.04, 0.4, rag(o.dyes[floor(o.q(11) * o.dyes.length)]));
  },
  smith(b, f, { x, W, q }) {
    const D = min(W - 0.1, 2);
    hole(f, x, D, 0, 1.95);
    f.block(x - D * 0.2, 0.7, -0.06, 0.55, 0.35, 0.08, { mat: GLOW, seed: q(8), ...no });
    f.block(x + D * 0.25, 0, -0.2, 0.36, 0.55, 0.32, { ...w, seed: 0.3 });
    f.block(x + D * 0.25, 0.55, -0.2, 0.5, 0.14, 0.2, { mat: IRON, ...no });
    for (let i = 0; i < 4; i++) f.block(x - D / 2 + 0.2 + i * 0.22, 1.7, -0.14, 0.05, 0.28 + 0.2 * q(12 + i), 0.04, { mat: IRON, ...no }); // prettier-ignore
  },
  wood(b, f, { x, W, q }) {
    const H = 0.9 + 0.8 * q(7),
      n = floor(W / 0.2);
    f.block(x, 0, -0.1, W - 0.1, H - 0.08, 0.24, { ...w, course: 0.2, seed: 0.35 });
    for (let j = 0; j * 0.19 < H; j++) for (let i = 0; i < n; i++) if (j * 0.19 < H - 0.35 || q(200 + i + j * 31) < 0.6) f.block(x - W / 2 + 0.14 + i * 0.2 + 0.06 * (j % 2), j * 0.185, -0.2 - 0.05 * q(100 + i + j * 31), 0.15, 0.15, 0.14, { ...w, seed: q(300 + i + j * 31) }); // prettier-ignore
  },
  privy(b, f, { x, q, H }) {
    f.block(x, min(H - 0.35, 1.9), -0.04, 0.42, 0.2, 0.05, dark);
    if (q(3) < 0.5) bucket(put(f, x, 0, -0.2), false);
  },
  coop(b, f, { x, W, q }) {
    const D = min(1.4, W - 0.1);
    hole(f, x, D, 0.35, 1.1);
    for (let i = 0; i < D / 0.16; i++)
      f.block(x - D / 2 + 0.1 + i * 0.16, 0.35, -0.09, 0.035, 0.75, 0.035, w);
    stick(f, [x + D * 0.3, 0.38, -0.08], [x + D * 0.45, 0, -0.34], 0.05, w);
    for (let i = 0; i < 3; i++) f.block(x + (q(10 + i) - 0.5) * W, 0, -0.25, 0.3, 0.05, 0.12, { mat: STRAW, ...no, yaw: i }); // prettier-ignore
  },
  bath(b, f, { x, W, q }) {
    f.block(x, 1.5, -0.05, min(1, W), 0.35, 0.08, { mat: GLOW, seed: q(5), ...no });
    bucket(put(f, x - W / 3, 0, -0.2), true);
    bucket(put(f, x - W / 3 + 0.36, 0, -0.18), true);
  },
};
function hung(f, { x, W, q, dyes }, y, out, long) {
  const L = min(W, 3);
  for (const e of [-1, 1])
    stick(f, [x + (e * L) / 2, y + 0.1, 0.05], [x + (e * L) / 2, y, -out - 0.1], 0.03, w);
  stick(f, [x - L / 2 - 0.1, y, -out], [x + L / 2 + 0.1, y + 0.04, -out], 0.025, w);
  for (let u = -L / 2 + 0.3, i = 0; u < L / 2 - 0.1; i++) {
    const wide = 0.45 + 0.35 * q(10 + i),
      deep = min(y - 1.95, long * (0.6 + 0.6 * q(20 + i)));
    if (q(30 + i) < 0.85) f.block(x + u + 0.1, y - deep, -out, wide - 0.06, deep, 0.03, rag(dyes[floor(q(40 + i) * dyes.length)])); // prettier-ignore
    u += wide;
  }
}
const SIGNS = { cook: 'loaf', cooper: 'jug', weaver: 'shears', smith: 'hammer' };
// f: the wall's own frame. L: how long it is; door: [from, to] along it; H: how high the ground floor is.
export function ply(b, f, { use, L, door, H, floors, q, dyes, k }) {
  // the longer of the two pieces beside the door
  const [x0, x1] = door[0] > L - door[1] ? [0.12, door[0] - 0.12] : [door[1] + 0.12, L - 0.12],
    W = x1 - x0,
    what = USES[use];
  if (W < 0.75) return;
  DRAW[what]?.(b, f, { x: (x0 + x1) / 2, W, q, H, floors, dyes });
  if (SIGNS[what] && (floors > 1 || H > 2.8) && q(400) < 0.4) sign(put(f, (door[0] + door[1]) / 2, 0, 0), SIGNS[what], 2.55, k);
}
