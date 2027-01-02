// What stands in a room and on its tables: stools, benches, tables, shelves, chests, beds, cups, plates, spoons, candles, a hearth; and what a smith and
// a stable have about them. For any home, not only those of hall.js. Everything is built with a Mason in the stuff of homes.js, stands on y 0 with its front
// to -z, and takes a number k: the same k is the same piece, another k another carpenter. put(b, x, y, z, yaw) from goods.js sets a piece down anywhere.
// What holds people up or stops them is solid; what lies about is not. Heights that matter to whoever sits or drinks: SEAT and TOP.
import { hash } from './random.js';
import { STONE, DAUB, WOOD, BURNT, GLOW, STRAW, IRON } from './homes.js';
import { put, stick, rag, rock, billets, bucket, sack } from './goods.js';
import { drum } from './homestead.js';
import { stillage } from './stores.js';

export const SEAT = 0.46,
  TOP = 0.76;
const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  C = { mat: DAUB, ...no }, // clay
  T = { mat: STRAW, ...no },
  S = { mat: STONE, course: -1, ...no },
  F = { mat: GLOW, ...no },
  { sin, cos, PI } = Math,
  q = (k, i) => hash(Math.floor(k * 7919) + i, i * 3 + 1, 1951),
  off = (k, i, by) => (q(k, i) - 0.5) * 2 * by;
// A box to be bumped into, without drawing it.
export const bump = (b, x0, x1, y0, y1, z0, z1) =>
  b.solidOnly([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]); // prettier-ignore
// Legs from the corners of a seat or top at height h, splayed by s. One in four pieces has had a leg put right: a strip of wood bound to it with a rag.
function legs(b, k, at, h, r, s = 0.04) {
  const mended = q(k, 91) < 0.25 ? Math.floor(q(k, 92) * at.length) : -1;
  at.forEach(([x, z], i) => {
    const l = Math.hypot(x, z) || 1,
      foot = [x + (x / l) * s + off(k, 20 + i, 0.012), 0, z + (z / l) * s + off(k, 30 + i, 0.012)];
    stick(b, foot, [x, h, z], r * (0.9 + 0.25 * q(k, 40 + i)), { ...w, seed: q(k, 50 + i) });
    if (i === mended) {
      stick(b, [foot[0] + r, h * 0.12, foot[2]], [x + r, h * 0.72, z], r * 0.7, { ...w, seed: 0.93 });
      const m = 0.42;
      b.block(
        foot[0] + (x - foot[0]) * m,
        h * m - 0.03,
        foot[2] + (z - foot[2]) * m,
        r * 4,
        0.06,
        r * 3.2,
        rag(14),
      );
    }
  });
}

// ------------------------------------------------------------------ to sit on
// Three kinds: a round top on three legs, a plank on four, a box of boards.
export function stool(b, k = 0) {
  const kind = Math.floor(q(k, 1) * 3),
    h = SEAT + off(k, 2, 0.025);
  if (kind === 0) {
    drum(b, [0, h - 0.045, 0], [0, h, 0], 0.17 + 0.02 * q(k, 3), { ...w, seed: q(k, 4) });
    legs(b, k, [0, 1, 2].map(i => [cos(i * 2.094 + k) * 0.11, sin(i * 2.094 + k) * 0.11]), h - 0.04, 0.019, 0.07); // prettier-ignore
  } else if (kind === 1) {
    b.block(0, h - 0.04, 0, 0.38, 0.04, 0.26, { ...w, seed: q(k, 4), yaw: off(k, 5, 0.05) });
    legs(b, k, [[-0.14, -0.08], [0.14, -0.08], [0.14, 0.08], [-0.14, 0.08]], h - 0.04, 0.018, 0.05); // prettier-ignore
  } else {
    for (const e of [-1, 1]) b.block(e * 0.14, 0, 0, 0.035, h - 0.035, 0.26, { ...w, seed: q(k, 6 + e) });
    b.block(0, h - 0.035, 0, 0.4, 0.035, 0.3, { ...w, seed: q(k, 4) });
    b.block(0, h * 0.4, 0, 0.26, 0.05, 0.03, { ...w, seed: q(k, 8) });
  }
  bump(b, -0.15, 0.15, 0, h, -0.13, 0.13);
}
// A long seat for as many as fit: L metres of it.
export function bench(b, L = 1.8, k = 0) {
  const h = SEAT + off(k, 2, 0.02);
  b.block(0, h - 0.055, 0, L, 0.055, 0.27, { ...w, seed: q(k, 4), roll: off(k, 5, 0.008) });
  for (const e of [-1, 1])
    b.block(e * (L / 2 - 0.22), 0, 0, 0.05, h - 0.05, 0.25, {
      ...w,
      seed: q(k, 6 + e),
      tz: 0.8,
      roll: -e * 0.07,
    });
  if (q(k, 9) < 0.5) b.block(0, h * 0.36, 0, L - 0.5, 0.07, 0.03, { ...w, seed: q(k, 10) });
  bump(b, -L / 2, L / 2, 0, h, -0.13, 0.13);
}
export function chair(b, k = 0, solid = true) {
  const h = SEAT;
  b.block(0, h - 0.04, 0, 0.42, 0.04, 0.4, { ...w, seed: q(k, 4) });
  legs(b, k, [[-0.17, -0.16], [0.17, -0.16]], h - 0.04, 0.022, 0.02); // prettier-ignore
  for (const e of [-1, 1])
    stick(b, [e * 0.18, 0, 0.17], [e * 0.17, 0.98 + off(k, 11 + e, 0.03), 0.25], 0.022);
  for (let i = 0; i < 3; i++)
    if (i !== 1 || q(k, 12) > 0.2) // one in five has lost a slat
      b.block(0, 0.6 + i * 0.13, 0.2 + i * 0.012, 0.35, 0.07, 0.02, { ...w, seed: q(k, 13 + i), roll: off(k, 16 + i, 0.03) }); // prettier-ignore
  if (!solid) return;
  bump(b, -0.2, 0.2, 0, h, -0.18, 0.2);
  bump(b, -0.2, 0.2, h, 0.95, 0.17, 0.25);
}
// A bench with a high back that keeps the draught off, for beside a fire.
export function settle(b, L = 1.5, k = 0) {
  b.block(0, SEAT - 0.05, 0, L, 0.05, 0.42, { ...w, seed: q(k, 4) });
  b.block(0, 0, -0.17, L - 0.08, SEAT - 0.05, 0.03, { ...w, seed: q(k, 5) });
  const n = Math.round(L / 0.24);
  for (let i = 0; i < n; i++)
    b.block(-L / 2 + ((i + 0.5) * L) / n, 0, 0.21, L / n - 0.008, 1.32 + off(k, 20 + i, 0.02), 0.03, { ...w, seed: q(k, 40 + i) }); // prettier-ignore
  b.block(0, 1.3, 0.2, L + 0.04, 0.06, 0.06, { ...w, seed: q(k, 6) });
  for (const e of [-1, 1]) {
    b.block(e * (L / 2 - 0.02), 0, 0, 0.04, 0.72, 0.42, { ...w, seed: q(k, 7 + e), tz: 0.75, dz: 0.04 });
    b.block(e * (L / 2 - 0.02), 0.7, -0.01, 0.07, 0.04, 0.4, { ...w, seed: q(k, 9 + e) });
  }
  bump(b, -L / 2, L / 2, 0, SEAT, -0.2, 0.2);
  bump(b, -L / 2, L / 2, SEAT, 1.34, 0.17, 0.24);
}

// ------------------------------------------------------------------ to put things on
// Boards laid side by side, one sometimes shorter than the others.
function boards(b, k, L, W, y, th = 0.045) {
  const n = Math.max(2, Math.round(W / 0.24));
  for (let i = 0; i < n; i++) {
    const s = q(k, 60 + i) < 0.3 ? 0.07 : 0.0;
    b.block(off(k, 64 + i, s / 2), y - th + off(k, 68 + i, 0.004), -W / 2 + ((i + 0.5) * W) / n, L - s, th, W / n - 0.006, { ...w, seed: q(k, 72 + i) }); // prettier-ignore
  }
}
// kind: 'trestle' (long, for many), 'square', 'round', 'cask' (boards over a barrel). Gives back where people can sit, each [x, z, yaw], when asked with
// seats(kind, L, W).
export function table(
  b,
  kind = 'square',
  { L = kind === 'trestle' ? 2.6 : 1, W = kind === 'trestle' ? 0.78 : L, k = 0 } = {},
) {
  if (kind === 'round') {
    drum(b, [0, TOP - 0.05, 0], [0, TOP, 0], L / 2, { ...w, seed: q(k, 4) }, 12);
    legs(b, k, [0, 1, 2].map(i => [cos(i * 2.094 + 0.4) * L * 0.27, sin(i * 2.094 + 0.4) * L * 0.27]), TOP - 0.05, 0.034, 0.1); // prettier-ignore
  } else if (kind === 'cask') {
    drum(b, [0, 0, 0], [0, 0.36, 0], 0.25, { ...w, seed: q(k, 3), thin: 1.16 });
    drum(b, [0, 0.36, 0], [0, 0.72, 0], 0.29, { ...w, seed: q(k, 3), thin: 0.86 });
    for (const y of [0.08, 0.27, 0.45, 0.62])
      drum(b, [0, y, 0], [0, y + 0.035, 0], 0.3 - 0.16 * Math.abs(y - 0.35) + 0.004, I);
    boards(b, k, L, W, TOP);
  } else if (kind === 'trestle') {
    boards(b, k, L, W, TOP, 0.05);
    for (const e of [-1, 1]) {
      const x = e * (L / 2 - 0.38);
      for (const z of [-1, 1]) stick(b, [x + off(k, 5 + z, 0.03), 0, z * W * 0.42], [x, TOP - 0.06, z * 0.05], 0.034, { ...w, seed: q(k, 7 + e + z * 3) }); // prettier-ignore
      b.block(x, TOP - 0.12, 0, 0.09, 0.07, W * 0.8, { ...w, seed: q(k, 14 + e) });
      b.block(x, 0.24, 0, 0.05, 0.06, W * 0.56, { ...w, seed: q(k, 17 + e) });
    }
    b.block(0, 0.29, 0, L - 0.7, 0.07, 0.04, { ...w, seed: q(k, 19) });
  } else {
    boards(b, k, L, W, TOP);
    legs(b, k, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [x * (L / 2 - 0.09), z * (W / 2 - 0.09)]), TOP - 0.04, 0.036, 0.02); // prettier-ignore
    for (const z of [-1, 1]) b.block(0, TOP - 0.13, z * (W / 2 - 0.09), L - 0.2, 0.08, 0.025, { ...w, seed: q(k, 21 + z) }); // prettier-ignore
  }
  const r = kind === 'round' ? 0.36 : 0.46;
  bump(b, -L * r, L * r, 0, TOP, -W * r, W * r);
}
export function seats(kind, L = kind === 'trestle' ? 2.6 : 1, W = kind === 'trestle' ? 0.78 : L) {
  if (kind === 'trestle') {
    const n = Math.floor(L / 0.72),
      l = [];
    for (const e of [-1, 1])
      for (let i = 0; i < n; i++)
        // wherever there was room on the bench, some close together and some apart
        l.push([((i + 0.5) / n - 0.5) * (L - 0.3) + off(L * 0.37 + e * 0.11, 40 + i, ((L - 0.3) / n - 0.5) / 2), e * (W / 2 + 0.24), e < 0 ? PI : 0]); // prettier-ignore
    return l;
  }
  return [0, 1, 2, 3].map(i => {
    const a = (i * PI) / 2 + (kind === 'round' ? 0.5 : 0),
      r = L / 2 + 0.24;
    return [sin(a) * r, cos(a) * r, a];
  });
}
// A counter to be served over; the side people stand at is -z.
export function counter(b, L = 3.4, k = 0) {
  const n = Math.round(L / 0.26);
  for (let i = 0; i < n; i++)
    b.block(-L / 2 + ((i + 0.5) * L) / n, 0, -0.24, L / n - 0.007, 1, 0.035, { ...w, seed: q(k, 20 + i) });
  b.block(0, 1, 0, L + 0.12, 0.06, 0.62, { ...w, seed: q(k, 4) });
  b.block(0, 0.5, 0.06, L - 0.08, 0.035, 0.46, { ...w, seed: q(k, 5) });
  for (const e of [-1, 1]) b.block(e * (L / 2 - 0.03), 0, 0, 0.05, 1, 0.5, { ...w, seed: q(k, 6 + e) });
  bump(b, -L / 2, L / 2, 0, 1.06, -0.3, 0.3);
}
// Boards on the wall behind it, which is at +z. holds(b, i, x, k): what stands on it, a piece at a time; a mixed lot if it is left out.
export function shelf(b, L = 1.6, k = 0, holds = crockery) {
  b.block(0, -0.035, 0, L, 0.035, 0.24, { ...w, seed: q(k, 4), roll: off(k, 5, 0.012) });
  for (const e of [-1, 1])
    stick(b, [e * (L / 2 - 0.2), -0.24, 0.11], [e * (L / 2 - 0.2), -0.03, -0.08], 0.018);
  for (let x = -L / 2 + 0.13, i = 0; x < L / 2 - 0.08; i++) {
    if (q(k, 80 + i) > 0.18) holds(put(b, x, 0, off(k, 100 + i, 0.03), q(k, 120 + i) * 6), i, k);
    x += 0.15 + 0.09 * q(k, 140 + i);
  }
}
const crockery = (b, i, k) => [mug, jug, bowls, beaker, jug][Math.floor(q(k, 160 + i) * 5)](b, k + i * 0.13);
// Open shelves from the floor up, with plates stood on edge.
export function dresser(b, k = 0, W = 1.3) {
  b.block(0, 0, 0.02, W, 0.82, 0.42, { mat: WOOD, seed: q(k, 4) });
  b.block(0, 0.82, 0, W + 0.06, 0.04, 0.5, { ...w, seed: q(k, 5) });
  for (const e of [-1, 1]) {
    b.block(e * (W / 2 - 0.02), 0.86, 0.13, 0.04, 1.02, 0.2, { ...w, seed: q(k, 6 + e) });
    b.block(e * W * 0.245, 0.09, -0.2, W * 0.45, 0.63, 0.03, { ...w, seed: q(k, 9 + e) });
    b.block(e * 0.06, 0.4, -0.22, 0.03, 0.06, 0.03, I);
  }
  for (const y of [1.28, 1.66]) b.block(0, y, 0.12, W, 0.03, 0.22, { ...w, seed: q(k, y * 9) });
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 5; i++)
      if (q(k, 20 + r * 5 + i) > 0.15)
        drum(b, [-W * 0.38 + i * W * 0.19, 0.98 + r * 0.44, 0.15], [-W * 0.38 + i * W * 0.19, 0.99 + r * 0.44, 0.17], 0.09 + 0.02 * q(k, 30 + i), q(k, 40 + i) < 0.5 ? C : w); // prettier-ignore
  jug(put(b, -0.3, 0.86, -0.05), k);
  bowls(put(b, 0.22, 0.86, -0.02), k);
}
// ajar: with the lid thrown back, and how full it is (0 to 1) to be seen.
export function chest(b, k = 0, W = 0.95, { ajar = false, fill = 0 } = {}) {
  if (ajar) return openChest(b, k, W, fill);
  b.block(0, 0.05, 0, W, 0.4, 0.45, { mat: WOOD, seed: q(k, 4) });
  b.block(0, 0.45, 0, W + 0.03, 0.12, 0.48, { ...w, seed: q(k, 5), tz: 0.72 });
  for (const e of [-1, 1]) {
    b.block(e * W * 0.32, 0.04, 0, 0.05, 0.42, 0.468, I);
    b.block(e * W * 0.32, 0.455, 0, 0.05, 0.122, 0.49, { ...I, tz: 0.72 });
    b.block(e * (W / 2 - 0.06), 0, 0, 0.08, 0.06, 0.4, w);
  }
  b.block(0, 0.36, -0.235, 0.1, 0.13, 0.02, I);
}
function openChest(b, k, W, fill) {
  const o = { ...w, seed: q(k, 4) };
  b.block(0, 0.05, 0, W, 0.05, 0.45, o);
  for (const e of [-1, 1]) {
    b.block((e * (W - 0.05)) / 2, 0.05, 0, 0.05, 0.4, 0.45, o);
    b.block(0, 0.05, e * 0.2, W, 0.4, 0.05, { ...o, seed: q(k, 6 + e) });
    b.block(e * W * 0.32, 0.04, -0.229, 0.05, 0.42, 0.012, I);
    b.block(e * (W / 2 - 0.06), 0, 0, 0.08, 0.06, 0.4, w);
    b.block(e * W * 0.32, 0.45, 0.262, 0.05, 0.46, 0.012, I);
  }
  b.block(0, 0.43, 0.225, W + 0.03, 0.48, 0.06, { ...w, seed: q(k, 5), pitch: 0.16 }); // the lid, against the wall
  if (fill > 0) {
    b.block(0, 0.1, 0, W - 0.1, 0.28 * Math.min(1, 0.3 + fill), 0.35, { ...T, tx: 0.9, tz: 0.85 });
    if (fill > 0.15) sack(put(b, -W * 0.2, 0.14, 0), 0.2);
  }
  bump(b, -W / 2, W / 2, 0, 0.5, -0.24, 0.24);
}
export function bed(b, k = 0, W = 0.95, dye = Math.floor(q(k, 9) * 13)) {
  const L = 1.95;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) b.block((x * W) / 2, 0, (z * L) / 2, 0.07, z > 0 ? 0.92 : 0.6, 0.07, { ...w, seed: q(k, x + z * 3 + 9) }); // prettier-ignore
  for (const x of [-1, 1]) b.block((x * W) / 2, 0.24, 0, 0.04, 0.16, L, w);
  for (const z of [-1, 1])
    b.block(0, 0.24, (z * L) / 2, W, z > 0 ? 0.55 : 0.2, 0.04, { ...w, seed: q(k, 20 + z) });
  b.block(0, 0.3, 0, W - 0.05, 0.17, L - 0.06, { ...T, tx: 0.96 });
  b.block(0, 0.44, -0.22, W + 0.03, 0.07, L - 0.55, { ...rag(dye), tx: 0.94, seed: q(k, 4) });
  b.block(off(k, 5, 0.06), 0.45, L / 2 - 0.25, 0.5, 0.1, 0.28, { ...rag(5), tx: 0.8, tz: 0.7 });
  bump(b, -W / 2, W / 2, 0, 0.5, -L / 2, L / 2);
}

// ------------------------------------------------------------------ to eat and drink from. All of it stands on y 0.
// A mug of staves; full: with foam on it.
export function mug(b, k = 0, full = false) {
  const h = 0.115 + 0.02 * q(k, 1),
    a = q(k, 2) * 6;
  drum(b, [0, 0, 0], [0, h, 0], 0.043, { ...w, seed: q(k, 3), thin: 0.94 }, 6);
  drum(b, [0, h * 0.6, 0], [0, h * 0.72, 0], 0.046, I, 6);
  b.block(cos(a) * 0.062, h * 0.2, -sin(a) * 0.062, 0.035, h * 0.6, 0.014, { ...w, yaw: a });
  if (full) drum(b, [0, h, 0], [0, h + 0.014, 0], 0.041, { ...C, thin: 0.8 }, 6);
}
export function beaker(b, k = 0) {
  drum(b, [0, 0, 0], [0, 0.1 + 0.02 * q(k, 1), 0], 0.031, { ...C, seed: q(k, 2), thin: 1.25 }, 6);
}
export function jug(b, k = 0) {
  const r = 0.07 + 0.02 * q(k, 1),
    m = q(k, 2) < 0.7 ? C : w,
    a = q(k, 3) * 6;
  drum(b, [0, 0, 0], [0, 0.1, 0], r * 0.8, { ...m, seed: q(k, 4), thin: 1.25 });
  drum(b, [0, 0.1, 0], [0, 0.2, 0], r, { ...m, seed: q(k, 4), thin: 0.58 });
  drum(b, [0, 0.2, 0], [0, 0.25, 0], r * 0.58, { ...m, seed: q(k, 4), thin: 1.2 });
  stick(b, [cos(a) * r * 0.6, 0.23, sin(a) * r * 0.6], [cos(a) * r * 1.4, 0.17, sin(a) * r * 1.4], 0.009, m);
  stick(
    b,
    [cos(a) * r * 1.4, 0.17, sin(a) * r * 1.4],
    [cos(a) * r * 0.95, 0.08, sin(a) * r * 0.95],
    0.009,
    m,
  );
}
export function bowl(b, k = 0, full = false) {
  drum(b, [0, 0, 0], [0, 0.055, 0], 0.045, { ...(q(k, 1) < 0.5 ? C : w), seed: q(k, 2), thin: 1.8 });
  if (full) drum(b, [0, 0.046, 0], [0, 0.058, 0], 0.074, { mat: STRAW, course: 0.2, ...no, seed: 0.4 });
}
export const bowls = (b, k = 0) => {
  for (let i = 0; i < 2 + q(k, 1) * 3; i++) bowl(put(b, 0, i * 0.027, 0), k + i);
};
// A board or a clay plate with what is left of a meal.
export function plate(b, k = 0) {
  if (q(k, 1) < 0.5) b.block(0, 0, 0, 0.21, 0.018, 0.19, { ...w, seed: q(k, 2) });
  else drum(b, [0, 0, 0], [0, 0.016, 0], 0.085, { ...C, seed: q(k, 2), thin: 1.25 });
  const what = q(k, 3);
  if (what < 0.4) loaf(put(b, 0.02, 0.016, 0, q(k, 4) * 6), k, 0.5);
  else if (what < 0.7)
    b.block(0.02, 0.016, 0.01, 0.07, 0.045, 0.05, {
      mat: STRAW,
      ...no,
      tx: 0.9,
      seed: 0.7,
      yaw: q(k, 4) * 6,
    }); // cheese
  else if (what < 0.88) {
    stick(b, [-0.05, 0.026, 0.01], [0.07, 0.03, -0.02], 0.007, C); // a bone
    drum(b, [0.05, 0.022, -0.015], [0.08, 0.034, -0.022], 0.014, C, 6);
  }
}
export function loaf(b, k = 0, s = 1) {
  b.block(0, 0, 0, 0.24 * s, 0.1 * s, 0.15 * s, { ...T, seed: 0.55 + 0.2 * q(k, 1), tx: 0.72, tz: 0.6 });
}
export function spoon(b, k = 0) {
  stick(b, [0, 0.007, 0.08], [0, 0.007, -0.05], 0.005, { ...w, seed: q(k, 1) });
  b.block(0, 0, -0.07, 0.032, 0.012, 0.045, { ...w, seed: q(k, 1), tx: 0.8, tz: 0.8 });
}
export function knife(b, k = 0) {
  stick(b, [0, 0.008, 0.1], [0, 0.008, 0.02], 0.009, { ...w, seed: q(k, 1) });
  b.block(0, 0.004, -0.05, 0.003, 0.02, 0.15, { ...I, tz: 0.8, roll: 1.4 });
}
// What one guest has in front of them; the guest is at +z of it.
export function setting(b, k = 0) {
  const kind = q(k, 1);
  b = put(b, off(k, 8, 0.09), 0, off(k, 9, 0.05), off(k, 10, 0.3)); // where they happened to put it down
  mug(put(b, 0.13, 0, off(k, 2, 0.04)), k, q(k, 3) < 0.6);
  if (kind < 0.45) {
    bowl(put(b, -0.03, 0, 0), k, q(k, 4) < 0.7);
    spoon(put(b, 0.05 + off(k, 6, 0.02), 0, 0.02, off(k, 7, 0.5)), k);
  } else if (kind < 0.85) {
    plate(put(b, -0.05, 0, 0, off(k, 5, 0.3)), k);
    knife(put(b, 0.075, 0, 0.02, off(k, 7, 0.6)), k);
  }
}
export function dice(b, k = 0, n = 3) {
  for (let i = 0; i < n; i++)
    b.block(off(k, i, 0.09), 0, off(k, 9 + i, 0.09), 0.02, 0.02, 0.02, {
      ...C,
      seed: 0.9,
      yaw: q(k, 20 + i) * 6,
    });
}

// ------------------------------------------------------------------ light. Each gives back where its flame is, above y 0.
export function candle(b, k = 0) {
  const h = 0.05 + 0.1 * q(k, 1);
  drum(b, [0, 0, 0], [0, 0.012, 0], 0.045, { ...(q(k, 2) < 0.5 ? I : C), thin: 1.2 });
  drum(b, [0, 0.01, 0], [0, h, 0], 0.013, { ...C, seed: 0.3 }, 6);
  b.block(0, h + 0.004, 0, 0.012, 0.034, 0.012, { ...F, tx: 0.2, tz: 0.2 });
  return h + 0.03;
}
export function lantern(b) {
  // hangs by its ring from y 0
  stick(b, [0, 0, 0], [0, -0.1, 0], 0.005, I);
  b.block(0, -0.13, 0, 0.17, 0.04, 0.17, { ...I, tx: 0.4, tz: 0.4 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) stick(b, [x * 0.065, -0.34, z * 0.065], [x * 0.065, -0.13, z * 0.065], 0.006, I); // prettier-ignore
  b.block(0, -0.36, 0, 0.16, 0.025, 0.16, I);
  b.block(0, -0.33, 0, 0.055, 0.13, 0.055, { ...F, tx: 0.3, tz: 0.3 });
  return -0.25;
}
// A cart wheel with candles on it, hung from the ceiling at y 0 by chains `drop` long.
export function wheelLight(b, k = 0, drop = 0.8, R = 0.5) {
  const n = 10,
    at = (i, r, y) => [cos((i / n) * 2 * PI) * r, y, sin((i / n) * 2 * PI) * r];
  for (let i = 0; i < n; i++) stick(b, at(i, R, -drop), at(i + 1, R, -drop), 0.026, { ...w, seed: q(k, i) });
  for (let i = 0; i < n; i += 2) {
    if (q(k, 30 + i) > 0.12) stick(b, [0, -drop, 0], at(i, R, -drop), 0.017, { ...w, seed: q(k, 10 + i) });
    drum(
      b,
      at(i, R, -drop + 0.02),
      at(i, R, -drop + 0.07 + 0.05 * q(k, 20 + i)),
      0.015,
      { ...C, seed: 0.3 },
      6,
    );
    const [x, , z] = at(i, R, 0);
    b.block(x, -drop + 0.08 + 0.05 * q(k, 20 + i), z, 0.014, 0.036, 0.014, { ...F, tx: 0.2, tz: 0.2 });
  }
  drum(b, [0, -drop - 0.05, 0], [0, -drop + 0.06, 0], 0.06, w, 6);
  for (const i of [0, 3, 7]) stick(b, [0, 0, 0], at(i, R, -drop), 0.006, I);
  return -drop + 0.12;
}

// ------------------------------------------------------------------ against the wall behind, which is at +z
// An open fireplace of field stones, W wide, H to the ceiling, with a fire, a pot on a chain, and wood beside it. The back is at z 0.45.
export function fireplace(b, k = 0, { W = 2.1, H = 3.2, lit = true } = {}) {
  const s = { mat: STONE },
    side = 0.38;
  for (const e of [-1, 1])
    b.block(e * (W / 2 - side / 2), 0, 0, side, 1.35, 0.9, { ...s, seed: q(k, 1 + e) });
  b.block(0, 0, 0.36, W, 1.5, 0.18, { ...s, seed: q(k, 4) });
  b.block(0, 1.3, -0.1, W + 0.16, 0.2, 0.8, { mat: WOOD, seed: q(k, 5) });
  b.block(0, 1.5, 0.06, W, H - 1.5, 0.78, { ...s, seed: q(k, 6), tx: 0.62, tz: 0.7, dz: 0.1 });
  b.block(0, 0, -0.35, W - 0.3, 0.09, 1, { ...S, seed: q(k, 7) });
  b.block(0, 0.09, 0.05, W - 2 * side, 0.03, 0.5, { mat: BURNT, ...no });
  for (let i = 0; i < 4; i++)
    stick(b, [-0.36 + 0.06 * i, 0.14 + 0.05 * (i % 2), -0.06 + 0.09 * i], [0.34 - 0.05 * i, 0.2 + 0.03 * i, 0.12 - 0.05 * i], 0.045, { mat: BURNT, ...no }); // prettier-ignore
  if (lit)
    for (let i = 0; i < 6; i++)
      b.block(-0.27 + 0.11 * i, 0.17, 0.02 + off(k, 20 + i, 0.08), 0.11, 0.16 + 0.24 * q(k, 30 + i), 0.09, { ...F, tx: 0.1, tz: 0.1, dx: off(k, 40 + i, 0.04), seed: q(k, 50 + i) }); // prettier-ignore
  stick(b, [0.1, 1.3, 0.02], [0.1, 0.86, 0.02], 0.007, I);
  drum(b, [0.1, 0.56, 0.02], [0.1, 0.8, 0.02], 0.13, { ...I, thin: 1.15 });
  for (let i = 0; i < 4; i++) [jug, mug, beaker, candle][Math.floor(q(k, 60 + i) * 4)](put(b, -W * 0.38 + i * W * 0.25, 1.5, -0.38), k + i); // prettier-ignore
  billets(put(b, W / 2 + 0.35, 0, 0.1), 6, 0.3, 4);
  stick(b, [-W / 2 - 0.08, 0, -0.32], [-W / 2 + 0.02, 1.05, -0.22], 0.01, I); // a poker
  return [0, 0.45, -0.1];
}
// Barrels lying on their sides, n of them, taps to the front. holds: what is in them (stores.js), beer if nothing is said.
export const casks = (b, n = 3, k = 0, high = 2, holds = 'beer') => stillage(b, n, k, { high, holds });
// Pegs with whatever people have hung there.
export function pegs(b, L = 1.4, k = 0) {
  b.block(0, 1.6, 0.02, L, 0.09, 0.025, { ...w, seed: q(k, 1), roll: off(k, 2, 0.015) });
  const n = Math.round(L / 0.28);
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.28,
      v = q(k, 10 + i);
    stick(b, [x, 1.63, 0.02], [x, 1.66, -0.08], 0.011);
    if (v < 0.35)
      b.block(x, 0.95 + 0.2 * q(k, 20 + i), -0.05, 0.26, 0.68 - 0.2 * q(k, 20 + i), 0.09, { ...rag(Math.floor(q(k, 30 + i) * 13)), tx: 0.35, tz: 0.5 }); // prettier-ignore
    else if (v < 0.5) drum(b, [x, 1.58, -0.02], [x, 1.6, -0.12], 0.13, { ...T, thin: 0.5 });
  }
}

// ------------------------------------------------------------------ a smith's
// A raised hearth of stone under a hood, coals glowing if lit, with bellows behind it on the +x side. The chimney goes up to H.
export function forge(b, k = 0, { H = 3.4, lit = true } = {}) {
  b.block(0, 0, 0, 1.5, 0.78, 1.15, { mat: STONE, seed: q(k, 1) });
  for (const [x, z, a, c] of [[0, -0.5, 1.5, 0.14], [0, 0.5, 1.5, 0.14], [-0.68, 0, 0.14, 1.1], [0.68, 0, 0.14, 1.1]]) b.block(x, 0.78, z, a, 0.12, c, { ...S, seed: q(k, x * 3 + z + 9) }); // prettier-ignore
  b.block(0, 0.77, 0, 1.24, 0.09, 0.88, { mat: BURNT, ...no, seed: 0.3 });
  for (let i = 0; i < 16; i++)
    b.block(off(k, i, 0.42), 0.83, off(k, 20 + i, 0.28), 0.1, 0.05 + 0.05 * q(k, 40 + i), 0.09, { ...(lit && Math.hypot(off(k, i, 0.42), off(k, 20 + i, 0.28)) < 0.33 ? F : { mat: BURNT, ...no }), yaw: i, tx: 0.7, tz: 0.7, seed: q(k, 60 + i) }); // prettier-ignore
  for (const e of [-1, 1]) b.block(e * 0.68, 0.8, 0.45, 0.13, 1.05, 0.2, { ...S, seed: q(k, 70 + e) });
  b.block(0, 1.85, 0.05, 1.7, 0.7, 1.25, { mat: STONE, seed: q(k, 3), tx: 0.45, tz: 0.5, dz: 0.2 });
  b.block(0, 2.55, 0.25, 0.75, H - 2.55, 0.62, { mat: STONE, seed: q(k, 4) });
  // the bellows: two boards and leather between, on a frame, the beam to pull them above
  const B = put(b, 1.65, 0.72, 0.12);
  B.block(0, 0, 0, 1.1, 0.035, 0.62, { ...w, seed: q(k, 5), tz: 0.6 });
  B.block(0, 0.035, 0, 1.05, 0.2, 0.58, { ...rag(8), tx: 0.98, tz: 0.9 });
  B.block(0.04, 0.24, 0, 1.12, 0.035, 0.64, { ...w, seed: q(k, 6), roll: 0.13 });
  stick(b, [0.75, 0.86, 0.12], [1.15, 0.86, 0.12], 0.035, I);
  for (const x of [1.25, 2.1]) for (const z of [-0.2, 0.42]) stick(b, [x, 0, z], [x, 0.73, z], 0.035);
  stick(b, [2.12, 0, 0.55], [2.12, 2.05, 0.55], 0.04);
  stick(b, [1.1, 1.75, -0.35], [2.5, 2.1, 0.6], 0.03);
  stick(b, [2.17, 1.4, 0.12], [2.17, 2.0, 0.35], 0.008, I); // whoever pumps has the handle in hand (uses.js, 'bellows')
  bump(b, 1.1, 2.25, 0, 1.1, -0.25, 0.5);
  return [0, 1.05, -0.1];
}
export function anvil(b, k = 0) {
  drum(b, [0, 0, 0], [0, 0.5, 0], 0.27, { ...w, seed: q(k, 1), thin: 0.95 }, 10);
  b.block(0, 0.5, 0, 0.28, 0.07, 0.2, I);
  b.block(0, 0.57, 0, 0.17, 0.09, 0.11, I);
  b.block(0, 0.66, 0, 0.4, 0.11, 0.13, I);
  b.block(-0.3, 0.68, 0, 0.24, 0.085, 0.1, { ...I, roll: 0.1, tx: 0.55, dx: -0.03, tz: 0.6 });
  bump(b, -0.27, 0.27, 0, 0.77, -0.25, 0.25);
}
export function hammer(b, k = 0) {
  stick(b, [0, 0.03, 0.2], [0, 0.03, -0.12], 0.014, { ...w, seed: q(k, 1) });
  b.block(0, 0, -0.12, 0.13, 0.055, 0.05, I);
}
export function tongs(b) {
  // hanging from y 0
  for (const e of [-1, 1]) {
    stick(b, [e * 0.035, -0.02, 0], [e * 0.006, -0.4, 0], 0.007, I);
    stick(b, [-e * 0.006, -0.4, 0], [-e * 0.025, -0.52, 0], 0.009, I);
  }
}
// Tools on nails, on a wall at +z.
export function toolwall(b, L = 1.8, k = 0) {
  b.block(0, 1.72, 0.02, L, 0.09, 0.03, { ...w, seed: q(k, 1) });
  for (let i = 0, n = Math.round(L / 0.22); i < n; i++) {
    const o = put(b, (i - (n - 1) / 2) * 0.22, 1.72, -0.02),
      v = q(k, 10 + i);
    if (v < 0.4) tongs(o);
    else if (v < 0.7) {
      stick(o, [0, 0, 0], [0, -0.32, 0], 0.013);
      o.block(0, -0.02, 0, 0.13, 0.05, 0.05, I);
    } else if (v < 0.85) stick(o, [0, 0, 0], [0.02, -0.5, 0], 0.011, I);
  }
}
export function grindstone(b, k = 0) {
  drum(b, [-0.05, 0.62, 0], [0.05, 0.62, 0], 0.34, { mat: STONE, course: -1.8, ...no, seed: q(k, 1) }, 14);
  stick(b, [-0.3, 0.62, 0], [0.34, 0.62, 0], 0.02, I);
  stick(b, [0.34, 0.62, 0], [0.34, 0.44, 0.06], 0.014, I);
  for (const e of [-1, 1]) for (const z of [-1, 1]) stick(b, [e * 0.22, 0, z * 0.36], [e * 0.2, 0.66, z * 0.03], 0.032, { ...w, seed: q(k, 5 + e + z * 3) }); // prettier-ignore
  b.block(0, 0.12, 0, 0.2, 0.14, 0.72, { ...w, seed: q(k, 9) });
  bump(b, -0.28, 0.28, 0, 0.95, -0.36, 0.36);
}
// Water to cool iron in, or for animals: hollow, so that the water is seen.
export function trough(b, L = 1.4, k = 0, D = 0.5, H = 0.5) {
  for (const z of [-1, 1])
    b.block(0, 0.06, z * (D / 2 - 0.03), L, H - 0.06, 0.06, { ...w, seed: q(k, 1 + z) });
  for (const x of [-1, 1])
    b.block(x * (L / 2 - 0.03), 0.06, 0, 0.06, H - 0.06, D, { ...w, seed: q(k, 4 + x) });
  b.block(0, H - 0.12, 0, L - 0.1, 0.03, D - 0.1, { mat: IRON, ...no, seed: 0.13 });
  for (const x of [-1, 1]) b.block(x * (L / 2 - 0.2), 0, 0, 0.1, 0.07, D + 0.08, w);
  bump(b, -L / 2, L / 2, 0, H, -D / 2, D / 2);
}
// Iron as it comes, n bars of it.
export function bars(b, n = 8, k = 0) {
  for (let i = 0; i < Math.min(n, 24); i++) {
    const r = Math.floor(i / 6);
    b.block(-0.24 + (i % 6) * 0.095, 0.03 + r * 0.05, off(k, i, 0.06), 0.065, 0.04, 1.05, { ...I, seed: q(k, 30 + i), yaw: off(k, 60 + i, 0.03) }); // prettier-ignore
  }
  for (const z of [-0.35, 0.35]) b.block(0, 0, z, 0.66, 0.035, 0.08, w);
}
export function charcoal(b, k = 0, s = 1) {
  for (let i = 0; i < 16 * s; i++) {
    const a = q(k, i) * 6.28,
      r = 0.5 * s * Math.sqrt(q(k, 30 + i));
    b.block(cos(a) * r, 0, sin(a) * r, 0.2, 0.1 + 0.3 * (1 - r / (0.6 * s)), 0.18, { mat: BURNT, ...no, yaw: i, tx: 0.5, tz: 0.6, seed: q(k, 60 + i) }); // prettier-ignore
  }
  stick(b, [0.3, 0.05, -0.3], [0.62, 1.05, 0.1], 0.016);
}
// A stand for what is finished. has: [what, ...] of 'sword', 'spear', 'mace', 'long', 'dagger', 'shield', 'helmet', 'plates', 'axe', 'hoe', 'sickle', 'pot', in the order they hang.
export function rack(b, L = 2.2, has = []) {
  for (const e of [-1, 1]) {
    stick(b, [e * (L / 2), 0, -0.25], [e * (L / 2), 1.5, 0.08], 0.035);
    stick(b, [e * (L / 2), 0, 0.4], [e * (L / 2), 1.5, 0.08], 0.035);
  }
  for (const [y, z] of [[1.42, 0.05], [0.62, -0.12]]) b.block(0, y, z, L, 0.07, 0.05, w); // prettier-ignore
  has
    .slice(0, Math.floor(L / 0.24))
    .forEach((n, i, l) => WARES[n]?.(put(b, (i - (l.length - 1) / 2) * 0.24, 0, 0)));
  bump(b, -L / 2, L / 2, 0, 1.4, -0.2, 0.2);
}
const blade = (b, h, l, wide, both) => {
    b.block(0, h - l, -0.1, wide, l, 0.012, { ...I, seed: 0.12 });
    b.block(0, h, -0.1, both ? 0.28 : 0.2, 0.025, 0.03, I);
    stick(b, [0, h, -0.1], [0, h + (both ? 0.26 : 0.13), -0.1], 0.015);
  },
  shaft = (b, l) => stick(b, [0, 0.02, -0.2], [0, l, 0.02], 0.016);
export const WARES = {
  sword: b => blade(b, 1.34, 0.78, 0.045),
  long: b => blade(b, 1.36, 1.02, 0.055, true),
  dagger: b => blade(b, 1.36, 0.27, 0.034),
  spear: b => {
    shaft(b, 1.9);
    b.block(0, 1.88, 0.02, 0.05, 0.24, 0.014, { ...I, tx: 0.1 });
  },
  mace: b => {
    stick(b, [0, 0.72, -0.1], [0, 1.4, -0.08], 0.016);
    drum(b, [0, 1.38, -0.08], [0, 1.52, -0.08], 0.055, I, 6);
  },
  axe: b => {
    stick(b, [0, 0.7, -0.1], [0, 1.42, -0.08], 0.016);
    b.block(0.06, 1.28, -0.085, 0.16, 0.12, 0.025, { ...I, tz: 0.8 });
  },
  hoe: b => {
    shaft(b, 1.55);
    b.block(0, 1.42, -0.06, 0.15, 0.17, 0.014, { ...I, pitch: 0.7 });
  },
  sickle: b => {
    stick(b, [0, 1.25, -0.09], [0, 1.4, -0.08], 0.016);
    for (let i = 0; i < 5; i++) stick(b, [0.13 - 0.13 * cos(i * 0.6), 1.25 - 0.17 * sin(i * 0.6), -0.09], [0.13 - 0.13 * cos(i * 0.6 + 0.6), 1.25 - 0.17 * sin(i * 0.6 + 0.6), -0.09], 0.01, I); // prettier-ignore
  },
  shield: b => {
    drum(b, [0, 1.05, -0.17], [0, 1.05, -0.14], 0.3, { ...w, seed: 0.4 }, 12);
    drum(b, [0, 1.05, -0.21], [0, 1.05, -0.17], 0.07, { ...I, thin: 1.3 });
  },
  helmet: b => {
    drum(b, [0, 1.49, 0.04], [0, 1.6, 0.04], 0.11, { ...I, thin: 0.95 });
    drum(b, [0, 1.6, 0.04], [0, 1.69, 0.04], 0.104, { ...I, thin: 0.35 });
  },
  plates: b => {
    b.block(0, 0.8, -0.13, 0.36, 0.52, 0.17, { ...I, tx: 1.05, seed: 0.3 });
    for (const e of [-1, 1]) b.block(e * 0.21, 1.22, -0.13, 0.14, 0.12, 0.18, { ...I, tx: 0.6 });
  },
  pot: b => {
    stick(b, [0, 1.42, -0.09], [0, 1.24, -0.12], 0.005, I);
    drum(b, [0, 0.98, -0.14], [0, 1.2, -0.14], 0.11, { ...I, thin: 1.12 });
  },
};

// ------------------------------------------------------------------ a stable's
// The boards between two stalls, L deep, front post at -z.
export function stall(b, L = 2.4, k = 0) {
  for (const z of [-L / 2, L / 2])
    b.block(0, 0, z, 0.12, z < 0 ? 1.7 : 1.4, 0.12, { ...w, seed: q(k, 2 + z) });
  for (let i = 0; i < 4; i++)
    if (q(k, 10 + i) > 0.08)
      b.block(0, 0.22 + i * 0.29, 0, 0.045, 0.23, L, {
        ...w,
        seed: q(k, 20 + i),
        pitch: off(k, 30 + i, 0.012),
      });
  stick(b, [0, 1.55, -L / 2 - 0.06], [0, 1.6, -L / 2 - 0.16], 0.015);
  if (q(k, 40) < 0.6) halter(put(b, 0, 1.56, -L / 2 - 0.12), k);
  bump(b, -0.07, 0.07, 0, 1.35, -L / 2, L / 2);
}
const halter = (b, k) => {
  for (let i = 0; i < 7; i++) stick(b, [0.11 * sin(i * 0.9), -0.24 - 0.24 * cos(i * 0.9 + 3.14), 0], [0.11 * sin(i * 0.9 + 0.9), -0.24 - 0.24 * cos(i * 0.9 + 4.04), 0], 0.012, rag(q(k, 1) < 0.5 ? 14 : 8)); // prettier-ignore
};
// A manger, with a rack of slats above it for hay; the wall is at +z.
export function manger(b, L = 1.8, k = 0, hay = 1) {
  for (const x of [-1, 1])
    b.block(x * (L / 2 - 0.05), 0, 0.05, 0.08, 0.72, 0.42, { ...w, seed: q(k, 2 + x) });
  b.block(0, 0.42, 0.05, L, 0.05, 0.4, w);
  b.block(0, 0.45, -0.14, L, 0.27, 0.045, { ...w, seed: q(k, 4), pitch: -0.2 });
  if (hay > 0) b.block(0, 0.47, 0.06, L - 0.15, 0.16 * hay, 0.32, { ...T, tx: 0.92, tz: 0.7, seed: q(k, 5) });
  for (let i = 0, n = Math.round(L / 0.17); i < n; i++) {
    const x = -L / 2 + ((i + 0.5) * L) / n;
    stick(b, [x, 1.05, 0.2], [x, 1.62, -0.14], 0.014);
  }
  for (const [y, z] of [[1.04, 0.2], [1.6, -0.14]]) stick(b, [-L / 2, y, z], [L / 2, y, z], 0.025); // prettier-ignore
  if (hay > 0)
    b.block(0, 1.1, 0.14, L - 0.12, 0.42 * hay, 0.16, { ...T, tz: 1.9, tx: 0.95, dz: -0.06, seed: q(k, 6) });
  bump(b, -L / 2, L / 2, 0, 0.75, -0.18, 0.28);
}
// Thrown down with a fork and trodden since: thin at the rim, never the same way out twice, with stalks lying about it.
export function straw(b, W = 2, D = 2, k = 0) {
  const n = 18,
    row = (r, y) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 2 * Math.PI,
          c = Math.cos(a),
          s = Math.sin(a),
          far = r * (0.8 + 0.2 * q(k, 70 + i)) * (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** -0.2;
        return [(c * far * W) / 2, y * (r ? 0.7 + 0.6 * q(k, 90 + i) : 1), (s * far * D) / 2];
      });
  b.loft([row(1, -0.02), row(0.86, 0.035), row(0.45, 0.06), row(0, 0.07)], { ...T, course: 0.2, above: true, seed: q(k, 60) }); // prettier-ignore
  for (let i = 0; i < 5 + 3 * W * D && i < 26; i++) {
    const a = 6.3 * q(k, 110 + i),
      r = 0.38 + 0.16 * q(k, 140 + i);
    b.block(Math.cos(a) * W * r, 0.005, Math.sin(a) * D * r, 0.16 + 0.3 * q(k, 170 + i), 0.012, 0.014, { ...T, yaw: 9 * q(k, 200 + i), tx: 0.3, tz: 0.3, seed: q(k, 230 + i) }); // prettier-ignore
  }
}
export function hayheap(b, k = 0, R = 1, H = 1.2) {
  for (let i = 0; i < 6; i++)
    b.block(off(k, i, R * 0.4), 0, off(k, 9 + i, R * 0.4), R * (1 + 0.5 * q(k, 20 + i)), H * (0.5 + 0.5 * q(k, 30 + i)), R * (1 + 0.4 * q(k, 40 + i)), { ...T, yaw: i * 1.1, tx: 0.45, tz: 0.4, seed: q(k, 50 + i) }); // prettier-ignore
  fork(put(b, R * 0.5, 0, -R * 0.6), k);
  bump(b, -R * 0.6, R * 0.6, 0, H * 0.7, -R * 0.6, R * 0.6);
}
export function fork(b) {
  stick(b, [0, 0.3, 0], [0.1, 1.55, 0.3], 0.017);
  for (const e of [-1, 0, 1]) stick(b, [e * 0.02, 0.32, 0], [e * 0.09 - 0.03, 0.02, -0.09], 0.009);
}
export { put, stick, drum, rag, rock, bucket, sack };
