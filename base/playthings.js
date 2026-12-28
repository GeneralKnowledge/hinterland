// What children have in their hands, at play and at the work that falls to them: entries for THINGS in held.js and USES in uses.js, which say how both are
// written. Nobody bought any of it. The hoop came off a barrel, the horse is a stick with a rag for an ear. How they play with it: games.js.
import { WOOD, DAUB } from './homes.js';
import { stick, put, rag } from './goods.js';
import { hash } from './random.js';

const w = { mat: WOOD, solid: false },
  FWD = [0, 0, 1],
  { sin, cos, PI } = Math,
  line = (b, l, r, o = w) => l.slice(1).forEach((q, i) => stick(b, l[i], q, r, o)),
  R = 0.33; // of the hoop

// In the frame of the thing: y up, -z ahead.
export const THINGS = {
  // a thin branch that somebody forgot to take all the leaves off
  switch: {
    build(b) {
      line(
        b,
        [
          [0, -0.12, 0],
          [0, 0.4, -0.012],
          [0, 0.85, 0.02],
          [0.01, 1.25, 0.07],
        ],
        0.0085,
      );
      for (const [y, s] of [[0.98, 1], [1.12, -1], [1.23, 1]]) stick(b, [0, y, 0.03], [s * 0.09, y + 0.07, 0.05], 0.02, { ...rag(2), thin: 0.2 }); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.0105 }],
    end: [0, 1.2, 0],
  },
  // two boards on a handle, tied so that they slap against it
  clapper: {
    build(b) {
      stick(b, [0, -0.09, 0], [0, 0.12, 0], 0.013);
      b.block(0, 0.1, 0, 0.13, 0.2, 0.016, w);
      b.block(0.004, 0.105, -0.026, 0.12, 0.18, 0.013, { ...w, pitch: 0.16, seed: 0.3 });
      b.block(-0.004, 0.105, 0.026, 0.12, 0.17, 0.013, { ...w, pitch: -0.12, seed: 0.8 });
    },
    grips: [{ at: [0, -0.02, 0], r: 0.0145 }],
    end: [0, 0.2, 0],
  },
  // it stands on the ground at 0 and rolls by itself, more or less; the stick reaches over to it
  hoop: {
    build(b) {
      const n = 14,
        at = i => [0.004 * sin(i * 3), R + (R + 0.006 * sin(i * 2.1)) * cos((i / n) * 2 * PI), R * sin((i / n) * 2 * PI)]; // prettier-ignore
      for (let i = 0; i < n; i++)
        stick(b, at(i), at(i + 1), 0.0125, { ...w, thin: 1, seed: hash(i, 1, 2061) });
      stick(b, [0.03, 0.42, 0.32], [0.1, 0.82, 0.86], 0.009);
    },
    grips: [{ at: [0.095, 0.79, 0.82], way: [0.13, 0.75, 1], r: 0.011, either: true }],
    end: [0, 0, 0],
  },
  // between the legs, one end on the ground behind
  horse: {
    build(b) {
      stick(b, [0, -0.82, 1.02], [0, 0.03, -0.05], 0.016);
      b.block(0, -0.03, -0.1, 0.075, 0.2, 0.12, { ...w, pitch: -0.5 });
      b.block(0, 0.06, -0.2, 0.06, 0.09, 0.2, { ...w, pitch: 0.35, seed: 0.7 });
      for (const s of [-1, 1]) b.block(s * 0.026, 0.12, -0.1, 0.02, 0.075, 0.03, rag(3)); // prettier-ignore
      for (let i = 0; i < 4; i++) stick(b, [0, 0.15 - i * 0.05, -0.03 + i * 0.03], [0.05 * (i % 2 ? 1 : -1), 0.07 - i * 0.05, 0.04 + i * 0.035], 0.012, { ...rag(14), thin: 0.6 }); // prettier-ignore
    },
    grips: [1, -1].map(s => ({ at: [0, s > 0 ? -0.02 : -0.09, s > 0 ? 0.012 : 0.1], way: [0, -0.8, 1], r: 0.0165 })), // prettier-ignore
    end: [0, 0, 0],
  },
};

export const USES = {
  switch: { long: 2.7, walks: true, things: [{ thing: 'switch', hands: [1], keys: [
    { u: 0, end: [0.36, 1.75, 0.85], from: [0.3, 0.95, 0.24], face: FWD },
    { u: 0.4, end: [0.52, 1.6, 1.0], from: [0.32, 0.96, 0.25] },
    { u: 0.55, end: [0.18, 1.35, 1.15], from: [0.27, 0.98, 0.29] },
    { u: 0.7, end: [0.4, 1.7, 0.9], from: [0.3, 0.95, 0.25] },
  ] }] }, // prettier-ignore
  clapper: { long: 0.42, walks: true, rests: 0.3, things: [{ thing: 'clapper', hands: [1], keys: [
    { u: 0, end: [0.28, 1.72, 0.3], from: [0.3, 1.4, 0.3], face: FWD },
    { u: 0.5, end: [0.42, 1.68, 0.42], from: [0.3, 1.4, 0.32] },
  ] }] }, // prettier-ignore
  hoop: { long: 0.7, walks: true, lean: 0.1, things: [{ thing: 'hoop', hands: [1], keys: [
    { u: 0, end: [0.26, 0.0, 1.2], from: [0.24, -1, 1.2], face: FWD },
    { u: 0.5, end: [0.28, 0.01, 1.26], from: [0.31, -1, 1.26] },
  ] }] }, // prettier-ignore
  horse: { long: 0.6, walks: true, lean: 0.04, things: [{ thing: 'horse', keys: [
    { u: 0, end: [0, 0.98, 0.4], from: [0, 0, 0.4], face: FWD },
    { u: 0.5, end: [0, 1.04, 0.42], from: [0, 0, 0.42] },
  ] }] }, // prettier-ignore
  // blindfolded, or nearly: both hands out before them
  grope: { long: 2.2, walks: true, lean: 0.08, things: [1, -1].map(s => ({ thing: 'hold', hands: [s], keys: [
    { u: 0, end: [s * 0.24, 1.25, 0.62], from: [s * 0.24, 0, 0.62], face: FWD },
    { u: 0.5, end: [s * 0.3 + 0.1, 1.32, 0.58], from: [s * 0.3 + 0.1, 0, 0.58] },
  ] })) }, // prettier-ignore
};

// Knuckles of a sheep, thrown on the ground: five, never in the same places.
export function bones(b, k = 0) {
  for (let i = 0; i < 5; i++) {
    const h = q => hash(i, q, 2062 + k),
      q = put(b, 0.5 * (h(1) - 0.5), 0.005, 0.5 * (h(2) - 0.5), h(3) * 6);
    stick(q, [-0.018, 0.014, 0], [0.018, 0.014 + 0.012 * h(4), 0], 0.014, { mat: DAUB, solid: false, seed: 0.1 }); // prettier-ignore
  }
}
