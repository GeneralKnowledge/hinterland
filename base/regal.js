// What is stood and hung about a house to be looked at by whoever comes in: velvet in folds, gold leaf, a chair one sits in to be painted, plate that nobody eats
// off. Everything is built with a Mason as in furniture.js: it stands on y 0 with its front to -z, and k says which of its kind it is; what hangs on a wall has the
// wall at z 0 behind it. household.js puts it into the rooms of those who can pay for it, stateroom.js behind whoever is having themselves painted.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, GLOW, IRON } from './homes.js';
import { put, stick, rag } from './goods.js';
import { drum } from './homestead.js';

const { sin, cos, PI, floor, max, min, abs, round, hypot } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no, true: true },
  I = { mat: IRON, ...no },
  C = { mat: DAUB, course: 2, ...no },
  S = { mat: STONE, course: -1, ...no },
  F = { mat: GLOW, ...no },
  q = (k, i) => hash(floor(k * 7919) + i, i * 3 + 1, 3101),
  bump = (b, x0, x1, y0, y1, z0, z1) =>
    b.solidOnly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]); // prettier-ignore
export const GILT = { mat: IRON, course: 2, ...no, true: true }, // leaf of gold
  brocade = (dye, o) => rag(dye, { course: 1, ...o }), // with a figure in gold thread
  CANVAS = { mat: DAUB, course: 20, ...no }; // for a picture that is laid over it
const ball = (b, x, y, z, r, m, tall = 1) => {
  // from the foot up, in rings
  const n = r > 0.05 ? 10 : 7;
  b.loft([0.04, 0.2, 0.5, 0.8, 0.96].map(v => Array.from({ length: n }, (_, i) => [x + r * sin(PI * v) * cos((i / n) * 2 * PI), y - r * tall * cos(PI * v), z + r * sin(PI * v) * sin((i / n) * 2 * PI)])), m); // prettier-ignore
};
// Something turned on a lathe: [[height, radius]…] from the foot up.
const turned = (b, x, z, l, m, n = 9) =>
  b.loft(l.map(([y, r]) => Array.from({ length: n }, (_, i) => [x + r * cos((i / n) * 2 * PI), y, z + r * sin((i / n) * 2 * PI)])), m); // prettier-ignore

// ------------------------------------------------------------------ cloth in folds
// Heavy cloth hanging from y1 down H, between x0 and x1. to: tied back towards that side, -1 or 1, at `tie` of its height; 0: hanging straight.
export function drape(
  b,
  {
    x0 = -0.5,
    x1 = 0.5,
    y1 = 2.6,
    H = 2.6,
    z = 0,
    k = 0,
    m = rag(3),
    deep = 0.05,
    folds = 0,
    to = 0,
    tie = 0.42,
    rows = 0,
    fringe = false,
  } = {},
) {
  // prettier-ignore
  const W = abs(x1 - x0),
    n = folds || max(3, round(W / 0.17)),
    N = n * 6,
    J = rows || (to ? 13 : 5),
    at = (u, v, back) => {
      // v: 0 at the foot, 1 at the rail
      const pinch = to ? Math.exp(-(((v - tie) / 0.16) ** 2)) * 0.8 + (v < tie ? 0.38 * (1 - Math.exp(-(((tie - v) / 0.2) ** 2))) : 0.72 * smooth(1, tie, v) * (1 - Math.exp(-(((v - tie) / 0.16) ** 2)))) : 0, // prettier-ignore
        side = to > 0 ? max(x0, x1) : min(x0, x1),
        x = x0 + (x1 - x0) * u,
        way = 2 * PI * (n * u + 0.35 * sin(5 * u + 9 * k) + 0.1 * sin(3 * v + 7 * k));
      return [x + (side - x) * min(0.86, pinch) + 0.012 * cos(way), y1 - H * (1 - v), z - deep * (0.55 + 0.6 * (1 - v)) * (1 + sin(way) + 0.35 * sin(2 * way + 1)) - 0.09 * pinch + (back ? 0.018 : 0)]; // prettier-ignore
    };
  b.loft(
    Array.from({ length: J + 1 }, (_, j) => {
      const v = j / J,
        row = [];
      for (let i = 0; i <= N; i++) row.push(at(i / N, v));
      for (let i = N; i >= 0; i -= 3) row.push(at(i / N, v, true));
      return row;
    }),
    { seed: q(k, 1), ...m },
  );
  if (to) {
    const [x, y, Z] = at(0.5, tie);
    for (const e of [0, 0.03]) stick(b, [x - 0.13, y + e, Z - 0.02], [x + 0.13, y + 0.035 + e, Z - 0.02], 0.013, GILT); // prettier-ignore
    drum(b, [x - to * 0.02, y - 0.26, Z - 0.05], [x - to * 0.02, y - 0.06, Z - 0.04], 0.03, { ...GILT, thin: 0.35 }, 7); // prettier-ignore
  }
  if (fringe) for (let i = 0; i < n * 2; i++) { const p = at((i + 0.5) / n / 2, 0); b.block(p[0], p[1] - 0.05, p[2], W / n / 2.4, 0.07, 0.014, GILT); } // prettier-ignore
}
const smooth = (a, b, v) => {
  const t = max(0, min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Cloth slung from one point to another, `sag` deep, H from its upper to its lower edge.
export function swag(
  b,
  [xa, ya],
  [xb, yb],
  { sag = 0.5, H = 0.7, z = 0, k = 0, m = rag(3), deep = 0.11 } = {},
) {
  // prettier-ignore
  const J = 14,
    n = 4,
    N = 18;
  b.loft(
    Array.from({ length: J + 1 }, (_, j) => {
      const t = j / J,
        belly = 4 * t * (1 - t),
        cx = xa + (xb - xa) * t,
        top = ya + (yb - ya) * t - sag * 0.45 * belly,
        h = H * (0.16 + 0.84 * belly ** 0.6),
        row = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N,
          a = 2 * PI * n * u + 0.6 * sin(4 * t + 8 * k);
        row.push([
          cx,
          top - u * h,
          z - deep * (0.3 + 0.7 * belly) * (0.6 + 0.8 * sin(PI * u) + 0.45 * sin(a)),
        ]);
      }
      for (let i = N; i >= 0; i -= 3) row.push([cx, top - (i / N) * h, z + 0.02]);
      return row;
    }),
    { seed: q(k, 1), ...m },
  );
  for (const [x, y] of [[xa, ya], [xb, yb]]) ball(b, x, y - 0.03, z - 0.09, 0.055, GILT); // prettier-ignore
}
// Before a tall window, or a bed, or nothing at all: two lengths of velvet from a gilded pole, W between them.
export function curtains(b, k = 0, { W = 1, H = 2.7, dye = 3, rich = 1 } = {}) {
  const m = rich > 0.7 ? brocade(dye) : rag(dye);
  drum(b, [-W / 2 - 0.42, H + 0.03, -0.1], [W / 2 + 0.42, H + 0.03, -0.1], 0.02, GILT, 7);
  for (const e of [-1, 1]) {
    ball(b, e * (W / 2 + 0.46), H + 0.03, -0.1, 0.045, GILT);
    drape(b, { x0: e * (W / 2 + 0.36), x1: e * (W / 2 - 0.14), y1: H, H: H - 0.02, z: -0.04, k: q(k, e + 2), m, to: e, tie: 0.4, deep: 0.035 }); // prettier-ignore
  }
}

// ------------------------------------------------------------------ to sit on
// A chair of state: as high at the back as whoever sits in it is when they stand up. SEATED is where they sit, as household.js and seat.js want it.
export const SEATED = [0.5, 0.2];
export function stateChair(b, k = 0, { dye = 3, tall = 1.62, W = 0.72 } = {}) {
  const X = W / 2,
    h = SEATED[0],
    m = brocade(dye);
  for (const e of [-1, 1]) {
    // legs like those of a lion, and the posts of the back
    turned(b, e * X, -0.27, [[0, 0.045], [0.05, 0.05], [0.09, 0.024], [0.24, 0.03], [0.34, 0.042], [h - 0.1, 0.034]], GILT); // prettier-ignore
    b.block(e * X, h - 0.1, -0.27, 0.075, 0.1, 0.075, GILT);
    b.hex([[e * X - 0.034, 0, 0.36], [e * X + 0.034, 0, 0.36], [e * X + 0.034, 0, 0.43], [e * X - 0.034, 0, 0.43], [e * X - 0.034, h, 0.27], [e * X + 0.034, h, 0.27], [e * X + 0.034, h, 0.33], [e * X - 0.034, h, 0.33]], GILT); // prettier-ignore
    b.hex([[e * X - 0.034, h, 0.27], [e * X + 0.034, h, 0.27], [e * X + 0.034, h, 0.33], [e * X - 0.034, h, 0.33], [e * X - 0.03, tall, 0.37], [e * X + 0.03, tall, 0.37], [e * X + 0.03, tall, 0.43], [e * X - 0.03, tall, 0.43]], GILT); // prettier-ignore
    turned(b, e * X, 0.4, [[tall, 0.036], [tall + 0.03, 0.02], [tall + 0.07, 0.05], [tall + 0.12, 0.042], [tall + 0.2, 0.004]], GILT); // prettier-ignore
    // an arm, ending in a scroll under the hand
    turned(
      b,
      e * X,
      -0.25,
      [
        [h, 0.034],
        [h + 0.06, 0.02],
        [h + 0.13, 0.034],
        [h + 0.2, 0.02],
      ],
      GILT,
    );
    b.hex([[e * X - 0.036, h + 0.19, -0.3], [e * X + 0.036, h + 0.19, -0.3], [e * X + 0.03, h + 0.25, 0.32], [e * X - 0.03, h + 0.25, 0.32], [e * X - 0.036, h + 0.235, -0.3], [e * X + 0.036, h + 0.235, -0.3], [e * X + 0.03, h + 0.29, 0.32], [e * X - 0.03, h + 0.29, 0.32]], GILT); // prettier-ignore
    drum(b, [e * X - 0.042, h + 0.185, -0.31], [e * X + 0.042, h + 0.185, -0.31], 0.052, GILT, 9);
    b.block(e * X, h + 0.245, 0.03, 0.06, 0.022, 0.36, m);
  }
  b.block(0, h - 0.11, -0.28, W, 0.075, 0.05, GILT);
  b.block(0, h - 0.11, 0.02, W, 0.07, 0.6, GILT);
  // a cushion that has been sat on, with a tassel at each corner
  b.loft([[0, 0.93], [0.03, 1], [0.075, 0.97], [0.1, 0.7]].map(([y, s]) => [[-1, -1], [0, -1.04], [1, -1], [1.03, 0], [1, 1], [0, 1.02], [-1, 1], [-1.03, 0]].map(([u, v]) => [u * (X - 0.045) * s, h - 0.045 + y * 0.85, -0.01 + v * 0.27 * s])), m); // prettier-ignore
  b.block(0, h + 0.02, 0, (X - 0.045) * 1.5, 0.02, 0.4, m);
  // the back: cloth in a frame, and over it a sun, or a shell, or leaves
  const lean = y => 0.3 + ((y - h) / (tall - h)) * 0.1;
  b.hex([[-X + 0.05, h + 0.14, lean(h) - 0.02], [X - 0.05, h + 0.14, lean(h) - 0.02], [X - 0.05, h + 0.14, lean(h) + 0.02], [-X + 0.05, h + 0.14, lean(h) + 0.02], [-X + 0.05, tall - 0.06, lean(tall) - 0.03], [X - 0.05, tall - 0.06, lean(tall) - 0.03], [X - 0.05, tall - 0.06, lean(tall) + 0.02], [-X + 0.05, tall - 0.06, lean(tall) + 0.02]], m); // prettier-ignore
  for (const [y, t] of [[h + 0.1, 0.05], [tall - 0.075, 0.07]]) b.block(0, y, lean(y), W, t, 0.055, GILT); // prettier-ignore
  const kind = floor(3 * q(k, 5)),
    y = tall + 0.02,
    z = lean(tall) - 0.01;
  if (kind === 0) {
    for (let i = 0; i <= 10; i++) { const a = (i / 10) * PI, r = i % 2 ? 0.2 : 0.27; stick(b, [cos(a) * 0.07, y + sin(a) * 0.07, z], [cos(a) * r, y + sin(a) * r, z], 0.014, { ...GILT, thin: 0.3 }); } // prettier-ignore
    drum(b, [0, y + 0.02, z - 0.03], [0, y + 0.02, z + 0.02], 0.1, GILT, 12);
  } else if (kind === 1)
    for (let i = 0; i <= 8; i++) { const a = PI * (0.08 + 0.84 * (i / 8)); stick(b, [cos(a) * 0.05, y - 0.01, z], [cos(a) * 0.24, y + sin(a) * 0.2, z], 0.032, { ...GILT, thin: 1.25 }); } // prettier-ignore
  else
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const x = e * (0.05 + 0.062 * i), t = y + 0.15 - 0.026 * i; ball(b, x, t - 0.03, z, 0.034, GILT, 1.7 - 0.12 * i); } // prettier-ignore
  bump(b, -X, X, 0, h, -0.28, 0.3);
  bump(b, -X, X, h, tall, 0.27, 0.42);
}
// The seat of whoever rules: three steps, the chair, and a cloth of state over it, from under the roof to the floor.
export function seatOfState(b, k = 0, { dye = 3, two = 4, sign = 0, H = 3.7, sun = null } = {}) {
  for (const [i, [W, D]] of [
    [3, 1.9],
    [2.5, 1.62],
    [2, 1.35],
  ].entries()) {
    b.block(0, 0.14 * i, (1.9 - D) / 2, W, 0.14, D, { mat: STONE, course: 5, seed: q(k, i) });
    if (i < 2) b.block(0, 0.14 * (i + 1) - 0.022, (1.9 - D) / 2 - D / 2 + 0.01, W, 0.022, 0.03, GILT);
  }
  // carpet comes down over the steps
  for (const [i, D] of [1.9, 1.62, 1.35].entries()) {
    const z = 0.95 - D;
    b.block(0, 0.14 * i, z - 0.008, 1.05, 0.15, 0.012, rag(dye));
    b.block(0, 0.14 * (i + 1), z + 0.14, 1.05, 0.012, 0.3, rag(dye));
  }
  b.block(0, 0.425, 0.05, 1.05, 0.012, 0.9, rag(dye));
  stateChair(put(b, 0, 0.42, 0.18), k, { dye, tall: 1.75, W: 0.8 });
  // the cloth of state
  const z = 0.86,
    X = 0.92;
  drape(b, { x0: -X, x1: X, y1: H, H: H - 0.44, z, k, m: brocade(two), deep: 0.022, folds: 7, rows: 3 });
  b.block(0, 1.95, z - 0.085, 0.86, 1.05, 0.012, { ...rag(dye), glyph: sign + 1 });
  b.block(0, H, 0.3, 2 * X + 0.12, 0.07, 1.2, GILT);
  b.block(0, H - 0.02, 0.3, 2 * X, 0.02, 1.1, rag(two));
  const val = (x0, x1, zz, yaw) => {
    // its edge is cut in tongues, each with a tassel
    const n = 7,
      o = put(b, (x0 + x1) / 2, 0, zz, yaw),
      W = abs(x1 - x0) || 1.18;
    o.block(0, H - 0.18, 0, W, 0.2, 0.02, brocade(two));
    for (let i = 0; i < n; i++) {
      const x = -W / 2 + ((i + 0.5) * W) / n;
      o.block(x, H - 0.32, 0, (W / n) * 0.94, 0.15, 0.022, { ...rag(i % 2 ? dye : two), tx: 1 });
      drum(o, [x, H - 0.4, 0], [x, H - 0.32, 0], 0.012, GILT, 5);
    }
  };
  val(-X - 0.04, X + 0.04, -0.29, 0);
  for (const e of [-1, 1]) {
    val(e * (X + 0.04), e * (X + 0.04), 0.3, PI / 2);
    for (const zz of [-0.27, 0.84]) turned(b, e * (X + 0.02), zz, [[H + 0.06, 0.05], [H + 0.1, 0.025], [H + 0.15, 0.06], [H + 0.22, 0.05], [H + 0.34, 0.004]], GILT); // prettier-ignore
    drape(b, { x0: e * (X + 0.04), x1: e * (X - 0.4), y1: H - 0.05, H: H - 0.48, z: 0.8, k: q(k, 7 + e), m: rag(dye), to: e, tie: 0.45, deep: 0.03 }); // prettier-ignore
  }
  // and what everybody is meant to see from the door
  if (!sun) return;
  const y = H + 0.42;
  for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, r = i % 2 ? 0.42 : 0.6; stick(b, [cos(a) * 0.16, y + sin(a) * 0.16, 0.86], [cos(a) * r, y + sin(a) * r, 0.86], 0.03, { ...GILT, thin: 0.25 }); } // prettier-ignore
  drum(b, [0, y, 0.8], [0, y, 0.9], 0.2, GILT, 14);
}

// ------------------------------------------------------------------ on the floor and over tables
// Knotted by somebody a long way off: a border, a field with a figure in it, and three stars down the middle.
export function carpet(b, k = 0, W = 2.4, D = 1.6, dyes = [3, 4, 0]) {
  const [a, c, d] = dyes,
    lay = (w1, d1, y, m) => b.block(0, 0, 0, w1, y, d1, { ...m, up: true });
  lay(W, D, 0.014, rag(c));
  lay(W - 0.12, D - 0.12, 0.016, rag(d));
  lay(W - 0.17, D - 0.17, 0.018, rag(c));
  lay(W - 0.44, D - 0.44, 0.02, rag(d));
  lay(W - 0.5, D - 0.5, 0.022, brocade(a));
  const n = max(1, round((W - 0.7) / 1.1)),
    s = min(0.5, (D - 0.7) * 0.42);
  for (let i = 0; i < n; i++)
    for (const [r, m, y] of [[1, rag(c), 0.024], [0.72, rag(d), 0.026], [0.46, rag(a), 0.028]])
      for (const t of [0, PI / 4]) b.block((i - (n - 1) / 2) * ((W - 0.6) / n), 0, 0, s * r, y, s * r, { ...m, yaw: t, up: true }); // prettier-ignore
  for (const e of [-1, 1]) for (let i = 0; i < D / 0.07; i++) b.block(e * (W / 2 + 0.035), 0, -D / 2 + 0.035 + i * 0.07, 0.08, 0.008, 0.024, { ...rag(5), up: true }); // prettier-ignore
  void k;
}
// From the door to the throne: L long, along z.
export function runner(b, k = 0, L = 6, dyes = [3, 0], W = 1.15) {
  b.block(0, 0, 0, W, 0.014, L, { ...rag(dyes[1]), up: true });
  b.block(0, 0, 0, W - 0.1, 0.017, L, { ...rag(dyes[0]), up: true });
  for (const e of [-1, 1]) b.block(e * (W / 2 - 0.14), 0, 0, 0.035, 0.02, L, { ...rag(dyes[1]), up: true });
  void k;
}
// A table under a cloth that reaches the floor.
export function clothTable(b, k = 0, { L = 1.2, D = 0.75, H = 0.78, dye = 3 } = {}) {
  const m = rag(dye);
  b.block(0, H, 0, L + 0.03, 0.014, D + 0.03, m);
  const n = max(6, round((2 * (L + D)) / 0.24)) * 4,
    ring = (y, more) =>
      Array.from({ length: n }, (_, i) => {
        const t = (i / n) * 2 * (L + D),
          e = 0.012 + more * (1 + sin((i / n) * 2 * PI * (n / 8) + 3 * sin(9 * k + i * 0.2)));
        const [x, z, nx, nz] = t < L ? [t - L / 2, -D / 2, 0, -1] : t < L + D ? [L / 2, t - L - D / 2, 1, 0] : t < 2 * L + D ? [L / 2 - (t - L - D), D / 2, 0, 1] : [-L / 2, D / 2 - (t - 2 * L - D), -1, 0]; // prettier-ignore
        return [x + nx * e, y, z + nz * e];
      });
  b.loft([ring(0.015, 0.03), ring(0.3, 0.018), ring(H * 0.75, 0.006), ring(H, 0)], m);
  b.loft([ring(0.02, 0.034), ring(0.075, 0.034)], GILT);
  bump(b, -L / 2, L / 2, 0, H, -D / 2, D / 2);
  return H + 0.014;
}

// ------------------------------------------------------------------ light
const candle = (b, x, y, z, h = 0.14, lit = true) => {
  drum(b, [x, y, z], [x, y + h, z], 0.011, C, 6);
  if (lit) b.block(x, y + h, z, 0.014, 0.036, 0.014, { ...F, tx: 0.2, tz: 0.2 });
};
export function candelabrum(b, k = 0, { H = 1.55, lit = true, n = 5 } = {}) {
  for (const a of [0.5, 2.6, 4.7]) stick(b, [0, 0.16, 0], [cos(a) * 0.2, 0.02, sin(a) * 0.2], 0.022, { ...GILT, thin: 0.8 }); // prettier-ignore
  turned(b, 0, 0, [[0.1, 0.05], [0.16, 0.062], [0.2, 0.026], [H * 0.42, 0.017], [H * 0.45, 0.045], [H * 0.48, 0.019], [H - 0.16, 0.014], [H - 0.12, 0.034], [H - 0.04, 0.014], [H, 0.034]], GILT); // prettier-ignore
  candle(b, 0, H, 0, 0.1 + 0.08 * q(k, 9), lit);
  for (let i = 0; i < n - 1; i++) {
    const a = (i / (n - 1)) * 2 * PI + 0.6,
      R = 0.2,
      at = (r, y) => [cos(a) * r, y, sin(a) * r],
      l = [[0, H - 0.14], [0.08, H - 0.2], [0.16, H - 0.18], [R, H - 0.08]]; // prettier-ignore
    for (let j = 1; j < l.length; j++) stick(b, at(...l[j - 1]), at(...l[j]), 0.011, GILT);
    drum(b, at(R, H - 0.085), at(R, H - 0.06), 0.034, GILT, 8);
    candle(b, ...at(R, H - 0.06), 0.09 + 0.08 * q(k, 10 + i), lit);
  }
}
// From the ceiling: the hook is at 0, and it hangs `drop` below it.
export function chandelier(b, k = 0, { drop = 1.6, R = 0.75, lit = true } = {}) {
  drum(b, [0, -drop + 0.5, 0], [0, 0, 0], 0.012, I, 5);
  turned(b, 0, 0, [[-drop - 0.2, 0.005], [-drop - 0.14, 0.06], [-drop - 0.06, 0.1], [-drop + 0.02, 0.05], [-drop + 0.2, 0.032], [-drop + 0.28, 0.075], [-drop + 0.36, 0.03], [-drop + 0.5, 0.018]], GILT, 10); // prettier-ignore
  for (const [n, r, y] of [
    [8, R, -drop],
    [6, R * 0.55, -drop + 0.3],
  ])
    // prettier-ignore
    for (let i = 0; i < n; i++) {
      const a = ((i + (n === 6 ? 0.5 : 0)) / n) * 2 * PI,
        at = (s, v) => [cos(a) * r * s, y + v, sin(a) * r * s],
        l = [[0.06, 0], [0.35, -0.1], [0.7, -0.09], [0.95, 0.0], [1, 0.07]];
      for (let j = 1; j < l.length; j++) stick(b, at(...l[j - 1]), at(...l[j]), 0.012, GILT);
      drum(b, at(1, 0.07), at(1, 0.1), 0.042, GILT, 8);
      candle(b, ...at(1, 0.1), 0.09 + 0.06 * q(k, i + n * 9), lit);
    }
}

// ------------------------------------------------------------------ to be looked at
export function column(b, x, z, H, r = 0.2, m = { mat: DAUB, course: 2, ...no }) {
  b.block(x, 0, z, r * 3, 0.14, r * 3, S);
  turned(b, x, z, [[0.14, r * 1.42], [0.2, r * 1.42], [0.25, r * 1.12], [0.3, r * 1.25], [0.35, r * 1.02], [H * 0.4, r], [H - 0.36, r * 0.84], [H - 0.33, r * 0.95], [H - 0.29, r * 0.84]], m, 16); // prettier-ignore
  turned(
    b,
    x,
    z,
    [
      [H - 0.29, r * 0.86],
      [H - 0.2, r * 1.05],
      [H - 0.08, r * 1.35],
    ],
    GILT,
    14,
  );
  for (const e of [-1, 1]) for (const f of [-1, 1]) ball(b, x + e * r * 1.05, H - 0.1, z + f * r * 1.05, r * 0.3, GILT); // prettier-ignore
  b.block(x, H - 0.07, z, r * 2.8, 0.09, r * 2.8, S);
}
// Plate, on steps under a white cloth: nobody eats off it. What can be told from it is how much of it there is.
export function plateBuffet(b, k = 0, { W = 1.7, dye = 3, much = 1 } = {}) {
  const X = W / 2;
  b.block(0, 0, 0.02, W, 0.86, 0.52, { ...w, seed: q(k, 1) });
  for (const x of [-0.25, 0.25]) {
    b.block(x * W, 0.12, -0.25, W * 0.42, 0.6, 0.02, { ...w, seed: q(k, 2 + x) });
    b.block(x * W, 0.2, -0.265, W * 0.32, 0.44, 0.015, { ...w, seed: q(k, 4 + x) });
    b.block(x * W * 0.3, 0.42, -0.28, 0.03, 0.06, 0.02, GILT);
  }
  b.block(0, 0.86, 0, W + 0.05, 0.02, 0.57, rag(5));
  b.block(0, 0.7, -0.29, W + 0.05, 0.17, 0.008, rag(5));
  for (const [i, y] of [1.14, 1.42].entries()) {
    b.block(0, y, 0.16 + 0.05 * i, W * (0.94 - 0.1 * i), 0.024, 0.24 - 0.04 * i, rag(5));
    b.block(0, 0.88, 0.17 + 0.05 * i, W * (0.92 - 0.1 * i), y - 0.88, 0.2 - 0.04 * i, rag(5));
  }
  drape(b, { x0: -X, x1: X, y1: 2.35, H: 0.95, z: 0.27, k, m: brocade(dye), deep: 0.014, folds: 8, rows: 2 });
  b.block(0, 2.35, 0.24, W + 0.08, 0.06, 0.08, GILT);
  // dishes stood on edge, jugs, and cups with lids
  for (const [r, [y, z, n]] of [
    [0.88, -0.05, 5],
    [1.165, 0.15, 6],
    [1.445, 0.2, 5],
  ].entries())
    // prettier-ignore
    for (let i = 0; i < n; i++) {
      if (q(k, 40 + r * 9 + i) > 0.35 + 0.65 * much) continue;
      const x = ((i + 0.5) / n - 0.5) * W * (0.94 - 0.1 * r),
        u = q(k, 70 + r * 9 + i),
        m = u < 0.76 ? GILT : I;
      if (r > 0 && i % 2 === 0) {
        const R = 0.11 + 0.035 * q(k, 90 + i + r);
        drum(b, [x, y + R, z - 0.045], [x, y + R + 0.006, z - 0.03], R, m, 14);
        drum(b, [x, y + R - 0.002, z - 0.052], [x, y + R, z - 0.04], R * 0.6, m, 12);
      } else if (u < 0.5) turned(b, x, z, [[y, 0.045], [y + 0.02, 0.016], [y + 0.06, 0.014], [y + 0.09, 0.05], [y + 0.15, 0.056], [y + 0.165, 0.058], [y + 0.2, 0.022], [y + 0.24, 0.006]], m); // prettier-ignore
      else {
        turned(b, x, z, [[y, 0.045], [y + 0.02, 0.03], [y + 0.08, 0.065], [y + 0.14, 0.05], [y + 0.2, 0.024], [y + 0.25, 0.036]], m); // prettier-ignore
        for (const [p, s] of [[[0.03, 0.22], [0.095, 0.18]], [[0.095, 0.18], [0.06, 0.08]]]) stick(b, [x + p[0], y + p[1], z], [x + s[0], y + s[1], z], 0.008, m); // prettier-ignore
      }
    }
  bump(b, -X, X, 0, 0.88, -0.28, 0.3);
  bump(b, -X, X, 0.88, 1.6, 0.05, 0.3);
}
// A whole harness on its stand, as if somebody were in it.
export function harness(b, k = 0, { dye = 3 } = {}) {
  const m = q(k, 1) < 0.35 ? { ...GILT } : { ...I, seed: 0.2 },
    g = GILT;
  b.block(0, 0, 0, 0.62, 0.1, 0.5, { ...w, seed: q(k, 2) });
  for (const e of [-1, 1]) {
    turned(b, e * 0.11, 0, [[0.18, 0.05], [0.3, 0.062], [0.5, 0.055], [0.56, 0.07], [0.62, 0.066], [0.82, 0.088], [0.94, 0.092]], m, 9); // prettier-ignore
    b.loft([[0.1, 0.05, -0.17], [0.15, 0.052, -0.13], [0.2, 0.045, -0.04]].map(([y, r, z0]) => [[-r, 0.06], [r, 0.06], [r, z0 + 0.03], [0, z0], [-r, z0 + 0.03]].map(([x, z]) => [e * 0.11 + x, y, z])), m); // prettier-ignore
    ball(b, e * 0.11, 0.57, -0.035, 0.052, g);
    // shoulders, arms, and gloves laid on what they lean on
    ball(b, e * 0.225, 1.41, 0, 0.098, m, 0.8);
    drum(b, [e * 0.27, 1.12, -0.02], [e * 0.24, 1.38, 0], 0.05, m, 9);
    ball(b, e * 0.275, 1.12, -0.02, 0.058, g);
    drum(b, [e * 0.275, 1.1, -0.04], [e * 0.06, 1.04, -0.24], 0.045, { ...m, thin: 0.85 }, 9);
    b.block(e * 0.045, 1.0, -0.25, 0.08, 0.07, 0.07, m);
  }
  b.loft([[0.86, 0.19, 0.15], [0.95, 0.165, 0.125], [1.03, 0.15, 0.115], [1.2, 0.19, 0.155], [1.36, 0.19, 0.13], [1.46, 0.1, 0.085], [1.5, 0.075, 0.07]].map(([y, a, c]) => Array.from({ length: 14 }, (_, i) => [a * cos((i / 14) * 2 * PI), y, c * sin((i / 14) * 2 * PI) * (sin((i / 14) * 2 * PI) < 0 ? 1.15 : 1)])), m); // prettier-ignore
  b.loft([[0.84, 0.2, 0.16], [0.88, 0.2, 0.16]].map(([y, a, c]) => Array.from({ length: 12 }, (_, i) => [a * cos((i / 12) * 2 * PI), y, c * sin((i / 12) * 2 * PI)])), g); // prettier-ignore
  b.loft([[1.52, 0.085, 0.09], [1.6, 0.098, 0.115], [1.68, 0.1, 0.12], [1.76, 0.075, 0.095], [1.8, 0.02, 0.03]].map(([y, a, c]) => Array.from({ length: 12 }, (_, i) => [a * cos((i / 12) * 2 * PI), y, c * sin((i / 12) * 2 * PI)])), m); // prettier-ignore
  b.block(0, 1.645, -0.115, 0.15, 0.016, 0.02, { mat: WOOD, course: -0.9, ...no, seed: 0.1 });
  b.block(0, 1.52, -0.105, 0.02, 0.27, 0.03, g);
  for (let i = 0; i < 5; i++) stick(b, [0, 1.8, 0.02], [0.02 * sin(i), 1.95 + 0.05 * cos(i), 0.06 + 0.055 * i], 0.02, { ...rag(dye), thin: 0.5 }); // prettier-ignore
  drum(b, [0, 0.1, -0.27], [0, 0.98, -0.25], 0.016, I, 6);
  b.block(0, 0.96, -0.25, 0.24, 0.025, 0.035, g);
  ball(b, 0, 1.1, -0.25, 0.026, g);
  bump(b, -0.31, 0.31, 0, 1.9, -0.25, 0.25);
}
// Somebody who mattered, from the shoulders up, on a pillar.
export function bust(b, k = 0) {
  const m = q(k, 1) < 0.3 ? GILT : C;
  b.block(0, 0, 0, 0.42, 0.1, 0.42, S);
  b.block(0, 0.1, 0, 0.32, 0.92, 0.32, { ...S, tx: 0.94, tz: 0.94 });
  b.block(0, 1.02, 0, 0.42, 0.07, 0.42, S);
  b.block(0, 0.5, -0.165, 0.2, 0.14, 0.012, GILT);
  turned(
    b,
    0,
    0,
    [
      [1.09, 0.08],
      [1.13, 0.09],
      [1.16, 0.05],
      [1.21, 0.06],
    ],
    m,
  );
  b.loft([[1.2, 0.09, 0.07], [1.28, 0.19, 0.1], [1.36, 0.2, 0.105], [1.42, 0.13, 0.08], [1.45, 0.06, 0.06], [1.53, 0.055, 0.058], [1.56, 0.07, 0.082], [1.63, 0.078, 0.1], [1.71, 0.08, 0.102], [1.78, 0.06, 0.08], [1.81, 0.02, 0.03]].map(([y, a, c]) => Array.from({ length: 14 }, (_, i) => [a * cos((i / 14) * 2 * PI), y, c * sin((i / 14) * 2 * PI) - (y > 1.5 ? 0.02 : 0)])), m); // prettier-ignore
  b.block(0, 1.61, -0.135, 0.022, 0.055, 0.03, { ...m, tz: 0.4 });
  for (const e of [-1, 1]) b.block(e * 0.032, 1.665, -0.112, 0.042, 0.012, 0.018, m);
  for (let i = 0; i < 9; i++) { const a = PI * (0.05 + (i / 8) * 0.9); ball(b, cos(a) * 0.088, 1.735, sin(a) * 0.1 - 0.015, 0.024, m === C ? GILT : m, 1.4); } // prettier-ignore
  bump(b, -0.2, 0.2, 0, 1.75, -0.2, 0.2);
}
// How the heavens go round, in rings of brass.
export function heavens(b, k = 0, s = 1) {
  turned(b, 0, 0, [[0, 0.09 * s], [0.02 * s, 0.09 * s], [0.04 * s, 0.03 * s], [0.12 * s, 0.018 * s], [0.14 * s, 0.03 * s], [0.17 * s, 0.012 * s]], GILT); // prettier-ignore
  const R = 0.17 * s,
    y = 0.17 * s + R;
  for (const [t, u] of [
    [0.4, 0],
    [1.2, 0.9],
    [0.2 + PI / 2, 0.3],
    [0.9 + 2 * q(k, 1), 1.9],
  ])
    // prettier-ignore
    for (let i = 0; i < 20; i++) {
      const at = i => { const a = (i / 20) * 2 * PI, x = cos(a) * R, v = sin(a) * R; return [x * cos(u) - v * sin(u) * sin(t), y + v * cos(t), x * sin(u) + v * cos(u) * sin(t)]; }; // prettier-ignore
      stick(b, at(i), at(i + 1), 0.0065 * s, GILT);
    }
  ball(b, 0, y, 0, 0.045 * s, rag(4));
}
// Bound in leather, on shelves to the ceiling: more than anybody has read.
export function library(b, k = 0, { W = 1.35, H = 2.1 } = {}) {
  const n = floor(H / 0.36);
  for (const e of [-1, 1]) b.block((e * W) / 2, 0, 0.05, 0.05, H, 0.34, { ...w, seed: q(k, 1 + e) });
  b.block(0, 0, 0.21, W, H, 0.02, { ...w, seed: q(k, 4) });
  b.block(0, H, 0.04, W + 0.14, 0.08, 0.4, { ...w, seed: q(k, 5) });
  b.block(0, H + 0.02, -0.165, W + 0.1, 0.03, 0.02, GILT);
  for (let j = 0; j < n; j++) {
    const y = 0.1 + j * ((H - 0.1) / n);
    b.block(0, y, 0.05, W, 0.03, 0.32, { ...w, seed: q(k, 6 + j) });
    let x = -W / 2 + 0.05;
    for (let i = 0; x < W / 2 - 0.09 && i < 40; i++) {
      const u = i * 7 + j * 311,
        t = 0.028 + 0.035 * q(k, u + 20),
        h = 0.17 + 0.09 * q(k, u + 21);
      if (q(k, u + 22) < 0.07) { x += 0.07 + 0.08 * q(k, u + 23); continue; } // prettier-ignore
      const m = rag([13, 2, 8, 9, 4, 11, 3, 6][floor(8 * q(k, u + 24))]);
      b.block(x + t / 2, y + 0.03, 0.03, t - 0.003, h, 0.18, { ...m, roll: q(k, u + 25) < 0.08 ? 0.12 : 0 });
      if (q(k, u + 26) < 0.6) b.block(x + t / 2, y + 0.03 + h * 0.72, -0.062, t - 0.002, 0.012, 0.006, GILT);
      x += t;
    }
  }
  bump(b, -W / 2, W / 2, 0, H, -0.12, 0.24);
}
// A bed that is a small house: four posts to the ceiling, a roof of brocade, curtains for the draught and for nobody to see in. H: as high as the room lets it.
export function stateBed(b, k = 0, { dye = 3, two = 4, H = 2.6, sign = 0 } = {}) {
  const W = 1.75,
    L = 2.05;
  b.block(0, 0, -0.06, W + 0.34, 0.1, L + 0.22, { ...w, seed: q(k, 1) });
  b.block(0, 0.1, 0, W, 0.3, L, { ...w, seed: q(k, 2) });
  b.block(0, 0.24, -L / 2 - 0.005, W * 0.96, 0.1, 0.02, GILT);
  b.block(0, 0.4, 0, W - 0.1, 0.24, L - 0.1, { ...rag(5), tx: 0.98 });
  b.block(0, 0.62, -0.24, W + 0.02, 0.07, L * 0.72, { ...brocade(dye), tx: 0.97, tz: 0.98 });
  for (const e of [-1, 1]) {
    b.block(e * (W / 2 + 0.01), 0.16, -0.24, 0.02, 0.5, L * 0.72, brocade(dye));
    b.loft([[0.62, 0.9], [0.7, 1], [0.79, 0.86], [0.83, 0.5]].map(([y, s]) => [[-1, -1], [0, -1.06], [1, -1], [1.05, 0], [1, 1], [0, 1.05], [-1, 1], [-1.05, 0]].map(([u, v]) => [e * 0.41 + u * 0.33 * s, y, L / 2 - 0.3 + v * 0.2 * s])), rag(5)); // prettier-ignore
  }
  // the board at their heads
  b.block(0, 0.4, L / 2 - 0.04, W, 1.05, 0.06, { ...w, seed: q(k, 3) });
  b.block(0, 0.75, L / 2 - 0.08, W - 0.3, 0.6, 0.03, brocade(two));
  b.block(0, 1.45, L / 2 - 0.05, W, 0.05, 0.1, GILT);
  b.block(0, 1.5, L / 2 - 0.05, 0.46, 0.4, 0.04, { ...rag(dye), glyph: sign + 1 });
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const X = x * (W / 2 - 0.02),
        Z = z * (L / 2 - 0.02);
      turned(b, X, Z, [[0.1, 0.06], [0.45, 0.06], [0.5, 0.035], [0.62, 0.055], [0.8, 0.03], [H - 0.3, 0.026], [H - 0.2, 0.045], [H - 0.12, 0.03], [H, 0.04]], { ...w, seed: q(k, 5) }); // prettier-ignore
      for (const y of [0.56, H - 0.22]) drum(b, [X, y, Z], [X, y + 0.05, Z], 0.05, GILT, 9);
      turned(
        b,
        X,
        Z,
        [
          [H + 0.05, 0.04],
          [H + 0.09, 0.055],
          [H + 0.15, 0.05],
          [H + 0.24, 0.004],
        ],
        GILT,
      );
      drape(put(b, x * (W / 2 + 0.03), 0, z * (L / 2 - 0.26), (-x * PI) / 2), { x0: -0.24, x1: 0.24, y1: H - 0.02, H: H - 0.14, k: q(k, 9 + x + 3 * z), m: rag(dye), deep: 0.028, to: 0 }); // prettier-ignore
    }
  b.block(0, H, 0, W + 0.12, 0.05, L + 0.12, { ...w, seed: q(k, 6) });
  b.block(0, H - 0.02, 0, W, 0.02, L, brocade(two));
  for (const [x, z, a, d] of [
    [0, -L / 2 - 0.05, W + 0.14, 0.02],
    [-W / 2 - 0.06, 0, 0.02, L + 0.12],
    [W / 2 + 0.06, 0, 0.02, L + 0.12],
  ]) {
    // prettier-ignore
    b.block(x, H - 0.24, z, a, 0.27, d, brocade(dye));
    b.block(x, H - 0.27, z, a + 0.004, 0.035, d + 0.006, GILT);
  }
  bump(b, -W / 2, W / 2, 0, 0.66, -L / 2, L / 2);
}
// A crown on a cushion, for whoever is painted without it; and what else lies on such a table.
export const crownOn = (b, k = 0, dye = 3) => {
  b.loft([[0, 0.8], [0.035, 1], [0.08, 0.94], [0.1, 0.6]].map(([y, s]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [u * 0.17 * s, y, v * 0.14 * s])), rag(dye)); // prettier-ignore
  for (const u of [-1, 1]) for (const v of [-1, 1]) drum(b, [u * 0.17, 0.03, v * 0.14], [u * 0.2, 0.01, v * 0.17], 0.014, GILT, 6); // prettier-ignore
  turned(
    b,
    0,
    0,
    [
      [0.1, 0.088],
      [0.15, 0.092],
    ],
    GILT,
    14,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 2 * PI,
      h = i % 2 ? 0.05 : 0.085 + 0.02 * q(k, 1);
    stick(b, [cos(a) * 0.092, 0.145, sin(a) * 0.092], [cos(a) * 0.104, 0.15 + h, sin(a) * 0.104], 0.017, { ...GILT, thin: i % 2 ? 0.3 : 0.9 }); // prettier-ignore
    if (!(i % 2)) ball(b, cos(a) * 0.094, 0.125, sin(a) * 0.094, 0.013, rag([3, 7, 4, 13][i / 2]));
  }
};
export function flowerVase(b, k = 0, s = 1) {
  turned(b, 0, 0, [[0, 0.05 * s], [0.02 * s, 0.045 * s], [0.05 * s, 0.03 * s], [0.13 * s, 0.085 * s], [0.2 * s, 0.075 * s], [0.25 * s, 0.035 * s], [0.29 * s, 0.05 * s]], q(k, 1) < 0.5 ? GILT : rag(q(k, 2) < 0.5 ? 4 : 5)); // prettier-ignore
  for (let i = 0; i < 17; i++) {
    const a = i * 2.4,
      r = 0.055 * Math.sqrt(i) * s,
      p = [cos(a) * r, (0.52 - 0.012 * i) * s, sin(a) * r * 0.8];
    stick(b, [0, 0.27 * s, 0], p, 0.004, rag(2));
    ball(b, ...p, (0.034 + 0.014 * q(k, 9 + i)) * s, i % 4 === 3 ? rag(2, { course: 3 }) : rag([3, 5, 0, 6, 11][floor(5 * q(k, 30 + i))]), 0.8); // prettier-ignore
  }
}

// ------------------------------------------------------------------ on the wall
// How large a painting is, and where: W wide, H high, y1 its upper edge. a: high for 1 across; room: how high the wall is.
export function paintingOf(k, a, room = 3) {
  const top = max(2, min(room - 0.35, room > 5 ? 4.6 : 3.1)),
    H = min(room > 5 ? 2.5 : 1.75, top - 0.95) * (0.9 + 0.1 * q(k, 1)),
    W = min(H / a, room > 5 ? 2.6 : 2);
  return { W, H: W * a, y1: top - 0.05 * q(k, 2) };
}
// The frame and a canvas for it. The picture itself is laid over it by whoever has it.
export function painting(b, k, a, room) {
  const { W, H, y1 } = paintingOf(k, a, room),
    y0 = y1 - H,
    lip = 0.055 + 0.02 * q(k, 3) + 0.018 * W;
  b.block(0, y0, -0.035, W, H, 0.02, CANVAS);
  // three mouldings, each a step nearer to the picture and lower
  for (const [e, t, z] of [
    [lip * 1.25, lip * 0.7, 0.085],
    [lip * 0.62, lip * 0.75, 0.115],
    [lip * 0.12, lip * 0.42, 0.07],
  ]) {
    // prettier-ignore
    for (const s of [-1, 1]) {
      b.block(s * (W / 2 + e), y0 - e - t / 2, -z / 2, t, H + 2 * e + t, z, GILT);
      b.block(0, s > 0 ? y1 + e - t / 2 : y0 - e - t / 2, -z / 2, W + 2 * e + t, t, z - 0.002, GILT);
    }
  }
  for (const u of [-1, 1])
    for (const v of [y0 - lip * 0.6, y1 + lip * 0.6]) {
      // prettier-ignore
      for (let i = 0; i < 5; i++) { const t = (i / 5) * 2 * PI; ball(b, u * (W / 2 + lip * 0.6) + cos(t) * lip * 0.75, v + sin(t) * lip * 0.75, -0.1, lip * 0.42, GILT); } // prettier-ignore
      ball(b, u * (W / 2 + lip * 0.6), v, -0.115, lip * 0.4, GILT);
    }
  // a shell over it, and a plate under it with the name
  for (let i = 0; i <= 6; i++) { const t = PI * (0.08 + 0.84 * (i / 6)); stick(b, [cos(t) * 0.03, y1 + lip, -0.09], [cos(t) * lip * 2.4, y1 + lip * (1 + 2 * sin(t)), -0.09], lip * 0.34, { ...GILT, thin: 1.2 }); } // prettier-ignore
  b.block(0, y0 - lip * 1.05, -0.12, 0.26, 0.055, 0.014, GILT);
}
// Woven, as wide as a wall and nearly as high: the same. Its picture is laid over it too.
export const tapestryOf = (k, a, room = 3) => {
  const top = max(2, min(room - 0.3, 4)),
    H = min(room > 5 ? 2.9 : 2.1, top - 0.5);
  return { W: H / a, H, y1: top };
};
export function tapestry(b, k, a, room) {
  const { W, H, y1 } = tapestryOf(k, a, room);
  drum(b, [-W / 2 - 0.12, y1 + 0.03, -0.05], [W / 2 + 0.12, y1 + 0.03, -0.05], 0.02, w, 7);
  for (const e of [-1, 1]) ball(b, e * (W / 2 + 0.14), y1 + 0.03, -0.05, 0.042, GILT);
  for (let i = 0; i < 9; i++) b.block(((i / 8 - 0.5) * W * 0.96), y1 - 0.01, -0.05, 0.045, 0.07, 0.03, rag(3)); // prettier-ignore
  b.block(0, y1 - H, -0.04, W, H, 0.016, CANVAS);
  b.block(0, y1 - H - 0.05, -0.04, W, 0.05, 0.012, rag(0));
}
// Panels of dark wood along the foot of a wall: L long from 0 on, along x.
export function wainscot(b, L, k = 0, H = 1.12) {
  const n = max(1, round(L / 0.62)),
    u = L / n;
  b.block(L / 2, 0, -0.01, L, H, 0.02, { ...w, seed: q(k, 1), course: -0.8 });
  b.block(L / 2, 0, -0.025, L, 0.13, 0.03, { ...w, seed: q(k, 2), course: -0.7 });
  b.block(L / 2, H - 0.06, -0.03, L, 0.07, 0.045, { ...w, seed: q(k, 3), course: -0.7 });
  for (let i = 0; i < n; i++) {
    b.block((i + 0.5) * u, 0.24, -0.026, u - 0.2, H - 0.42, 0.016, { ...w, seed: q(k, 9 + i), course: -0.6 });
    if (i) b.block(i * u, 0.13, -0.024, 0.075, H - 0.19, 0.016, { ...w, seed: q(k, 40 + i), course: -0.7 });
  }
}
