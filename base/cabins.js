// The plain buildings of people who live by themselves: a fisherman's hut with its landing stage, nets and boats, and a hunter's log
// cabin with everything a hunter leaves round it. Each is drawn in its own frame, front to -z, the yard at y 0.
// g(x, z): how high the ground is there, from the yard.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, BURNT, GLOW, STRAW, IRON, EARTH, THATCH, windowOf } from './homes.js';
import {
  put,
  stick,
  stacked,
  chopping,
  horse,
  hide,
  antlers,
  bucket,
  stool,
  bench,
  twigs,
  billets,
  chips,
  skull,
  spade,
  rag,
  wheel,
  rock,
} from './goods.js';
import { CARVED } from './whittle.js';
import { cask, woven } from './stores.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  W = { mat: WOOD },
  T = { mat: STRAW, ...no },
  I = { mat: IRON, ...no },
  B = { mat: DAUB, ...no };
// Two slopes from eaves to ridge, of boards or of thatch. Their eaves run along x.
export function roof(b, W1, D, y, r, o = {}) {
  const { over = 0.45, th = 0.16, mat = WOOD, boards = 1 } = o,
    k = r / (D / 2);
  for (const e of [-1, 1])
    for (let i = 0; i < boards; i++) {
      const L = W1 + 2 * over,
        x0 = -L / 2 + (L * i) / boards,
        x1 = x0 + L / boards - (boards > 1 ? 0.015 : 0),
        up = boards > 1 ? 0.03 * hash(i, e + 2, 1301) : 0,
        A = [
          [x0, y - over * k + up, e * (D / 2 + over)],
          [x1, y - over * k + up, e * (D / 2 + over)],
          [x1, y + r + up, 0],
          [x0, y + r + up, 0],
        ];
      b.hex([...A, ...A.map(q => [q[0], q[1] + th, q[2]])], { mat, ...no, seed: hash(i, e + 5, 1301) });
    }
  b.solidOnly([
    [-W1 / 2, y, -D / 2],
    [W1 / 2, y, -D / 2],
    [W1 / 2, y, D / 2],
    [-W1 / 2, y, D / 2],
    [-W1 / 2, y + r, -0.1],
    [W1 / 2, y + r, -0.1],
    [W1 / 2, y + r, 0.1],
    [-W1 / 2, y + r, 0.1],
  ]);
}
export const door = (b, x, z, h = 1.75) => {
  b.block(x, 0, z, 0.86, h, 0.1, w);
  for (const y of [0.35, 1.3]) b.block(x, y, z - 0.05, 0.8, 0.09, 0.05, w);
  b.block(x + 0.3, 0.85, z - 0.08, 0.05, 0.14, 0.05, I);
  for (const e of [-1, 1]) b.block(x + e * 0.5, 0, z, 0.13, h + 0.1, 0.16, w);
  b.block(x, h + 0.02, z, 1.2, 0.14, 0.18, w);
};
export const pane = (b, x, y, z, s = 0.42) => {
  b.block(x, y, z, s, s, 0.08, {
    ...windowOf(hash(Math.round(x * 100), Math.round(z * 100), 985), 0.3),
    ...no,
  });
  b.block(x, y + s / 2 - 0.02, z - 0.02, s + 0.04, 0.04, 0.1, w);
  b.block(x, y, z - 0.02, 0.04, s, 0.1, w);
  b.block(x, y - 0.07, z - 0.03, s + 0.2, 0.07, 0.16, w);
};
const fish = (b, x, y, z, l = 0.26) => {
  b.block(x, y - l, z, 0.03, l, 0.085, { ...B, tz: 0.5 });
  b.block(x, y - l - 0.07, z, 0.015, 0.08, 0.1, { ...B, tz: 0.4 });
};
const ladder = (b, x, z, h, lean) => {
  for (const e of [-0.2, 0.2]) stick(b, [x + e, 0, z], [x + e, h, z + lean], 0.028);
  for (let i = 1; i < h / 0.34; i++) {
    const t = (i * 0.34) / h;
    stick(b, [x - 0.2, t * h, z + lean * t], [x + 0.2, t * h, z + lean * t], 0.018);
  }
};

// ------------------------------------------------------------------ by the water
// A net hung up to dry: poles along x, L long, the net sagging between them. One sees through it because it is only its cords.
function net(b, L, g) {
  const n = Math.max(1, Math.round(L / 2.2)),
    top = x => 1.62 - 0.22 * Math.sin(((x / L + 0.5) * n * Math.PI) % Math.PI);
  for (let i = 0; i <= n; i++) {
    const x = -L / 2 + (L * i) / n;
    b.block(x, g(x, 0) - 0.3, 0, 0.09, 2.05 - g(x, 0) * 0, 0.09, { ...W, roll: 0.05 * (i % 2 ? 1 : -1) });
  }
  const m = Math.round(L / 0.24),
    o = { ...T, thin: 1 },
    at = (i, j) => {
      const x = -L / 2 + (L * i) / m;
      return [x, top(x) - j * 0.24 + 0.03 * Math.sin(i * 1.3 + j), 0.06 * Math.sin(i * 0.7 + j * 0.9)];
    };
  for (let i = 0; i < m; i++) {
    stick(b, at(i, 0), at(i + 1, 0), 0.012, o);
    for (let j = 0; j < 5; j++) {
      if (hash(i, j, 1303) < 0.05) continue;
      stick(b, at(i, j), at(i + 1, j + 1), 0.0055, o);
      stick(b, at(i + 1, j), at(i, j + 1), 0.0055, o);
    }
    if (i % 4 === 2) {
      const p = at(i, 0);
      b.block(p[0], p[1] - 0.03, 0, 0.07, 0.07, 0.07, w);
    }
  }
}
// Fish split and hung on poles over the smoke.
export const drying = (b, k) => {
  for (const x of [-1.1, 1.1])
    for (const e of [-1, 1]) stick(b, [x, -0.1, e * 0.55], [x, 1.75, -e * 0.08], 0.035, W);
  for (const [y, z] of [
    [1.6, 0],
    [1.15, 0.2],
    [1.15, -0.2],
  ]) {
    stick(b, [-1.25, y, z], [1.25, y, z], 0.022, { ...w, thin: 1 });
    for (let i = 0; i < 9; i++)
      if (hash(i, Math.round(y * 9 + z * 5) + k, 1304) > 0.25)
        fish(b, -1 + i * 0.25, y, z, 0.2 + 0.12 * hash(i, k, 1305));
  }
};
const pots = b => {
  for (let i = 0; i < 4; i++) {
    const x = i < 3 ? i * 0.5 : 0.28,
      y = i < 3 ? 0 : 0.36,
      z = 0.08 * (i % 2);
    for (const e of [0, 1, 2])
      b.block(x, y + e * 0.13, z, 0.42 - e * 0.05, 0.03, 0.42 - e * 0.05, { ...w, yaw: i * 0.3 });
    for (let j = 0; j < 6; j++) {
      const a = j * 1.047 + i;
      stick(
        b,
        [x + Math.cos(a) * 0.2, y, z + Math.sin(a) * 0.2],
        [x + Math.cos(a) * 0.15, y + 0.34, z + Math.sin(a) * 0.15],
        0.011,
      );
    }
  }
}; // eel pots, woven

// shore: how far in front the water begins; level: how high it stands; k: which of them this is.
// What is behind the doors of these, for whoever lets somebody in (within.js): the walls' length and depth, how high floor, eaves and ridge are, how
// thick the walls, and where door and window are along the front. The same numbers as in the drawings below.
export const INNER = {
  fish(k) {
    const L = 4.2 + 0.8 * hash(k, 1, 1310);
    return { L, D: 3.3, floor: 0.34, high: 2.29, top: 3.55, thick: 0.1, door: -L * 0.18, pane: L * 0.27 };
  },
  hunt(k) {
    const L = 5.2 + 0.9 * hash(k, 1, 1320);
    return { L, D: 4.1, floor: 0.09, high: 2.32, top: 3.9, thick: 0.28, door: -L * 0.2, pane: L * 0.24 };
  },
  heal(k) {
    const L = 4.6 + 0.5 * hash(k, 1, 1335);
    return { L, D: 3.7, floor: 0.26, high: 1.98, top: 3.8, thick: 0.16, door: -L * 0.16, pane: L * 0.24 };
  },
  // crag.js: of stone, and a step down into it
  crag(k) {
    const L = 5 + 0.6 * hash(k, 1, 1720);
    return { L, D: 4, floor: 0.06, high: 2.06, top: 3.15, thick: 0.5, door: -L * 0.17, pane: L * 0.24 };
  },
  // the watermill of oldways.js
  wheel: () => ({ L: 6.4, D: 4.6, floor: 0.36, high: 2.48, top: 4.6, thick: 0.12, door: -0.5, pane: 1.75 }),
};
export function fisherman(b, { g, shore, level, k = 0, landing = true }) {
  const h = q => hash(k, q, 1310),
    L = 4.2 + 0.8 * h(1),
    D = 3.3,
    H = 1.95,
    low = Math.min(g(-L / 2, -D / 2), g(L / 2, -D / 2), g(-L / 2, D / 2), g(L / 2, D / 2)),
    o = b; // boards on short posts, clear of the wet
  for (const x of [-L / 2 + 0.2, 0, L / 2 - 0.2])
    for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) o.block(x, low - 0.6, z, 0.26, 0.95 - low, 0.26, W);
  o.block(0, 0.2, 0, L + 0.2, 0.14, D + 0.2, W);
  o.block(0, 0.2, -D / 2 - 0.65, L + 0.2, 0.12, 1.3, W);
  o.block(-L * 0.18, -0.2, -D / 2 - 1.5, 1.1, 0.42, 0.4, W);
  const n = 15;
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + (L * (i + 0.5)) / n;
    for (const z of [-D / 2, D / 2])
      o.block(x, 0.34, z, L / n - 0.012, H + 0.03 * h(20 + i), 0.09, {
        ...w,
        seed: h(40 + i + (z > 0 ? 20 : 0)),
      });
  }
  for (const e of [-1, 1])
    for (let i = 0; i < 11; i++) {
      const z = -D / 2 + (D * (i + 0.5)) / 11,
        up = 1.25 * (1 - Math.abs(z) / (D / 2));
      o.block((e * L) / 2, 0.34, z, 0.09, H + up, D / 11 - 0.012, { ...w, seed: h(80 + i) });
    }
  o.solidOnly([
    [-L / 2, 0, -D / 2],
    [L / 2, 0, -D / 2],
    [L / 2, 0, D / 2],
    [-L / 2, 0, D / 2],
    [-L / 2, 2.3, -D / 2],
    [L / 2, 2.3, -D / 2],
    [L / 2, 2.3, D / 2],
    [-L / 2, 2.3, D / 2],
  ]);
  roof(put(o, 0, 0.34, 0), L, D, H, 1.3, {
    mat: h(2) < 0.5 ? THATCH : WOOD,
    th: h(2) < 0.5 ? 0.26 : 0.05,
    boards: h(2) < 0.5 ? 1 : 17,
  });
  door(put(o, 0, 0.34, 0), -L * 0.18, -D / 2 - 0.05);
  pane(put(o, 0, 0.34, 0), L * 0.27, 0.95, -D / 2 - 0.05);
  o.block(L * 0.36, 2.3, D * 0.2, 0.34, 1.35, 0.34, { mat: STONE, ...no });
  for (const e of [-1, 1])
    stick(o, [(e * L) / 2, 0.3, -D / 2 - 1.2], [(e * L) / 2, 2.1, -D / 2 - 0.3], 0.045);
  stick(o, [L / 2 + 0.12, 1.5, -1.2], [L / 2 + 0.12, 1.55, 1.3], 0.02);
  stick(o, [L / 2 + 0.13, 0.2, 0.7], [L / 2 + 0.2, 2.5, -1.5], 0.016);
  for (let i = 0; i < 4; i++) o.block(L / 2 + 0.13, 1.2, -0.8 + i * 0.5, 0.09, 0.28, 0.12, i % 2 ? T : w); // rods, floats and coils along the wall
  const Q = (x, z, yaw = 0) => put(b, x, g(x, z), z, yaw),
    side = h(3) < 0.5 ? -1 : 1;
  net(Q(side * (L / 2 + 3.2), -1.6, 0.35 * side), 4.4, () => 0);
  drying(Q(-side * (L / 2 + 2.5), -0.4, 1.2), k);
  pots(Q(side * (L / 2 + 0.8), 1.2, 0.6));
  cask(Q(-side * (L / 2 + 0.5), 1.1), h(4), { holds: 'fish' });
  bucket(Q(-L * 0.18 + 0.95, -D / 2 - 1.7));
  woven(Q(-side * (L / 2 + 1.6), -2.2), h(5), { form: 'creel', holds: 'fish' });
  bench(Q(L * 0.2, -D / 2 - 1.75));
  const home = {
    half: L / 2,
    deep: D / 2,
    deck: [-D / 2 - 1.3, D / 2],
    door: [-L * 0.18, -D / 2 - 0.6],
    seat: [L * 0.2 - 0.35, -D / 2 - 1.75],
    netAt: [side * (L / 2 + 3.2), -1.6],
    net: [side * (L / 2 + 2.6), -2.5],
    rackAt: [-side * (L / 2 + 2.5), -0.4],
    rack: [-side * (L / 2 + 1.7), -1.7],
    wood: [0.9, D / 2 + 1.6],
    pipe: [L * 0.36, 3.7, D * 0.2],
  }; // where whoever lives here stands and sits if (h(4) < 0.6) stacked(Q(0.2, D / 2 + 0.4), 2.2, 0.8); chips(Q(1.6, D / 2 + 1.1), 9, 0.7, k); twigs(Q(-1.2, D / 2 + 1.7), 9, 0.9, k); for (let i = 0; i < 4; i++) { const x = (h(60 + i) - 0.5) * 9, z = -2.6 - 2.5 * h(64 + i); rock(Q(x, z, i), 0.14 + 0.18 * h(68 + i), i + k * 7, false); }
  for (let i = 0; i < 3; i++)
    fish(put(Q(-side * (L / 2 + 1.6), -2.2), 0, 0.3, 0, i), 0.1 * i - 0.1, 0.22, 0.02, 0.2);
  if (!landing) return home;
  // the landing stage: out to where a boat floats. One of its planks has always gone.
  const z0 = -shore + 1.6,
    z1 = -shore - 8.5 - 3 * h(5),
    y = level + 0.42,
    m = Math.round((z0 - z1) / 0.27),
    X = -L * 0.18;
  for (let i = 0; i < m; i++) {
    if (hash(i, k, 1306) < 0.05 && i > 3) continue;
    b.block(
      X + 0.05 * (hash(i, k, 1307) - 0.5),
      y,
      z0 - i * 0.27,
      1.25 + 0.12 * hash(i, k, 1308),
      0.05,
      0.24,
      {
        ...w,
        roll: 0.03 * (hash(i, k, 1309) - 0.5),
        yaw: 0.05 * (hash(i, k, 1311) - 0.5),
        seed: hash(i, k, 1312),
      },
    );
  }
  for (const e of [-0.5, 0.5]) b.block(X + e, y - 0.13, (z0 + z1) / 2, 0.1, 0.13, z0 - z1, w);
  for (let z = z0; z > z1 - 0.1; z -= 2.1)
    for (const e of [-1, 1]) {
      const f = g(X, z);
      b.block(
        X + e * 0.66,
        f - 0.8,
        z,
        0.14,
        y - f + 0.8 + (hash(Math.round(-z), e + 2, 1313) < 0.45 ? 0.55 : 0.02),
        0.14,
        w,
      );
    }
  b.solidOnly([
    [X - 0.68, y - 0.6, z1],
    [X + 0.68, y - 0.6, z1],
    [X + 0.68, y - 0.6, z0],
    [X - 0.68, y - 0.6, z0],
    [X - 0.68, y + 0.05, z1],
    [X + 0.68, y + 0.05, z1],
    [X + 0.68, y + 0.05, z0],
    [X - 0.68, y + 0.05, z0],
  ]);
  b.solidOnly([
    [X - 0.68, y - 0.8, z0],
    [X + 0.68, y - 0.8, z0],
    [X + 0.68, y - 0.8, z0 + 1.4],
    [X - 0.68, y - 0.8, z0 + 1.4],
    [X - 0.68, y + 0.04, z0],
    [X + 0.68, y + 0.04, z0],
    [X + 0.68, y - 0.35, z0 + 1.4],
    [X - 0.68, y - 0.35, z0 + 1.4],
  ]);
  b.hex(
    [
      [X - 0.55, y - 0.4, z0 + 1.4],
      [X + 0.55, y - 0.4, z0 + 1.4],
      [X + 0.55, y - 0.03, z0],
      [X - 0.55, y - 0.03, z0],
      [X - 0.55, y - 0.35, z0 + 1.4],
      [X + 0.55, y - 0.35, z0 + 1.4],
      [X + 0.55, y + 0.04, z0],
      [X - 0.55, y + 0.04, z0],
    ],
    w,
  );
  bucket(put(b, X + 0.38, y + 0.05, z1 + 1.1));
  woven(put(b, X - 0.36, y + 0.05, z1 + 2.7), 0.35, { form: 'creel' });
  const E = { ...T, thin: 1 };
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    stick(
      b,
      [X + 0.35 + Math.cos(a) * 0.17, y + 0.07, z1 + 4 + Math.sin(a) * 0.17],
      [X + 0.35 + Math.cos(a + 0.785) * 0.17, y + 0.07, z1 + 4 + Math.sin(a + 0.785) * 0.17],
      0.02,
      E,
    );
  } // a coil of rope
  return { ...home, x: X, z: z1, y: y + 0.05, top: z0 }; // where one stands at the end of it
}
// A rowing boat, bow to -z, floating with y 0 at the water. out: with a rod over the side; otherwise its oars are laid in it.
// out: rowed, with a rod over the side; bare: with neither, for a game that moves the oars itself.
export function boat(b, { out = false, bare = false, k = 0 } = {}) {
  const R = [
      [-2.25, 0.05, 0.1, 0.74],
      [-1.65, 0.3, 0.4, 0.6],
      [-0.7, 0.45, 0.62, 0.51],
      [0.4, 0.47, 0.66, 0.48],
      [1.3, 0.4, 0.58, 0.51],
      [1.95, 0.3, 0.46, 0.58],
    ],
    base = i => (i === 0 ? 0.12 : -0.12);
  for (let i = 0; i < R.length - 1; i++) {
    const [z0, a0, t0, y0] = R[i],
      [z1, a1, t1, y1] = R[i + 1],
      b0 = base(i),
      b1 = base(i + 1);
    b.hex(
      [
        [-a0, b0, z0],
        [a0, b0, z0],
        [a1, b1, z1],
        [-a1, b1, z1],
        [-a0 * 1.12, b0 + 0.26, z0],
        [a0 * 1.12, b0 + 0.26, z0],
        [a1 * 1.12, 0.14, z1],
        [-a1 * 1.12, 0.14, z1],
      ],
      { ...w, seed: 0.21 },
    );
    for (const e of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const f = (a, t, lo, y, u) => [e * (a + (t - a) * u), lo + (y - lo) * u],
          u0 = j / 3 - 0.02,
          u1 = (j + 1) / 3,
          P = f(a0, t0, b0, y0, u0),
          Q = f(a0, t0, b0, y0, u1),
          P1 = f(a1, t1, b1, y1, u0),
          Q1 = f(a1, t1, b1, y1, u1),
          th = 0.045;
        b.hex(
          [
            [P[0], P[1], z0],
            [P1[0], P1[1], z1],
            [P1[0] - e * th, P1[1], z1],
            [P[0] - e * th, P[1], z0],
            [Q[0] + e * 0.012, Q[1], z0],
            [Q1[0] + e * 0.012, Q1[1], z1],
            [Q1[0] - e * th, Q1[1], z1],
            [Q[0] - e * th, Q[1], z0],
          ],
          { ...w, seed: 0.3 + 0.13 * j + 0.01 * k },
        );
      }
    for (const e of [-1, 1])
      stick(b, [e * t0, y0 + 0.01, z0], [e * t1, y1 + 0.01, z1], 0.028, { ...w, thin: 1, seed: 0.8 });
  }
  b.block(0, -0.1, 1.95, 0.78, 0.68, 0.05, { ...w, tx: 1.16 });
  for (const [z, a] of [
    [-0.95, 0.56],
    [0.25, 0.63],
    [1.45, 0.52],
  ])
    b.block(0, 0.36, z, a * 2, 0.045, 0.24, w);
  stick(b, [0, 0.0, -2.2], [0, 0.86, -2.36], 0.04);
  b.block(-0.2, 0.15, 0.85, 0.5, 0.12, 0.4, { ...T, tx: 0.7, tz: 0.7 });
  woven(put(b, 0.18, 0.15, -0.5), 0.6, { form: 'creel', holds: 'fish' });
  bucket(put(b, -0.22, 0.15, -1.35));
  if (out) {
    stick(b, [0.5, 0.5, -0.15], [2.6, 1.65, -0.55], 0.016, { ...w, thin: 0.35 });
    stick(b, [2.6, 1.65, -0.55], [2.95, -0.02, -0.6], 0.003, { ...T, thin: 1 });
    b.block(2.95, -0.02, -0.6, 0.06, 0.07, 0.06, rag(3));
    for (const e of [-1, 1]) stick(b, [e * 0.52, 0.52, 0.75], [e * 0.95, 0.2, 2.7], 0.02);
  } else if (!bare)
    for (const e of [-1, 1]) {
      stick(b, [e * 0.2, 0.44, 1.7], [e * 0.13, 0.46, -0.9], 0.021);
      b.block(e * 0.12, 0.45, -1.15, 0.13, 0.025, 0.55, w);
    }
  b.solidOnly([
    [-0.4, -0.2, -2],
    [0.4, -0.2, -2],
    [0.5, -0.2, 1.95],
    [-0.5, -0.2, 1.95],
    [-0.55, 0.36, -1.7],
    [0.55, 0.36, -1.7],
    [0.6, 0.36, 1.95],
    [-0.6, 0.36, 1.95],
  ]);
}

// ------------------------------------------------------------------ in the woods
// house: { L, back, pipe } if another house than this one stands there already, its front in the same place; then only the yard is drawn.
export function hunter(b, { g, k = 0, house }) {
  const h = q => hash(k, q, 1320),
    L = house?.L ?? 5.2 + 0.9 * h(1),
    D = 4.1,
    r = 0.15,
    rows = 8,
    c = put(b, 0, 0, 0),
    H = 0.22 + rows * 0.265 - 0.02,
    X = -L * 0.2,
    F = -D / 2 - r - 0.02,
    C = L / 2 + 0.5,
    low = Math.min(g(-L / 2, -D / 2), g(L / 2, -D / 2), g(-L / 2, D / 2), g(L / 2, D / 2));
  if (!house) {
    c.block(0, low - 0.6, 0, L + 0.25, 0.68 - low, D + 0.25, { mat: STONE });
    for (let j = 0; j < rows; j++)
      for (const e of [-1, 1]) {
        const y = 0.22 + j * 0.265;
        for (const [p, q] of [
          [
            [-L / 2 - 0.32, y, (e * D) / 2],
            [L / 2 + 0.32, y, (e * D) / 2],
          ],
          [
            [(e * L) / 2, y + 0.13, -D / 2 - 0.32],
            [(e * L) / 2, y + 0.13, D / 2 + 0.32],
          ],
        ])
          stick(c, p, q, r, { ...w, thin: 0.94, seed: hash(j, e + 3 + k, 1321) });
      }
    c.solidOnly([
      [-L / 2 - 0.1, 0, -D / 2 - 0.1],
      [L / 2 + 0.1, 0, -D / 2 - 0.1],
      [L / 2 + 0.1, 0, D / 2 + 0.1],
      [-L / 2 - 0.1, 0, D / 2 + 0.1],
      [-L / 2 - 0.1, H, -D / 2 - 0.1],
      [L / 2 + 0.1, H, -D / 2 - 0.1],
      [L / 2 + 0.1, H, D / 2 + 0.1],
      [-L / 2 - 0.1, H, D / 2 + 0.1],
    ]);
    for (const e of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const y = H + i * 0.27,
          z = (D / 2) * (1 - (i + 0.5) / 6);
        stick(c, [(e * L) / 2, y, -z], [(e * L) / 2, y, z], r * 0.92, { ...w, thin: 1, seed: h(30 + i) });
      }
    roof(c, L, D, H, 1.62, { over: 0.7, th: 0.07, boards: 19 });
    for (let i = 0; i < 9; i++) {
      const t = h(50 + i),
        e = i % 2 ? 1 : -1,
        z = e * (0.4 + 1.6 * h(60 + i));
      c.block((t - 0.5) * L, H + 1.62 * (1 - Math.abs(z) / (D / 2)) + 0.05, z, 0.9 + 0.5 * t, 0.09, 0.6, {
        mat: EARTH,
        ...no,
        pitch: e * 0.67,
        tx: 0.7,
        tz: 0.7,
      });
    } // sods where it leaked
    door(put(c, 0, 0.08, 0), X, F);
    pane(c, L * 0.24, 1.0, F, 0.44);
    antlers(put(c, -L / 2 - 0.2, 0, 0, Math.PI / 2), 0, 2.75, -0.06);
    c.block(X, -0.2, F - 0.5, 1.3, 0.28, 0.6, W);
    c.block(C, -0.6, 0.2, 0.95, 2.6, 1.3, { mat: STONE, course: 0.3, tx: 0.72, tz: 0.72 }).block(
      C - 0.06,
      1.95,
      0.2,
      0.62,
      2.35,
      0.7,
      { mat: STONE, course: 0.3, tx: 0.92, tz: 0.92 },
    ); // the chimney
  }
  const Q = (x, z, yaw = 0) => put(b, x, g(x, z), z, yaw),
    e = h(3) < 0.5 ? -1 : 1;
  stacked(Q(-L / 2 - 0.62, 0.1, 1.5708), 3.0, 1.3);
  const lean = [
    [-L / 2 - 0.1, 1.95, -1.9],
    [-L / 2 - 1.35, 1.6, -1.9],
    [-L / 2 - 1.35, 1.6, 2],
    [-L / 2 - 0.1, 1.95, 2],
  ];
  b.hex([...lean, ...lean.map(p => [p[0], p[1] + 0.06, p[2]])], w);
  for (const z of [-1.8, 1.9])
    b.block(-L / 2 - 1.28, g(-L / 2 - 1.28, z) - 0.3, z, 0.1, 1.95 - g(-L / 2 - 1.28, z), 0.1, W);
  chopping(Q(-L / 2 - 1.2, -4.1, 0.5));
  billets(Q(-L / 2 - 0.1, -4.6), 7, 0.9, k);
  horse(Q(-L / 2 - 3.6, -1.2, 1.1));
  hide(Q(L / 2 + 1.2, -3.6, -0.5));
  hide(Q(L / 2 + 3.3, -2.9, -0.8));
  const seat = Q(L * 0.24, F - 0.35),
    made = ['bear', 'bird', 'cup', 'horse', 'spoon'].filter((_, i) => h(80 + i) < 0.45); // long evenings, and a knife
  bench(seat);
  made.forEach((k, i) =>
    CARVED[k](put(seat, -0.62 + 0.17 * i, 0.44, 0.08 * (h(85 + i) - 0.5), h(90 + i) * 3)),
  );
  cask(Q(L / 2 - 0.1, F - 0.5), h(94), { holds: 'water' });
  bucket(Q(L / 2 - 0.75, F - 0.75));
  spade(Q(X - 0.85, F - 0.12), 0.1);
  stool(Q(0.3, -5.2, 0.6));
  {
    const f = Q(L * 0.42 + 1.4, 3.6, 0.3);
    for (const x of [-0.95, 0.95]) f.block(x, -0.3, 0, 0.09, 2.45, 0.09, W);
    stick(f, [-1.1, 2.05, 0], [1.1, 2.05, 0], 0.03);
    for (let i = 0; i < 5; i++) {
      const x = -0.75 + i * 0.37,
        l = 0.3 + 0.3 * h(70 + i);
      stick(f, [x, 2.05, 0], [x, 1.9, 0], 0.006, T);
      f.block(x, 1.9 - l, 0, 0.13, l, 0.08, { ...rag(i % 2 ? 13 : 3), tx: 0.5 });
    }
  } // meat hung where the foxes can't reach it
  {
    const f = Q(e * 7.5, 7, 0.4 * e);
    f.block(0, 0, 0, 1.0, 1.15, 0.45, { mat: STRAW });
    f.block(0, 0.42, -0.24, 0.34, 0.34, 0.02, rag(8));
    for (let i = 0; i < 3; i++)
      stick(f, [0.12 * i - 0.1, 0.5 + 0.13 * i, -0.2], [0.12 * i - 0.06, 0.56 + 0.13 * i, -0.85], 0.008);
  } // something to shoot at
  for (let i = 0; i < 3; i++)
    stick(b, [L / 2 + 0.16, 0.5 + 0.35 * i, -1.7], [L / 2 + 0.18, 0.55 + 0.35 * i, -0.8], 0.014);
  for (let i = 0; i < 4; i++) {
    const p = Q(L / 2 + 1.7 + 0.35 * h(80 + i), 2.3 + 0.9 * h(84 + i), i * 2);
    if (i < 2) skull(p);
    else stick(p, [-0.15, 0.02, 0], [0.16, 0.03, 0.05], 0.015, B);
  }
  for (let i = 0; i < 9; i++) {
    const a = h(90 + i) * 6.283,
      q = 5 + 7 * h(100 + i);
    (i % 3 === 2 ? billets : twigs)(Q(Math.cos(a) * q, Math.sin(a) * q), i % 3 === 2 ? 2 : 8, 0.9, i + k);
  }
  if (h(4) < 0.4) wheel(Q(L / 2 + 1.05, 1.5, 0), 0.45, 0.35);
  return {
    half: L / 2,
    deep: D / 2,
    door: [X, F - 0.6],
    seat: [L * 0.24, F - 0.35],
    chopAt: [-L / 2 - 1.2, -4.1],
    chop: [-L / 2 - 0.9, -5.0],
    hideAt: [L / 2 + 1.2, -3.6],
    hide: [L / 2 + 0.75, -4.4],
    back: house?.back,
    pipe: house ? house.pipe : [C, 4.35, 0.2],
  }; // where whoever lives here stands and sits
}

// ------------------------------------------------------------------ apart from everybody
const STEM = rag(10),
  YARROW = [5, 5, 14, 5],
  CAPS = [9, 11, 0];
// A clump of flowers, and one of mushrooms, big enough to be seen between the ferns. k: which of them.
export function flowers(b, k = 0, n = 15, r = 0.75) {
  const bell = hash(k, 1, 1330) < 0.35; // tall purple ones among the white
  for (let i = 0; i < n; i++) {
    const h = q => hash(i, q + k * 9, 1331),
      a = h(1) * 6.283,
      d = r * Math.sqrt(h(2)),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      t = 0.32 + 0.3 * h(3),
      X = x + 0.1 * (h(4) - 0.5),
      Z = z + 0.1 * (h(5) - 0.5);
    stick(b, [x, -0.05, z], [X, t, Z], 0.008, STEM);
    for (let j = 0; j < 2; j++) b.block(x + 0.05 * (j ? 1 : -1), t * (0.25 + 0.25 * j), z, 0.13, 0.015, 0.045, { ...STEM, yaw: h(6 + j) * 6, roll: 0.4 }); // prettier-ignore
    if (bell && i % 3 === 0)
      for (let j = 0; j < 5; j++) b.block(X, t + j * 0.055, Z, 0.075 - j * 0.01, 0.045, 0.075 - j * 0.01, { ...rag(6), yaw: j }); // prettier-ignore
    else
      for (let j = 0; j < 4; j++)
        b.block(X + 0.045 * Math.cos(j * 1.57 + a), t - 0.01 * j, Z + 0.045 * Math.sin(j * 1.57 + a), 0.07, 0.022, 0.07, { ...rag(YARROW[(i + j) % 4]), yaw: j + a, tx: 0.7, tz: 0.7 }); // prettier-ignore
  }
}
export function mushrooms(b, k = 0, n = 13, r = 0.6) {
  for (let i = 0; i < n; i++) {
    const h = q => hash(i, q + k * 9, 1332),
      a = h(1) * 6.283,
      d = r * Math.sqrt(h(2)),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      t = 0.07 + 0.12 * h(3),
      s = 0.09 + 0.1 * h(4),
      o = { ...rag(CAPS[k % 3]), tx: 0.75, tz: 0.75, yaw: a };
    b.block(x, -0.03, z, 0.035, t + 0.03, 0.035, { ...B, yaw: a });
    b.block(x, t - 0.01, z, s, 0.035, s, o).block(x, t + 0.024, z, s * 0.72, 0.03, s * 0.72, o);
  }
}
// A bunch hung up by its stalks, heads down.
const bunch = (b, x, y, z, i) => {
  stick(b, [x, y, z], [x, y - 0.16, z], 0.018, STEM);
  b.block(x, y - 0.36, z, 0.13, 0.2, 0.11, { ...rag([10, 14, 6, 5, 2][i % 5]), tx: 0.5, tz: 0.5, yaw: i });
};
// The hut of somebody who gathers and brews: low, crooked, with a roof that comes down nearly to the ground. In front of it a fire with a pot over it,
// racks where things dry, beds with something in them, and two hives.
export function healer(b, { g, k = 0 }) {
  const h = q => hash(k, q, 1335),
    L = 4.6 + 0.5 * h(1),
    D = 3.7,
    H = 2.0,
    E1 = -D / 2 - 0.56, // under the edge of the roof
    low = Math.min(g(-L / 2, -D / 2), g(L / 2, -D / 2), g(-L / 2, D / 2), g(L / 2, D / 2)),
    X = -L * 0.16,
    F = -D / 2 - 0.12,
    Q = (x, z, yaw = 0) => put(b, x, g(x, z), z, yaw);
  b.block(0, low - 0.5, 0, L + 0.3, 0.75 - low, D + 0.3, { mat: STONE, course: 0.25 });
  b.block(0, 0.2, 0, L, H - 0.2, D, { mat: DAUB, tx: 0.98, tz: 0.98 });
  for (const x of [-L / 2, X - 0.62, X + 0.62, L * 0.4, L / 2])
    for (const e of [-1, 1]) b.block(x, 0.1, (e * D) / 2, 0.15, H, 0.15, { ...w, roll: 0.05 * (hash(Math.round(x * 9), e + 2, 1336) - 0.5) }); // prettier-ignore
  for (const e of [-1, 1]) {
    b.block(0, H - 0.1, (e * D) / 2, L + 0.3, 0.16, 0.18, w);
    for (let i = 0; i < 5; i++) b.block((e * L) / 2, H + i * 0.32, 0, 0.12, 0.33, D * (1 - (i + 0.5) / 5.4), { mat: DAUB, ...no }); // prettier-ignore
  }
  roof(b, L, D, H, 1.85, { over: 0.45, th: 0.34, mat: THATCH });
  b.block(0, H + 2.12, 0, L + 0.95, 0.14, 0.34, { mat: STRAW, ...no });
  door(put(b, 0, 0.08, 0), X, F, 1.55);
  pane(b, L * 0.24, 0.8, F, 0.4);
  b.block(X, -0.2, F - 0.5, 1.2, 0.27, 0.6, { mat: STONE });
  const C = L / 2 + 0.35;
  b.block(C, -0.5, 0.3, 0.8, 2.4, 1.1, { mat: STONE, course: 0.25, tx: 0.75, tz: 0.75 });
  b.block(C - 0.03, 1.85, 0.3, 0.52, 2.0, 0.58, { mat: STONE, course: 0.25, tx: 0.9, tz: 0.9 });
  // under the eaves
  stick(b, [-L / 2, 1.5, E1], [L / 2, 1.5, E1], 0.02);
  for (let i = 0; i < 9; i++) {
    const x = -L / 2 + 0.25 + (i * (L - 0.5)) / 8;
    if (Math.abs(x - X) > 0.55) bunch(b, x, 1.5, E1, i);
  }
  // the pot
  const px = 1.0,
    pz = F - 4.0,
    f = Q(px, pz);
  for (let i = 0; i < 9; i++) f.block(Math.cos(i * 0.698) * 0.62, -0.08, Math.sin(i * 0.698) * 0.62, 0.3, 0.26, 0.24, { mat: STONE, ...no, yaw: -i * 0.698, tx: 0.8, tz: 0.8 }); // prettier-ignore
  for (let i = 0; i < 5; i++) f.block(0, 0.02 + i * 0.03, 0, 0.72, 0.09, 0.1, { mat: i % 2 ? GLOW : BURNT, ...no, yaw: i * 0.75 }); // prettier-ignore
  for (let i = 0; i < 3; i++) stick(f, [Math.cos(i * 2.09) * 0.85, -0.05, Math.sin(i * 2.09) * 0.85], [0, 1.75, 0], 0.03, W); // prettier-ignore
  stick(f, [0, 1.7, 0], [0, 0.95, 0], 0.01, I);
  for (const [y, s, t] of [[0.42, 0.42, 0.1], [0.52, 0.56, 0.24], [0.76, 0.5, 0.08]]) for (const a of [0, 0.785]) f.block(0, y, 0, s, t, s, { ...I, yaw: a }); // prettier-ignore
  f.block(0, 0.82, 0, 0.42, 0.03, 0.42, rag(10));
  stick(f, [0.05, 0.7, 0], [0.32, 1.25, 0.12], 0.018);
  stool(Q(px - 1.35, pz + 0.5, 0.4));
  // two racks: bunches on one, strings of mushrooms on the other
  const rx = -L / 2 - 1.7,
    rz = -2.4;
  for (const [j, z] of [rz, rz + 1.7].entries()) {
    const r = Q(rx, z, 0.2);
    for (const x of [-1, 1])
      for (const e of [-1, 1]) stick(r, [x, -0.1, e * 0.4], [x, 1.6, -e * 0.05], 0.03, W);
    stick(r, [-1.15, 1.5, 0], [1.15, 1.5, 0], 0.022);
    for (let i = 0; i < 7; i++) {
      const x = -0.85 + i * 0.28;
      if (!j) bunch(r, x, 1.5, 0, i + 2);
      else {
        stick(r, [x, 1.5, 0], [x, 0.8, 0], 0.004, T);
        for (let q = 0; q < 6; q++) r.block(x, 0.82 + q * 0.11, 0, 0.1, 0.03, 0.09, { ...rag(CAPS[(i + q) % 3]), yaw: q }); // prettier-ignore
      }
    }
  }
  // beds, with an edge of split wood
  const bx = L / 2 + 2.9,
    bz = -1.6;
  for (let j = 0; j < 3; j++) {
    const q = Q(bx + 0.2, bz + j * 1.75, 0.04 * j);
    q.block(0, -0.15, 0, 2.7, 0.3, 1.1, { mat: EARTH, ...no, tx: 0.95, tz: 0.9 });
    for (const e of [-1, 1])
      q.block(0, -0.1, e * 0.6, 2.9, 0.26, 0.07, w).block(e * 1.42, -0.1, 0, 0.07, 0.26, 1.2, w);
    for (let i = 0; i < 6; i++) {
      const p = put(q, -1.1 + i * 0.44, 0.14, 0.12 * (i % 2 ? 1 : -1));
      if (j === 1) flowers(p, i + 3, 4, 0.17);
      else for (let n = 0; n < 6; n++) p.block(0, 0, 0, 0.32, 0.06 + 0.05 * n * (j ? 1 : 0.5), 0.05, { ...rag(j ? 2 : 10), yaw: n * 0.52, tx: 0.5 }); // prettier-ignore
    }
  }
  // hives of straw, on a plank
  const v = Q(-L / 2 - 2.6, 3.1, 0.5);
  v.block(0, 0.35, 0, 1.9, 0.07, 0.6, W);
  for (const x of [-0.75, 0.75]) v.block(x, -0.2, 0, 0.12, 0.56, 0.45, W);
  for (const x of [-0.45, 0.45])
    for (let i = 0; i < 6; i++) for (const a of [0, 0.785]) v.block(x, 0.42 + i * 0.085, 0, 0.5 * Math.sqrt(1 - (i / 6.6) ** 2), 0.09, 0.5 * Math.sqrt(1 - (i / 6.6) ** 2), { ...T, yaw: a }); // prettier-ignore
  // against the wall, and about
  const n = Q(L * 0.24, F - 0.42);
  bench(n);
  for (let i = 0; i < 5; i++)
    n.block(-0.5 + i * 0.24, 0.46, 0.05, 0.1, 0.12 + 0.08 * h(80 + i), 0.1, {
      mat: i % 2 ? DAUB : EARTH,
      ...no,
    }); // jars
  stacked(Q(0.2, D / 2 + 0.55), 2.4, 0.9);
  cask(Q(L / 2 - 0.05, F - 0.5), h(94), { holds: 'water' });
  bucket(Q(px + 1.1, pz - 0.5));
  for (const [x, z] of [[X + 1.05, F - 0.8], [rx + 1.5, rz - 0.7], [bx - 1.7, bz + 1.6]]) woven(Q(x, z), h(95 + x), { form: 'trug' }); // prettier-ignore
  mushrooms(put(b, rx + 1.5, g(rx + 1.5, rz - 0.7) + 0.24, rz - 0.7), 1, 7, 0.12);
  for (let i = 0; i < 5; i++) {
    const a = h(90 + i) * 6.283,
      q = 5.5 + 5 * h(100 + i);
    twigs(Q(Math.cos(a) * q, Math.sin(a) * q), 7, 0.8, i + k);
  }
  return {
    half: L / 2,
    deep: D / 2,
    door: [X, F - 0.6],
    yard: [X - 0.4, F - 3.2],
    seat: [L * 0.24 + 0.55, F - 0.42],
    herbs: [L * 0.02, F - 1.25],
    herbsAt: [L * 0.02, F - 0.42],
    pot: [px - 0.2, pz - 1.15],
    potAt: [px, pz],
    rack: [rx + 0.1, rz - 1.1],
    rackAt: [rx, rz],
    bed: [bx - 1.75, bz + 0.85],
    bedAt: [bx, bz + 0.85],
    pipe: [C, 3.95, 0.3],
  }; // where whoever lives here stands and sits
}
