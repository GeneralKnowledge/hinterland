// What a couple of people make for themselves in the woods with their own hands, each thing drawn as far as it has got: a shelter of branches,
// a cabin of logs, a landing stage, a kitchen garden, baskets, and beer. All of it is built with a Mason in the stuff of homes.js, in a frame of
// its own, front to -z, y 0 at the ground. g(x, z): how high the ground is there, from the frame.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, BURNT, GLOW, STRAW, IRON, EARTH, windowOf } from './homes.js';
import {
  put,
  stick,
  rag,
  rock,
  stacked,
  barrel,
  bucket,
  basket,
  stool,
  antlers,
  chips,
  billets,
} from './goods.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  W = { mat: WOOD },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  S = { mat: STONE, course: -1, ...no },
  { sin, cos, floor, min, max, round } = Math,
  part = (k, a, b) => max(0, min(1, (k - a) / (b - a)));

// ------------------------------------------------------------------ in the hand: the handle at 0, pointing along +y, its lower side to -z
const silver = { mat: IRON, ...no, seed: 0.13 },
  trout = (b, x, y, z, l = 0.3, yaw = 0) => {
    const o = put(b, x, y, z, yaw);
    o.block(0, -l * 0.3, 0, 0.035, l * 0.62, l * 0.24, { ...silver, tx: 0.7, tz: 0.55 });
    o.block(0, l * 0.3, 0, 0.028, l * 0.22, l * 0.2, { ...silver, tx: 0.5, tz: 0.4 });
    o.block(0, -l * 0.5, 0, 0.012, l * 0.22, l * 0.3, { ...silver, tz: 0.35 });
  };
const mug = b => {
    drum(b, [0, -0.06, 0], [0, 0.062, 0], 0.044, { ...w, thin: 0.95 });
    for (const y of [-0.04, 0.032]) drum(b, [0, y, 0], [0, y + 0.012, 0], 0.0475, I);
    drum(b, [0, 0.058, 0], [0, 0.078, 0], 0.043, { mat: DAUB, ...no, thin: 0.75 }); // foam
    stick(b, [0.05, 0.045, 0], [0.085, 0.03, 0], 0.009);
    stick(b, [0.085, 0.035, 0], [0.085, -0.03, 0], 0.009);
    stick(b, [0.05, -0.035, 0], [0.085, -0.025, 0], 0.009);
  },
  log = (b, L = 2.2, r = 0.11, k = 0.4) => round8(b, [0, -L / 2, 0], [0, L / 2, 0], r, { ...w, seed: k });
// Something round between p and q: a log, a barrel, a mug. n: how many sides, built of n / 2 - 1 slabs; thin: how much narrower it is at q.
export function drum(b, p, q, r, o = w, n = 8) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
    l = Math.hypot(...d) || 1,
    e = d.map(v => v / l),
    f = Math.abs(e[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
    cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    U = cr(f, e),
    ul = Math.hypot(...U),
    u = U.map(v => v / ul),
    v = cr(e, u),
    at = (m, x, y, k) => m.map((c, j) => c + (u[j] * x + v[j] * y) * k),
    seed = o.seed ?? hash(p[0] * 97 + p[2] * 31, p[1] * 53 + q[0] * 17, 1931);
  if (b.round && o.solid === false) return void b.round(p, q, r, r * (o.thin ?? 1), { ...o, seed }, n);
  for (let i = 0; i < n / 2 - 1; i++) {
    const A = ((i + 0.5) / n) * 6.2832 - 1.5708,
      B = A + 6.2832 / n,
      [x0, y0, x1, y1] = [cos(A) * r, sin(A) * r, cos(B) * r, sin(B) * r],
      c = [[-x0, y0], [x0, y0], [x1, y1], [-x1, y1]]; // prettier-ignore
    b.hex([...c.map(([x, y]) => at(p, x, y, 1)), ...c.map(([x, y]) => at(q, x, y, o.thin ?? 1))], {
      ...o,
      seed,
    });
  }
}
export const round8 = drum;
export const TOOLS = {
  mug,
  log: b => log(b, 2.3, 0.1),
  axe: b => {
    stick(b, [0, -0.16, 0], [0, 0.6, 0], 0.017);
    b.block(0, 0.5, -0.02, 0.03, 0.1, 0.1, I);
    b.hex([[-0.012, 0.52, -0.06], [0.012, 0.52, -0.06], [0.004, 0.47, -0.19], [-0.004, 0.47, -0.19], [-0.012, 0.59, -0.06], [0.012, 0.59, -0.06], [0.004, 0.64, -0.19], [-0.004, 0.64, -0.19]], I);
  }, // prettier-ignore
  hammer: b => {
    stick(b, [0, -0.1, 0], [0, 0.28, 0], 0.014);
    b.block(0, 0.25, 0, 0.05, 0.05, 0.15, I);
  },
  spade: b => {
    stick(b, [0, -0.45, 0], [0, 0.62, 0], 0.016);
    b.block(0, 0.6, 0, 0.19, 0.27, 0.018, I);
  },
  saw: b => {
    b.block(0, 0.05, 0, 0.006, 0.75, 0.12, { ...I, tz: 0.6 });
    stick(b, [0, -0.02, -0.06], [0, -0.02, 0.08], 0.018);
  },
  rod: b => {
    round8(b, [0, -0.35, 0], [0, 0.5, 0], 0.015, w);
    stick(b, [0, 0.5, 0], [0, 2.9, 0.0], 0.013, { ...w, thin: 0.25 });
  },
  fishstick: b => {
    stick(b, [0, -0.12, 0], [0, 0.85, 0], 0.009, { ...w, thin: 0.6 });
    trout(b, 0, 0.62, 0, 0.3);
  },
  can: b => {
    drum(b, [0, -0.12, -0.02], [0, 0.08, -0.02], 0.095, { ...w, thin: 0.9 });
    stick(b, [0, -0.06, -0.1], [0, 0.12, -0.32], 0.016);
    stick(b, [0, 0.08, 0.06], [0, 0.1, -0.1], 0.01);
  },
  paddle: b => {
    round8(b, [0, -0.27, 0], [0, 0.75, 0], 0.017, w);
    b.block(0, 0.7, 0, 0.13, 0.28, 0.025, w);
  },
  bucket: b => {
    drum(b, [0, -0.44, 0], [0, -0.18, 0], 0.11, { ...w, thin: 1.25 });
    for (const [y, r] of [[-0.41, 0.116], [-0.25, 0.131]]) drum(b, [0, y, 0], [0, y + 0.02, 0], r, I); // prettier-ignore
    for (const e of [-1, 1]) stick(b, [e * 0.125, -0.19, 0], [e * 0.03, 0, 0], 0.006, I);
    stick(b, [-0.04, 0, 0], [0.04, 0, 0], 0.012);
  },
  armful: b => {
    for (let i = 0; i < 7; i++) {
      const h = q => hash(i, q, 1921);
      stick(b, [-0.42 + 0.12 * h(1), 0.02 + 0.05 * (i % 3) + 0.04 * h(2), -0.1 + 0.05 * i], [0.4 + 0.14 * h(3), 0.03 + 0.05 * (i % 3) + 0.05 * h(4), -0.12 + 0.05 * i], 0.02 + 0.022 * h(5), { ...w, seed: h(6) });
    }
  }, // prettier-ignore
  catch: b => {
    const o = put(b, 0, -0.5, 0);
    wicker(o, 1, 0.17, 0.24);
    stick(b, [-0.17, -0.26, 0], [0, 0, 0], 0.01, T);
    stick(b, [0.17, -0.26, 0], [0, 0, 0], 0.01, T);
    for (let i = 0; i < 4; i++) trout(o, -0.07 + 0.05 * i, 0.22, 0.03 * (i % 2 ? 1 : -1), 0.3, i * 0.5);
  },
  bow: b => {
    const p = [[0, -0.75, 0.2], [0, -0.45, 0.02], [0, 0, -0.04], [0, 0.45, 0.02], [0, 0.75, 0.2]];
    for (let i = 1; i < 5; i++) stick(b, p[i - 1], p[i], 0.013);
    stick(b, p[0], p[4], 0.003, { ...T, thin: 1 });
  }, // prettier-ignore
};

// ------------------------------------------------------------------ weaving. k: how far up the sides have been woven; the stakes stand out above.
export function wicker(b, k, R = 0.2, H = 0.28) {
  const n = 12,
    rows = 9,
    at = (i, y) => {
      const a = (i / n) * 6.2832,
        r = R * (0.78 + 0.32 * (y / H));
      return [cos(a) * r, y, sin(a) * r];
    };
  for (const yaw of [0, 0.785]) b.block(0, 0, 0, R * 1.35, 0.014, R * 1.35, { ...T, yaw });
  const top = H * (k < 1 ? 1.5 : 1);
  for (let i = 0; i < n; i++) stick(b, at(i, 0), at(i, top), 0.005, { ...T, thin: 0.7 });
  for (let j = 0; j < floor(rows * k); j++)
    for (let i = 0; i < n; i++) {
      const y = 0.012 + (j / rows) * H,
        e = (i + j) % 2 ? 1.045 : 0.965,
        f = (i + j) % 2 ? 0.965 : 1.045,
        p = at(i, y),
        q = at(i + 1, y);
      stick(b, [p[0] * e, y, p[2] * e], [q[0] * f, y, q[2] * f], 0.0155, { ...(j % 4 === 3 ? w : T), thin: 1, seed: hash(i, j, 1922) });
    } // prettier-ignore
  if (k >= 1) for (let i = 0; i < n; i++) stick(b, at(i, H), at(i + 1, H), 0.019, { ...w, thin: 1 });
}
// A basket of fish on the ground.
export const fishes = (b, n = 6) => {
  wicker(b, 1, 0.24, 0.27);
  for (let i = 0; i < n; i++)
    trout(b, 0.12 * cos(i * 2.4), 0.23 + 0.02 * (i % 2), 0.12 * sin(i * 2.4), 0.32, i * 1.1);
};

// ------------------------------------------------------------------ the first nights: a ridge pole, branches leant on it, bracken for a bed
export function shelter(b, g) {
  const L = 2.6;
  for (const e of [-1, 1]) {
    stick(b, [(e * L) / 2, g((e * L) / 2, -0.7) - 0.2, -0.75], [e * (L / 2 - 0.05), 1.62, 0], 0.04);
    stick(b, [(e * L) / 2 + 0.2, g((e * L) / 2, -0.2) - 0.2, -0.3], [e * (L / 2 - 0.05), 1.64, 0.02], 0.035);
  }
  stick(b, [-L / 2 - 0.25, 1.58, 0], [L / 2 + 0.25, 1.6, 0], 0.045);
  for (let i = 0; i < 19; i++) {
    const h = q => hash(i, q, 1923),
      x = -L / 2 + (L * (i + 0.5)) / 19;
    stick(b, [x + 0.1 * (h(1) - 0.5), 1.68, -0.08], [x + 0.2 * (h(2) - 0.5), g(x, 1.9) - 0.1, 1.95 + 0.1 * h(3)], 0.022 + 0.015 * h(4));
    for (let j = 0; j < 4; j++) {
      const u = (j + h(5 + j)) / 4,
        y = 1.68 * (1 - u) + 0.06;
      b.block(x, y, 1.95 * u, 0.36, 0.03, 0.62, { ...((i * 3 + j) % 4 ? { mat: EARTH, ...no, seed: h(20 + j) } : rag(10)), pitch: 0.71, yaw: 0.6 * (h(9 + j) - 0.5), tx: 0.5 });
    }
  } // prettier-ignore
  for (let i = 0; i < 14; i++)
    b.block((hash(i, 1, 1924) - 0.5) * 2.1, 0, 0.35 + 0.9 * hash(i, 2, 1924), 0.5, 0.09, 0.3, {
      ...T,
      yaw: i,
      tx: 0.7,
    });
  b.block(-0.5, 0.08, 0.7, 0.75, 0.07, 1.6, { ...rag(3), yaw: 0.1 });
  b.block(0.5, 0.08, 0.75, 0.75, 0.07, 1.6, { ...rag(4), yaw: -0.08 });
}

// ------------------------------------------------------------------ a cabin of round logs, k: how much of it there is, from string on pegs to smoke from the chimney
export const CABIN = { L: 5.4, D: 4.3, door: -0.95, pane: 1.45 };
export function logCabin(b, k, g) {
  const { L, D, door: X, pane: P } = CABIN,
    r = 0.145,
    step = 0.262,
    rows = 9,
    F = -D / 2,
    y0 = 0.18,
    H = y0 + rows * step - 0.05,
    seed = (i, q) => hash(i, q, 1925);
  if (k <= 0.06) {
    for (const x of [-1, 1])
      for (const z of [-1, 1]) b.block((x * L) / 2, -0.3, (z * D) / 2, 0.07, 0.85, 0.07, w);
    for (const e of [-1, 1]) {
      stick(b, [-L / 2, 0.42, (e * D) / 2], [L / 2, 0.42, (e * D) / 2], 0.007, T);
      stick(b, [(e * L) / 2, 0.42, -D / 2], [(e * L) / 2, 0.42, D / 2], 0.007, T);
    }
  }
  // stones the sill lies on
  const m = floor(18 * part(k, 0, 0.08));
  for (let i = 0; i < m; i++) {
    const u = (i / 18) * 2 * (L + D),
      [x, z] = u < L ? [-L / 2 + u, -D / 2] : u < L + D ? [L / 2, -D / 2 + u - L] : u < 2 * L + D ? [L / 2 - (u - L - D), D / 2] : [-L / 2, D / 2 - (u - 2 * L - D)];
    b.block(x, min(0, g(x, z)) - 0.4, z, 0.5, 0.58 - min(0, g(x, z)), 0.42, { ...S, yaw: i, tx: 0.8, tz: 0.8 });
  } // prettier-ignore
  // the walls, a log at a time
  const all = rows * 4,
    n = floor(all * part(k, 0.08, 0.6) + 1e-6);
  for (let i = 0; i < n; i++) {
    const j = floor(i / 4),
      e = i % 2 ? 1 : -1,
      o = { ...w, thin: 0.93, seed: seed(i, 1) };
    if (i % 4 < 2) {
      const y = y0 + j * step,
        z = (e * D) / 2,
        cut = [];
      if (e < 0 && j < 7) cut.push([X - 0.5, X + 0.5]);
      if (e < 0 && j > 2 && j < 6) cut.push([P - 0.36, P + 0.36]);
      let x = -L / 2 - 0.34;
      for (const [a, c] of [...cut, [L / 2 + 0.34, 0]]) {
        round8(b, [x, y, z], [a, y, z], r, o);
        x = c;
      }
    } else {
      const y = y0 + step / 2 + j * step,
        x = (e * L) / 2;
      round8(b, [x, y, -D / 2 - 0.34], [x, y, D / 2 + 0.34], r, o);
    }
  }
  if (n > 8) {
    const h = y0 + floor(n / 4) * step;
    for (const [x, z, a, c] of [[(X - 0.5 - L / 2) / 2, F, L / 2 + X - 0.5, 0.3], [(X + 0.5 + L / 2) / 2, F, L / 2 - X - 0.5, 0.3], [0, -F, L, 0.3], [-L / 2, 0, 0.3, D], [L / 2, 0, 0.3, D]])
      b.solidOnly([[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, h, -1], [1, h, -1], [1, h, 1], [-1, h, 1]].map(([p, q, s]) => [x + (p * a) / 2, q, z + (s * c) / 2]));
  } // prettier-ignore
  // the gables, the ridge, and boards laid on one by one
  const R = 1.55,
    gb = floor(12 * part(k, 0.6, 0.7) + 1e-6);
  for (let i = 0; i < gb; i++) {
    const j = floor(i / 2),
      y = H + 0.1 + j * 0.255,
      z = (D / 2 + 0.05) * (1 - (j + 0.4) / 6.2);
    round8(b, [((i % 2 ? 1 : -1) * L) / 2, y, -z], [((i % 2 ? 1 : -1) * L) / 2, y, z], r * 0.93, {
      ...w,
      seed: seed(i, 2),
    });
  }
  if (k > 0.69) round8(b, [-L / 2 - 0.7, H + R, 0], [L / 2 + 0.7, H + R, 0], 0.09);
  const rf = floor(8 * part(k, 0.69, 0.75) + 1e-6);
  for (let i = 0; i < rf; i++)
    for (const e of [-1, 1]) {
      const x = -L / 2 - 0.55 + ((L + 1.1) * i) / 7;
      stick(b, [x, H + R - 0.02, 0], [x, H - 0.42, e * (D / 2 + 0.6)], 0.045);
    }
  const boards = 24,
    laid = floor(2 * boards * part(k, 0.75, 0.93) + 1e-6);
  for (let i = 0; i < laid; i++) {
    const e = i < boards ? 1 : -1,
      j = i % boards,
      wide = (L + 1.4) / boards,
      x0 = -L / 2 - 0.7 + j * wide,
      x1 = x0 + wide - 0.012,
      up = 0.028 * seed(i, 3) + 0.05,
      low = 0.06 * seed(i, 4),
      A = [[x0, H - 0.46 + up, e * (D / 2 + 0.68 + low)], [x1, H - 0.46 + up, e * (D / 2 + 0.68 + low)], [x1, H + R + up + 0.03, -e * 0.04], [x0, H + R + up + 0.03, -e * 0.04]];
    b.hex([...A, ...A.map(q => [q[0], q[1] + 0.045, q[2]])], { ...w, seed: seed(i, 5) });
  } // prettier-ignore
  if (laid >= 2 * boards)
    b.solidOnly([[-L / 2, H, -D / 2], [L / 2, H, -D / 2], [L / 2, H, D / 2], [-L / 2, H, D / 2], [-L / 2, H + R, -0.1], [L / 2, H + R, -0.1], [L / 2, H + R, 0.1], [-L / 2, H + R, 0.1]]); // prettier-ignore
  // the chimney of field stones
  const ch = part(k, 0.55, 0.9),
    C = L / 2 + 0.52,
    cw = floor(13 * ch);
  for (let j = 0; j < cw; j++) {
    const s = j < 6 ? [0.86, 1.25] : j < 8 ? [0.72, 0.95] : [0.6, 0.66];
    b.block(C, -0.3 + j * 0.34, 0.1, s[0] + 0.06 * seed(j, 6), 0.35, s[1] + 0.08 * seed(j, 7), { mat: STONE, solid: j < 4, yaw: 0.06 * (seed(j, 8) - 0.5), seed: seed(j, 9) });
  } // prettier-ignore
  if (k < 1) return;
  // the last day: a door, a window, somewhere to sit
  const door = put(b, X, 0.08, F);
  for (let i = 0; i < 5; i++)
    door.block(-0.36 + i * 0.18, 0.08, -0.03, 0.174, 1.68, 0.06, { ...w, seed: seed(i, 10) });
  for (const y of [0.4, 1.4]) door.block(0, y, -0.08, 0.84, 0.1, 0.04, w);
  door.block(0.3, 0.92, -0.11, 0.05, 0.15, 0.05, I);
  for (const e of [-1, 1]) door.block(e * 0.51, 0, -0.04, 0.12, 1.86, 0.32, w);
  door.block(0, 1.82, -0.04, 1.24, 0.14, 0.34, w);
  door.block(0, -0.25, -0.5, 1.35, 0.3, 0.66, { mat: STONE });
  const pane = put(b, P, 0.93, F);
  pane.block(0, 0, 0.02, 0.68, 0.68, 0.05, { ...windowOf(0.37, 0.6), ...no });
  for (const e of [-1, 1]) {
    pane.block(e * 0.38, -0.05, -0.05, 0.09, 0.8, 0.3, w);
    pane.block(e * 0.63, -0.02, -0.18, 0.36, 0.72, 0.045, { ...w, yaw: e * 0.12, seed: 0.7 });
  }
  pane.block(0, 0.68, -0.05, 0.86, 0.09, 0.3, w).block(0, -0.09, -0.09, 0.98, 0.07, 0.36, w);
  pane.block(0, 0, -0.03, 0.045, 0.68, 0.06, w).block(0, 0.32, -0.03, 0.68, 0.045, 0.06, w);
  for (let i = 0; i < 6; i++) flower(pane, -0.36 + i * 0.145, -0.02, -0.2, 0.17, i); // in a trough on the sill
  const seat = put(b, P, g(P, F - 0.62), F - 0.62);
  seat.block(0, 0.38, 0, 1.6, 0.075, 0.36, w);
  for (const x of [-0.6, 0.6]) seat.block(x, -0.1, 0, 0.26, 0.48, 0.28, W);
  stacked(put(b, -L / 2 - 0.55, g(-L / 2 - 0.55, 0), 0, 1.5708), 3.1, 1.35);
}

// ------------------------------------------------------------------ out over the water. shore: how far in front the water begins, level: how high it stands
export function jetty(b, k, { g, shore, level, long = 8.5 }) {
  const y = level + 0.4,
    z0 = -shore + 1.7,
    n = round((long + 1.7) / 0.25),
    m = floor(n * k),
    end = z0 - m * 0.25;
  for (let i = 0; i < m; i++)
    b.block(0.04 * (hash(i, 1, 1926) - 0.5), y, z0 - i * 0.25, 1.45 + 0.1 * hash(i, 2, 1926), 0.05, 0.225, {
      ...w,
      yaw: 0.04 * (hash(i, 3, 1926) - 0.5),
      seed: hash(i, 4, 1926),
    });
  if (!m) return { y: y + 0.05, z0, end: z0 };
  for (const e of [-0.52, 0.52]) round8(b, [e, y - 0.07, z0 + 0.1], [e, y - 0.07, end], 0.075);
  for (let z = z0; z > end - 0.3; z -= 2.05)
    for (const e of [-1, 1]) {
      const f = g(0, z);
      round8(
        b,
        [e * 0.75, f - 0.7, z],
        [e * 0.75, y + (hash(round(-z * 3), e + 2, 1927) < 0.5 ? 0.45 : 0.08), z],
        0.075,
      );
    }
  const box = (a, c, l, h) => b.solidOnly([[-0.72, l, a], [0.72, l, a], [0.72, l, c], [-0.72, l, c], [-0.72, h, a], [0.72, h, a], [0.72, h, c], [-0.72, h, c]]); // prettier-ignore
  box(end, z0, y - 0.6, y + 0.05);
  box(z0, z0 + 0.8, y - 0.7, y - 0.2);
  return { y: y + 0.05, z0, end };
}

// ------------------------------------------------------------------ a few beds, not a farm. dug: 0..1; grown: 0 seed to 1 ready to eat
const leaf = (b, x, y, z, a, l, up, dye, wide = 0.45) => {
  const c = cos(a),
    s = sin(a),
    q = l * wide * 0.5,
    P = (d, h, e) => [x + c * d - s * e, y + h, z + s * d + c * e];
  b.hex(
    [P(0, 0, -q * 0.3), P(0, 0, q * 0.3), P(l * 0.55, up * 0.7, q), P(l * 0.55, up * 0.7, -q),
     P(0, 0.008, -q * 0.3), P(0, 0.008, q * 0.3), P(l, up, q * 0.25), P(l, up, -q * 0.25)], rag(dye)); // prettier-ignore
};
export const flower = (b, x, y, z, h, i, dye = [0, 3, 5, 12, 6][i % 5]) => {
  stick(b, [x, y, z], [x + 0.02 * sin(i), y + h, z + 0.02 * cos(i)], 0.005, rag(2));
  leaf(b, x, y + h * 0.3, z, i * 2.1, h * 0.4, h * 0.2, 2);
  leaf(b, x, y + h * 0.2, z, i * 2.1 + 3, h * 0.4, h * 0.25, 10);
  for (const a of [0, 0.785])
    b.block(x + 0.02 * sin(i), y + h - 0.01, z + 0.02 * cos(i), 0.055, 0.022, 0.055, { ...rag(dye), yaw: a });
};
export function garden(b, dug, grown, g) {
  const w2 = 4.6,
    d2 = 3.4,
    beds = 4;
  for (let r = 0; r < beds; r++) {
    const x = -w2 / 2 + 0.75 + r * 1.05,
      n = floor(8 * part(dug, r / beds, (r + 1) / beds) + 1e-6);
    for (let i = 0; i < n; i++) {
      const z = d2 / 2 - 0.4 - i * 0.37;
      b.block(x, g(x, z) - 0.16, z, 0.72, 0.27, 0.42, {
        mat: EARTH,
        ...no,
        tx: 0.7,
        yaw: 0.1 * (hash(r, i, 1928) - 0.5),
      });
      if (grown <= 0 || i > 6) continue;
      for (const e of r === 2 ? [0] : [-0.17, 0.17]) {
        const q = hash(r * 9 + i, e > 0 ? 3 : 2, 1929),
          s = part(grown, 0.12 * q, 0.75 + 0.25 * q),
          X = x + e + 0.05 * (q - 0.5),
          y = g(X, z) + 0.1;
        if (s <= 0) continue;
        if (r === 0)
          for (let a = 0; a < 8; a++)
            leaf(
              b,
              X,
              y,
              z,
              a * 0.785 + q,
              (0.05 + 0.17 * s) * (a % 2 ? 0.7 : 1),
              (0.03 + 0.09 * s) * (a % 2 ? 1.7 : 0.8),
              a % 2 ? 2 : 10,
              0.95,
            ); // cabbages
        else if (r === 1)
          for (let a = 0; a < 5; a++)
            leaf(b, X, y, z, a * 1.257 + q, 0.04 + 0.13 * s, 0.05 + 0.26 * s, a % 2 ? 2 : 10, 0.24); // carrots
        else if (r === 2) {
          // beans up their poles
          if (i % 2 === 0) {
            for (const c of [-1, 1]) stick(b, [x + c * 0.3, y - 0.1, z], [x, y + 1.45, z - 0.1], 0.012);
            for (let a = 0; a < 15 * s; a++) {
              const h = a / 15,
                c = a % 2 ? 1 : -1;
              leaf(
                b,
                x + c * 0.3 * (1 - h),
                y + 1.4 * h,
                z - 0.1 * h,
                a * 2.4,
                0.15,
                0.03,
                a % 3 ? 2 : 10,
                0.9,
              );
            }
          }
        } else if (s > 0.2)
          flower(b, X, y, z, 0.12 + 0.5 * s * (0.7 + 0.5 * q), i + (e > 0 ? 2 : 0), i % 2 ? 0 : 5);
      }
    }
  }
  if (dug < 1) return;
  const pts = [[-w2 / 2, d2 / 2], [-w2 / 2, -d2 / 2], [w2 / 2, -d2 / 2], [w2 / 2, d2 / 2], [-w2 / 2, d2 / 2]]; // prettier-ignore
  for (let i = 1; i < 5; i++) {
    const [x0, z0] = pts[i - 1],
      [x1, z1] = pts[i],
      l = Math.hypot(x1 - x0, z1 - z0),
      n = round(l / 0.21);
    for (let j = 0; j < n; j++) {
      const u = (j + 0.5) / n,
        x = x0 + (x1 - x0) * u,
        z = z0 + (z1 - z0) * u;
      if (i === 2 && Math.abs(u - 0.5) < 0.12) continue; // the way in
      if (j % 6 === 0) b.block(x, g(x, z) - 0.25, z, 0.055, 0.9, 0.055, w);
      const X = (x1 - x0) / n / 2,
        Z = (z1 - z0) / n / 2;
      for (const h of [0.14, 0.26, 0.38, 0.5]) {
        const o = 0.03 * ((j + round(h * 8)) % 2 ? 1 : -1);
        stick(b, [x - X + (Z ? o : 0), g(x, z) + h, z - Z + (X ? o : 0)], [x + X - (Z ? o : 0), g(x, z) + h, z + Z - (X ? o : 0)], 0.014, w);
      }
    }
  } // prettier-ignore
}

// ------------------------------------------------------------------ beer. at: 'mash' a tub with grain in hot water and a kettle by it, 'wait' barrels that are left alone, 'ready' one is tapped
export function brewing(b, at) {
  drum(b, [0, 0, 0], [0, 0.62, 0], 0.33, { ...w, thin: 1.12 }, 12);
  for (const y of [0.09, 0.46]) drum(b, [0, y, 0], [0, y + 0.035, 0], 0.342 + y * 0.065, I, 12);
  b.solidOnly([[-0.33, 0, -0.33], [0.33, 0, -0.33], [0.33, 0, 0.33], [-0.33, 0, 0.33], [-0.35, 0.62, -0.35], [0.35, 0.62, -0.35], [0.35, 0.62, 0.35], [-0.35, 0.62, 0.35]]); // prettier-ignore
  drum(b, [0, 0.6, 0], [0, 0.632, 0], 0.335, at === 'mash' ? T : { ...w, seed: 0.8 }, 12);
  const rack = put(b, 1.35, 0, 0.1, 0);
  for (const e of [-1, 1]) drum(rack, [-0.9, 0.12, e * 0.25], [0.9, 0.12, e * 0.25], 0.08);
  for (let i = 0; i < (at === 'mash' ? 1 : 2); i++) {
    const X = -0.42 + i * 0.84,
      o = { ...w, seed: 0.3 + 0.2 * i };
    // lying down, so that it can be tapped
    drum(rack, [X, 0.46, -0.42], [X, 0.46, -0.14], 0.24, { ...o, thin: 1.25 }, 12);
    drum(rack, [X, 0.46, -0.14], [X, 0.46, 0.14], 0.3, o, 12);
    drum(rack, [X, 0.46, 0.42], [X, 0.46, 0.14], 0.24, { ...o, thin: 1.25 }, 12);
    for (const [z, r] of [[-0.39, 0.254], [-0.15, 0.306], [0.13, 0.306], [0.37, 0.254]]) drum(rack, [X, 0.46, z], [X, 0.46, z + 0.03], r, I, 12); // prettier-ignore
    rack.solidOnly([[X - 0.3, 0, -0.42], [X + 0.3, 0, -0.42], [X + 0.3, 0, 0.42], [X - 0.3, 0, 0.42], [X - 0.3, 0.75, -0.42], [X + 0.3, 0.75, -0.42], [X + 0.3, 0.75, 0.42], [X - 0.3, 0.75, 0.42]]); // prettier-ignore
  }
  if (at === 'ready') {
    stick(rack, [-0.42, 0.32, -0.42], [-0.42, 0.32, -0.56], 0.02);
    stick(rack, [-0.42, 0.37, -0.52], [-0.42, 0.29, -0.52], 0.014);
    for (let i = 0; i < 2; i++) mug(put(b, 0.93 + 0.2 * i, 0.06, -0.62, i));
  }
  const sack = put(b, -0.75, 0, 0.3, 0.4);
  sack
    .block(0, -0.02, 0, 0.42, 0.42, 0.32, { ...T, tx: 0.86, tz: 0.8 })
    .block(0, 0.4, 0, 0.3, 0.1, 0.22, { ...T, tx: 0.5, tz: 0.5 });
  if (at === 'mash') bucket(put(b, -0.62, 0, -0.45));
}

// ------------------------------------------------------------------ round the fire
export function hearth(b) {
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * 6.283,
      q = hash(i, 1, 1930);
    b.block(cos(a) * 0.62, -0.1, sin(a) * 0.62, 0.3 + 0.08 * q, 0.24 + 0.1 * q, 0.24, { mat: STONE, course: -1, yaw: -a + 1.57, tx: 0.75, tz: 0.75, solid: i % 3 === 0 });
  } // prettier-ignore
  for (const yaw of [0, 0.785]) b.block(0, -0.04, 0, 0.8, 0.07, 0.8, { mat: BURNT, ...no, yaw });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3;
    stick(b, [cos(a) * 0.42, 0.02, sin(a) * 0.42], [cos(a + 0.2) * 0.04, 0.4, sin(a + 0.2) * 0.04], 0.042, {
      mat: i % 3 ? BURNT : WOOD,
      ...no,
    });
  }
  for (let i = 0; i < 4; i++)
    b.block(0.13 * cos(i * 1.7), 0.03, 0.13 * sin(i * 1.7), 0.17, 0.09, 0.13, { mat: GLOW, ...no, yaw: i });
}
// A pot over it, on three poles.
export function pot(b) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5;
    stick(b, [cos(a) * 0.85, -0.1, sin(a) * 0.85], [-cos(a) * 0.06, 1.62, -sin(a) * 0.06], 0.024);
  }
  stick(b, [0, 1.5, 0], [0, 0.86, 0], 0.006, I);
  drum(b, [0, 0.54, 0], [0, 0.8, 0], 0.15, { ...I, thin: 1.15 });
  drum(b, [0, 0.8, 0], [0, 0.825, 0], 0.19, I);
}
// A felled trunk to sit on, flat on top where it has been sat on.
export function trunk(b, L = 2.8, r = 0.23) {
  round8(b, [-L / 2, r * 0.8, 0], [L / 2, r * 0.8, 0], r, { ...W, seed: 0.62 });
  b.block(0, r * 1.55, 0, L * 0.92, 0.035, r * 1.25, { ...w, seed: 0.25 });
}
// What wood is split on.
export const stump = b => {
  drum(b, [0, -0.15, 0], [0, 0.44, 0], 0.27, { ...W, seed: 0.62, thin: 0.96 }, 12);
  drum(b, [0, 0.43, 0], [0, 0.45, 0], 0.255, { ...w, seed: 0.2 }, 12);
};
// Half of a billet, its flat side to -x.
export const half = b => {
  b.hex([[0, 0, -0.09], [0, 0, 0.09], [0.07, 0, 0.05], [0.07, 0, -0.05], [0, 0.36, -0.09], [0, 0.36, 0.09], [0.07, 0.36, 0.05], [0.07, 0.36, -0.05]], { ...w, seed: 0.35 }); // prettier-ignore
};
// Fish split and hung over a pole.
export function rackOfFish(b, n) {
  for (const x of [-0.95, 0.95])
    for (const e of [-1, 1]) stick(b, [x, -0.1, e * 0.45], [x, 1.6, -e * 0.06], 0.032, W);
  for (const y of [1.5, 1.12]) stick(b, [-1.1, y, 0], [1.1, y, 0], 0.018, { ...w, thin: 1 });
  for (let i = 0; i < n; i++) trout(b, -0.8 + (i % 7) * 0.27, (i < 7 ? 1.5 : 1.12) - 0.2, 0, 0.33);
}
export { trout, mug, stool, basket, barrel, rock, chips, billets };
