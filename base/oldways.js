// What people of an old country had and shared out of doors: a windmill, an oven, a dovecote, stocks; what stands at a crossroads;
// a charcoal burner's place in the woods; and what makes a city street a street: trade signs, a fountain, a latrine, dyed cloth in the wind.
// Each is drawn in its own frame, front to -z, the ground at y 0. b: a Mason, or put() of one. k: which of them this is, so that no two are
// quite the same. Where any of it stands is the game's business.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, THATCH, BURNT, GLOW, STRAW, IRON, EARTH, OLD } from './homes.js';
import {
  put,
  stick,
  rag,
  barrel,
  bucket,
  basket,
  sack,
  stool,
  billets,
  chips,
  stacked,
  axe,
} from './goods.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  W = { mat: WOOD },
  S = { mat: STONE },
  s = { mat: STONE, ...no },
  T = { mat: STRAW, ...no },
  I = { mat: IRON, ...no },
  E = { mat: EARTH, ...no },
  B = { mat: DAUB, ...no },
  C = { mat: BURNT, ...no },
  TAU = Math.PI * 2;
// n blocks in a ring, each as wide as its share: a round wall. gap(a): leave this one out.
function round(b, r, y, h, d, n, o = {}, gap) {
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) * TAU) / n;
    if (gap?.(a, i)) continue;
    b.block(Math.cos(a) * r, y, Math.sin(a) * r, ((TAU * r) / n) * 1.08, h, d, {
      ...o,
      yaw: Math.PI / 2 - a,
    });
  }
}
// A round roof or heap: rings of blocks going in as they go up. at(u): [how far out, how high] at u, 0..1.
function dome(b, at, rows, n, o = {}) {
  for (let j = 0; j < rows; j++) {
    const [r0, y0] = at(j / rows),
      [r1, y1] = at((j + 1) / rows);
    for (let i = 0; i < n; i++) {
      const p = (r, y, q) => [Math.cos(((i + q) * TAU) / n) * r, y, Math.sin(((i + q) * TAU) / n) * r],
        t = 0.82;
      b.hex(
        [
          p(r0 * t, y0 - 0.02, 0),
          p(r0, y0 - 0.02, 0),
          p(r0, y0 - 0.02, 1),
          p(r0 * t, y0 - 0.02, 1),
          p(r1 * t, y1, 0),
          p(Math.max(0.01, r1), y1, 0),
          p(Math.max(0.01, r1), y1, 1),
          p(r1 * t, y1, 1),
        ],
        { ...no, ...o, seed: o.seed ?? hash(i, j, 1601) },
      );
    }
  }
}
// Something round and upright that can be bumped into, whatever it is drawn from.
const stop = (b, r, h) =>
  b.solidOnly([
    [-r, -0.4, -r],
    [r, -0.4, -r],
    [r, -0.4, r],
    [-r, -0.4, r],
    [-r * 0.8, h, -r * 0.8],
    [r * 0.8, h, -r * 0.8],
    [r * 0.8, h, r * 0.8],
    [-r * 0.8, h, r * 0.8],
  ]);

// ------------------------------------------------------------------ in and round a village
// A post mill: a wooden house for the stones, turned into the wind as a whole on one great post by a pole at its back. The sails are apart
// (`sails`), so that they can go round; they belong at HUB in the mill's own frame.
export const HUB = [0, 7.1, -2.55];
export function mill(b, { g = () => 0, k = 0 } = {}) {
  const h = q => hash(k, q, 1602);
  dome(b, u => [3.4 - 1.5 * u, -0.5 + 1.35 * Math.sin(u * 1.57)], 3, 12, E); // the mound its foot is sunk in
  stop(b, 2.1, 0.7);
  for (const e of [0, 1]) {
    const c = Math.cos(e * 1.5708 + 0.785),
      n = Math.sin(e * 1.5708 + 0.785);
    b.block(0, 0.75 + e * 0.2, 0, 4.2, 0.32, 0.32, { ...w, yaw: -(e * 1.5708 + 0.785) });
    for (const q of [-1, 1]) stick(b, [c * 1.85 * q, 1, n * 1.85 * q], [c * 0.2 * q, 3.1, n * 0.2 * q], 0.13);
  }
  b.block(0, 0.8, 0, 0.62, 3, 0.62, W);
  const L = 2.05,
    D = 2.35,
    y0 = 3.1,
    H = 4.3;
  b.block(0, y0 - 0.25, 0, L * 2 + 0.15, 0.3, D * 2 + 0.15, W);
  b.solidOnly([
    [-L, y0, -D],
    [L, y0, -D],
    [L, y0, D],
    [-L, y0, D],
    [-L, y0 + H, -D],
    [L, y0 + H, -D],
    [L, y0 + H, D],
    [-L, y0 + H, D],
  ]);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 9; i++)
      b.block(e * L, y0 + 0.02 * h(i), -D + (i + 0.5) * ((2 * D) / 9), 0.1, H, (2 * D) / 9 - 0.02, {
        ...w,
        seed: h(i + 20),
      });
    for (let i = 0; i < 8; i++) {
      const x = -L + (i + 0.5) * ((2 * L) / 8),
        up = 1.5 * (1 - Math.abs(x) / L);
      b.block(x, y0, e * D, (2 * L) / 8 - 0.02, H + up, 0.1, { ...w, seed: h(i + 40) });
    }
    const A = [
      [e * (L + 0.35), y0 + H - 0.28, -D - 0.35],
      [e * (L + 0.35), y0 + H - 0.28, D + 0.35],
      [0, y0 + H + 1.6, D + 0.35],
      [0, y0 + H + 1.6, -D - 0.35],
    ];
    b.hex([...A, ...A.map(p => [p[0], p[1] + 0.13, p[2]])], w);
  }
  b.block(L + 0.03, y0 + 2.3, 0.7, 0.1, 0.5, 0.5, { mat: GLOW, ...no });
  stick(b, [0, HUB[1], -D - 0.5], [0, HUB[1] + 0.12, -0.4], 0.2);
  // the ladder at the back, and the pole that turns it all
  const f = g(0, D + 4.4);
  for (const x of [-0.45, 0.45]) stick(b, [x, f - 0.1, D + 3.6], [x, y0, D + 0.1], 0.06);
  for (let i = 1; i < 11; i++) {
    const t = i / 11;
    b.block(0, f + (y0 - f) * t, D + 3.6 - 3.5 * t, 0.95, 0.06, 0.24, w);
  }
  b.block(0, y0 + 0.05, D + 0.07, 0.95, 1.85, 0.08, w);
  stick(b, [-1.0, y0 - 0.1, D - 0.4], [-1.0, f + 0.75, D + 5.2], 0.1, { ...w, thin: 0.7 });
  stick(b, [-1.0, f - 0.3, D + 4.9], [-1.0, f + 0.95, D + 4.9], 0.07);
  sack(put(b, 1.25, g(1.25, D + 2.6), D + 2.6, 0.4));
  sack(put(b, 1.75, g(1.75, D + 2.3), D + 2.3, 1.2), 14);
  sack(put(b, 1.5, g(1.5, D + 2.5) + 0.38, D + 2.5, 0.9), 14);
  const q = put(b, -2.6, g(-2.6, D + 2.4), D + 2.4, 0.5);
  round(q, 0.42, 0, 0.26, 0.42, 9, { ...s, course: -1 }); // a worn stone, leaning on nothing any more
  return {
    half: L,
    deep: D,
    door: [0.2, D + 4.6],
    sacks: [1.4, D + 3.5],
    pole: [-1.7, D + 4.9],
    seat: [-2.4, D + 3.7],
  };
}
export function sails(b, k = 0) {
  stick(b, [0, 0, 0.5], [0, 0, -0.35], 0.24);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.5708,
      c = Math.cos(a),
      n = Math.sin(a),
      P = (u, v, z = 0) => [c * u - n * v, n * u + c * v, z];
    stick(b, P(0, 0), P(5.3, 0), 0.1, { ...w, thin: 0.55 });
    for (let j = 0; j < 9; j++) stick(b, P(1.1 + j * 0.5, -0.12), P(1.1 + j * 0.5, 0.95), 0.022);
    for (const v of [0.45, 0.93]) stick(b, P(1.1, v), P(5.1, v), 0.022);
    const whole = hash(i, k, 1603) > 0.3 ? 5.05 : 3.4, // one of them reefed, or torn
      Q = [P(1.15, 0.02, -0.05), P(whole, 0.02, -0.05), P(whole, 0.9, 0.03), P(1.15, 0.9, 0.03)];
    b.hex([...Q, ...Q.map(p => [p[0], p[1], p[2] - 0.03])], rag(hash(i, k, 1604) < 0.25 ? 14 : 5));
  }
}
// A clay oven under a small roof of its own, for everybody's bread.
export function oven(b, k = 0) {
  for (const x of [-1.5, 1.5])
    for (const z of [-1.5, 1.25])
      b.block(x, -0.4, z, 0.16, 2.4 + (z > 0 ? 0.35 : 0), 0.16, {
        ...W,
        roll: 0.05 * (hash(k, x * 2 + z, 1605) - 0.5),
      });
  const R = [
    [-1.95, 1.95, -2],
    [1.95, 2.02, -2],
    [1.95, 2.5, 1.7],
    [-1.95, 2.42, 1.7],
  ];
  b.hex([...R, ...R.map(p => [p[0], p[1] + 0.2, p[2]])], { mat: THATCH, ...no });
  b.block(0, -0.3, 0.2, 2, 1.0, 1.9, S);
  const o = put(b, 0, 0.7, 0.25);
  dome(o, u => [0.86 * Math.cos(u * 1.5), 0.8 * Math.sin(u * 1.5)], 4, 10, { ...B, seed: 0.4 });
  o.block(0, 0, -0.8, 0.5, 0.4, 0.2, C).block(0, 0.02, -0.86, 0.34, 0.14, 0.12, { mat: GLOW, ...no });
  o.block(0, 0.4, -0.82, 0.66, 0.1, 0.2, s);
  stick(b, [1.3, 0, -1.2], [1.42, 2.0, -1.35], 0.022);
  b.block(1.44, 1.75, -1.37, 0.26, 0.4, 0.03, w); // the peel, for getting loaves out
  stacked(put(b, -2.1, 0, 0.3, 1.5708), 1.7, 0.7);
  const t = put(b, 1.5, 0, 0.6, 1.5708);
  t.block(0, 0.62, 0, 1.4, 0.06, 0.5, w);
  for (const x of [-0.6, 0.6]) t.block(x, -0.1, 0, 0.08, 0.72, 0.4, w);
  for (let i = 0; i < 4; i++)
    t.block(-0.5 + i * 0.33, 0.68, 0.03 * (i % 2), 0.27, 0.13, 0.24, { ...E, tx: 0.6, tz: 0.6, seed: 0.7 });
}
// A round stone house for pigeons, with a lantern on top where they go in and out.
export function dovecote(b, k = 0) {
  const o = hash(k, 1, 1607) < 0.5 ? STONE : DAUB;
  round(b, 1.75, -0.6, 4.3, 0.5, 12, { mat: o, ...no, tx: 0.97 }, a => Math.abs(a - 4.712) < 0.27);
  stop(b, 1.95, 3.6);
  b.block(0, 1.5, -1.75, 1, 2.2, 0.45, { mat: o, ...no }).block(0, -0.1, -1.72, 0.8, 1.6, 0.12, w);
  for (let i = 0; i < 9; i++) {
    const a = 0.4 + i * 0.68;
    b.block(Math.cos(a) * 2.0, 2.7 + 0.35 * (i % 2), Math.sin(a) * 2.0, 0.17, 0.2, 0.06, {
      ...C,
      yaw: Math.PI / 2 - a,
    });
  }
  round(b, 2.02, 2.52, 0.08, 0.2, 14, s); // a ledge to sit on, that a rat can't get past
  dome(b, u => [2.4 * (1 - u * 0.8), 3.6 + 1.75 * u], 3, 12, { mat: THATCH });
  for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) b.block(x, 5.2, z, 0.08, 0.6, 0.08, w);
  b.block(0, 5.8, 0, 1.0, 0.5, 1.0, { ...w, tx: 0.05, tz: 0.05 });
  for (let i = 0; i < 5; i++) {
    const a = hash(k, 5 + i, 1607) * TAU,
      q = put(b, Math.cos(a) * 2.03, 2.6, Math.sin(a) * 2.03, a * 3);
    q.block(0, 0, 0, 0.1, 0.12, 0.22, { ...(i % 3 ? s : B), tz: 0.6 }).block(
      0,
      0.1,
      -0.08,
      0.06,
      0.08,
      0.07,
      i % 3 ? s : B,
    );
  }
}
// Hay built round a pole and thatched against the rain; low: only what one person has raked together.
export function haystack(b, k = 0, low = false) {
  const h = q => hash(k, q, 1608);
  if (low) {
    dome(b, u => [0.95 * Math.cos(u * 1.5) + 0.05, 1.05 * Math.sin(u * 1.5)], 3, 8, { ...T, roll: 0 });
    return stop(b, 0.7, 0.8);
  }
  const R = 1.55 + 0.35 * h(1),
    H = 3.1 + 0.6 * h(3);
  const wide = [0.9, 0.98, 1, 0.95, 0.84, 0.68, 0.47, 0.24, 0.03], // round, and in to the pole, as it was thrown up and combed down
    out = u =>
      R *
      (wide[Math.floor(u * 8)] +
        (u * 8 - Math.floor(u * 8)) * ((wide[Math.floor(u * 8) + 1] ?? 0) - wide[Math.floor(u * 8)]));
  dome(b, u => [out(u), H * u], 8, 15, { ...T, seed: 0.35 });
  stop(b, R * 0.85, 2.6);
  b.block(0, H - 0.25, 0, 0.08, 0.75, 0.08, { ...w, roll: 0.1 * (h(2) - 0.5) });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      y = 0.15 + (i / 26) * H * 0.72,
      u = y / H,
      r = out(u) * 0.98,
      c = Math.cos(a),
      n = Math.sin(a);
    stick(b, [c * r, y, n * r], [c * (r + 0.16), y - 0.22 - 0.2 * h(40 + i), n * (r + 0.16)], 0.022, T);
  } // ends that hang out
  stick(b, [R + 0.55, 0, -0.5], [R - 0.05, 1.75, -0.2], 0.02);
  for (const e of [-0.09, 0.09]) stick(b, [R - 0.05, 1.7, -0.2 + e * 0.4], [R - 0.2, 2.1, -0.2 + e], 0.012);
  for (let i = 0; i < 6; i++)
    b.block((h(20 + i) - 0.5) * 5, 0, (h(30 + i) - 0.5) * 5, 0.5, 0.07, 0.4, {
      ...T,
      tx: 0.5,
      tz: 0.4,
      yaw: i,
    });
}
export function scarecrow(b, k = 0) {
  const h = q => hash(k, q, 1609),
    lean = 0.16 * (h(1) - 0.5);
  b.block(0, -0.4, 0, 0.07, 2.2, 0.07, { ...w, roll: lean });
  stick(b, [-0.75, 1.22 + 0.2 * h(2), 0], [0.75, 1.3 - 0.1 * h(3), 0], 0.025);
  b.block(0, 0.62, 0, 0.5, 0.78, 0.2, { ...rag([0, 12, 14, 3][Math.floor(h(4) * 4)]), tx: 0.8 });
  for (const e of [-1, 1])
    b.block(e * 0.48, 1.02, 0, 0.5, 0.26, 0.1, { ...rag([9, 11][+(h(5) < 0.5)]), roll: 0.06 * e });
  b.block(0, 1.42, 0, 0.25, 0.27, 0.24, { ...T, tx: 0.8 });
  b.block(0, 1.64, 0, 0.5, 0.05, 0.46, T).block(0, 1.67, 0, 0.25, 0.18, 0.24, { ...T, tx: 0.7 });
  for (const e of [-1, 1])
    for (let i = 0; i < 3; i++)
      stick(b, [e * 0.72, 1.24, 0], [e * 0.88, 1.1 + 0.1 * i, 0.05 * (i - 1)], 0.01, T);
}
// Two boards with holes for the feet, and somewhere hard to sit.
export function stocks(b, k = 0) {
  for (const x of [-0.95, 0.95])
    b.block(x, -0.4, 0, 0.17, 1.35, 0.2, { ...W, roll: 0.04 * (hash(k, x * 9, 1610) - 0.5) });
  b.block(0, 0.12, 0, 1.75, 0.3, 0.08, W).block(0, 0.44, 0, 1.75, 0.27, 0.08, { ...W, roll: 0.02 });
  for (const x of [-0.55, -0.22, 0.22, 0.55]) b.block(x, 0.36, -0.005, 0.15, 0.15, 0.1, C);
  b.block(0.86, 0.36, -0.07, 0.12, 0.16, 0.05, I);
  b.block(0, -0.1, 0.85, 1.7, 0.42, 0.34, W);
  for (let i = 0; i < 7; i++)
    b.block(
      (hash(k, i, 1611) - 0.5) * 2.2,
      0,
      -0.5 - hash(k, i + 9, 1611),
      0.09,
      0.06,
      0.09,
      i % 2 ? E : rag(2),
    ); // what was thrown
}
// A pen of piled stones for animals that were found where they should not be. r: how wide.
export function pound(b, k = 0, r = 2.9) {
  round(b, r, -0.4, 1.4, 0.5, 15, { mat: STONE, course: 0.24, tz: 0.75 }, a => Math.abs(a - 4.712) < 0.3);
  for (const x of [-0.75, 0.75]) b.block(x, -0.4, -r, 0.16, 1.75, 0.16, W);
  for (let i = 0; i < 4; i++)
    b.block(0, 0.2 + i * 0.26, -r - 0.08, 1.5, 0.09, 0.05, { ...w, roll: 0.05 * (hash(k, i, 1612) - 0.5) });
  stick(b, [-0.7, 0.2, -r - 0.12], [0.7, 1.05, -r - 0.12], 0.03);
  const t = put(b, 0.9, 0, r - 1, 0.4);
  t.block(0, 0, 0, 1.1, 0.36, 0.42, w).block(0, 0.31, 0, 0.95, 0.06, 0.3, C);
  b.block(-0.9, 0, 0.5, 1.3, 0.07, 1.1, { ...T, tx: 0.6, tz: 0.6 });
}

// ------------------------------------------------------------------ by the road
// arms: which way each board points, as [x, z] of any length.
export function signpost(b, k, arms) {
  b.block(0, -0.5, 0, 0.17, 3.2 + 0.2 * hash(k, 1, 1613), 0.17, {
    ...W,
    roll: 0.06 * (hash(k, 2, 1613) - 0.5),
  });
  arms.forEach(([x, z], i) => {
    const l = Math.hypot(x, z) || 1,
      q = put(b, 0, 2.4 - 0.27 * i, 0, Math.atan2(-z / l, x / l)),
      t = 0.05 * (hash(k, 10 + i, 1613) - 0.5);
    q.block(0.52, 0, 0, 0.95, 0.2, 0.05, { ...w, roll: t, seed: 0.72 + 0.04 * i });
    q.hex(
      [
        [0.98, -0.03, -0.025],
        [1.22, 0.09, -0.025],
        [1.22, 0.09, 0.025],
        [0.98, -0.03, 0.025],
        [0.98, 0.23, -0.025],
        [1.22, 0.11, -0.025],
        [1.22, 0.11, 0.025],
        [0.98, 0.23, 0.025],
      ],
      { ...w, seed: 0.72 + 0.04 * i },
    );
    for (let j = 0; j < 4; j++)
      q.block(0.25 + j * 0.17, 0.06, -0.03, 0.09, 0.08 * (0.6 + hash(k + i, j, 1614)), 0.01, C); // letters, once
  });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + k;
    b.block(Math.cos(a) * 0.32, -0.1, Math.sin(a) * 0.32, 0.3, 0.28, 0.24, {
      ...s,
      yaw: -a,
      tx: 0.7,
      tz: 0.7,
    });
  }
}

// ------------------------------------------------------------------ in the woods
// Where charcoal is made: a stack of wood under earth, burning for days without a flame, one that has been opened, the round hut of whoever
// has to stay awake beside it, a trestle for sawing, and a corner of wood cut for rods.
export function burner(b, { g, k = 0 }) {
  const h = q => hash(k, q, 1615),
    e = h(1) < 0.5 ? -1 : 1,
    Q = (x, z, yaw = 0) => put(b, x, g(x, z), z, yaw),
    X = 4.6 * e,
    Z = -4.4;
  // the hut: poles leaned together and turf laid over them
  const hut = Q(0, 0.4);
  dome(hut, u => [1.95 * (1 - u * 0.93), 2.75 * u], 5, 11, { ...E, seed: undefined });
  stop(hut, 1.35, 1.6);
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3;
    stick(
      hut,
      [Math.cos(a) * 1.9, 0.05, Math.sin(a) * 1.9],
      [Math.cos(a) * -0.18, 3.1, Math.sin(a) * -0.18],
      0.045,
    );
  }
  hut.block(0, 0, -1.72, 0.85, 1.35, 0.5, C);
  for (const x of [-0.5, 0.5]) stick(hut, [x, 0, -2.05], [x * 0.75, 1.55, -1.45], 0.05);
  hut.block(0.22, 0.05, -2.0, 0.5, 1.3, 0.04, { ...rag(14), pitch: 0.28 });
  // the stack that burns, and where the smoke comes out of it
  const c = Q(X, Z);
  dome(c, u => [2.25 * Math.cos(u * 1.35), 1.95 * Math.sin(u * 1.45)], 5, 13, E);
  stop(c, 1.75, 1.5);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7;
    c.block(Math.cos(a) * 2.2, 0.05, Math.sin(a) * 2.2, 0.22, 0.16, 0.2, {
      ...(i % 3 ? C : { mat: GLOW, ...no }),
      yaw: -a,
    });
  }
  c.block(0, 1.86, 0, 0.5, 0.1, 0.5, C);
  stick(c, [2.7, 0, 0.6], [1.35, 2.2, 0.3], 0.05);
  stick(c, [2.6, 0, 1.05], [1.25, 2.2, 0.75], 0.05);
  for (let i = 1; i < 6; i++)
    stick(
      c,
      [2.7 - i * 0.225, i * 0.36, 0.6 - i * 0.05],
      [2.6 - i * 0.225, i * 0.36, 1.05 - i * 0.05],
      0.025,
    );
  // the one before it, opened and raked out
  const d = Q(-X * 0.95, Z - 1.3);
  for (let i = 0; i < 4; i++) d.block(0, -0.05, 0, 2.7, 0.07 + i * 0.008, 2.5, { ...C, yaw: i * 0.39 }); // a round black floor
  dome(d, u => [1.15 * (1 - u * 0.75), 0.55 * u], 2, 9, C);
  for (let i = 0; i < 12; i++)
    d.block((h(20 + i) - 0.5) * 3.2, 0.02, (h(40 + i) - 0.5) * 3, 0.12, 0.09, 0.28, { ...C, yaw: i * 1.3 });
  stick(d, [1.5, 0.02, -1.6], [0.5, 0.75, 0.1], 0.02);
  d.block(1.55, 0, -1.68, 0.5, 0.1, 0.06, { ...w, yaw: 0.5 });
  for (const [x, z, y] of [
    [2.1, 0.4, 0],
    [2.0, 0.95, 0],
    [2.06, 0.7, 0.4],
  ])
    sack(put(d, x, y, z, x * 9), 15);
  // cordwood waiting its turn, and the trestle where long trunks are sawn, one above and one below
  stacked(Q(X * 0.2 - 2.9 * e, 4.6, 0.25), 3.4, 1.25);
  stacked(Q(X * 0.2 + 1.1 * e, 5.1, -0.1), 2.6, 0.95);
  const t = Q(X * 1.25, 2.9, 0.35 * e);
  for (const x of [-1.5, 1.5]) {
    for (const z of [-0.75, 0.75]) stick(t, [x, -0.1, z], [x, 1.95, z * 0.45], 0.075);
    t.block(x, 1.72, 0, 0.14, 0.14, 1.3, W);
  }
  stick(t, [-2.7, 2.06, 0.06], [2.5, 2.04, -0.05], 0.24, { ...W, thin: 0.9 });
  t.block(0.5, 0.95, 0, 0.03, 2.3, 0.16, I);
  for (const y of [0.9, 3.2]) t.block(0.5, y, 0, 0.5, 0.06, 0.06, w);
  chips(put(t, 0.4, 0, 0), 22, 1.3, k);
  t.block(0.5, -0.02, 0, 1.5, 0.12, 0.8, { ...T, tx: 0.4, tz: 0.4 });
  for (let i = 0; i < 4; i++)
    t.block(0, 0.03 + i * 0.09, 1.9, 3.4, 0.05, 0.3, { ...w, yaw: 0.05 * (h(60 + i) - 0.5) });
  coppice(Q(-X * 1.35, 3.6), k);
  const f = Q(-1.2 * e, -4.7);
  round(f, 0.5, -0.08, 0.24, 0.24, 8, { ...s, tx: 0.8 });
  for (let i = 0; i < 4; i++)
    f.block(0, 0.03 + i * 0.05, 0, 0.62, 0.09, 0.1, { ...(i % 2 ? { mat: GLOW, ...no } : C), yaw: i * 0.8 });
  for (const x of [-0.6, 0.6]) stick(f, [x, 0, 0], [x, 0.95, 0], 0.025);
  stick(f, [-0.68, 0.92, 0], [0.68, 0.95, 0], 0.02);
  f.block(0, 0.42, 0, 0.3, 0.26, 0.3, { ...I, tx: 1.1, tz: 1.1 });
  stool(Q(-2.3 * e, -4.4));
  // a stool with one leg: whoever nods off on it falls down
  Q(X - 2.75 * e, Z + 1.7)
    .block(0, 0.4, 0, 0.36, 0.06, 0.3, w)
    .block(0, 0, 0, 0.06, 0.42, 0.06, w);
  bucket(Q(X - 2.4 * e, Z - 1.6));
  billets(Q(1.4, -3.2), 6, 0.9, k);
  axe(Q(-X * 0.35, 4.0), 0, 0, 0);
  return {
    half: 1.9,
    deep: 1.9,
    door: [0, -2.4],
    seat: [-2.3 * e, -4.4],
    fireAt: [-1.2 * e, -4.7],
    stackAt: [X, Z],
    stack: [X - 2.5 * e, Z + 1.3],
    round: [0, 1, 2, 3].map(i => [X + 3 * Math.cos(i * 1.57 + 0.8), Z + 3 * Math.sin(i * 1.57 + 0.8)]),
    rakeAt: [-X * 0.95, Z - 1.3],
    rake: [-X * 0.95 + 1.5 * e, Z + 1],
    sawAt: [X * 1.25, 2.9],
    saw: [X * 1.25 - 1.2 * e, 4.4],
    pipe: [X, 2.0, Z],
  };
}
// Trees cut to the ground over and over: low stools with rods as straight as anybody could wish, and some tied up to be taken away.
export function coppice(b, k = 0) {
  for (let i = 0; i < 4; i++) {
    const h = q => hash(k * 5 + i, q, 1616),
      q = put(b, (i % 2) * 1.9 - 0.9 + 0.5 * h(1), 0, Math.floor(i / 2) * 1.9 - 0.8 + 0.5 * h(2), h(3) * 6);
    q.block(0, -0.2, 0, 0.75, 0.42, 0.65, { ...w, tx: 0.8, tz: 0.8 });
    const tall = h(4) < 0.45 ? 0.25 : 2.6; // cut this winter, or a few winters ago
    for (let j = 0; j < 9; j++) {
      const a = j * 0.7 + i;
      stick(
        q,
        [Math.cos(a) * 0.24, 0.15, Math.sin(a) * 0.22],
        [Math.cos(a) * 0.5, tall * (0.8 + 0.35 * h(10 + j)), Math.sin(a) * 0.45],
        0.02,
      );
    }
  }
  for (let j = 0; j < 12; j++) {
    const a = j * 2.4,
      r = 0.05 * Math.sqrt(j);
    stick(
      b,
      [-1.2 + Math.cos(a) * r, 0.17 + Math.sin(a) * r, -2.1],
      [1.3 + Math.cos(a) * r, 0.17 + Math.sin(a) * r, -2.3],
      0.02,
    );
  }
}

// ------------------------------------------------------------------ in a city street
// What hangs over a door so that whoever can't read knows what is made there. It sticks out towards -z, from height y.
const PICTURES = {
  boot: b => b.block(0, 0, 0.06, 0.07, 0.42, 0.17, E).block(0, 0, -0.1, 0.07, 0.13, 0.42, E),
  loaf: b => b.block(0, 0.05, 0, 0.1, 0.24, 0.5, { ...T, tz: 0.6 }),
  fish: b =>
    b
      .block(0, 0.08, 0.03, 0.06, 0.22, 0.46, { ...B, tz: 0.7 })
      .block(0, 0.06, -0.29, 0.05, 0.26, 0.12, { ...B, tz: 0.5 }),
  key: b =>
    b
      .block(0, 0.14, -0.08, 0.06, 0.06, 0.42, I)
      .block(0, 0.06, 0.2, 0.06, 0.22, 0.2, I)
      .block(0, 0.03, -0.24, 0.06, 0.13, 0.06, I),
  jug: b =>
    b
      .block(0, 0, 0, 0.24, 0.32, 0.24, { ...E, tx: 0.7, tz: 0.7 })
      .block(0, 0.32, 0, 0.17, 0.1, 0.17, { ...E, tx: 1.2, tz: 1.2 }),
  shears: b => {
    for (const e of [-1, 1]) stick(b, [0, 0, e * 0.12], [0, 0.45, -e * 0.09], 0.025, I);
    b.block(0, 0.4, 0, 0.05, 0.08, 0.26, I);
  },
  candles: b => {
    b.block(0, 0.42, 0, 0.04, 0.04, 0.46, w);
    for (let i = 0; i < 4; i++) b.block(0, 0.1, -0.17 + i * 0.115, 0.045, 0.32, 0.045, B);
  },
  hammer: b => {
    stick(b, [0, 0, 0.1], [0, 0.42, -0.02], 0.025);
    b.block(0, 0.36, -0.03, 0.12, 0.14, 0.34, I);
  },
  ale: b => {
    for (let i = 0; i < 9; i++)
      stick(
        b,
        [0, 0.2, 0],
        [0.16 * Math.cos(i * 2.4), 0.2 + 0.24 * Math.sin(i * 1.7), 0.24 * Math.sin(i * 2.4)],
        0.03,
        rag(2),
      );
  }, // a bush on a pole: there is fresh ale
};
export const TRADES = Object.keys(PICTURES).filter(k => k !== 'ale' && k !== 'hammer'); // taverns and smithies hang out their own
export function sign(b, what, y = 2.75, k = 0) {
  const t = 0.05 * (hash(k, 1, 1617) - 0.5),
    z = -0.95;
  stick(b, [0, y + 0.62, 0.15], [t, y + 0.64, -1.35], 0.03, hash(k, 2, 1617) < 0.5 ? I : w);
  stick(b, [0, y + 0.1, 0.05], [0, y + 0.62, -0.6], 0.02, I);
  if (what !== 'ale') {
    for (const e of [-0.25, 0.25]) stick(b, [0, y + 0.62, z + e], [0, y + 0.5, z + e], 0.01, I);
    if (hash(k, 3, 1617) < 0.45)
      b.block(0, y - 0.08, z, 0.035, 0.6, 0.66, { ...rag([4, 3, 5, 13, 7][k % 5]), seed: 0.3 });
  }
  PICTURES[what](put(b, 0, y, z));
}
// A basin of stone with water in it, and a pillar with spouts on four sides.
export function fountain(b, k = 0) {
  round(b, 2.15, -0.5, 0.75, 0.7, 8, { mat: OLD, ...no });
  round(b, 1.75, 0, 0.92, 0.32, 8, { mat: OLD, ...no });
  stop(b, 1.8, 0.92);
  round(b, 0.8, 0.0, 0.76, 1.5, 8, { ...rag(7), glyph: 0, seed: 0.5 });
  b.block(0, 0, 0, 0.75, 2.5, 0.75, { mat: OLD, tx: 0.8, tz: 0.8 });
  b.block(0, 2.45, 0, 0.95, 0.2, 0.95, { mat: OLD, ...no }).block(0, 2.65, 0, 0.7, 0.8, 0.7, {
    mat: OLD,
    ...no,
    tx: 0.1,
    tz: 0.1,
  });
  for (let i = 0; i < 4; i++) {
    const q = put(b, 0, 0, 0, i * 1.5708);
    q.block(0, 1.65, -0.46, 0.1, 0.1, 0.34, I);
    for (let j = 0; j < 4; j++)
      stick(
        q,
        [0, 1.68 - 0.06 * j * j, -0.62 - j * 0.11],
        [0, 1.68 - 0.06 * (j + 1) ** 2, -0.62 - (j + 1) * 0.11],
        0.022,
        { ...rag(12), thin: 1 },
      );
  }
  bucket(put(b, 2.3, 0.25, 0.7));
  bucket(put(b, -1.5, 0.92, -0.95 + 0.2 * hash(k, 1, 1618)));
  for (let i = 0; i < 2; i++)
    b.block(1.1 + i * 0.5, 0.25, -2.2 + i * 0.4, 0.28, 0.42, 0.28, { ...E, tx: 0.7, tz: 0.7 });
}
// A row of seats behind a board wall, over a pit. The smell is left out.
export function latrine(b, k = 0, n = 4) {
  const L = n * 0.95 + 0.3;
  b.block(0, -0.5, 1.0, L, 2.6, 0.12, W);
  for (const x of [-L / 2, L / 2]) b.block(x, -0.5, 0, 0.12, 2.5, 2.1, W);
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + 0.15 + (i + 0.5) * 0.95,
      ajar = hash(k, i, 1619) < 0.4;
    b.block(x - 0.47, -0.3, -0.98, 0.1, 2.35, 0.1, w);
    b.block(x + (ajar ? -0.4 : 0), 0.18, ajar ? -1.3 : -1.0, ajar ? 0.06 : 0.8, 1.5, ajar ? 0.75 : 0.06, {
      ...w,
      seed: hash(k, i, 1620),
    });
    b.block(x, 0, 0.6, 0.93, 0.5, 0.7, w).block(x, 0.5, 0.55, 0.32, 0.015, 0.34, C);
  }
  const R = [
    [-L / 2 - 0.3, 1.95, -1.5],
    [L / 2 + 0.3, 1.98, -1.5],
    [L / 2 + 0.3, 2.3, 1.35],
    [-L / 2 - 0.3, 2.26, 1.35],
  ];
  b.hex([...R, ...R.map(p => [p[0], p[1] + 0.09, p[2]])], w);
  bucket(put(b, L / 2 + 0.5, 0, -0.6));
  b.block(L / 2 + 0.9, 0, 0.5, 1.1, 0.3, 0.9, { ...E, tx: 0.4, tz: 0.4 });
  stick(b, [L / 2 + 0.6, 0, 0.1], [L / 2 + 0.18, 1.5, 0.3], 0.018);
}
// Long cloths hooked on frames to dry straight, and the vats they came out of. dyes: which colours.
export function dyers(b, k = 0, dyes = [4, 3, 0, 7]) {
  for (let i = 0; i < 2; i++) {
    const z = i * 1.5,
      n = 2;
    for (let j = 0; j <= n; j++)
      b.block(-2.6 + j * 2.6, -0.4, z, 0.1, 2.5, 0.1, { ...W, roll: 0.05 * (hash(k + i, j, 1621) - 0.5) });
    for (const y of [0.45, 1.95]) stick(b, [-2.7, y, z], [2.7, y + 0.04, z], 0.03, { ...w, thin: 1 });
    for (let j = 0; j < n; j++) {
      const full = hash(k + i, j + 5, 1621);
      if (full < 0.12) continue;
      b.block(-1.3 + j * 2.6, 0.5, z, 2.35 * (full < 0.5 ? 0.7 : 1), 1.43, 0.02, {
        ...rag(dyes[(i * 2 + j + k) % dyes.length]),
        pitch: 0.03,
      });
    }
  }
  for (let i = 0; i < 3; i++) {
    const q = put(b, -3.7 - 0.25 * (i % 2), 0, -0.6 + i * 1.25);
    round(q, 0.42, 0, 0.72, 0.1, 9, { ...w });
    stop(q, 0.42, 0.7);
    round(q, 0.2, 0, 0.6, 0.4, 7, { ...rag(dyes[(i + k) % dyes.length]), seed: 0.4 });
    if (i === 1) stick(q, [-0.3, 0.4, 0], [0.35, 1.5, 0.1], 0.02);
  }
}
export function board(b, k = 0) {
  for (const x of [-0.75, 0.75]) b.block(x, -0.4, 0, 0.12, 2.5, 0.12, W);
  b.block(0, 0.85, 0, 1.6, 0.95, 0.07, W).block(0, 2.0, -0.08, 1.9, 0.07, 0.45, { ...w, pitch: -0.25 });
  for (let i = 0; i < 6; i++) {
    const h = q => hash(k * 9 + i, q, 1622);
    b.block(
      -0.55 + (i % 3) * 0.52 + 0.08 * h(1),
      0.92 + Math.floor(i / 3) * 0.42,
      -0.05,
      0.24 + 0.1 * h(2),
      0.3 + 0.08 * h(3),
      0.012,
      { ...rag(5), roll: 0.16 * (h(4) - 0.5) },
    );
  }
}
// Two wheels and two shafts, let down on its nose.
export function handcart(b, k = 0) {
  const t = 0.16;
  b.block(0, 0.55, 0, 0.95, 0.08, 1.6, { ...W, pitch: t });
  for (const e of [-1, 1]) {
    b.block(e * 0.48, 0.6, 0, 0.05, 0.32, 1.6, { ...w, pitch: t });
    stick(b, [e * 0.42, 0.5, -0.7], [e * 0.34, 0.08, -2.1], 0.03);
    for (let i = 0; i < 9; i++) {
      const a = (i * TAU) / 9,
        c = (r, a) => [e * 0.6, 0.45 + Math.sin(a) * r, 0.2 + Math.cos(a) * r];
      stick(b, c(0.43, a), c(0.43, a + TAU / 9), 0.035, { ...w, thin: 1 });
      if (i % 2) stick(b, c(0, a), c(0.43, a), 0.02);
    }
  }
  if (hash(k, 1, 1623) < 0.5)
    for (let i = 0; i < 3; i++) sack(put(b, 0.2 * (i - 1), 0.68, -0.3 + i * 0.35, i), 14);
  else {
    barrel(put(b, 0, 0.66, 0.2), false);
    basket(put(b, 0.05, 0.6, -0.5));
  }
}
