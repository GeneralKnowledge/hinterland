// What makes a room somebody's: beds and cradles, cloths and herbs, fruit in a bowl, toys, a shrine, the tools of a trade, and small things kept for
// no reason. Beside furniture.js, and built as that is: with a Mason, on y 0 with the front to -z, and k says which piece it is. What hangs on a wall has
// the wall at z 0 behind it, what hangs from the ceiling hangs from y 0 downwards. household.js puts all of it together.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, BURNT, GLOW, STRAW, IRON, OLD } from './homes.js';
import * as F from './furniture.js';
import { billets } from './goods.js';
import { simpler } from './pen.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  C = { mat: DAUB, ...no }, // clay, and linen that was never dyed
  T = { mat: STRAW, ...no },
  { put, stick, drum, rag } = F,
  { sin, cos, PI, floor, max, min } = Math,
  q = (k, i) => hash(floor(k * 7919) + i, i * 3 + 2, 1971),
  off = (k, i, by) => (q(k, i) - 0.5) * 2 * by,
  pick = (l, u) => l[min(l.length - 1, floor(u * l.length))],
  bump = (b, x0, x1, y0, y1, z0, z1) =>
    b.solidOnly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]); // prettier-ignore
// Dyes by their number in DYES (homes.js).
export const DYE = { ochre: 0, slate: 1, moss: 2, madder: 3, indigo: 4, bone: 5, plum: 6, teal: 7, soot: 8, clay: 9, olive: 10, rust: 11, ash: 12, wine: 13, straw: 14 }; // prettier-ignore

// ------------------------------------------------------------------ to sleep in
// A sack of straw on the floor with a blanket, as it was left this morning.
export function pallet(b, k = 0, L = 1.7, dye = 9) {
  b.block(0, 0, 0, 0.78, 0.13, L, { ...rag(DYE.straw), seed: q(k, 1), tx: 0.94, tz: 0.96 });
  b.block(off(k, 2, 0.05), 0.12, -0.12 - 0.1 * q(k, 3), 0.8, 0.07, L * 0.66, { ...rag(dye), tx: 0.92, tz: 0.9, yaw: off(k, 4, 0.12) }); // prettier-ignore
  b.block(off(k, 5, 0.08), 0.13, L / 2 - 0.2, 0.44, 0.09, 0.26, { ...rag(DYE.bone), tx: 0.8, tz: 0.7 });
}
// A bed for two with a chest of drawers' worth of blankets; with `rich`, posts and curtains.
export function greatBed(b, k = 0, dye = 3, rich = false) {
  const W = 1.45,
    L = 1.95;
  for (const x of [-1, 1])
    for (const z of [-1, 1])
      b.block(x * (W / 2 - 0.05), 0, z * (L / 2 - 0.05), 0.09, rich ? 1.95 : z > 0 ? 1.05 : 0.62, 0.09, { ...w, seed: q(k, x + z * 3 + 5) }); // prettier-ignore
  b.block(0, 0.26, 0, W, 0.14, L, { ...w, seed: q(k, 1) });
  b.block(0, 0.4, L / 2 - 0.05, W - 0.1, 0.55, 0.05, { ...w, seed: q(k, 2) });
  b.block(0, 0.38, -0.02, W - 0.12, 0.2, L - 0.14, { ...rag(DYE.bone), tx: 0.97 });
  b.block(0, 0.55, -0.22, W + 0.03, 0.09, L * 0.68, {
    ...rag(dye),
    tx: 0.95,
    tz: 0.97,
    yaw: off(k, 3, 0.03),
  });
  b.block(0, 0.6, -0.62, W + 0.05, 0.06, 0.5, { ...rag(pick([1, 2, 4, 9, 13], q(k, 4))), tx: 0.96, tz: 0.9 });
  for (const e of [-1, 1]) b.block(e * 0.34, 0.56, L / 2 - 0.3, 0.52, 0.12, 0.32, { ...rag(DYE.bone), tx: 0.8, tz: 0.7, yaw: off(k, 6 + e, 0.15) }); // prettier-ignore
  if (rich) {
    b.block(0, 1.95, 0, W + 0.1, 0.05, L + 0.1, { ...w, seed: q(k, 8) });
    b.block(0, 1.72, -L / 2, W + 0.12, 0.24, 0.03, rag(dye));
    for (const x of [-1, 1]) {
      b.block((x * W) / 2, 1.72, 0, 0.03, 0.24, L + 0.1, rag(dye));
      for (const [z, d] of [
        [L / 2 - 0.22, 0.4],
        [-L / 2 + 0.14, 0.24],
      ])
        // prettier-ignore
        b.block((x * W) / 2, 0.15, z, 0.07, 1.6, d, { ...rag(dye), tz: 0.75 });
    }
  }
  bump(b, -W / 2, W / 2, 0, 0.62, -L / 2, L / 2);
}
export function cradle(b, k = 0, dye = 0) {
  for (const e of [-1, 1]) {
    b.block(0, 0.0, e * 0.27, 0.5, 0.06, 0.04, { ...w, tx: 1.1 }); // it rocks
    b.block(0, 0.09, e * 0.33, 0.36, e > 0 ? 0.42 : 0.26, 0.03, { ...w, seed: q(k, 1), tx: 1.15 });
    b.block(e * 0.19, 0.09, 0, 0.025, 0.24, 0.66, { ...w, seed: q(k, 2), roll: -e * 0.14 });
  }
  b.block(0, 0.1, 0, 0.34, 0.12, 0.62, T);
  b.block(0, 0.2, -0.07, 0.36, 0.07, 0.44, { ...rag(dye), tx: 0.85, tz: 0.9 });
  b.block(0, 0.22, 0.22, 0.2, 0.06, 0.13, { ...rag(DYE.bone), tx: 0.7 });
}

// ------------------------------------------------------------------ cloth
// On the floor. Woven in stripes, fringed at both ends; straw or rushes for whoever has no such thing.
export function rug(b, k = 0, W = 1.7, D = 1.15, dyes = [3, 0, 4]) {
  const n = 5 + floor(q(k, 1) * 5);
  for (let i = 0; i < n; i++)
    b.block(-W / 2 + ((i + 0.5) * W) / n, 0, 0, W / n + 0.002, 0.018, D, rag(dyes[(i < n / 2 ? i : n - 1 - i) % dyes.length])); // prettier-ignore
  if (q(k, 2) < 0.6) b.block(0, 0.004, 0, W * 0.34, 0.019, D * 0.5, { ...rag(dyes[1]), yaw: PI / 4 });
  for (const e of [-1, 1]) for (let i = 0; i < 8; i++) b.block(e * (W / 2 + 0.03), 0, -D / 2 + ((i + 0.5) * D) / 8, 0.07, 0.01, 0.025, rag(DYE.bone)); // prettier-ignore
}
export function rushes(b, k = 0, W = 2, D = 2, n = 26) {
  for (let i = 0; i < n; i++)
    b.block(off(k, i, W / 2), 0.002 + 0.0015 * (i % 4), off(k, 40 + i, D / 2), 0.35 + 0.3 * q(k, 80 + i), 0.008, 0.02 + 0.03 * q(k, 120 + i), { ...T, yaw: q(k, 160 + i) * 6, seed: q(k, 200 + i) }); // prettier-ignore
}
// Hung on the wall, with a pattern somebody took a winter over.
export function hanging(b, k = 0, W = 1.1, H = 1.2, dyes = [3, 0, 5], sign = 0) {
  stick(b, [-W / 2 - 0.08, 1.9, -0.05], [W / 2 + 0.08, 1.9 + off(k, 1, 0.02), -0.05], 0.014);
  b.block(0, 1.9 - H, -0.045, W, H, 0.018, { ...rag(dyes[0]), glyph: sign ? sign + 1 : -1, tx: 0.98 });
  for (let i = 0; i < 2; i++) b.block(0, 1.9 - H + (i ? H - 0.2 : 0.06), -0.057, W, 0.1, 0.01, rag(dyes[1]));
  if (!sign)
    for (let i = 0; i < 3; i++)
      b.block((i - 1) * W * 0.3, 1.9 - H * 0.62, -0.057, W * 0.17, W * 0.17, 0.01, { ...rag(dyes[2]), roll: q(k, 3) < 0.5 ? PI / 4 : 0 }); // prettier-ignore
}
// A line from (x0) to (x1) with washing on it: a shirt or a pair of hose for everybody in the house. y 0 is the line.
export function washing(b, k = 0, L = 2, sizes = [1, 1, 0.6], dyes = [5, 5, 9, 12]) {
  stick(b, [-L / 2, 0.03, 0], [0, -0.03, 0], 0.006, T);
  stick(b, [0, -0.03, 0], [L / 2, 0.03, 0], 0.006, T);
  const n = min(sizes.length + 1, floor(L / 0.42));
  for (let i = 0; i < n; i++) {
    const s = sizes[i % sizes.length],
      x = -L / 2 + ((i + 0.5) * L) / n,
      m = rag(dyes[floor(q(k, i) * dyes.length)]),
      kind = q(k, 20 + i);
    if (kind < 0.5) {
      b.block(x, -0.66 * s, 0, 0.36 * s, 0.64 * s, 0.03, { ...m, tx: 0.9 });
      for (const e of [-1, 1]) b.block(x + e * 0.24 * s, -0.42 * s, 0, 0.14 * s, 0.4 * s, 0.025, { ...m, roll: e * 0.2 }); // prettier-ignore
    } else if (kind < 0.75)
      for (const e of [-1, 1]) b.block(x + e * 0.08 * s, -0.75 * s, 0, 0.12 * s, 0.74 * s, 0.025, { ...m, tx: 1.15 }); // prettier-ignore
    else b.block(x, -0.45, 0, 0.36, 0.44, 0.012, m);
  }
}
export function folded(b, k = 0, n = 3) {
  for (let i = 0; i < n; i++)
    b.block(off(k, i, 0.02), i * 0.05, 0, 0.34 - 0.02 * i, 0.05, 0.26, { ...rag(floor(q(k, 9 + i) * 15)), yaw: off(k, 20 + i, 0.12) }); // prettier-ignore
}
// Before a window or a bed: gathered to one side, on a stick.
export function curtain(b, k = 0, W = 0.8, H = 0.9, dye = 5) {
  stick(b, [-W / 2 - 0.1, 0, 0], [W / 2 + 0.1, 0, 0], 0.01);
  const e = q(k, 1) < 0.5 ? -1 : 1;
  for (let i = 0; i < 4; i++)
    b.block(e * (W / 2 - 0.03 - i * 0.055), -H * (1 - 0.02 * i), 0.012 * (i % 2 ? 1 : -1), 0.06, H, 0.03, { ...rag(dye), tx: 0.8 }); // prettier-ignore
}

// ------------------------------------------------------------------ to eat, as the year gives it
const ball = (b, x, y, z, r, m) => b.block(x, y, z, r * 2, r * 1.8, r * 2, { ...m, tx: 0.62, tz: 0.62 }) && b;
// Each: how one looks, lying at (0, 0, 0); s: how large.
const FRUIT = {
  apple: (b, k) => ball(b, 0, 0, 0, 0.036, rag(pick([DYE.madder, DYE.rust, DYE.olive], q(k, 1)))),
  pear: (b, k) => {
    ball(b, 0, 0, 0, 0.034, rag(pick([DYE.olive, DYE.ochre], q(k, 1))));
    b.block(0, 0.045, 0, 0.032, 0.045, 0.032, { ...rag(DYE.olive), tx: 0.5, tz: 0.5 });
  },
  plum: b => ball(b, 0, 0, 0, 0.022, rag(DYE.plum)),
  cherry: b => ball(b, 0, 0, 0, 0.013, rag(DYE.wine)),
  grapes: (b, k) => {
    for (let i = 0; i < 9; i++) ball(b, off(k, i, 0.04), 0.012 * (i % 3), off(k, 20 + i, 0.03), 0.014, rag(DYE.plum)); // prettier-ignore
  },
  egg: b => ball(b, 0, 0, 0, 0.024, rag(DYE.bone)),
  nut: b => ball(b, 0, 0, 0, 0.014, { ...w, seed: 0.3 }),
  turnip: b => {
    ball(b, 0, 0, 0, 0.045, rag(DYE.bone));
    b.block(0, 0.07, 0, 0.02, 0.09, 0.05, { ...rag(DYE.moss), tx: 1.8 });
  },
  leek: b => {
    stick(b, [0, 0.02, 0.12], [0, 0.025, -0.05], 0.016, rag(DYE.bone));
    b.block(0, 0.01, -0.15, 0.07, 0.02, 0.2, rag(DYE.moss));
  },
  fig: b => ball(b, 0, 0, 0, 0.025, rag(DYE.plum)),
  date: b => ball(b, 0, 0, 0, 0.016, rag(DYE.rust)),
  lemon: b => ball(b, 0, 0, 0, 0.028, rag(DYE.ochre)),
  melon: b => ball(b, 0, 0, 0, 0.1, rag(DYE.olive)),
  pumpkin: b => ball(b, 0, 0, 0, 0.13, rag(DYE.rust)),
  mushroom: b => {
    drum(b, [0, 0, 0], [0, 0.03, 0], 0.01, C, 5);
    ball(b, 0, 0.025, 0, 0.025, rag(DYE.clay));
  },
};
// What there is to eat raw in each quarter of the year (0 spring, 1 summer, 2 autumn, 3 winter), in green country and in the sand.
export const GROWS = {
  green: [['egg', 'leek', 'mushroom'], ['cherry', 'plum', 'pear', 'leek'], ['apple', 'pear', 'grapes', 'nut', 'mushroom', 'pumpkin'], ['nut', 'turnip', 'apple']], // prettier-ignore
  sand: [['lemon', 'egg', 'date'], ['fig', 'melon', 'grapes'], ['date', 'fig', 'grapes', 'melon'], ['date', 'lemon', 'nut']], // prettier-ignore
};
export const fruitOf = (sand, season, u) => pick(GROWS[sand ? 'sand' : 'green'][season], u);
// n of them in a heap R wide.
export function heap(b, what, k = 0, n = 6, R = 0.08) {
  const small =
    { cherry: 14, nut: 12, date: 10, egg: 5, melon: 1, pumpkin: 1, grapes: 2, leek: 4 }[what] ?? n;
  for (let i = 0; i < small; i++) {
    const a = i * 2.4,
      r = small < 2 ? 0 : R * Math.sqrt(((i * 7) % small) / small);
    FRUIT[what](put(b, cos(a) * r, i > small * 0.6 ? 0.045 : 0.006, sin(a) * r, q(k, i) * 6), k + i * 0.13);
  }
}
export function fruitBowl(b, what, k = 0) {
  drum(b, [0, 0, 0], [0, 0.07, 0], 0.075, { ...(q(k, 1) < 0.5 ? C : w), seed: q(k, 2), thin: 1.75 });
  heap(put(b, 0, 0.055, 0), what, k, 7, 0.08);
}
export function fruitBasket(b, what, k = 0) {
  drum(b, [0, 0, 0], [0, 0.2, 0], 0.17, { ...T, seed: q(k, 1), thin: 1.25 }, 9);
  heap(put(b, 0, 0.17, 0), what, k, 12, 0.15);
}
export function cheese(b, k = 0) {
  const r = 0.09 + 0.05 * q(k, 1);
  drum(b, [0, 0, 0], [0, 0.07, 0], r, { ...rag(DYE.straw), thin: 1 }, 10);
  if (q(k, 2) < 0.5)
    b.block(r + 0.05, 0, 0.02, 0.09, 0.065, 0.05, { ...rag(DYE.bone), tx: 0.3, yaw: q(k, 3) * 3 });
}

// ------------------------------------------------------------------ hung from the beams; y 0 is the beam
export const HUNG = {
  herbs(b, k) {
    const dye = pick([DYE.moss, DYE.olive, DYE.plum, DYE.ochre], q(k, 1));
    stick(b, [0, 0, 0], [0, -0.12, 0], 0.005, T);
    for (let i = 0; i < 7; i++)
      stick(b, [0, -0.1, 0], [off(k, i, 0.1), -0.36 - 0.12 * q(k, 10 + i), off(k, 20 + i, 0.1)], 0.01, { ...rag(dye), thin: 2.4 }); // prettier-ignore
  },
  onions(b, k) {
    stick(b, [0, 0, 0], [0, -0.55, 0], 0.012, T);
    for (let i = 0; i < 9; i++)
      ball(b, 0.035 * cos(i * 2.2), -0.2 - i * 0.042, 0.035 * sin(i * 2.2), 0.032, rag(q(k, 1) < 0.6 ? DYE.clay : DYE.bone)); // prettier-ignore
  },
  ham(b, k) {
    stick(b, [0, 0, 0], [0, -0.2, 0], 0.006, I);
    b.block(0, -0.62, 0, 0.2, 0.42, 0.13, { ...rag(q(k, 1) < 0.5 ? DYE.rust : DYE.clay), tx: 0.35, tz: 0.4 });
  },
  sausages(b, k) {
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.09;
      stick(b, [x - 0.03, 0, 0], [x - 0.012, -0.3 - 0.06 * q(k, i), 0], 0.02, rag(DYE.wine));
      stick(b, [x + 0.03, 0, 0], [x + 0.012, -0.3 - 0.06 * q(k, i), 0], 0.02, rag(DYE.wine));
    }
  },
  fish(b, k) {
    stick(b, [-0.3, -0.06, 0], [0.3, -0.06, 0], 0.01);
    for (let i = 0; i < 5; i++)
      b.block(-0.24 + i * 0.12, -0.36 - 0.05 * q(k, i), 0, 0.025, 0.28, 0.075, { ...rag(DYE.ash), tz: 0.4 });
  },
  apples(b) {
    // rings on a string, for the winter
    stick(b, [-0.4, 0, 0], [0, -0.18, 0], 0.004, T);
    stick(b, [0, -0.18, 0], [0.4, 0, 0], 0.004, T);
    for (let i = 0; i < 11; i++) {
      const u = -0.36 + i * 0.072;
      b.block(u, -0.2 + Math.abs(u) * 0.45, 0, 0.016, 0.06, 0.06, { ...rag(DYE.straw), tx: 0.9 });
    }
  },
  maize(b, k) {
    for (let i = 0; i < 4; i++) stick(b, [off(k, i, 0.03), 0, 0], [off(k, 9 + i, 0.09), -0.3, off(k, 19 + i, 0.05)], 0.02, { ...T, seed: 0.8 }); // prettier-ignore
  },
  pan(b, k) {
    stick(b, [0, 0, 0], [0, -0.3, 0], 0.008, I);
    drum(b, [0, -0.42, -0.02], [0, -0.42, 0.02], 0.13 + 0.04 * q(k, 1), I, 10);
  },
  basket(b, k) {
    stick(b, [0, 0, 0], [0, -0.2, 0], 0.006, T);
    drum(b, [0, -0.44, 0], [0, -0.24, 0], 0.12, { ...T, seed: q(k, 1), thin: 1.3 }, 8);
  },
  charm(b, k) {
    // against whatever comes in at night
    stick(b, [0, 0, 0], [0, -0.3, 0], 0.003, T);
    for (let i = 0; i < 3; i++) b.block(0, -0.14 - i * 0.08, 0, 0.03, 0.04, 0.012, { ...(i % 2 ? rag(DYE.madder) : C), yaw: q(k, i) * 3, roll: 0.7 }); // prettier-ignore
  },
};

// ------------------------------------------------------------------ belief; on a shelf or a chest, y 0 its top
export const SHRINE = {
  sun(b, k) {
    drum(b, [0, 0.2, 0.02], [0, 0.2, -0.01], 0.11, { ...rag(DYE.ochre), seed: 0.9 }, 12);
    for (let i = 0; i < 8; i++) stick(b, [cos(i * 0.785) * 0.12, 0.2 + sin(i * 0.785) * 0.12, 0], [cos(i * 0.785) * 0.18, 0.2 + sin(i * 0.785) * 0.18, 0], 0.008, rag(DYE.ochre)); // prettier-ignore
    b.block(0, 0, 0, 0.14, 0.07, 0.09, { mat: OLD, ...no, seed: q(k, 1) });
  },
  mother(b, k) {
    b.block(0, 0, 0, 0.13, 0.17, 0.09, { mat: OLD, ...no, tx: 0.55, tz: 0.7, seed: q(k, 1) });
    ball(b, 0, 0.165, 0, 0.032, { mat: OLD, ...no });
    b.block(0, 0.05, -0.045, 0.06, 0.06, 0.04, { mat: OLD, ...no, tx: 0.6 });
  },
  beast(b, k) {
    F.rock(put(b, 0, 0, 0, q(k, 1) * 6), 0.09, 3, false);
    for (const e of [-1, 1]) {
      stick(b, [e * 0.02, 0.08, 0], [e * 0.1, 0.2, 0], 0.01, C);
      stick(b, [e * 0.07, 0.15, 0], [e * 0.06, 0.24, -0.02], 0.007, C);
    }
  },
  water(b, k) {
    drum(b, [0, 0, 0], [0, 0.045, 0], 0.07, { ...rag(DYE.teal), thin: 1.6 }, 10);
    for (let i = 0; i < 4; i++) ball(b, off(k, i, 0.14), 0, 0.02 + off(k, 9 + i, 0.05), 0.014, C);
  },
  dead(b, k) {
    // three stones, one for each that was lost, and something they had
    for (let i = 0; i < 3; i++)
      F.rock(put(b, -0.1 + i * 0.09, 0, 0, i), 0.05 - 0.008 * i, i + floor(k * 9), false);
    F.beaker(put(b, 0.18, 0, 0), k);
  },
};
export function shrine(b, faith, k = 0, lit = true) {
  (SHRINE[faith] ?? SHRINE.dead)(b, k);
  for (const e of [-1, 1])
    if (e < 0 || q(k, 30) < 0.5) (lit ? F.candle : F.beaker)(put(b, e * 0.22, 0, -0.03), k + e);
  if (q(k, 31) < 0.6) flowers(put(b, 0.3, 0, 0.01), k);
}
export function flowers(b, k = 0) {
  F.beaker(b, k);
  for (let i = 0; i < 5; i++) {
    const x = off(k, i, 0.07),
      z = off(k, 10 + i, 0.05),
      y = 0.2 + 0.08 * q(k, 20 + i);
    stick(b, [0, 0.07, 0], [x, y, z], 0.004, rag(DYE.moss));
    ball(b, x, y, z, 0.014, rag(pick([DYE.madder, DYE.bone, DYE.ochre, DYE.indigo], q(k, 1))));
  }
}

// ------------------------------------------------------------------ children
export const TOYS = {
  horse(b, k) {
    b.block(0, 0.06, 0, 0.05, 0.05, 0.14, { ...w, seed: q(k, 1) });
    b.block(0, 0.09, -0.08, 0.035, 0.08, 0.04, { ...w, seed: q(k, 1), pitch: 0.4 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) drum(b, [x * 0.032, 0.03, z * 0.05], [x * 0.045, 0.03, z * 0.05], 0.03, { ...w, seed: q(k, 2) }, 8); // prettier-ignore
  },
  doll(b, k) {
    b.block(0, 0, 0, 0.09, 0.035, 0.15, { ...rag(floor(q(k, 1) * 14)), tz: 0.8, tx: 0.7 });
    ball(b, 0, 0.005, 0.1, 0.025, C);
  },
  ball: (b, k) => ball(b, 0, 0, 0, 0.05, rag(floor(q(k, 1) * 14))),
  hoop: b => drum(b, [0, 0, 0], [0, 0.012, 0], 0.22, { ...w, seed: 0.2 }, 14),
  blocks(b, k) {
    for (let i = 0; i < 5; i++) b.block(off(k, i, 0.13), i === 4 ? 0.045 : 0, off(k, 9 + i, 0.1), 0.045, 0.045, 0.045, { ...w, yaw: q(k, 20 + i) * 3, seed: q(k, 30 + i) }); // prettier-ignore
  },
  boat(b, k) {
    b.block(0, 0, 0, 0.06, 0.035, 0.17, { ...w, seed: q(k, 1), tx: 1.3, tz: 1.2 });
    stick(b, [0, 0.03, 0], [0, 0.17, 0], 0.004);
    b.block(0.03, 0.07, 0, 0.06, 0.08, 0.004, { ...rag(DYE.bone), tx: 0.2 });
  },
  sword(b) {
    stick(b, [0, 0.012, 0.16], [0, 0.012, -0.2], 0.012);
    stick(b, [-0.05, 0.012, 0.09], [0.05, 0.012, 0.09], 0.01);
  },
};
export const toy = (b, k) => pick(Object.values(TOYS), q(k, 77))(b, k);
// How tall they were, every year, cut into the door post; x 0 is the post's face.
export function heights(b, k = 0, kids = 2) {
  for (let c = 0; c < min(kids, 4); c++)
    for (
      let i = 0, y = 0.72 + 0.1 * q(k, c);
      i < 4 + 3 * q(k, 9 + c);
      i++, y += 0.05 + 0.05 * q(k, i + c * 9 + 20)
    )
      b.block(-0.03 + c * 0.02, y, -0.004, 0.045, 0.007, 0.006, { mat: BURNT, ...no });
}

// ------------------------------------------------------------------ kept for no reason. On a shelf or a sill, y 0 its top
// What children draw on a wall with a burnt stick: people, a house, a beast, the sun.
export function drawings(b, k = 0, kids = 2) {
  const line = (x, y, u, v) => stick(b, [x, y, -0.006], [u, v, -0.006], 0.0055, { mat: BURNT, ...no }),
    ring = (x, y, r) => {
      for (let i = 0; i < 6; i++) line(x + r * cos(i * 1.047), y + r * sin(i * 1.047), x + r * cos((i + 1) * 1.047), y + r * sin((i + 1) * 1.047)); // prettier-ignore
    },
    WHAT = [
      (x, y) => {
        const h = 0.13 + 0.07 * q(k, x * 50);
        ring(x, y + h + 0.03, 0.028);
        line(x, y + h, x, y + 0.07);
        line(x - 0.05, y + h - 0.02, x + 0.05, y + h - 0.045);
        line(x, y + 0.07, x - 0.035, y);
        line(x, y + 0.07, x + 0.035, y);
      },
      (x, y) => {
        for (const [a, c, d, e] of [[-0.07, 0, -0.07, 0.1], [0.07, 0, 0.07, 0.1], [-0.07, 0, 0.07, 0], [-0.09, 0.09, 0, 0.18], [0.09, 0.09, 0, 0.18]]) line(x + a, y + c, x + d, y + e); // prettier-ignore
      },
      (x, y) => {
        line(x - 0.07, y + 0.08, x + 0.07, y + 0.085);
        for (const e of [-0.065, -0.03, 0.035, 0.065]) line(x + e, y + 0.08, x + e * 1.1, y);
        line(x + 0.07, y + 0.085, x + 0.11, y + 0.13);
        line(x - 0.07, y + 0.08, x - 0.1, y + 0.04);
      },
      (x, y) => {
        ring(x, y + 0.13, 0.035);
        for (let i = 0; i < 5; i++) line(x + 0.05 * cos(i * 1.26), y + 0.13 + 0.05 * sin(i * 1.26), x + 0.08 * cos(i * 1.26), y + 0.13 + 0.08 * sin(i * 1.26)); // prettier-ignore
      },
    ],
    n = min(5, 2 + kids);
  for (let i = 0; i < n; i++)
    WHAT[floor(q(k, 40 + i) * 4)]((i - (n - 1) / 2) * 0.17, 0.48 + 0.24 * q(k, 50 + i));
}
// A row of pegs at a child's height, with what a child wears.
export function lowPegs(b, k = 0, kids = 2) {
  b.block(0, 1.03, 0.0, 0.7, 0.07, 0.025, { ...w, seed: k });
  for (let i = 0, n = min(3, kids); i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.23,
      H = 0.34 + 0.12 * q(k, i);
    stick(b, [x, 1.06, 0], [x, 1.08, -0.07], 0.009);
    b.block(x, 1.05 - H, -0.05, 0.2, H, 0.07, { ...rag(floor(q(k, 5 + i) * 13)), tx: 0.4, tz: 0.5 });
  }
}
// Where the paper of a drawing hangs, for whoever has a picture to put on it: how wide, how high, its upper edge, how crooked. a: high for 1 across.
export function frameOf(k, a, rich = 0) {
  const W = (a > 1 ? 0.36 : 0.46) + 0.08 * q(k, 1) + (rich > 0.7 ? 0.07 : 0);
  return { W, H: W * a, y1: 1.44 + (W * a) / 2, lean: 0.05 * off(k, 2, 1) };
}
// A drawing, held by a peg at the top, or in a frame if they can. d as pen.js has it, simplified until it is what one sees from across the room; a game
// that has the drawing as a picture gives { a, lines: [] } and puts it over the paper itself.
export function picture(b, k, d, rich = 0) {
  const { W, H, y1, lean } = frameOf(k, d.a, rich),
    [c, s] = [cos(lean), sin(lean)],
    at = (u, v, z) => [u * c - (v - y1) * s, y1 + u * s + (v - y1) * c, z];
  const slab = (x0, x1, lo, hi, z0, z1, o) =>
    b.hex([at(x0, lo, z0), at(x1, lo, z0), at(x1, lo, z1), at(x0, lo, z1), at(x0, hi, z0), at(x1, hi, z0), at(x1, hi, z1), at(x0, hi, z1)], { ...no, seed: k, ...o }); // prettier-ignore
  slab(-W / 2, W / 2, y1 - H, y1, -0.007, -0.003, { mat: DAUB });
  if (rich > 0.5 || d.framed) {
    const e = 0.022;
    for (const x of [-1, 1])
      slab((x * W) / 2 - e / 2, (x * W) / 2 + e / 2, y1 - H - e / 2, y1 + e / 2, -0.02, -0.002, w);
    for (const y of [y1 - H, y1])
      slab(-W / 2 - e / 2, W / 2 + e / 2, y - e / 2, y + e / 2, -0.022, -0.002, w);
  } else stick(b, [0, y1 - 0.015, 0], [0, y1 - 0.012, -0.03], 0.006, w);
  // the ink: flat strokes. Seen from the room, left is where x is greater.
  const all = d.lines,
    keep =
      all.length > 260 ? all.filter((l, i) => i < 150 || i % Math.ceil((all.length - 150) / 110) === 0) : all;
  for (const { p, w: thick } of keep) {
    const l = [];
    for (let i = 0; i < p.length; i += 2) l.push([p[i], p[i + 1]]);
    const m = simpler(l, 0.006),
      r = max(0.0009, 0.0011 * thick);
    for (let i = 1; i < m.length; i++) {
      const [x0, v0] = m[i - 1],
        [x1, v1] = m[i],
        L = Math.hypot(x1 - x0, v1 - v0) || 1,
        [ex, ey] = [(-(v1 - v0) / L) * r, ((x1 - x0) / L) * r],
        P = [[x0, v0, 1], [x1, v1, 1], [x1, v1, -1], [x0, v0, -1]].map(([x, v, e]) => at((0.5 - x) * W + ex * e, y1 - v * W - ey * e, -0.0078)); // prettier-ignore
      const up = (P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0]);
      b.flat(up < 0 ? P : P.reverse(), { mat: BURNT });
    }
  }
}
// What a child has drawn on: the pale side of birch bark, or paper that somebody has finished with. It lies on the floor (up: null), or is held to the wall by a splinter as high
// as they reach. As with picture() the drawing itself is laid over it: scrapOf says where.
export const scrapOf = k => {
  const W = 0.25 + 0.09 * q(k, 1);
  return { W, H: 0.74 * W, y1: 0.86 + 0.14 * q(k, 2), lean: 0.22 * off(k, 3, 1), top: 0.0145 };
};
export function scrap(b, k, up = false) {
  const { W, H, y1, lean, top } = scrapOf(k),
    bark = { ...C, seed: k };
  if (up) {
    b.block(0, y1 - H, -0.005, W, H, 0.004, { ...bark, roll: -lean });
    return stick(b, [0, y1 - 0.02, 0], [0, y1 - 0.016, -0.03], 0.005, w);
  }
  b.block(0, top - 0.004, 0, W, 0.0035, H, bark);
  // the burnt stick, where it was dropped
  if (q(k, 5) < 0.45) { const [x, z] = [W * (0.62 + 0.2 * q(k, 6)), H * off(k, 7, 0.8)]; stick(b, [x, 0.008, z], [x + 0.03, 0.008, z + 0.06], 0.006, { mat: BURNT, ...no }); } // prettier-ignore
}
export const TREASURES = {
  shell(b, k) {
    for (let i = 0; i < 4; i++) drum(b, [0.02 * i, 0.03 - 0.004 * i, 0], [0.02 * i + 0.02, 0.028 - 0.004 * i, 0], 0.032 - 0.007 * i, { ...rag(DYE.bone), seed: q(k, i) }, 7); // prettier-ignore
  },
  glass: b => b.block(0, 0, 0, 0.05, 0.09, 0.04, { ...rag(DYE.teal), tx: 0.3, tz: 0.5, roll: 0.2 }),
  tooth: b => stick(b, [0, 0.015, 0], [0.1, 0.05, 0.01], 0.018, { ...C, thin: 0.1 }),
  coin(b, k) {
    for (let i = 0; i < 3; i++) drum(b, [off(k, i, 0.03), 0.004 * i, off(k, 9 + i, 0.03)], [off(k, i, 0.03), 0.004 * i + 0.004, off(k, 9 + i, 0.03)], 0.014, rag(DYE.ochre), 8); // prettier-ignore
  },
  jug(b, k) {
    F.jug(b, k); // broken once, and tied
    drum(b, [0, 0.13, 0], [0, 0.145, 0], 0.086, T, 9);
  },
  bird(b, k) {
    b.block(0, 0.03, 0, 0.035, 0.035, 0.09, { ...w, seed: q(k, 1), tz: 0.4 });
    b.block(0, 0.05, -0.04, 0.025, 0.025, 0.03, { ...w, seed: q(k, 1), tz: 0.3 });
    stick(b, [0, 0, 0], [0, 0.04, 0], 0.004);
  },
  feather: b => b.block(0, 0.0, 0, 0.012, 0.19, 0.03, { ...rag(DYE.ash), roll: 0.35, tz: 0.3 }),
  book(b, k) {
    b.block(0, 0, 0, 0.17, 0.045, 0.22, { ...rag(pick([DYE.wine, DYE.moss, DYE.soot], q(k, 1))), yaw: off(k, 2, 0.4) }); // prettier-ignore
    b.block(0.004, 0.006, 0, 0.17, 0.033, 0.212, { ...C, yaw: off(k, 2, 0.4) });
  },
  comb(b) {
    b.block(0, 0, 0, 0.11, 0.008, 0.02, C);
    for (let i = 0; i < 8; i++) b.block(-0.048 + i * 0.0137, 0, 0.022, 0.006, 0.007, 0.03, C);
  },
  box(b, k) {
    b.block(0, 0, 0, 0.17, 0.09, 0.11, { ...w, seed: q(k, 1) });
    b.block(0, 0.09, 0, 0.175, 0.018, 0.115, { ...w, seed: q(k, 2) });
    b.block(0, 0.06, -0.057, 0.025, 0.035, 0.008, I);
  },
};
export const treasure = (b, k) => pick(Object.values(TREASURES), q(k, 78))(b, k);

// ------------------------------------------------------------------ hearths other than furniture.js's
// A fire in the middle of the floor, for whoever has no chimney.
export function openHearth(b, k = 0, lit = true) {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 2 * PI;
    b.block(cos(a) * 0.5, 0, sin(a) * 0.5, 0.28, 0.13 + 0.07 * q(k, i), 0.2, { mat: STONE, course: -1, ...no, yaw: -a + PI / 2, tx: 0.8, tz: 0.8, seed: q(k, 9 + i) }); // prettier-ignore
  }
  drum(b, [0, 0, 0], [0, 0.035, 0], 0.42, { mat: BURNT, ...no }, 9);
  for (let i = 0; i < 4; i++) stick(b, [cos(i * 1.6 + k) * 0.32, 0.07, sin(i * 1.6 + k) * 0.32], [cos(i * 1.6 + k) * -0.1, 0.15, sin(i * 1.6 + k) * -0.1], 0.04, { mat: BURNT, ...no }); // prettier-ignore
  if (lit)
    for (let i = 0; i < 5; i++)
      b.block(off(k, 20 + i, 0.14), 0.09, off(k, 30 + i, 0.14), 0.11, 0.18 + 0.22 * q(k, 40 + i), 0.1, { mat: GLOW, ...no, tx: 0.1, tz: 0.1, seed: q(k, 50 + i) }); // prettier-ignore
  for (let i = 0; i < 3; i++)
    stick(b, [cos(i * 2.1 + 0.4) * 0.72, 0, sin(i * 2.1 + 0.4) * 0.72], [0, 1.45, 0], 0.02);
  stick(b, [0, 1.42, 0], [0, 0.72, 0], 0.006, I);
  drum(b, [0, 0.44, 0], [0, 0.7, 0], 0.14, { ...I, thin: 1.15 });
  bump(b, -0.5, 0.5, 0, 0.9, -0.5, 0.5);
}
// Of clay, as they are built where wood is dear. The wall is behind it.
export function clayOven(b, k = 0, lit = true) {
  b.block(0, 0, 0.05, 1.3, 0.5, 1.0, { mat: DAUB, seed: q(k, 1) });
  for (let i = 0; i < 4; i++) {
    const r = [0.5, 0.46, 0.35, 0.18][i];
    drum(b, [0, 0.5 + i * 0.16, 0.08], [0, 0.66 + i * 0.16, 0.08], r, { ...C, seed: q(k, 1), thin: [0.92, 0.77, 0.52, 0.4][i] }, 11); // prettier-ignore
  }
  b.block(0, 0.53, -0.4, 0.34, 0.27, 0.12, { mat: BURNT, ...no, tx: 0.7 });
  if (lit) for (let i = 0; i < 3; i++) b.block(-0.08 + i * 0.08, 0.54, -0.47, 0.07, 0.1 + 0.09 * q(k, i), 0.03, { mat: GLOW, ...no, tx: 0.2, tz: 0.2 }); // prettier-ignore
  billets(put(b, 0, 0.0, -0.62), 4, 0.2, floor(k * 9));
  F.jug(put(b, 0.5, 0.5, -0.3), k);
}
// A room warms itself at it: coals in a pan on three legs.
export function brazier(b, k = 0, lit = true) {
  for (let i = 0; i < 3; i++) stick(b, [cos(i * 2.09) * 0.22, 0, sin(i * 2.09) * 0.22], [cos(i * 2.09) * 0.17, 0.42, sin(i * 2.09) * 0.17], 0.012, I); // prettier-ignore
  drum(b, [0, 0.36, 0], [0, 0.46, 0], 0.17, { ...I, thin: 1.4 }, 10);
  for (let i = 0; i < 7; i++) b.block(off(k, i, 0.12), 0.43, off(k, 9 + i, 0.12), 0.08, 0.05, 0.07, { ...(lit && i % 2 ? { mat: GLOW, ...no } : { mat: BURNT, ...no }), yaw: i }); // prettier-ignore
  bump(b, -0.2, 0.2, 0, 0.46, -0.2, 0.2);
}

// ------------------------------------------------------------------ the tools of a trade
// Threads hung with stones, and as much cloth as there is by now. Stands against a wall.
export function loom(b, k = 0, dye = 3) {
  const W = 1.35,
    done = 0.3 + 0.5 * q(k, 1);
  for (const e of [-1, 1]) {
    stick(b, [(e * W) / 2, 0, -0.35], [(e * W) / 2, 1.95, 0.05], 0.045, { ...w, seed: q(k, 2) });
    stick(b, [(e * W) / 2, 0.9, 0.12], [(e * W) / 2, 0.95, -0.38], 0.02);
  }
  stick(b, [-W / 2 - 0.12, 1.9, 0.02], [W / 2 + 0.12, 1.9, 0.02], 0.05, { ...w, seed: q(k, 3), thin: 1 });
  stick(b, [-W / 2 - 0.05, 0.95, -0.36], [W / 2 + 0.05, 0.95, -0.36], 0.018);
  b.hex([[-0.55, 1.88 - done, -0.03], [0.55, 1.88 - done, -0.03], [0.55, 1.88 - done, -0.015], [-0.55, 1.88 - done, -0.015], [-0.55, 1.88, 0], [0.55, 1.88, 0], [0.55, 1.88, 0.015], [-0.55, 1.88, 0.015]], rag(dye)); // prettier-ignore
  b.block(0, 1.88 - done, -0.036, 1.1, 0.05, 0.01, rag(DYE.bone));
  for (let i = 0; i < 16; i++) {
    const x = -0.52 + i * 0.0693;
    stick(b, [x, 0.36, -0.12], [x, 1.88 - done, -0.02], 0.004, { ...C, thin: 1 });
    if (i % 2) b.block(x, 0.27, -0.12, 0.055, 0.09, 0.03, { ...C, seed: q(k, 20 + i) });
  }
  bump(b, -W / 2, W / 2, 0, 1.9, -0.36, 0.08);
}
export function wool(b, k = 0) {
  drum(b, [0, 0, 0], [0, 0.22, 0], 0.18, { ...T, seed: q(k, 1), thin: 1.2 }, 9);
  for (let i = 0; i < 6; i++) ball(b, off(k, i, 0.12), 0.17 + 0.03 * (i % 2), off(k, 9 + i, 0.12), 0.06, rag(pick([5, 5, 3, 4, 0, 2], q(k, 20 + i)))); // prettier-ignore
}
export function spindle(b, k = 0) {
  // a distaff leaning in the corner with flax on it
  stick(b, [0, 0, -0.25], [0, 1.15, 0], 0.012);
  drum(b, [0, 0.85, -0.065], [0, 1.15, 0], 0.05, { ...rag(DYE.bone), seed: q(k, 1), thin: 0.5 }, 7);
}
export function shoes(b, k = 0, s = 1, tidy = 0.5) {
  for (const e of [-1, 1]) {
    const o = put(b, e * 0.06 * s + off(k, e + 3, 0.1 * (1 - tidy)), 0, off(k, e + 6, 0.14 * (1 - tidy)), off(k, e + 9, 1.6 * (1 - tidy))); // prettier-ignore
    o.block(0, 0, 0, 0.085 * s, 0.05 * s, 0.24 * s, { ...w, seed: 0.15, tx: 0.8, tz: 0.9 });
    o.block(0, 0.04 * s, 0.07 * s, 0.08 * s, 0.1 * s, 0.1 * s, { ...w, seed: 0.15 });
  }
}
export function desk(b, k = 0) {
  F.table(b, 'side', { L: 1.1, k });
  const y = F.TOP;
  b.block(-0.05, y, -0.05, 0.36, 0.004, 0.26, { ...C, yaw: off(k, 1, 0.2) });
  for (let i = 0; i < 5; i++) b.block(-0.07 + off(k, i, 0.02), y + 0.004, -0.13 + i * 0.04, 0.24, 0.002, 0.008, { mat: BURNT, ...no, yaw: off(k, 1, 0.2) }); // prettier-ignore
  drum(b, [0.24, y, 0.02], [0.24, y + 0.05, 0.02], 0.028, { mat: BURNT, ...no }, 8);
  stick(b, [0.24, y + 0.03, 0.02], [0.31, y + 0.25, 0.05], 0.005, { ...C, thin: 3 });
  for (let i = 0; i < 4; i++)
    TREASURES.book(put(b, -0.4, y + i * 0.045, 0.1, off(k, 20 + i, 0.3)), q(k, 30 + i));
  for (let i = 0; i < 4; i++) stick(b, [0.38 + off(k, 40 + i, 0.05), y + 0.02 + 0.03 * (i > 1), 0.15], [0.42 + off(k, 50 + i, 0.05), y + 0.02 + 0.03 * (i > 1), -0.12], 0.02, { ...C, thin: 1 }); // prettier-ignore
}
export function scales(b) {
  stick(b, [0, 0, 0], [0, 0.32, 0], 0.01, I);
  b.block(0, 0, 0, 0.12, 0.015, 0.08, I);
  stick(b, [-0.16, 0.3, 0], [0.16, 0.32, 0], 0.006, I);
  for (const e of [-1, 1]) {
    for (const z of [-0.03, 0.03]) stick(b, [e * 0.16, 0.31, 0], [e * 0.16, 0.1, z], 0.002, I);
    drum(b, [e * 0.16, 0.09, 0], [e * 0.16, 0.1, 0], 0.045, { ...I, thin: 1.3 }, 9);
  }
}
export function net(b, k = 0, W = 1.5) {
  // on two pegs, to dry
  for (const e of [-1, 1]) stick(b, [(e * W) / 2, 1.75, 0], [(e * W) / 2, 1.78, -0.12], 0.014);
  const P = (u, v) => [(u - 0.5) * W, 1.75 - 0.35 * sin(u * PI) * (0.5 + v) - v * 0.55, -0.07 - 0.03 * v];
  for (let i = 0; i <= 8; i++) for (let j = 0; j < 4; j++) stick(b, P(i / 8, j / 4), P(max(0, min(1, (i + (j % 2 ? 0.6 : -0.6)) / 8)), (j + 1) / 4), 0.004, { ...T, thin: 1 }); // prettier-ignore
  for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) stick(b, P(i / 8, j / 4), P((i + 1) / 8, j / 4), 0.004, { ...T, thin: 1 }); // prettier-ignore
  for (let i = 0; i < 5; i++) b.block(P(i / 4, 1)[0], P(i / 4, 1)[1] - 0.05, -0.1, 0.06, 0.05, 0.04, { ...w, seed: q(k, i) }); // prettier-ignore
}
export function lean(b, k = 0, kinds = ['oar', 'oar']) {
  // long things stood in a corner or against a wall
  kinds.forEach((what, i) => {
    const x = (i - (kinds.length - 1) / 2) * 0.2 + off(k, i, 0.04),
      top = [x + off(k, 9 + i, 0.12), what === 'oar' ? 2.05 : 1.6, 0.0],
      foot = [x, 0, -0.32 - 0.1 * q(k, 19 + i)],
      at = u => foot.map((v, n) => v + (top[n] - v) * u);
    stick(b, foot, top, what === 'spear' ? 0.016 : 0.02, { ...w, seed: q(k, 29 + i), thin: 1 });
    if (what === 'oar') b.hex([...[[-0.07, 0], [0.07, 0]].map(([u]) => [at(0.97)[0] + u, at(0.97)[1], -0.01]), ...[[0.07], [-0.07]].map(([u]) => [at(0.97)[0] + u, at(0.97)[1], 0.01]), ...[-0.05, 0.05].map(u => [at(0.7)[0] + u, at(0.7)[1], at(0.7)[2] - 0.01]), ...[0.05, -0.05].map(u => [at(0.7)[0] + u, at(0.7)[1], at(0.7)[2] + 0.01])], { ...w, seed: q(k, 29 + i) }); // prettier-ignore
    if (what === 'spear') stick(b, top, [top[0] + 0.01, top[1] + 0.24, 0.02], 0.03, { ...I, thin: 0.05 });
    if (what === 'broom') for (let n = 0; n < 7; n++) stick(b, at(0.16), [foot[0] + off(k, 40 + n, 0.1), 0, foot[2] + off(k, 50 + n, 0.05)], 0.012, T); // prettier-ignore
    if (what === 'rake') {
      stick(b, [top[0] - 0.2, top[1], -0.02], [top[0] + 0.2, top[1], -0.02], 0.016);
      for (let n = 0; n < 6; n++) stick(b, [top[0] - 0.18 + n * 0.072, top[1], -0.02], [top[0] - 0.18 + n * 0.072, top[1] - 0.03, -0.1], 0.006); // prettier-ignore
    }
    if (what === 'flail') stick(b, top, [top[0] + 0.07, top[1] - 0.62, -0.06], 0.022);
    if (what === 'spade') b.block(...at(0.92), 0.17, 0.26, 0.02, { ...I, tx: 0.8 });
    if (what === 'peel') b.block(top[0], top[1] - 0.1, -0.02, 0.26, 0.34, 0.015, { ...w, seed: q(k, 60) });
    if (what === 'sickle') for (let n = 0; n < 5; n++) stick(b, [top[0] + 0.16 * sin(n * 0.5), top[1] + 0.16 * (1 - cos(n * 0.5)), -0.02], [top[0] + 0.16 * sin((n + 1) * 0.5), top[1] + 0.16 * (1 - cos((n + 1) * 0.5)), -0.02], 0.013, I); // prettier-ignore
  });
}
export function pots(b, k = 0, n = 6) {
  // on the floor, waiting for the kiln
  for (let i = 0; i < n; i++) (i % 3 ? F.jug : F.bowls)(put(b, (i % 3) * 0.24 - 0.24 + off(k, i, 0.03), 0, floor(i / 3) * 0.24 - 0.12, q(k, 9 + i) * 6), k + i * 0.11); // prettier-ignore
}
export function dough(b, k = 0, n = 5) {
  // a trough of it, under a cloth, and what has been baked
  F.table(b, 'side', { L: 1.4, k });
  const y = F.TOP;
  b.block(-0.35, y, 0, 0.6, 0.14, 0.34, { ...w, tx: 1.12, tz: 1.2, seed: q(k, 1) });
  b.block(-0.35, y + 0.12, 0, 0.56, 0.05, 0.34, { ...rag(DYE.bone), tx: 0.8, tz: 0.8 });
  for (let i = 0; i < n; i++) F.loaf(put(b, 0.12 + (i % 3) * 0.2, y + (i > 2 ? 0.09 : 0), -0.05 + 0.14 * (i % 2), q(k, 5 + i)), k + i, 0.8); // prettier-ignore
}
export function bench(b, k = 0, L = 1.5) {
  // a carpenter's or a cobbler's: a thick top, a vice, shavings under it
  b.block(0, 0.72, 0, L, 0.1, 0.5, { ...w, seed: q(k, 1) });
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.block(x * (L / 2 - 0.12), 0, z * 0.17, 0.09, 0.72, 0.09, { ...w, seed: q(k, x + z * 3 + 9) }); // prettier-ignore
  b.block(L / 2 - 0.2, 0.62, -0.28, 0.22, 0.16, 0.05, w);
  F.hammer(put(b, -0.1, 0.82, 0.02, q(k, 2) * 3), k);
  stick(b, [-0.5, 0.835, -0.1], [-0.28, 0.835, 0.04], 0.012, { ...I, thin: 1.6 });
  b.block(0.3, 0.82, 0.08, 0.3, 0.035, 0.07, { ...w, seed: q(k, 4), yaw: off(k, 5, 0.6) });
  for (let i = 0; i < 9; i++) b.block(off(k, 20 + i, L / 2), 0.003, off(k, 30 + i, 0.4), 0.07, 0.012, 0.02, { ...w, seed: 0.85, yaw: i, roll: off(k, 40 + i, 0.4) }); // prettier-ignore
  bump(b, -L / 2, L / 2, 0, 0.82, -0.25, 0.25);
}
export function hides(b, k = 0) {
  for (const [i, x] of [-0.42, 0.42].entries()) {
    const m = rag(pick([DYE.rust, DYE.clay, DYE.ash, DYE.bone], q(k, i)));
    b.block(x, 0.85, -0.03, 0.56, 0.85, 0.02, { ...m, tx: 0.72, roll: off(k, 9 + i, 0.1) });
    for (const e of [-1, 1]) for (const y of [0.8, 1.52]) b.block(x + e * 0.27, y, -0.03, 0.11, 0.2, 0.018, { ...m, roll: e * (y > 1 ? -0.7 : 0.6) }); // prettier-ignore
  }
}
export function bow(b, k = 0) {
  // on a nail, with its arrows
  for (let i = 0; i < 6; i++) {
    const P = u => [0.22 * sin((u - 0.5) * 2.2) ** 2, 0.95 + u * 1.15, -0.03];
    stick(b, P(i / 6), P((i + 1) / 6), 0.013, { ...w, seed: q(k, 1), thin: 1 });
  }
  stick(b, [0.17, 0.95, -0.03], [0.17, 2.1, -0.03], 0.003, { ...C, thin: 1 });
  drum(b, [0.5, 1.05, -0.07], [0.46, 1.5, -0.07], 0.055, { ...rag(DYE.rust), thin: 1.1 }, 7);
  for (let i = 0; i < 5; i++) stick(b, [0.46 + off(k, i, 0.03), 1.45, -0.07], [0.45 + off(k, i, 0.05), 1.7, -0.07], 0.006, { ...C, thin: 2.5 }); // prettier-ignore
}
export function arms(b, k = 0, dye = 3) {
  // a shield on the wall and what goes with it
  drum(b, [0, 1.5, 0], [0, 1.5, -0.05], 0.33, rag(dye), 14);
  drum(b, [0, 1.5, -0.04], [0, 1.5, -0.1], 0.08, { ...I, thin: 0.5 }, 9);
  stick(b, [0.5, 1.02, -0.03], [0.5, 1.86, -0.03], 0.018, { ...I, thin: 0.6 });
  stick(b, [0.41, 1.74, -0.03], [0.59, 1.74, -0.03], 0.014, I);
}
// A pair of millstones in their round box, the hopper over them, and the chest the flour falls into.
export function millstones(b, k = 0) {
  bump(b, -0.6, 0.6, 0, 1.35, -0.6, 0.6);
  bump(b, 0.61, 1.03, 0, 0.36, -0.31, 0.31);
  F.drum(b, [0, 0, 0], [0, 0.42, 0], 0.62, w, 12);
  F.drum(b, [0, 0.42, 0], [0, 0.6, 0], 0.56, { mat: STONE, seed: k }, 12);
  F.drum(b, [0, 0.62, 0], [0, 0.78, 0], 0.55, { mat: STONE, seed: k + 0.3 }, 12);
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) stick(b, [x, 0.4, z], [x * 0.62, 1.3, z * 0.62], 0.028); // prettier-ignore
  b.block(0, 0.98, 0, 0.32, 0.4, 0.32, { ...w, tx: 2, tz: 2 });
  b.block(0, 1.35, 0, 0.56, 0.03, 0.56, { mat: STRAW, solid: false });
  b.block(0.82, 0, 0, 0.42, 0.36, 0.62, w);
  b.block(0.82, 0.34, 0, 0.36, 0.03, 0.56, rag(DYE.bone));
}
export function crates(b, k = 0) {
  // bales and boxes, corded
  for (const [i, [x, y, z, s]] of [
    [-0.32, 0, 0, 0.56],
    [0.28, 0, 0.04, 0.5],
    [-0.2, 0.44, 0.03, 0.44],
  ].entries()) {
    const m = q(k, i) < 0.5 ? { ...w, seed: q(k, 9 + i) } : rag(pick([14, 9, 12, 5], q(k, 19 + i)));
    b.block(x, y, z, s, s * 0.78, s * 0.9, { ...m, yaw: off(k, 29 + i, 0.12) });
    b.block(x, y - 0.002, z, s + 0.012, s * 0.78 + 0.01, 0.03, { ...T, yaw: off(k, 29 + i, 0.12) });
  }
  bump(b, -0.6, 0.53, 0, 0.45, -0.25, 0.3);
}
export function tub(b, k = 0, full = true) {
  drum(b, [0, 0, 0], [0, 0.34, 0], 0.27, { ...w, seed: q(k, 1), thin: 1.15 }, 11);
  for (const y of [0.06, 0.25]) drum(b, [0, y, 0], [0, y + 0.03, 0], 0.283 + y * 0.12, I, 11);
  if (full) drum(b, [0, 0.27, 0], [0, 0.345, 0], 0.285, { ...rag(DYE.ash), seed: 0.7 }, 11);
}
export function woodpile(b, k = 0, L = 0.9, H = 0.55) {
  for (let y = 0.055, r = 0; y < H; y += 0.1, r++)
    for (let x = -L / 2 + 0.06 + 0.05 * (r % 2); x < L / 2 - 0.03; x += 0.115)
      if (y < H - 0.12 || q(k, r * 13 + floor(x * 20) + 40) < 0.6)
        stick(b, [x, y, -0.19 + off(k, r * 9 + floor(x * 30) + 90, 0.03)], [x, y, 0.17], 0.045 + 0.01 * q(k, r + floor(x * 40) + 60), { ...w, seed: q(k, r * 7 + floor(x * 50) + 70), thin: 1 }); // prettier-ignore
  bump(b, -L / 2, L / 2, 0, H, -0.2, 0.18);
}
// A cushion to sit on, where people sit low.
export function cushion(b, k = 0) {
  b.block(0, 0, 0, 0.5, 0.13, 0.5, { ...rag(floor(q(k, 1) * 14)), tx: 0.82, tz: 0.82, yaw: q(k, 2) * 3 });
}
export function lowTable(b, k = 0, R = 0.42) {
  drum(b, [0, 0.26, 0], [0, 0.3, 0], R, { ...w, seed: q(k, 1) }, 12);
  for (let i = 0; i < 4; i++) stick(b, [cos(i * 1.57) * R * 0.75, 0, sin(i * 1.57) * R * 0.75], [cos(i * 1.57) * R * 0.6, 0.27, sin(i * 1.57) * R * 0.6], 0.025); // prettier-ignore
  bump(b, -R, R, 0, 0.3, -R, R);
}
