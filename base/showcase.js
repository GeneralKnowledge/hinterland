// The furniture of somebody who keeps small creatures (cabinet.js): a case on legs for what is pinned, a box with a willow grid for what is alive, and two panes with earth between them for ants.
// Here is the wood and the earth of them, drawn with a Mason as household.js draws the rest, and where in them everything has its place. What lives in them is not made of blocks: whoever
// draws the creatures puts them where pin(), pen() and walk() say, in the frame of the piece, its back at +z.
import { bump } from './furniture.js';
import { put, rag, stick } from './goods.js';
import { BURNT, DAUB, EARTH, STONE, WOOD } from './stuff.js';
import { CASE, tunnels } from './cabinet.js';
import { hash } from './random.js';

const { sin, cos, floor, min, max, hypot, atan2 } = Math,
  w = { mat: WOOD, solid: false },
  q = (k, i) => hash(floor(k * 9973), i, 2093);

// ------------------------------------------------------------------ the case: a tray that leans towards whoever stands before it
export const LEAN = 0.5;
const TRAY = { W: 1, D: 0.6, y: 0.9 },
  ACROSS = 4,
  // (x, v) on the tray, h over it
  on = (x, v, h = 0) => [x, TRAY.y + v * sin(LEAN) + h * cos(LEAN), v * cos(LEAN) - h * sin(LEAN)];
const row = i => 0.19 - 0.175 * floor(i / ACROSS);
// Where the i-th of them is pinned: [x, y, z].
export const pin = i => on(((i % ACROSS) - (ACROSS - 1) / 2) * 0.23, row(i), 0.03); // prettier-ignore
export function specimens(b, k, who, p) {
  const { W, D } = TRAY,
    board = (x, v, h, a, t, d, m) => b.block(...on(x, v, h), a, t, d, { ...m, pitch: -LEAN });
  bump(b, -W / 2, W / 2, 0, TRAY.y, -D / 2, D / 2);
  board(0, 0, -0.03, W, 0.03, D, { ...w, seed: q(k, 1) });
  board(0, 0, 0, W - 0.07, 0.008, D - 0.07, rag(5, { seed: q(k, 2) })); // linen, washed often
  for (const e of [-1, 1]) {
    board(0, e * (D / 2 - 0.018), 0, W, 0.06, 0.036, { ...w, seed: q(k, 3 + e) });
    board(e * (W / 2 - 0.018), 0, 0, 0.036, 0.06, D - 0.07, { ...w, seed: q(k, 6 + e) });
    for (const v of [-1, 1]) {
      const [x, y, z] = on(e * (W / 2 - 0.07), v * (D / 2 - 0.07), -0.03);
      stick(b, [x + e * 0.02, 0, z + v * 0.03], [x, y, z], 0.024, { ...w, seed: q(k, 9 + e + 3 * v) });
    }
    stick(b, [e * (W / 2 - 0.06), 0.3, -0.22], [e * (W / 2 - 0.06), 0.3, 0.22], 0.016, { ...w, seed: q(k, 16 + e) }); // prettier-ignore
  }
  // under each a strip with what it is, for whoever can read
  for (let i = 0; i < min(CASE, p.keeps?.length ?? 0); i++) {
    const [x] = pin(i);
    board(x, row(i) - 0.07, 0.009, 0.07, 0.002, 0.018, { mat: DAUB, solid: false, seed: 0.9 }); // prettier-ignore
  }
}

// ------------------------------------------------------------------ the box
const PEN = { W: 0.96, D: 0.52, y: 0.5, H: 0.26 };
export const pen = { x: PEN.W / 2 - 0.1, z: PEN.D / 2 - 0.09, y: PEN.y + 0.035 };
export function box(b, k, who, p) {
  const { W, D, y, H } = PEN;
  bump(b, -W / 2, W / 2, 0, y + H, -D / 2, D / 2);
  b.block(0, y - 0.03, 0, W, 0.03, D, { ...w, seed: q(k, 1) });
  b.block(0, y, 0, W - 0.05, 0.03, D - 0.05, { mat: DAUB, solid: false, seed: q(k, 2) }); // pale clay: on dark earth a spider cannot be found
  b.block(0, y, D / 2 - 0.015, W, H, 0.03, { ...w, seed: q(k, 3) });
  for (const e of [-1, 1]) {
    b.block(e * (W / 2 - 0.015), y, 0, 0.03, H, D, { ...w, seed: q(k, 4 + e) });
    for (const v of [-1, 1]) stick(b, [e * (W / 2 - 0.05) + e * 0.02, 0, v * (D / 2 - 0.06)], [e * (W / 2 - 0.06), y - 0.02, v * (D / 2 - 0.07)], 0.026, { ...w, seed: q(k, 7 + e + 3 * v) }); // prettier-ignore
  }
  // willow in front, and across the top, near enough together for a frog and not for a finger
  b.block(0, y, -D / 2 + 0.012, W, 0.05, 0.024, { ...w, seed: q(k, 14) });
  b.block(0, y + H - 0.03, -D / 2 + 0.012, W, 0.03, 0.024, { ...w, seed: q(k, 15) });
  for (let i = 1; i < 16; i++) {
    const x = (i / 16 - 0.5) * (W - 0.03);
    stick(b, [x, y + 0.04, -D / 2 + 0.012], [x + 0.012 * (q(k, 20 + i) - 0.5), y + H - 0.02, -D / 2 + 0.012], 0.0045, { ...w, seed: q(k, 40 + i) }); // prettier-ignore
  }
  for (let i = 1; i < 8; i++)
    stick(b, [(i / 8 - 0.5) * W, y + H, -D / 2], [(i / 8 - 0.5) * W, y + H + 0.01, D / 2], 0.0045, { ...w, seed: q(k, 60 + i) }); // prettier-ignore
  if (!p.keeps?.length) return;
  // a dish of water, a stone to lie on, and something to lie under
  b.block(-W / 2 + 0.16, y + 0.03, D / 2 - 0.13, 0.15, 0.03, 0.12, {
    mat: STONE,
    solid: false,
    tx: 1.15,
    tz: 1.15,
  });
  b.block(W / 2 - 0.2, y + 0.025, D / 2 - 0.12, 0.2, 0.045, 0.13, { mat: EARTH, solid: false, yaw: 0.4, tx: 0.7, tz: 0.7, seed: 0.2 }); // prettier-ignore
  put(b, 0.05, y + 0.03, D / 2 - 0.1, 0.5).block(0, 0, 0, 0.2, 0.05, 0.1, { ...w, seed: q(k, 80), tz: 0.4 });
}

// ------------------------------------------------------------------ ants, between two panes
const SLAB = { W: 0.86, H: 0.56, y: 0.72, t: 0.07 },
  known = new Map(),
  digs = k => {
    if (known.size > 20) known.clear();
    if (!known.has(k)) known.set(k, tunnels(k));
    return known.get(k);
  },
  face = ([x, y]) => [(x - 0.5) * SLAB.W, SLAB.y + y * SLAB.H, -SLAB.t / 2 - 0.004];
// How many of their ways can be seen.
export const dug = p => (p.colony ? digs(p.k).filter(o => o.n < max(0.06, p.colony.dug)).length : 0);
export function ants(b, k, who, p) {
  const { W, H, y, t } = SLAB;
  bump(b, -W / 2, W / 2, 0, y + H, -0.17, 0.17);
  for (const e of [-1, 1]) {
    b.block(e * (W / 2 + 0.02), y - 0.04, 0, 0.04, H + 0.1, t + 0.04, { ...w, seed: q(k, 1 + e) });
    for (const v of [-1, 1]) stick(b, [e * (W / 2 - 0.03), 0, v * 0.15], [e * (W / 2 - 0.03), y - 0.03, v * 0.03], 0.024, { ...w, seed: q(k, 4 + e + 3 * v) }); // prettier-ignore
  }
  b.block(0, y - 0.04, 0, W, 0.04, t + 0.04, { ...w, seed: q(k, 11) });
  b.block(0, 0.3, 0, W - 0.1, 0.03, 0.03, { ...w, seed: q(k, 12) });
  b.block(0, y, 0, W, H * 0.95, t, { mat: EARTH, solid: false, seed: q(k, 13) });
  if (!p.colony) return;
  for (const o of digs(k).slice(0, dug(p))) {
    const [a, c] = [face(o.a), face(o.b)],
      L = hypot(c[0] - a[0], c[1] - a[1]),
      r = 0.011;
    // (roll turns x towards y)
    b.block((a[0] + c[0]) / 2 + r * sin(atan2(c[1] - a[1], c[0] - a[0])), (a[1] + c[1]) / 2 - r * cos(atan2(c[1] - a[1], c[0] - a[0])), a[2], L + 0.012, 2 * r, 0.004, { mat: BURNT, solid: false, roll: atan2(c[1] - a[1], c[0] - a[0]), seed: 0.3 }); // prettier-ignore
    // a room, rounded by three that lie across one another
    if (o.r)
      for (const [W, H, n] of [[2.4, 0.022, 0], [1.9, 0.036, 1], [1.2, 0.046, 2]])
        b.block(c[0], c[1] - H / 2, c[2] - 0.0004 * (1 + n), o.r * W, H, 0.004, { mat: BURNT, solid: false, seed: 0.3 }); // prettier-ignore
  }
  // what they have carried up
  b.block(face(digs(k)[0].a)[0], y + H * 0.94, 0, 0.16 + 0.2 * p.colony.dug, 0.02 + 0.03 * p.colony.dug, t * 0.9, { mat: EARTH, solid: false, tx: 0.3, tz: 0.4, seed: 0.7 }); // prettier-ignore
}
// Where the i-th ant of a box is at a time in seconds: [x, y, z, which way it goes round z]. Each goes down to the end of one of the ways, and comes back.
export function walk(p, i, time) {
  const l = digs(p.k),
    n = dug(p),
    end = floor(q(p.k, 100 + i) * n),
    way = [];
  for (let j = end; j >= 0; j = l[j].of) way.unshift(l[j]);
  const long = way.map(o => hypot((o.b[0] - o.a[0]) * SLAB.W, (o.b[1] - o.a[1]) * SLAB.H)),
    all = long.reduce((s, v) => s + v, 0),
    pace = 0.016 + 0.014 * q(p.k, 300 + i),
    u = (time * pace + q(p.k, 500 + i) * 2 * all) % (2 * all),
    back = u > all;
  let d = back ? 2 * all - u : u,
    j = 0;
  while (j < way.length - 1 && d > long[j]) d -= long[j++];
  const o = way[j],
    f = min(1, d / long[j]),
    a = face(o.a),
    c = face(o.b),
    turn = atan2(c[1] - a[1], c[0] - a[0]) + (back ? 3.1416 : 0),
    side = 0.005 * (back ? 1 : -1); // they keep to one side, like anybody
  return [a[0] + (c[0] - a[0]) * f - side * sin(turn), a[1] + (c[1] - a[1]) * f + side * cos(turn), a[2] - 0.004, turn]; // prettier-ignore
}
// The net: a hazel stick along -z with a hoop at the end of it, and an old shirt. In the frame of the hand that holds it.
export const POLE = 1.25,
  HOOP = 0.19;
export function net(b) {
  stick(b, [0, 0, 0.3], [0, 0, -POLE + HOOP], 0.012, w);
  const at = (i, r) => [sin((i / 10) * 6.2832) * r, 0, -POLE - cos((i / 10) * 6.2832) * r];
  for (let i = 0; i < 10; i++) stick(b, at(i, HOOP), at(i + 1, HOOP), 0.007, w);
  for (let i = 0; i < 10; i++) {
    const [a, c] = [at(i + 0.5, HOOP * 0.93), at(i + 0.5, HOOP * 0.45)],
      turn = -((i + 0.5) / 10) * 6.2832;
    b.block((a[0] + c[0]) / 2, 0.125, (a[2] + c[2]) / 2, 0.112, 0.004, 0.27, { ...rag(5), yaw: turn, pitch: -1.15 }); // prettier-ignore
  }
  b.block(0, 0.245, -POLE, 0.155, 0.006, 0.155, rag(5));
}
