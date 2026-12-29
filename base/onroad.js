// What people have with them who live on the road (pedlars.js), and how it looks when they have laid it out in a village: the painted wagon of somebody who
// has a cure for everything, a pedlar's blanket, a tinker's fire, a grinder's stone on its wheel, the box a prophet stands on. All built with a Mason in the
// stuff of homes.js. id: a number of the person; the same number is always the same wagon, and nobody else has one like it.
// THINGS and USES are entries for held.js and uses.js, where the form of both is explained.
import { WOOD, STRAW, IRON, BURNT, GLOW, STONE, DAUB, OLD } from './stuff.js';
import { drum, wicker } from './homestead.js';
import { stick, put, rag, wheel, sack } from './goods.js';
import { grindstone } from './furniture.js';
import { hash } from './random.js';

const { sin, cos, PI, floor, min, max } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  FWD = [0, 0, 1],
  // two colours that somebody thought would be seen from far off
  PAINT = [[3, 14], [7, 0], [6, 14], [4, 11], [2, 14], [13, 5], [4, 3], [7, 5]], // prettier-ignore
  BOTTLES = [2, 7, 3, 12, 0, 6];
// A bottle, h high, with something in it, and a rag for a stopper.
function bottle(b, x, y, z, h, k) {
  const c = rag(BOTTLES[floor(hash(k, 1, 2831) * 6)], { seed: hash(k, 2, 2831) }),
    r = h * (0.2 + 0.09 * hash(k, 3, 2831));
  drum(b, [x, y, z], [x, y + h * 0.62, z], r, { ...c, thin: 0.92 }, 7);
  drum(b, [x, y + h * 0.62, z], [x, y + h * 0.78, z], r * 0.92, { ...c, thin: 0.4 }, 7);
  drum(b, [x, y + h * 0.78, z], [x, y + h, z], r * 0.38, { ...rag(5), thin: 1.1 }, 5);
}
// What is painted on the board, for people who cannot read: b faces +x, s high.
const SIGNS = [
  // a sun with a face, or nearly
  (b, s, c) => {
    drum(b, [0, 0, 0], [0.035, 0, 0], s * 0.27, { ...rag(0), seed: 0.9 }, 12);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 2 * PI + 0.2;
      stick(b, [0.015, sin(a) * s * 0.3, cos(a) * s * 0.3], [0.015, sin(a) * s * 0.47, cos(a) * s * 0.47], 0.02, { ...rag(0), thin: 0.3 }); // prettier-ignore
    }
    for (const e of [-1, 1]) b.block(0.04, 0.03, e * 0.05, 0.012, 0.03, 0.03, rag(8));
  },
  // an eye that sees what ails you
  (b, s, c) => {
    drum(b, [0, 0, 0], [0.02, 0, 0], s * 0.3, rag(5), 14);
    for (const e of [-1, 1]) stick(b, [0.012, 0, e * s * 0.2], [0.012, 0, e * s * 0.72], s * 0.17, { ...rag(5), thin: 0.1 }); // prettier-ignore
    drum(b, [0.01, 0, 0], [0.035, 0, 0], s * 0.18, rag(c), 12);
    drum(b, [0.02, 0, 0], [0.045, 0, 0], s * 0.08, rag(8), 8);
  },
  // the bottle itself, larger than any that was ever sold
  (b, s, c) => {
    b.block(0.02, -s * 0.42, 0, 0.03, s * 0.5, s * 0.42, rag(c));
    b.block(0.02, s * 0.08, 0, 0.03, s * 0.12, s * 0.26, rag(c));
    b.block(0.02, s * 0.2, 0, 0.03, s * 0.16, s * 0.12, rag(5));
    b.block(0.035, -s * 0.28, 0, 0.02, s * 0.2, s * 0.32, rag(5));
  },
  // a hand
  (b, s, c) => {
    b.block(0.02, -s * 0.4, 0, 0.03, s * 0.42, s * 0.36, rag(5));
    for (let i = 0; i < 4; i++) stick(b, [0.02, 0, (i - 1.5) * s * 0.1], [0.02, s * (0.34 + 0.08 * (i % 3 > 0)), (i - 1.5) * s * 0.13], 0.022, { ...rag(5), thin: 0.8 }); // prettier-ignore
    stick(b, [0.02, -s * 0.2, s * 0.17], [0.02, s * 0.08, s * 0.36], 0.024, { ...rag(5), thin: 0.8 });
    drum(b, [0.03, -s * 0.18, 0], [0.045, -s * 0.18, 0], s * 0.09, rag(c), 9);
  },
];
// The wagon. It goes towards -z, like the carts of homes.js, with a donkey between the shafts. open: it stands in a village, one side let down as a stage
// towards +x, 0.78 m up. years: how long it has been on the road; the paint goes and boards are put right with whatever there was.
export const STAGE = { high: 0.78, at: [1.28, -0.1], out: 1.9 };
export function showWagon(b, id, { open = false, years = 3 } = {}) {
  const h = q => hash(id, q, 2832),
    [A, B] = PAINT[floor(h(1) * PAINT.length)],
    L0 = -1.12 - 0.12 * h(2),
    L1 = 1.2 + 0.25 * h(3),
    W = 0.7,
    y0 = STAGE.high,
    y1 = 1.98 + 0.14 * h(4),
    old = min(0.9, 0.12 + years * 0.07),
    // painted boards. Some of the paint is gone, and one or two boards never had any
    paint = (dye, k) => (h(200 + k) < old * 0.32 ? { mat: h(300 + k) < 0.5 ? WOOD : OLD, ...no, seed: h(k) } : rag(dye, { seed: h(k) })), // prettier-ignore
    n = 6 + floor(3 * h(5)),
    step = (L1 - L0) / n;
  // underneath
  for (const x of [-0.42, 0.42]) b.block(x, 0.62, (L0 + L1) / 2, 0.09, 0.12, L1 - L0 + 0.1, w);
  b.block(0, y0 - 0.06, (L0 + L1) / 2, 2 * W, 0.06, L1 - L0, w);
  for (const [z, R] of [
    [L0 + 0.42, 0.4],
    [L1 - 0.48, 0.52],
  ]) {
    // prettier-ignore
    b.block(0, R - 0.05, z, 1.62, 0.09, 0.09, w);
    b.block(0, R + 0.03, z, 0.9, max(0.02, 0.6 - R), 0.12, w);
    for (const e of [-1, 1]) wheel(put(b, e * 0.84, 0, z), R, e * 0.03 * h(6));
  }
  for (const e of [-1, 1]) {
    stick(b, [e * 0.36, 0.6, L0 + 0.05], [e * 0.36, 0.87, L0 - 0.75], 0.034);
    stick(b, [e * 0.36, 0.87, L0 - 0.75], [e * 0.36, 0.9, L0 - 1.6], 0.028);
  }
  // the side that stays shut, a shelf, a tub and whatever else hangs there
  for (let i = 0; i < n; i++) {
    const z = L0 + step * (i + 0.5);
    b.block(-W, y0, z, 0.05, y1 - y0 - 0.02 * h(20 + i), step * 0.97, paint(i % 2 ? A : B, 20 + i));
    if (open) b.block(W, y0, z, 0.045, 0.05, step * 0.97, w);
    else b.block(W, y0, z, 0.05, y1 - y0 - 0.02 * h(40 + i), step * 0.97, paint(i % 2 ? B : A, 40 + i));
  }
  if (old > 0.3) for (let i = 0; i < 1 + 2 * old; i++) b.block(-W - 0.035, y0 + 0.2 + 0.7 * h(60 + i), L0 + 0.4 + (L1 - L0 - 0.8) * h(63 + i), 0.03, 0.13, 0.55 + 0.3 * h(66 + i), { ...w, course: 0.6, pitch: 0.1 * (h(69 + i) - 0.5) }); // prettier-ignore
  for (const e of [-1, 1]) for (const z of [L0, L1]) b.block(e * W, y0 - 0.05, z, 0.09, y1 - y0 + 0.1, 0.09, paint(A, 70 + e + z)); // prettier-ignore
  // both ends: a door behind, with steps under it, and a small window in front
  for (const [z, d] of [
    [L0, 0],
    [L1, 1],
  ]) {
    // prettier-ignore
    for (let i = 0; i < 5; i++) b.block((i - 2) * 0.27, y0, z, 0.26, y1 - y0 + 0.34 * (1 - ((i - 2) / 2.6) ** 2), 0.05, paint(d && i > 0 && i < 4 ? B : A, 80 + i + 6 * d)); // prettier-ignore
    if (d) {
      drum(b, [0.24, 1.35, z + 0.03], [0.24, 1.35, z + 0.07], 0.03, I, 7);
      b.block(0, 0.42, z + 0.18, 0.5, 0.04, 0.2, w);
      for (const e of [-1, 1]) stick(b, [e * 0.22, y0, z + 0.03], [e * 0.22, 0.42, z + 0.2], 0.014, I);
    } else b.block(0, 1.45, z - 0.03, 0.32, 0.3, 0.02, { mat: BURNT, ...no });
  }
  // the roof: laths bent over, striped, with a fringe of points along the eaves
  const N = 8,
    R = W + 0.16,
    rise = 0.42 + 0.14 * h(7),
    at = i => {
      const a = PI * (i / N);
      return [R * cos(a), y1 + rise * sin(a) ** 0.8];
    };
  for (let i = 0; i < N; i++) {
    const [x, y] = at(i),
      [u, v] = at(i + 1),
      s0 = L0 - 0.24,
      s1 = L1 + 0.2,
      d = 0.03;
    b.hex([[x, y, s0], [u, v, s0], [u, v, s1], [x, y, s1], [x * 1.02, y + d, s0], [u * 1.02, v + d, s0], [u * 1.02, v + d, s1], [x * 1.02, y + d, s1]], paint(i % 2 ? A : B, 100 + i)); // prettier-ignore
  }
  const teeth = 13;
  for (const e of [-1, 1])
    for (let i = 0; i < teeth; i++) {
      if (h(120 + i + 20 * e) < old * 0.25) continue; // torn off by some branch
      const z = L0 - 0.2 + ((L1 - L0 + 0.36) * (i + 0.5)) / teeth;
      stick(b, [e * R, y1 + 0.02, z], [e * R, y1 - 0.16, z], 0.07, { ...rag(i % 2 ? B : A), thin: 0.12 });
    }
  // the board above, seen from the far end of any market
  const top = y1 + rise + 0.05,
    S = 0.62 + 0.1 * h(8);
  for (const z of [-0.62, 0.62]) stick(b, [0.3, y1 + 0.3, z], [0.42, top + S, z], 0.026);
  b.block(0.44, top + 0.04, 0, 0.04, S, 1.7, { ...w, course: 0.8, seed: h(9) });
  for (const y of [top + 0.02, top + S]) b.block(0.455, y, 0, 0.05, 0.05, 1.78, rag(A));
  SIGNS[floor(h(10) * SIGNS.length)](put(b, 0.465, top + 0.04 + S / 2, 0), S, A);
  for (const e of [-1, 1]) for (let i = 0; i < 2; i++) bottle(b, 0.47, top + 0.12, e * (0.5 + 0.17 * i), S * 0.55, id + i + 3 * e); // prettier-ignore
  // small flags from a pole in front over the board to one behind
  const P = [0.1, top + S + 0.75, L0 + 0.1],
    Q = [0.1, top + S + 0.55, L1 - 0.1];
  for (const p of [P, Q]) stick(b, [p[0], y1 + 0.3, p[2]], p, 0.022);
  const line = u => [0.1, P[1] + (Q[1] - P[1]) * u - 1.1 * u * (1 - u), P[2] + (Q[2] - P[2]) * u];
  for (let i = 0; i < 10; i++) {
    const p = line(i / 10),
      q = line((i + 1) / 10),
      m = line((i + 0.5) / 10);
    stick(b, p, q, 0.006, rag(5));
    if (h(140 + i) > old * 0.3)
      stick(b, m, [m[0] + 0.03, m[1] - 0.24, m[2]], 0.075, { ...rag([A, B, 5][i % 3]), thin: 0.08 });
  }
  b.block(P[0], P[1] - 0.32, P[2] + 0.32, 0.015, 0.3, 0.6, rag(A, { yaw: 0.1 }));
  // a pan, a bucket and a small lantern under the eaves behind
  stick(b, [-W - 0.1, 1.5, L1 - 0.3], [-W - 0.1, 1.1, L1 - 0.3], 0.008, I);
  drum(b, [-W - 0.13, 1.08, L1 - 0.3], [-W - 0.08, 1.08, L1 - 0.3], 0.14, I, 9);
  drum(b, [0.5, y1 - 0.32, L1 + 0.16], [0.5, y1 - 0.12, L1 + 0.16], 0.055, { ...I, thin: 0.8 }, 6);
  b.block(0.5, y1 - 0.28, L1 + 0.16, 0.06, 0.1, 0.06, { mat: GLOW, ...no });
  if (!open) return;
  // the stage: the side let down on two legs, cloth round it, steps at one end
  const x1 = STAGE.out;
  for (let i = 0; i < n; i++) b.block((W + x1) / 2, y0 - 0.05, L0 + step * (i + 0.5), x1 - W, 0.05, step * 0.97, { mat: WOOD, seed: h(40 + i) }); // prettier-ignore
  for (const z of [L0 + 0.12, L1 - 0.12]) stick(b, [x1 - 0.08, -0.2, z], [x1 - 0.08, y0 - 0.05, z], 0.035);
  const folds = 12;
  for (let i = 0; i < folds; i++) b.block(x1 + 0.01, 0.1 + 0.05 * h(160 + i), L0 + ((L1 - L0) * (i + 0.5)) / folds, 0.03, y0 - 0.14, (L1 - L0) / folds + 0.01, rag(i % 2 ? A : B, { yaw: 0.25 * (h(170 + i) - 0.5) })); // prettier-ignore
  for (let i = 0; i < 2; i++)
    b.block(1.3, 0.1 + 0.3 * i, L1 + 0.45 - 0.22 * i, 0.6, 0.06, 0.24, { mat: WOOD });
  for (const e of [-1, 1])
    stick(b, [1.3 + e * 0.28, 0, L1 + 0.6], [1.3 + e * 0.28, y0 - 0.08, L1 + 0.02], 0.022);
  // inside: a curtain, two shelves of bottles, and things that prove that somebody has been very far away
  for (let i = 0; i < 9; i++) b.block(-W + 0.12, y0, L0 + 0.15 + ((L1 - L0 - 0.3) * (i + 0.5)) / 9, 0.05, y1 - y0 - 0.05, (L1 - L0 - 0.3) / 9, rag(8, { yaw: 0.3 * (h(180 + i) - 0.5), seed: h(190 + i) })); // prettier-ignore
  for (const [j, y] of [y0 + 0.38, y0 + 0.8].entries()) {
    b.block(-W + 0.34, y - 0.03, (L0 + L1) / 2, 0.24, 0.03, L1 - L0 - 0.2, w);
    for (let i = 0; i < 11; i++) if (h(210 + i + 12 * j) > 0.14) bottle(b, -W + 0.34 + 0.08 * (h(230 + i) - 0.5), y, L0 + 0.24 + i * ((L1 - L0 - 0.45) / 10.5), 0.17 + 0.13 * h(250 + i + 12 * j), id * 3 + i + 20 * j); // prettier-ignore
  }
  // the beast from the end of the world, dried, on two strings
  const bz = L0 + 0.95,
    by = y1 - 0.06;
  drum(b, [0.42, by, bz - 0.35], [0.42, by - 0.03, bz + 0.1], 0.05, { ...rag(10), thin: 1.7 }, 7);
  drum(b, [0.42, by - 0.03, bz + 0.1], [0.42, by, bz + 0.75], 0.082, { ...rag(10), thin: 0.12 }, 7);
  drum(b, [0.42, by, bz - 0.35], [0.42, by + 0.02, bz - 0.62], 0.045, { ...rag(10), thin: 0.45 }, 6);
  for (const z of [-0.18, 0.2]) for (const e of [-1, 1]) stick(b, [0.42 + e * 0.05, by - 0.03, bz + z], [0.42 + e * 0.16, by - 0.12, bz + z + 0.05], 0.014, rag(10)); // prettier-ignore
  for (const z of [-0.2, 0.3]) stick(b, [0.42, by, bz + z], [0.42, y1 + 0.24, bz + z], 0.004, rag(5));
  // a crate on the stage for a table
  b.block(1.0, y0, L0 + 0.42, 0.42, 0.44, 0.5, { mat: WOOD, seed: h(11) });
  b.block(1.0, y0 + 0.44, L0 + 0.42, 0.5, 0.015, 0.6, rag(A));
  for (let i = 0; i < 6; i++) bottle(b, 0.88 + 0.12 * (i % 3), y0 + 0.455, L0 + 0.28 + 0.24 * floor(i / 3) + 0.05 * h(270 + i), 0.2 + 0.08 * h(280 + i), id * 5 + i); // prettier-ignore
  b.solidOnly([[-W, 0, L0], [W, 0, L0], [W, 0, L1], [-W, 0, L1], [-W, 2.2, L0], [W, 2.2, L0], [W, 2.2, L1], [-W, 2.2, L1]]); // prettier-ignore
}

// ------------------------------------------------------------------ on the ground. Whoever it belongs to is behind it, at -z, and those who look are in front.
// A blanket with small things on it. stock: how much of the pack is left, 0 to 1.
export function blanket(b, id, stock = 1) {
  const h = q => hash(id, q, 2833),
    c = [3, 4, 7, 13, 10][floor(h(1) * 5)],
    many = floor(6 + 20 * stock);
  for (let i = 0; i < 6; i++) b.block((i - 2.5) * 0.33, 0.012, 0.02 * (h(2 + i) - 0.5), 0.335, 0.012, 1.15 + 0.05 * h(8 + i), rag(i % 5 ? c : 5, { seed: h(14 + i) })); // prettier-ignore
  for (let i = 0; i < many; i++) {
    const x = ((i % 7) - 3) * 0.26 + 0.1 * (h(20 + i) - 0.5),
      z = (floor(i / 7) - 1.4) * 0.27 + 0.08 * (h(50 + i) - 0.5),
      a = h(80 + i) * 6.28,
      o = put(b, x, 0.026, z, a),
      kind = floor(h(110 + i) * 8);
    if (kind === 0) for (let j = 0; j < 3; j++) o.block(0, 0, (j - 1) * 0.045, 0.2, 0.012, 0.03, rag([3, 0, 7][j], { yaw: 0.1 * j })); // ribbons
    else if (kind === 1) (stick(o, [-0.09, 0.01, 0], [0.03, 0.01, 0], 0.008), drum(o, [0.05, 0, 0], [0.05, 0.02, 0], 0.03, w, 7)); // spoons
    else if (kind === 2) (stick(o, [-0.1, 0.012, 0], [0, 0.012, 0], 0.012), o.block(0.06, 0.004, 0, 0.13, 0.01, 0.022, I)); // a knife
    else if (kind === 3) drum(o, [0, 0, 0], [0, 0.09 + 0.05 * h(140 + i), 0], 0.045, { mat: DAUB, ...no, thin: 0.8 }, 8); // a small pot
    else if (kind === 4) (o.block(0, 0, 0, 0.13, 0.014, 0.035, rag(5)), o.block(0, 0, 0.04, 0.12, 0.008, 0.04, rag(5))); // a comb of horn
    else if (kind === 5) for (let j = 0; j < 5; j++) drum(o, [0.05 * cos(j * 1.26), 0, 0.05 * sin(j * 1.26)], [0.05 * cos(j * 1.26), 0.02, 0.05 * sin(j * 1.26)], 0.013, rag([3, 12, 0][i % 3]), 5); // beads
    else if (kind === 6) for (let j = 0; j < 3; j++) stick(o, [-0.09, 0.012 + 0.012 * (j === 1), 0.02 * j], [0.1, 0.012 + 0.012 * (j === 1), 0.02 * j], 0.009, { ...rag(5), thin: 1 }); // candles
    else (drum(o, [0, 0, 0], [0, 0.012, 0], 0.05, { ...I, seed: 0.95 }, 10), stick(o, [0.05, 0.008, 0], [0.13, 0.008, 0], 0.008)); // a looking glass
  } // prettier-ignore
  THINGS.pack.build(put(b, 0.95, 0.42, -0.75, 0.5));
}
// Pots that are waiting, a small fire, and an iron set in a log. He sits on a stump at -z.
export function tinkering(b, id) {
  const h = q => hash(id, q, 2834);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI + 0.3 * h(i);
    b.block(-0.85 + 0.3 * cos(a), -0.05, 0.1 + 0.3 * sin(a), 0.17, 0.16 + 0.05 * h(10 + i), 0.14, { mat: STONE, ...no, yaw: -a, seed: h(20 + i) }); // prettier-ignore
    if (i < 5) b.block(-0.85 + 0.2 * (h(30 + i) - 0.5), 0.01, 0.1 + 0.25 * (h(40 + i) - 0.5), 0.2, 0.06, 0.07, { mat: i % 3 ? BURNT : GLOW, ...no, yaw: i * 1.3 }); // prettier-ignore
  }
  stick(b, [-0.8, 0.06, 0.1], [-0.35, 0.13, -0.2], 0.012, I); // the soldering iron in it
  drum(b, [0.12, -0.05, 0.02], [0.12, 0.46, 0.02], 0.15, { ...w, thin: 0.93 }, 9);
  drum(b, [0.12, 0.46, 0.02], [0.12, 0.62, 0.02], 0.025, I, 6);
  b.block(0.12, 0.62, 0.02, 0.07, 0.035, 0.16, I);
  drum(b, [0, 0, -0.72], [0, 0.43, -0.72], 0.21, { ...w, thin: 0.95 }, 10); // what he sits on
  for (let i = 0; i < 7; i++) {
    const x = 0.75 + 0.42 * (i % 3) + 0.12 * (h(50 + i) - 0.5),
      z = -0.35 + 0.42 * floor(i / 3) + 0.12 * (h(60 + i) - 0.5),
      r = 0.11 + 0.08 * h(70 + i);
    if (i % 3 === 2)
      (drum(b, [x, 0.02, z], [x, 0.05, z], r, I, 10), stick(b, [x + r, 0.05, z], [x + r + 0.24, 0.09, z + 0.1], 0.012, I)); // prettier-ignore
    else {
      drum(b, [x, 0, z], [x, 0.17 + 0.1 * h(80 + i), z], r, { ...I, thin: 0.86, seed: h(90 + i) }, 9);
      if (h(95 + i) < 0.5) for (let j = 0; j < 4; j++) stick(b, [x + r * cos((j * PI) / 4) , 0.2 + 0.16 * sin((j * PI) / 4), z], [x + r * cos(((j + 1) * PI) / 4), 0.2 + 0.16 * sin(((j + 1) * PI) / 4), z], 0.007, I); // prettier-ignore
    }
  }
  // a pole on two forks with what is done
  for (const x of [-1.5, -0.35]) stick(b, [x, 0, 0.95], [x, 1.05, 0.95], 0.022);
  stick(b, [-1.62, 1.04, 0.95], [-0.22, 1.06, 0.95], 0.017);
  for (let i = 0; i < 4; i++) {
    const x = -1.38 + 0.3 * i,
      r = 0.08 + 0.05 * h(100 + i);
    stick(b, [x, 1.05, 0.95], [x, 0.9, 0.95], 0.005, I);
    drum(b, [x, 0.9 - r, 0.93], [x, 0.9 - r, 0.98], r, { ...I, seed: 0.75 + 0.2 * h(110 + i) }, 10);
  }
}
// A grindstone that goes along on a wheel of its own, and the knives of a whole village on a sack.
export function grinding(b, id) {
  const h = q => hash(id, q, 2835);
  grindstone(b, h(1));
  for (const e of [-1, 1]) stick(b, [e * 0.24, 0.5, 0.3], [e * 0.29, 0.62, 1.15], 0.022); // the handles, now that it stands
  drum(b, [-0.03, 0.22, -0.52], [0.03, 0.22, -0.52], 0.22, w, 12);
  sack(put(b, 0.85, 0, -0.1, 0.4), 14);
  b.block(0.85, 0.01, 0.55, 0.7, 0.015, 0.6, rag(5, { yaw: 0.2 }));
  for (let i = 0; i < 6; i++) {
    const o = put(b, 0.6 + 0.09 * i, 0.03, 0.5 + 0.1 * h(10 + i), 0.2 + 0.3 * (h(20 + i) - 0.5));
    stick(o, [0, 0.01, -0.2], [0, 0.01, -0.07], 0.013);
    if (h(30 + i) < 0.3)
      for (let j = 0; j < 4; j++) stick(o, [0.1 * sin(j * 0.6), 0.01, 0.1 - 0.17 * cos(j * 0.6)], [0.1 * sin((j + 1) * 0.6), 0.01, 0.1 - 0.17 * cos((j + 1) * 0.6)], 0.009, I); // prettier-ignore
    else b.block(0, 0.004, 0.04, 0.026, 0.01, 0.22 + 0.1 * h(40 + i), I);
  }
}
// A box to stand on, a bowl, and a pole with everything on it that ever meant something.
export const BOX = 0.36;
export function foretelling(b, id) {
  const h = q => hash(id, q, 2836);
  b.block(0, 0, 0, 0.72, BOX, 0.52, { mat: WOOD, seed: h(1) });
  for (const x of [-0.3, 0.3]) b.block(x, 0.02, 0.27, 0.07, BOX - 0.04, 0.02, w);
  drum(b, [0.55, 0, 0.45], [0.55, 0.09, 0.45], 0.09, { ...w, thin: 1.5 }, 9);
  const x = -0.75,
    z = -0.1,
    top = 2.7;
  stick(b, [x, -0.2, z], [x + 0.06, top, z], 0.026);
  drum(b, [x + 0.06, top, z], [x + 0.06, top + 0.17, z + 0.03], 0.075, { ...rag(5), thin: 1.15 }, 8); // the head of a sheep, if one is honest
  for (const e of [-1, 1]) {
    stick(b, [x + 0.06, top + 0.12, z], [x + 0.06 + e * 0.2, top + 0.22, z - 0.05], 0.022, {
      ...rag(14),
      thin: 0.8,
    });
    stick(b, [x + 0.06 + e * 0.2, top + 0.22, z - 0.05], [x + 0.06 + e * 0.24, top + 0.05, z], 0.018, { ...rag(14), thin: 0.3 }); // prettier-ignore
  }
  for (let i = 0; i < 9; i++) {
    const y = top - 0.12 - 0.13 * i,
      a = i * 2.2,
      l = 0.2 + 0.3 * h(10 + i);
    stick(b, [x + 0.055, y, z], [x + 0.055 + 0.1 * cos(a), y - l, z + 0.1 * sin(a)], 0.022, {
      ...rag([3, 5, 8, 0, 12][i % 5]),
      thin: 0.5,
    });
  }
}

// ------------------------------------------------------------------ in the hands, and on the back
const strap = (b, x) => {
  stick(b, [x, 0.3, 0.12], [x * 0.95, 0.42, 0.2], 0.016, rag(14));
  stick(b, [x * 0.95, 0.42, 0.2], [x * 0.85, 0.2, 0.31], 0.015, rag(14));
};
const STRAP = [{ at: [-0.12, 0.2, 0.31], way: [0, 1, 0], r: 0.016 }];
export const THINGS = {
  // on the back, one hand at the strap: boxes, a roll of cloth, a stool. 0 is where it lies against the back
  pack: {
    build(b) {
      for (const x of [-0.17, 0.17]) stick(b, [x, -0.42, 0.02], [x, 0.44, 0.02], 0.017);
      for (const y of [-0.38, 0.1]) b.block(0, y, 0.02, 0.4, 0.03, 0.03, w);
      b.block(0, -0.36, -0.13, 0.44, 0.24, 0.25, { ...w, seed: 0.3 });
      b.block(0, -0.11, -0.12, 0.4, 0.19, 0.23, { ...w, seed: 0.6 });
      b.block(0, 0.08, -0.12, 0.42, 0.13, 0.24, rag(3));
      drum(b, [-0.29, 0.28, -0.1], [0.29, 0.28, -0.1], 0.09, rag(12), 9);
      drum(b, [-0.24, 0.42, -0.08], [0.24, 0.42, -0.08], 0.06, rag(0), 8);
      for (let i = 0; i < 4; i++) stick(b, [0.24, 0.02 - 0.03 * i, -0.18 + 0.05 * i], [0.25, -0.26 - 0.03 * (i % 2), -0.18 + 0.05 * i], 0.02, { ...rag([3, 0, 7, 5][i]), thin: 0.7 }); // prettier-ignore
      for (const x of [-0.12, 0.12]) strap(b, x);
    },
    grips: STRAP,
    end: [0, 0, 0],
  },
  // the same with everything on it that can clatter
  pans: {
    build(b) {
      for (const x of [-0.16, 0.16]) stick(b, [x, -0.42, 0.02], [x, 0.4, 0.02], 0.017);
      wicker(put(b, 0, -0.42, -0.14), 1, 0.19, 0.42);
      drum(b, [0, 0.02, -0.14], [0, 0.2, -0.14], 0.15, { ...I, seed: 0.3, thin: 1.1 }, 9);
      drum(b, [0.02, 0.2, -0.16], [0.02, 0.31, -0.14], 0.1, { ...I, seed: 0.8, thin: 0.9 }, 8);
      for (const [x, y, r] of [
        [-0.25, -0.1, 0.12],
        [0.26, -0.16, 0.1],
        [-0.23, 0.18, 0.08],
        [0.24, 0.12, 0.09],
      ]) {
        // prettier-ignore
        drum(b, [x, y, -0.16], [x * 1.13, y, -0.16], r, { ...I, seed: 0.5 + r * 3 }, 10);
        stick(b, [x, y + r, -0.16], [x, y + r + 0.17, -0.14], 0.009, I);
      }
      for (const x of [-0.12, 0.12]) strap(b, x);
    },
    grips: STRAP,
    end: [0, 0, 0],
  },
  // a grindstone on a wheel, pushed like a barrow
  wheeled: {
    build(b) {
      drum(b, [-0.03, 0.23, 0], [0.03, 0.23, 0], 0.23, w, 12);
      drum(b, [-0.16, 0.23, 0], [0.16, 0.23, 0], 0.018, I, 6);
      for (const s of [-1, 1]) {
        stick(b, [s * 0.15, 0.23, -0.03], [s * 0.27, 0.8, 1.12], 0.021, { ...w, thin: 0.95 });
        stick(b, [s * 0.2, 0.42, 0.45], [s * 0.2, 0.86, 0.45], 0.022);
        stick(b, [s * 0.215, 0.5, 0.62], [s * 0.24, 0.12, 0.7], 0.018);
      }
      drum(b, [-0.05, 0.8, 0.45], [0.05, 0.8, 0.45], 0.31, { mat: STONE, course: -1.8, ...no }, 14);
      stick(b, [-0.26, 0.8, 0.45], [0.26, 0.8, 0.45], 0.017, I);
      b.block(0, 0.5, 0.78, 0.4, 0.14, 0.22, rag(14));
    },
    grips: [1, -1].map(s => ({ at: [s * 0.263, 0.765, 1.05], way: [s * -0.09, -0.45, -0.89], r: 0.02 })),
    end: [0, 0, 0],
  },
  cureall: {
    build: b => bottle(b, 0, -0.09, 0, 0.27, 7),
    grips: [{ at: [0, 0, 0], r: 0.045 }],
    end: [0, 0.18, 0],
  },
  blunt: {
    build(b) {
      stick(b, [0, -0.07, 0], [0, 0.06, 0], 0.014);
      b.block(0, 0.06, 0, 0.008, 0.24, 0.028, I);
    },
    grips: [{ at: [0, 0, 0], r: 0.014 }],
    end: [0, 0.28, 0],
  },
  kettle: {
    build(b) {
      drum(b, [0, -0.1, 0], [0, 0.1, 0], 0.13, { ...I, thin: 1.1 }, 10);
      drum(b, [0, 0.09, 0], [0, 0.105, 0], 0.15, { ...I, seed: 0.8 }, 10);
    },
    grips: [{ at: [-0.14, 0, 0], way: [0, 1, 0], flat: true }],
    end: [0, 0.1, 0],
  },
};
const onBack = thing => ({ long: 1, walks: true, lean: 0.13, things: [{ thing, hands: [-1], keys: [{ u: 0, end: [0, 1.22, -0.15], from: [0, 0, -0.15], face: FWD }] }] }); // prettier-ignore
export const USES = {
  pack: onBack('pack'),
  pans: onBack('pans'),
  wheeled: { long: 1, walks: true, lean: 0.12, things: [{ thing: 'wheeled', keys: [{ u: 0, end: [0, 0, 1.3], from: [0, -1, 1.3], face: FWD }] }] }, // prettier-ignore
  // a long stick at every other step
  strides: { long: 1.15, walks: true, things: [{ thing: 'staff', hands: [1, 0], keys: [
    { u: 0, end: [0.36, 1.78, 0.3], from: [0.33, 0.9, 0.36], face: FWD },
    { u: 0.5, end: [0.36, 1.84, 0.42], from: [0.33, 0.96, 0.28] },
  ] }] }, // prettier-ignore
  // up with the bottle, round with it for everybody to see, and the other hand tells what it is good for
  cureall: { long: 5.2, lean: -0.04, rests: 0.1, things: [{ thing: 'cureall', hands: [1], keys: [
    { u: 0, end: [0.36, 1.98, 0.3], from: [0.33, 1.5, 0.26], face: FWD },
    { u: 0.2, end: [0.52, 1.92, 0.26], from: [0.46, 1.5, 0.24] },
    { u: 0.4, end: [0.12, 1.94, 0.42], from: [0.14, 1.5, 0.36] },
    { u: 0.62, end: [0.24, 1.36, 0.5], from: [0.24, 1.0, 0.38] },
    { u: 0.8, end: [0.3, 1.38, 0.5], from: [0.28, 1.0, 0.36] },
  ] }], on: [null, { at: [-0.42, 1.18, 0.34], flat: [0, 1, 0] }] }, // prettier-ignore
  // a knife laid on the stone, drawn across it, and looked at
  whet: { long: 3.4, lean: 0.24, most: 0.7, high: 0.95, rests: 0.12, things: [{ thing: 'blunt', hands: [1], keys: [
    { u: 0, end: [-0.05, 0.99, 0.48], from: [0.3, 1.02, 0.36], face: FWD },
    { u: 0.3, end: [-0.02, 0.98, 0.5], from: [0.33, 1.02, 0.42] },
    { u: 0.6, end: [-0.09, 0.98, 0.46], from: [0.26, 1.02, 0.34] },
    { u: 0.82, end: [0.0, 1.28, 0.42], from: [0.2, 1.06, 0.33] },
  ] }] }, // prettier-ignore
  // small quick blows on a pot that lies over an iron
  tinker: { long: 1.1, seat: true, clip: 'sitting-idle', rests: 0.25, lean: 0.12, things: [
    { thing: 'hammer', hands: [1], keys: [
      { u: 0, end: [0.05, 0.84, 0.62], from: [0.24, 0.92, 0.36], face: [0, -1, 0], hit: true },
      { u: 0.45, end: [0.1, 1.08, 0.58], from: [0.26, 0.96, 0.34] },
      { u: 0.7, end: [0.1, 1.08, 0.58], from: [0.26, 0.96, 0.34] },
    ] },
    { thing: 'kettle', hands: [-1], keys: [{ u: 0, end: [0.05, 0.78, 0.66], from: [-0.02, 0.62, 0.6], face: FWD }] },
  ] }, // prettier-ignore
  // both arms up to where it comes from
  foretell: { long: 4.4, lean: -0.08, things: [], on: [{ at: [0.42, 1.82, 0.26], flat: [0, -1, 0.4] }, { at: [-0.42, 1.8, 0.26], flat: [0, -1, 0.4] }] }, // prettier-ignore
};
