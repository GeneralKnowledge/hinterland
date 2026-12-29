// What stands round a house, drawn with a Mason: the things of base/tenure.js, each where its job is done, the wood pile, the washing of as many as live
// there, and what lies about where somebody works at a trade. settle() finds the places, set() draws them. The frame is the house's own: front to -z.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, BURNT, STRAW, IRON, EARTH } from './stuff.js';
import { put, stick, rag, wheel, bucket, sack, stool, stacked, chopping, horse, hide, billets, spade, chips, KINDS } from './goods.js'; // prettier-ignore
import { ODD, plate } from './patches.js';
import { WORN, tufts } from './leftovers.js';
import { cask, woven } from './stores.js';

const { cos, sin, hypot, min, max, floor, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  E = { mat: EARTH, ...no },
  S = { mat: STONE },
  luck = k => q => hash(k, q, 2091),
  box = (b, W, H, D, y = 0) =>
    b.solidOnly([y, y + H].flatMap(v => [[-W / 2, v, -D / 2], [W / 2, v, -D / 2], [W / 2, v, D / 2], [-W / 2, v, D / 2]])); // prettier-ignore

// ------------------------------------------------------------------ the things themselves
// Flat ones, W by H: p says how far they are tipped over, 0 upright with the face to -z, PI / 2 on the ground with the face up.
function flat(b, what, W, H, y, tip, k) {
  const h = luck(k),
    c = cos(tip),
    n = sin(tip),
    lay = ([x, v, z]) => [x, y + v * c - z * n, v * n + z * c];
  b.bend(lay, o => {
    if (ODD[what]) return ODD[what](o, W, H, q => h(q + 20));
    // planks: as many as it takes, of whatever width the tree was
    for (let v = 0, i = 0; v < H - 0.06; i++) {
      const d = min(H - v, 0.17 + 0.09 * h(i + 1));
      o.block(0.1 * (h(i + 5) - 0.5), v, 0, W * (0.86 + 0.18 * h(i + 9)), d - 0.012, 0.045, { ...w, seed: h(i + 13), course: h(0) < 0.2 ? 0.5 : 0 }); // prettier-ignore
      v += d;
    }
  });
}
const FLAT = new Set(['plank', 'cartside', 'door', 'table', 'rack']);
const HOLDS = {
  // a tub for something: how high its rim is, how far across the inside
  crate: b => {
    for (let i = 0; i < 3; i++)
      for (const [x, z, a] of [[0, -0.27, 0], [0, 0.27, 0], [-0.33, 0, 1.5708], [0.33, 0, 1.5708]]) b.block(x, 0.01 + i * 0.125, z, a ? 0.54 : 0.68, 0.11, 0.025, { ...w, yaw: a, seed: 0.2 * i + 0.1 }); // prettier-ignore
    for (const x of [-1, 1]) for (const z of [-1, 1]) b.block(x * 0.31, 0, z * 0.25, 0.06, 0.4, 0.06, w);
    box(b, 0.7, 0.36, 0.56);
    return [0.31, 0.58, 0.46];
  },
  barrel: b => {
    b.round([0, 0, 0], [0, 0.4, 0], 0.255, 0.3, { ...w, seed: 0.35, caps: 0 }).round([0, 0.15, 0], [0, 0.2, 0], 0.282, 0.287, { ...I, caps: 0 }); // prettier-ignore
    box(b, 0.52, 0.4, 0.52);
    return [0.34, 0.42, 0.42];
  },
  cauldron: b => {
    b.round([0, 0, 0], [0, 0.2, 0], 0.13, 0.29, { ...I, seed: 0.8 }).round([0, 0.2, 0], [0, 0.44, 0], 0.29, 0.25, { ...I, seed: 0.8, caps: 0 }).round([0, 0.42, 0], [0, 0.47, 0], 0.27, 0.27, { ...I, seed: 0.8, caps: 0 }); // prettier-ignore
    box(b, 0.5, 0.42, 0.5);
    return [0.37, 0.36, 0.36];
  },
  trough: (b, k) => {
    const o = { ...S, ...no, course: -1, seed: hash(k, 1, 2092) };
    b.block(0, -0.12, 0, 1.15, 0.26, 0.56, { ...S, course: -1, roll: 0.03 });
    for (const z of [-0.23, 0.23]) b.block(0, 0.1, z, 1.15, 0.28, 0.11, { ...o, roll: 0.03 });
    for (const x of [-0.52, 0.52]) b.block(x, 0.1, 0, 0.11, 0.27, 0.5, o);
    return [0.27, 0.94, 0.36];
  },
  boat: b => {
    // the front half of one, sawn off where it had gone soft
    for (const e of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const y = i * 0.15, out = 0.2 + 0.09 * i; // prettier-ignore
        b.hex([[-0.75, y, e * out], [0.15, y, e * out], [0.15, y, e * (out + 0.03)], [-0.75, y, e * (out + 0.03)], [-0.75, y + 0.16, e * (out + 0.08)], [0.15, y + 0.16, e * (out + 0.08)], [0.15, y + 0.16, e * (out + 0.11)], [-0.75, y + 0.16, e * (out + 0.11)]], w); // prettier-ignore
        b.hex([[0.15, y, e * out], [0.95 + 0.06 * i, y, 0.01 * e], [0.95 + 0.06 * i, y, 0.04 * e], [0.15, y, e * (out + 0.03)], [0.15, y + 0.16, e * (out + 0.08)], [1 + 0.06 * i, y + 0.16, 0.01 * e], [1 + 0.06 * i, y + 0.16, 0.04 * e], [0.15, y + 0.16, e * (out + 0.11)]], w); // prettier-ignore
      }
    b.block(-0.74, 0, 0, 0.05, 0.45, 0.62, w);
    b.block(0, -0.03, 0, 1.4, 0.06, 0.4, w);
    box(b, 1.6, 0.42, 0.6);
    return [0.3, 1.1, 0.42];
  },
};
HOLDS.stump = HOLDS.crate;
const stump = (b, k, r = 0.27, H = 0.44) => {
  const h = luck(k);
  b.round([0, -0.15, 0], [0.03 * (h(1) - 0.5), H, 0], r * 1.12, r, { ...w, seed: h(2), caps: 2 });
  box(b, r * 1.8, H, r * 1.8);
};
const stone = (b, k, W = 0.8, H = 0.3, D = 0.42) =>
  b.block(0, -0.12, 0, W, H + 0.12, D, { ...S, course: -1, roll: 0.04 * (hash(k, 1, 2093) - 0.5), pitch: 0.04 * (hash(k, 2, 2093) - 0.5), tx: 0.97, tz: 0.96, seed: hash(k, 3, 2093) }); // prettier-ignore
const mill = (b, y = 0, tip = 0) => {
  const c = cos(tip) * 0.13, n = sin(tip) * 0.13; // prettier-ignore
  b.round([0, y - c, n], [0, y + c, -n], 0.55, 0.55, { ...S, ...no, course: -1, caps: 2 }, 12);
  b.round([0, y + c, -n], [0, y + c * 1.06, -n * 1.06], 0.09, 0.09, { mat: BURNT, ...no, caps: 2 }, 6);
};
// Something to set a board on, of what people had.
const under = (b, x, k, y) => {
  const q = put(b, x, 0, 0, hash(k, 1, 2094) * 6),
    u = hash(k, 2, 2094);
  if (u < 0.4) q.block(0, -0.12, 0, 0.3, y + 0.12, 0.3, { ...S, ...no, course: -1, tx: 0.85, tz: 0.85 });
  else if (u < 0.75) q.round([0, -0.1, 0], [0, y, 0], 0.17, 0.15, { ...w, caps: 0 });
  else for (const e of [-1, 1]) stick(put(b, x, 0, 0), [0, -0.1, e * 0.2], [0, y, e * 0.1], 0.035, w);
};
const GREENS = [2, 2, 3, 14];
export function plants(b, k, W, D, y) {
  const h = luck(k),
    n = 5 + floor(5 * h(1)),
    sort = floor(h(2) * 3);
  b.block(0, y - 0.05, 0, W, 0.05, D, E);
  for (let i = 0; i < n; i++) {
    const x = (h(10 + i) - 0.5) * W * 0.9,
      z = (h(20 + i) - 0.5) * D * 0.8,
      up = (sort ? 0.16 : 0.32) * (0.6 + 0.8 * h(30 + i));
    for (let j = 0; j < 3; j++) stick(b, [x, y - 0.02, z], [x + 0.09 * cos(i + j * 2.1), y + up, z + 0.09 * sin(i + j * 2.1)], 0.012, rag(GREENS[(i + j) % 4], { thin: 0.5, course: 3 })); // prettier-ignore
    if (sort === 2 && i % 2) b.block(x, y + up * 0.9, z, 0.07, 0.05, 0.07, rag([6, 5, 11][k % 3]));
    if (sort === 1) b.block(x, y, z, 0.17, 0.12, 0.17, rag(2, { yaw: i, tx: 1.2, tz: 1.2, course: 3 }));
  }
}
const vines = (b, k, W, H, z = -0.05) => {
  const h = luck(k);
  for (let i = 0; i < 6; i++) {
    let p = [(h(i) - 0.5) * W * 0.5, -0.05, z];
    for (let j = 1; j < 5; j++) {
      const q = [p[0] + 0.17 * (h(10 * i + j) - 0.5) * W, (j / 4.4) * H * (0.7 + 0.35 * h(i + 60)), z - 0.03];
      stick(b, p, q, 0.009, rag(2, { thin: 0.8, course: 3 }));
      for (const e of [-1, 1]) b.block(q[0] + e * 0.06, q[1] - 0.05, q[2] - 0.02, 0.1, 0.09, 0.015, rag(GREENS[(i + j) % 2], { yaw: e * 0.5 + i, roll: 0.7, course: 3 })); // prettier-ignore
      p = q;
    }
  }
};

// ------------------------------------------------------------------ at work
// What it takes of the ground: [along the wall, away from it].
const SIZE = { chop: [1.5, 1.5], seat: [1.5, 0.5], step: [0.8, 0.5], bridge: [0.8, 1.9], rain: [0.6, 0.6], cover: [2.2, 0.8], herbs: [1.1, 0.6], climb: [1.1, 0.6], shelter: [1.5, 1], water: [1.3, 0.8], line: [3.6, 0.6], table: [1.4, 0.9], board: [1, 0.2], prop: [0.5, 1.2] }; // prettier-ignore
const AT = {
  // b stands before a wall that is behind it, towards +z, `back` metres off
  chop(b, t, k) {
    if (t.what !== 'stump') return chopping(b);
    stump(b, k, 0.24 + 0.08 * hash(k, 4, 2095), 0.38 + 0.2 * hash(k, 5, 2095));
    chips(b, 12, 0.9, k % 50);
    billets(b, 2 + floor(5 * hash(k, 6, 2095)), 0.9, k % 40);
  },
  seat(b, t, k) {
    if (t.what === 'plank') {
      for (const e of [-1, 1]) under(b, e * (0.42 + 0.12 * hash(k, e + 2, 2096)), k + e, 0.38);
      flat(b, 'plank', 1.35 + 0.3 * hash(k, 4, 2096), 0.3, 0.42, PI / 2 + 0.03, k);
      return box(put(b, 0, 0, 0.16), 1.3, 0.42, 0.3);
    }
    if (t.what === 'stump') return stump(b, k);
    if (t.what === 'millstone') {
      for (const e of [-1, 1]) under(b, e * 0.24, k + e, 0.26);
      mill(b, 0.38);
      return box(b, 0.8, 0.5, 0.8);
    }
    if (t.what === 'block') return stone(b, k, 0.85, 0.42, 0.42);
    if (t.what === 'crate' || t.what === 'barrel') {
      // upside down, with a sack on it for whoever is no longer young
      const [H, R] = t.what === 'crate' ? [0.4, 0.62] : [0.46, 0.46];
      if (H < 0.45) b.block(0, 0, 0, R, H, 0.5, { mat: WOOD, true: true });
      else b.round([0, 0, 0], [0, H, 0], 0.3, 0.25, { ...w, caps: 2 }).round([0, 0.22, 0], [0, 0.27, 0], 0.285, 0.28, { ...I, caps: 0 }); // prettier-ignore
      return b.block(0.02, H, 0, R * 0.8, 0.03, 0.36, { ...T, course: 0.5, yaw: 0.2 });
    }
    // a boat's thwart, a trough upside down: whatever it is, a board goes over it
    (HOLDS[t.what] ?? stone)(b, k);
    flat(b, 'plank', 1.1, 0.3, 0.47, PI / 2, k);
  },
  step(b, t, k) {
    if (t.what === 'millstone') return (mill(b, 0.03), b.solidOnly([-0.1, 0.16].flatMap(y => [[-0.5, y, -0.4], [0.5, y, -0.4], [0.5, y, 0.4], [-0.5, y, 0.4]]))); // prettier-ignore
    stone(b, k, 0.95, 0.15, 0.5);
  },
  bridge(b, t, k) {
    const o = put(b, 0, 0, 0.85, PI / 2 + 0.12 * (hash(k, 1, 2097) - 0.5));
    if (t.what === 'plank')
      for (const e of [-1, 1]) flat(put(o, 0.1 * e, 0, 0.17 * e + 0.12, 0.06 * (hash(k, e + 3, 2097) - 0.5)), 'plank', 1.7, 0.24, 0.05, PI / 2, k + e); // prettier-ignore
    else flat(put(o, 0, 0, -0.35), t.what, 1.65, 0.72, 0.06, PI / 2, k);
  },
  rain(b, t, k) {
    if (t.what === 'barrel') {
      cask(b, hash(k, 2, 2098), { holds: 'water', full: hash(k, 3, 2098) });
      if (hash(k, 1, 2098) < 0.5) stick(b, [-0.1, 0.85, 0.25], [0.14, 2, 0.1], 0.03, { ...w, thin: 1 }); // a split pole that leads the rain in
      return;
    }
    const [y, W, D] = HOLDS[t.what](b, k);
    b.block(0, y - 0.04, 0, W, 0.05, D, { mat: BURNT, ...no });
  },
  cover(b, t, k) {
    const L = 1.5 + 0.5 * hash(k, 1, 2099),
      H = 0.75 + 0.4 * hash(k, 2, 2099);
    stacked(b, L, H);
    // tipped, so that it runs off, and with stones on it against the wind
    flat(put(b, 0, 0, 0.36), t.what, L + 0.25, 0.85, H + 0.33, -PI / 2 - 0.24, k);
    for (let i = 0; i < 2; i++) b.block((hash(k, 3 + i, 2099) - 0.5) * L * 0.8, H + 0.2, 0.1 * i - 0.05, 0.24, 0.14, 0.2, { ...S, ...no, course: -1, yaw: i + k, tx: 0.75, tz: 0.75 }); // prettier-ignore
  },
  herbs(b, t, k) {
    const [y, W, D] = (HOLDS[t.what] ?? HOLDS.crate)(b, k);
    plants(b, k, W, D, y);
  },
  climb(b, t, k) {
    const H = 1.3 + 0.4 * hash(k, 1, 2100);
    if (t.what === 'wheel') {
      wheel(put(b, 0, 0.05, 0.08, 1.5708), 0.55, 0.14);
      return vines(b, k, 1, 1.15);
    }
    if (t.what === 'rack') flat(put(b, 0, 0, -0.1), 'rack', 1, H, 0, 0.13, k);
    else if (t.what === 'net') {
      for (const x of [-0.5, 0.5]) stick(b, [x, -0.2, 0], [x, H, 0.1], 0.025);
      for (let i = 0; i < 6; i++) {
        const y = 0.15 + ((H - 0.25) * i) / 5;
        stick(b, [-0.5, y, 0.02], [0.5, y - 0.06 * (hash(k, i, 2101) - 0.3), 0.03], 0.006, T);
        stick(b, [-0.5 + 0.2 * i, 0.12, 0.02], [-0.5 + 0.2 * i, H - 0.1, 0.05], 0.006, T);
      }
    } else for (let i = 0; i < 4; i++) stick(b, [-0.45 + 0.3 * i, -0.2, -0.12], [-0.12 + 0.1 * i, H, 0.18], 0.018, { ...w, thin: 0.8 }); // prettier-ignore
    vines(b, k, 1, H * 0.9);
  },
  shelter(b, t, k) {
    b.block(0, -0.04, 0.05, 1.1, 0.09, 0.7, { ...T, tx: 0.75, tz: 0.7 });
    if (t.what === 'boat') {
      // keel up on two stones
      for (const e of [-1, 1]) b.block(0.55 * e, -0.1, -0.2, 0.3, 0.35, 0.3, { ...S, ...no, course: -1, tx: 0.8, tz: 0.8 }); // prettier-ignore
      return put(b, 0, 0.72, 0).bend(([x, y, z]) => [x, -y, z * 1.15], HOLDS.boat);
    }
    if (t.what === 'barrel') {
      for (const e of [-1, 1]) b.block(0.25 * e, -0.05, -0.28, 0.12, 0.15, 0.2, { ...S, ...no }); // against rolling
      b.round([-0.42, 0.3, 0], [0, 0.31, 0], 0.255, 0.305, { ...w, caps: 1 }).round([0, 0.31, 0], [0.42, 0.3, 0], 0.305, 0.255, { ...w, caps: 0 }); // prettier-ignore
      b.block(0.36, 0.05, 0, 0.12, 0.12, 0.4, T);
      return box(b, 0.8, 0.58, 0.52);
    }
    if (t.what === 'crate' || t.what === 'stump') {
      const o = put(b, 0, 0, 0.1);
      o.block(0, 0.34, 0, 0.9, 0.04, 0.6, w).block(0, 0, 0.27, 0.8, 0.36, 0.03, w);
      for (const e of [-1, 1]) o.block(e * 0.38, 0, 0, 0.03, 0.36, 0.55, w);
      return box(o, 0.8, 0.36, 0.55);
    }
    flat(put(b, 0, 0, -0.45), t.what, 1.35, 1.15, 0.02, 0.86, k);
    b.solidOnly([[-0.65, 0, -0.42], [0.65, 0, -0.42], [0.65, 0, 0.3], [-0.65, 0, 0.3], [-0.65, 0.1, -0.4], [0.65, 0.1, -0.4], [0.65, 0.75, 0.3], [-0.65, 0.75, 0.3]]); // prettier-ignore
  },
  water(b, t, k) {
    const [y, W, D] = HOLDS[t.what](b, k);
    b.block(0, y - 0.05, 0, W, 0.05, D, { mat: BURNT, ...no });
  },
  // o.heads: whose washing it is, big and small
  line(b, t, k, o) {
    const h = luck(k),
      L = 1.55,
      A = [-L, 1.75 + 0.2 * h(1), 0],
      B = [L, 1.7 + 0.25 * h(2), 0],
      sag = 0.16;
    for (const p of [A, B]) stick(b, [p[0] + 0.1 * (h(3) - 0.5), -0.35, 0.05], [p[0], p[1] + 0.1, 0], 0.036, { ...w, thin: 0.8, seed: h(4) }); // prettier-ignore
    const mid = [0, (A[1] + B[1]) / 2 - sag, 0];
    stick(b, A, mid, 0.008, { ...T, thin: 1 });
    stick(b, mid, B, 0.008, { ...T, thin: 1 });
    const l = o.wash ?? 3;
    for (let i = 0, x = -L + 0.3; i < l && x < L - 0.3; i++) {
      const small = i < (o.kids ?? 0),
        W = (small ? 0.26 : 0.42) * (0.85 + 0.4 * h(10 + i)),
        H = (small ? 0.34 : 0.72) * (0.8 + 0.4 * h(20 + i)),
        y = mid[1] + sag * ((Math.abs(x) / L) * 0.95);
      b.block(x + W / 2, y - H, 0, W, H, 0.018, rag([0, 5, 12, 14, 3, 6, 9, 13][floor(h(30 + i) * 8)], { roll: 0.03 * (h(40 + i) - 0.5), tx: 1.06, dx: 0 })); // prettier-ignore
      x += W + 0.08 + 0.25 * h(50 + i);
    }
  },
  table(b, t, k) {
    if (t.what === 'millstone') {
      cask(b, hash(k, 4, 2098), { high: 0.84 });
      return mill(b, 0.98);
    }
    for (const e of [-1, 1]) {
      const q = put(b, e * 0.45, 0, 0, hash(k, e + 2, 2102) * 0.5);
      if (hash(k, 5 + e, 2102) < 0.4) cask(put(q, 0, -0.14, 0), hash(k, 7 + e, 2102), { solid: false, high: 0.86 });
      else for (const u of [-1, 1]) stick(q, [0, -0.1, u * 0.3], [0, 0.72, -u * 0.16], 0.035, w);
    }
    if (t.what === 'wheel') wheel(put(b, 0.5, 0.74, 0), 0.5, 1.5708);
    else flat(put(b, 0, 0, -0.36), t.what, 1.45, 0.72, 0.76, PI / 2, k);
    box(b, 1.4, 0.76, 0.6);
    if (hash(k, 9, 2102) < 0.6) KINDS.jug.make(put(b, 0.3, 0.77, 0.05, 1));
  },
  // nailed to the wall behind it, where there was a window or where the daub came down
  board(b, t, k, o) {
    const y = 0.75 + 0.2 * hash(k, 1, 2103);
    if (t.what !== 'plank')
      return plate(b, 0, y, o.back - 0.02, 0.85, 0.62, hash(k, 2, 2103), ODD[t.what] && t.what !== 'table' ? t.what : 'cartside'); // prettier-ignore
    b.block(0.03, y - 0.05, o.back - 0.02, 0.98, 0.72, 0.03, { mat: DAUB, ...no, course: 0.6, tx: 0.86 });
    flat(put(b, 0, 0, o.back - 0.06), 'plank', 0.9, 0.58, y, 0, k);
  },
  prop(b, t, k, o) {
    const x = 0.25 * (hash(k, 1, 2104) - 0.5);
    if (t.what === 'wheel') return wheel(put(b, 0, 0, 0.05, 1.5708), 0.52, 0.2);
    b.block(x, -0.12, -0.62, 0.34, 0.24, 0.24, { ...S, ...no, course: -1, tx: 0.8 });
    stick(b, [x, 0.02, -0.6], [x * 0.4, 1.72, o.back - 0.02], 0.062, { ...w, thin: 0.9 });
    b.block(x * 0.4, 1.55, o.back - 0.03, 0.5, 0.2, 0.05, w);
  },
};
// Lying there: leaning against the wall while it is fresh in mind, and sunk in where it has been forgotten.
function lies(b, t, k, sand) {
  const { what, idle } = t,
    h = luck(k),
    grown = sand ? 0 : min(1, idle / 7);
  if (!sand && idle > 9) {
    const old = { wheel: 'wheel old', plank: 'planks old', cartside: 'planks old', door: 'planks old', barrel: 'barrel old', plough: 'plough', millstone: 'millstone', cauldron: 'cauldron', trough: 'trough' }[what]; // prettier-ignore
    if (old) return WORN[old].make(b);
  }
  const lean = 0.2 + 0.12 * h(1);
  if (FLAT.has(what))
    flat(put(b, 0, 0, -0.12), what, what === 'plank' ? 0.45 : 1.05, what === 'plank' ? 1.7 : 1, 0, lean, k);
  else if (what === 'wheel') wheel(put(b, 0, 0, 0.02, 1.5708), 0.52, 0.22);
  else if (what === 'shaft')
    for (let i = 0; i < 2; i++) stick(b, [-0.2 + 0.3 * i, -0.02, -0.25], [0.1 + 0.2 * i, 2, 0.28], 0.032, { ...w, thin: 0.8 }); // prettier-ignore
  else if (what === 'net') {
    for (let i = 0; i < 6; i++) b.block(0.12 * cos(i * 1.3), 0.05 * i, 0.1 * sin(i * 1.7), 0.6 - 0.05 * i, 0.09, 0.45 - 0.04 * i, { ...T, course: 0.5, yaw: i, tx: 0.7, tz: 0.7 }); // prettier-ignore
    for (let i = 0; i < 5; i++)
      b.block(0.3 * cos(i * 2), 0.12 + 0.03 * i, 0.22 * sin(i * 2), 0.08, 0.05, 0.08, w);
  } else if (what === 'plough') WORN.plough.make(b);
  else if (what === 'millstone') mill(put(b, 0, 0.55, 0.05), 0, PI / 2 - 0.2);
  else if (what === 'block') {
    stone(b, k, 0.7, 0.35, 0.45);
    if (h(2) < 0.6) stone(put(b, 0.55, 0, -0.15, 0.7), k + 1, 0.5, 0.28, 0.36);
  } else if (what === 'boat') put(b, 0, 0.44, -0.1).bend(([x, y, z]) => [x, -y * 0.98, z], HOLDS.boat);
  else if (what === 'stump') stump(b, k);
  else if (what === 'barrel') h(3) < 0.5 ? cask(b, h(5), { holds: ['beer', 'meal', 'water'][floor(3 * h(6))], full: 0 }) : KINDS.staves.make(b); // prettier-ignore
  else (HOLDS[what] ?? stump)(b, k);
  if (grown) tufts(b, floor(4 + 9 * grown), 0.55, k % 90, 0.25 + 0.25 * grown);
}
const LIES = { boat: [1.7, 0.8], plough: [1.6, 0.9], net: [0.7, 0.6], shaft: [0.6, 0.6], plank: [0.6, 0.5], millstone: [1.1, 0.5] }; // prettier-ignore

// What lies about where somebody is at work, by trade: [along, away, draw]. Nobody works at a trade that needs none of it.
const WORK = {
  farmer: [1.2, 0.7, (b, k) => { spade(b, 0.3); woven(put(b, 0.45, 0, -0.1), hash(k, 1, 2104), { form: 'bushel', holds: k % 3 ? 'turnips' : 'onions', full: 0.7 }); if (k % 2) sack(put(b, -0.4, 0, 0.05), k); }], // prettier-ignore
  woodcutter: [1.8, 1.2, b => horse(b)],
  carpenter: [1.8, 1.2, b => { horse(b); KINDS.planks.make(put(b, 0.4, 0, -0.6, 0.4)); }], // prettier-ignore
  hunter: [1.7, 0.4, b => { hide(b); box(b, 1.5, 1.6, 0.1); }], // prettier-ignore
  tanner: [1.7, 1.2, b => { hide(b); HOLDS.barrel(put(b, 0.4, 0, -0.6)); }], // prettier-ignore
  potter: [1.3, 0.6, (b, k) => { for (let i = 0; i < 5; i++) { const r = 0.09 + 0.05 * hash(k, i, 2105); const q = put(b, -0.5 + i * 0.25, 0, 0.14 * (i % 2)); q.round([0, 0, 0], [0, r * 1.6, 0], r * 0.7, r * 1.15, { ...E, caps: 0 }).round([0, r * 1.6, 0], [0, r * 2.4, 0], r * 1.15, r * 0.75, { ...E, caps: 0 }); } }], // prettier-ignore
  carter: [1.2, 0.6, b => { wheel(put(b, 0, 0, 0.05, 1.5708), 0.55, 0.16); wheel(put(b, 0.2, 0, -0.15, 1.5708), 0.52, 0.3); }], // prettier-ignore
  cooper: [1.4, 0.9, b => { KINDS.staves.make(put(b, 0, 0, -0.2)); HOLDS.barrel(put(b, 0.55, 0, 0.1)); }], // prettier-ignore
  smith: [1.2, 0.8, (b, k) => { for (let i = 0; i < 6; i++) b.block((hash(k, i, 2106) - 0.5) * 0.9, 0.03 * i, (hash(k, i + 9, 2106) - 0.5) * 0.5, 0.4, 0.05, 0.07, { ...I, yaw: i * 1.3, roll: 0.2 * (i % 2) }); stick(b, [0.4, 0, -0.1], [0.5, 1.1, 0.25], 0.02, I); }], // prettier-ignore
  mason: [1.4, 1, (b, k) => { stone(put(b, -0.3, 0, 0), k, 0.6, 0.35, 0.4); stone(put(b, 0.4, 0, -0.1, 0.5), k + 1, 0.45, 0.3, 0.35); chips(b, 8, 0.7, k % 30); }], // prettier-ignore
  baker: [1.1, 0.6, (b, k) => { sack(b, k); sack(put(b, 0.46, 0, 0.05), 3); woven(put(b, -0.5, 0, 0), hash(k, 2, 2104), { form: 'market', holds: 'loaves' }); }], // prettier-ignore
  miller: [1.1, 0.6, (b, k) => { sack(b, k); sack(put(b, 0.46, 0, 0.05), 3); sack(put(b, 0.23, 0.4, 0.05), 5); }], // prettier-ignore
  fisher: [1.2, 0.7, (b, k) => { woven(b, hash(k, 3, 2104), { form: 'creel', holds: 'fish' }); woven(put(b, 0.5, 0, 0.1), hash(k, 4, 2104), { form: 'flat' }); stick(b, [-0.4, 0, -0.1], [-0.3, 2.3, 0.28], 0.013); stick(b, [-0.5, 0, -0.1], [-0.46, 2.1, 0.28], 0.012); }], // prettier-ignore
  weaver: [1.7, 0.4, (b, k) => { for (const x of [-0.75, 0.75]) stick(b, [x, -0.3, 0], [x, 1.35, 0], 0.035); b.block(0, 0.42, 0, 1.4, 0.75, 0.016, rag([5, 14, 0, 12][k % 4])); }], // cloth, stretched to dry. prettier-ignore
  shepherd: [1, 0.6, b => { bucket(b); stool(put(b, 0.5, 0, 0)); }], // prettier-ignore
  brewer: [1.4, 0.7, (b, k) => { cask(b, hash(k, 5, 2104)); cask(put(b, 0.64, 0, 0.05), hash(k, 6, 2104)); }], // prettier-ignore
  trader: [1.4, 0.8, b => { HOLDS.crate(b); HOLDS.crate(put(b, 0.75, 0, 0.05, 0.2)); sack(put(b, 0.1, 0.36, 0), 7); }], // prettier-ignore
  charcoal: [1, 0.7, b => { sack(b, 0); sack(put(b, 0.44, 0, 0), 0); spade(put(b, -0.4, 0, 0), 0.3); }], // prettier-ignore
}; // prettier-ignore

// ------------------------------------------------------------------ where
// o: { w, d of the house, k, door: where along the front, back: how far the deepest part of it reaches behind, now: the household there is, sand, free(x, z, r): whether that ground is
// nobody else's, out: how far things may stand from the walls }. t = tenure(). Gives [{ t?, work?, wood?, x, z, yaw, back }] in the order they were found room for.
export function settle(o, { things }) {
  const { w: W, d: D, k, door = 0, back = D / 2, free = () => true, out = 0.36, trade } = o,
    h = luck(k),
    taken = [],
    l = [],
    half = W / 2;
  // is there room for a by c, turned like that? a doorway and the way to it stay free
  const ok = (x, z, yaw, [a, c], way) => {
    const q = Math.abs(cos(yaw)),
      n = Math.abs(sin(yaw)),
      A = (a * q + c * n) / 2,
      C = (a * n + c * q) / 2;
    if (!way && Math.abs(x - door) < A + 0.62 && z < -D / 2 + 0.4 && z > -D / 2 - 3.4) return false;
    if (taken.some(p => Math.abs(p.x - x) < p.A + A + 0.12 && Math.abs(p.z - z) < p.C + C + 0.12))
      return false;
    if (!free(x, z, hypot(A, C) * 0.8)) return false;
    taken.push({ x, z, A, C });
    return true;
  };
  // against a wall: 0 front, 1 the right, 2 behind, 3 the left; u along it, -1 to 1
  const wall = (i, u, c) => {
    const off = out + max(0, c / 2 - 0.3);
    return i === 0 ? [u * (half - 0.4), -D / 2 - off, 0, off] : i === 2 ? [u * (half - 0.4), back + off, PI, off] : [(i === 1 ? 1 : -1) * (half + off), u * (D / 2 - 0.4), i === 1 ? -PI / 2 : PI / 2, off]; // prettier-ignore
  };
  const find = (size, sides, q, add) => {
    for (let i = 0; i < 26; i++) {
      const [x, z, yaw, off] = wall(sides[floor(i / 7) % sides.length], 2 * h(q * 31 + i) - 1, size[1]);
      if (!ok(x, z, yaw, size)) continue;
      l.push({ ...add, x, z, yaw, back: off });
      return true;
    }
    return false;
  };
  const yard = (size, q, add, near = 2.2) => {
    for (let i = 0; i < 30; i++) {
      const a = h(q * 37 + i) * 2 * PI,
        r = near + 0.1 * i + 1.4 * h(q * 41 + i),
        x = cos(a) * (half + r),
        z = sin(a) * (D / 2 + r);
      if (Math.abs(x) < half + size[1] / 2 + 0.5 && z > -D / 2 - 0.9 && z < back + size[1] / 2 + 0.5)
        continue;
      const yaw = h(q * 43 + i) * 2 * PI;
      if (!ok(x, z, yaw, size)) continue;
      l.push({ ...add, x, z, yaw, back: 0.5 });
      return true;
    }
    return false;
  };
  const s = h(1) < 0.5 ? 1 : 3,
    e = 4 - s,
    q0 = t => 10 + t.id * 3;
  // what has only one place comes first
  for (const t of things) {
    if (t.job === 'step' && ok(door, -D / 2 - 0.42, 0, SIZE.step, true))
      l.push({ t, x: door, z: -D / 2 - 0.42, yaw: 0, back: 0.4 });
    if (t.job === 'bridge' && ok(door, -D / 2 - 1.75, 0, SIZE.bridge, true)) l.push({ t, x: door, z: -D / 2 - 1.75, yaw: PI, back: 0.4 }); // prettier-ignore
    if (t.job === 'rain') {
      const c = h(2) < 0.5 ? 1 : -1,
        z = h(3) < 0.5 ? -D / 2 + 0.3 : D / 2 - 0.3;
      for (const [x, y] of [[c, z], [-c, z], [c, -z]]) // at a corner, where the roof ends
        if (ok(x * (half + out), y, -x * (PI / 2), SIZE.rain)) { l.push({ t, x: x * (half + out), z: y, yaw: -x * (PI / 2), back: out }); break; } // prettier-ignore
    }
  }
  const cover = things.find(t => t.job === 'cover');
  if (o.wood !== false)
    find(
      SIZE.cover,
      h(4) < 0.4 ? [2, s, e] : [s, e, 2],
      3,
      cover ? { t: cover } : { wood: 0.45 + 0.6 * h(5) },
    );
  const SIDES = { seat: [0, s, e], board: [e, 2, s], prop: [2, e, s], herbs: [0, s, e], climb: [s, e, 2], shelter: [2, e, s], water: [2, s, e], table: [s, 2, e] }; // prettier-ignore
  for (const t of things) if (SIDES[t.job]) find(SIZE[t.job], SIDES[t.job], q0(t), { t });
  for (const t of things)
    if (t.job === 'chop' || t.job === 'line') yard(SIZE[t.job], q0(t), { t }, t.job === 'line' ? 2.6 : 1.9);
  if (WORK[trade] && o.work !== false) find(WORK[trade], [s, 0, e, 2], 7, { work: trade });
  // idle things are where they are in nobody's way: behind the house, or a little off it once they are heavy or long forgotten
  for (const t of things)
    if (!t.job) {
      const size = LIES[t.what] ?? [0.9, 0.6];
      if (t.idle > 9 && h(q0(t)) < 0.5 && yard(size, q0(t), { t }, 1.6)) continue;
      find(size, [2, e, s], q0(t), { t });
    }
  return l;
}
// Draws them. y(x, z): the ground in the same frame; o as for settle, with now: { heads, kids }.
export function set(b, l, y, o) {
  for (const p of l) {
    const k = o.k + (p.t ? p.t.id * 13 + 7 : 3),
      q = put(b, p.x, y(p.x, p.z), p.z, p.yaw);
    if (p.work) WORK[p.work][2](q, k);
    else if (p.wood) stacked(q, 1.6, p.wood);
    else if (!p.t.job) lies(q, p.t, k, o.sand);
    else AT[p.t.job](q, p.t, k, { back: p.back, wash: min(7, 1 + (o.now?.heads ?? 2)), kids: o.now?.kids });
    if (p.t?.mended && p.t.job && p.t.job !== 'step')
      stick(q, [-0.25, 0.25, -0.2], [0.3, 0.32, -0.2], 0.02, { ...w, course: 0.8 });
  }
}
