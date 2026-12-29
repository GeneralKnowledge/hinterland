// What whoever keeps messenger birds does with their hands: a pigeon held against the chest, a letter no bigger than a finger tied to its leg, and up it goes. And
// the cages: those that are to fly in the morning wait there, fed little, so that they are in a hurry. Entries for THINGS in held.js and USES in uses.js, where the
// form of both is explained; bird(b, x, y, z) draws one, cages(b, l) a rack of cages, and pens(dry) says where they stand at a loft (gaps.js, pigeons.js).
import { WOOD, STRAW } from './homes.js';
import { drum } from './homestead.js';
import { stick, rag } from './goods.js';

const no = { solid: false },
  GREY = 1,
  FWD = [0, 0, 1],
  UP = [0, 1, 0],
  WIDE = 0.44,
  HIGH = 0.42,
  DEEP = 0.4;
// Its head towards -z, the middle of its breast at x, y, z.
export function bird(b, x, y, z) {
  const part = (p, q, r, dye, thin, n = 8) =>
    drum(
      b,
      [x + p[0], y + p[1], z + p[2]],
      [x + q[0], y + q[1], z + q[2]],
      r,
      rag(dye, { seed: 0.4, thin }),
      n,
    );
  part([0, 0, 0], [0, 0.02, -0.085], 0.058, GREY, 0.62);
  part([0, 0, 0], [0, -0.012, 0.12], 0.058, GREY, 0.38);
  part([0, 0.02, -0.08], [0, 0.075, -0.105], 0.032, 7, 0.75); // the neck shines green
  part([0, 0.072, -0.1], [0, 0.1, -0.118], 0.027, GREY, 0.7);
  part([0, 0.084, -0.12], [0, 0.076, -0.152], 0.008, 8, 0.3, 5);
  b.block(x, y - 0.03, z + 0.15, 0.05, 0.012, 0.13, rag(8, { seed: 0.3 }));
  for (const s of [-1, 1]) {
    b.block(x + s * 0.05, y - 0.03, z + 0.05, 0.016, 0.055, 0.19, rag(GREY, { seed: 0.7, roll: s * 0.18 }));
    b.block(x + s * 0.056, y - 0.018, z + 0.09, 0.014, 0.016, 0.07, rag(8, { roll: s * 0.18 }));
    stick(b, [x + s * 0.022, y - 0.05, z + 0.01], [x + s * 0.024, y - 0.1, z - 0.005], 0.007, rag(3));
  }
}
// Where the cages stand, as [x, y, z] of the middle of the floor of each, in the frame of the loft.
export const pens = dry =>
  dry
    ? [0, 1, 2].flatMap(j => [-1.0, -0.54].map(x => [x, 0.12 + j * (HIGH + 0.05), 1.42]))
    : [0, 1].flatMap(j => [-0.78, -0.32, 0.14].map(x => [x, 0.5 + j * (HIGH + 0.05), 0.55]));
export function cages(b, l, q = () => 0.5) {
  for (const [i, [x, y, z]] of l.entries()) {
    const w = WIDE / 2,
      d = DEEP / 2;
    b.block(x, y - 0.03, z, WIDE + 0.02, 0.03, DEEP, { mat: WOOD, ...no, seed: q(i) });
    b.block(x, y + HIGH - 0.02, z, WIDE + 0.02, 0.025, DEEP, { mat: WOOD, ...no, seed: q(i + 9) });
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.block(x + u * w, y, z + v * (d - 0.015), 0.028, HIGH, 0.028, { mat: WOOD, ...no, seed: q(i + u + v) }); // prettier-ignore
    b.block(x, y, z - d + 0.01, WIDE, HIGH, 0.015, { mat: WOOD, ...no, seed: q(i + 20) });
    const rod = (X, Z, k) => stick(b, [X, y - 0.01, Z], [X + 0.008 * (q(k) - 0.5), y + HIGH - 0.01, Z], 0.006, { mat: STRAW, ...no }, 5); // prettier-ignore
    for (let k = 1; k < 8; k++) rod(x - w + (k * WIDE) / 8, z + d - 0.012, i * 30 + k);
    for (const u of [-1, 1])
      for (let k = 1; k < 6; k++) rod(x + u * w, z - d + (k * DEEP) / 6, i * 30 + 10 + k + u);
    // the little door, tied shut
    for (const h of [0.12, 0.3]) stick(b, [x - w * 0.5, y + h, z + d], [x + w * 0.5, y + h, z + d], 0.007, { mat: STRAW, ...no }, 5); // prettier-ignore
    b.block(x + w * 0.5, y + 0.19, z + d + 0.005, 0.03, 0.04, 0.012, rag(3, { seed: 0.4 }));
    b.block(x - 0.12, y, z + 0.1, 0.08, 0.03, 0.08, { mat: WOOD, ...no, seed: 0.2 }); // water
  }
  for (const y of new Set(l.map(p => p[1]).slice(0, 1)))
    if (y > 0.2) {
      const xs = l.map(p => p[0]),
        a = Math.min(...xs) - WIDE / 2,
        c = Math.max(...xs) + WIDE / 2;
      for (const x of [a + 0.04, c - 0.04]) for (const s of [-1, 1]) b.block(x, -0.2, l[0][2] + s * 0.15, 0.05, y + 0.17, 0.05, { mat: WOOD, ...no, seed: 0.3 }); // prettier-ignore
    }
}
export const THINGS = {
  pigeon: {
    build: b => bird(b, 0, 0, 0),
    grips: [1, -1].map(s => ({ at: [s * 0.055, -0.01, 0.035], way: [0, 0, 1], flat: true })),
    end: [0, 0.05, -0.13],
  },
  letter: {
    build(b) {
      drum(b, [-0.022, 0, 0], [0.022, 0, 0], 0.007, rag(5, { seed: 0.4 }), 6);
      b.block(0, -0.004, 0.006, 0.008, 0.009, 0.006, rag(3));
    },
    grips: [{ at: [0, 0, 0], r: 0.007 }],
    end: [0, 0, 0.02],
  },
};
export const USES = {
  // the bird under the left hand, and the thread round its leg with the right, which takes some patience
  tiesletter: { long: 4.6, lean: 0.14, things: [
    { thing: 'pigeon', hands: [0, -1], keys: [{ u: 0, end: [0.05, 1.18, 0.4], from: [-0.09, 1.1, 0.3], face: UP }, { u: 0.55, end: [0.06, 1.2, 0.4], from: [-0.09, 1.1, 0.3] }] },
    { thing: 'letter', hands: [1], keys: [
      { u: 0, end: [0.03, 1.03, 0.36], from: [0.1, 1.04, 0.3], face: UP },
      { u: 0.2, end: [-0.02, 1.02, 0.37], from: [0.08, 1.0, 0.31] },
      { u: 0.4, end: [0.03, 1.06, 0.38], from: [0.12, 1.06, 0.32] },
      { u: 0.62, end: [-0.02, 1.0, 0.36], from: [0.08, 1.02, 0.3] },
      { u: 0.8, end: [0.05, 1.05, 0.38], from: [0.13, 1.04, 0.32] },
    ] },
  ] }, // prettier-ignore
  // held out for a moment, down, and up into the air
  letsgo: { long: 2.8, once: true, lean: 0.02, things: [{ thing: 'pigeon', when: [0, 0.5], keys: [
    { u: 0, end: [0, 1.16, 0.44], from: [0, 1.1, 0.2], face: UP },
    { u: 0.2, end: [0, 1.0, 0.44], from: [0, 0.96, 0.2], face: UP },
    { u: 0.5, end: [0, 1.86, 0.52], from: [0, 1.74, 0.3], face: UP },
    { u: 0.64, end: [0, 1.9, 0.5], from: [0, 1.76, 0.3], face: UP },
    { u: 1, end: [0, 1.3, 0.42], from: [0, 1.2, 0.2], face: UP },
  ] }] }, // prettier-ignore
  // one of them looked over: a wing, a foot, and how heavy it is
  holdsbird: { long: 6, lean: 0.06, things: [{ thing: 'pigeon', keys: [
    { u: 0, end: [0.03, 1.2, 0.42], from: [0, 1.12, 0.22], face: UP },
    { u: 0.35, end: [-0.05, 1.24, 0.42], from: [0, 1.14, 0.22] },
    { u: 0.6, end: [0.02, 1.32, 0.44], from: [0, 1.2, 0.24] },
    { u: 0.8, end: [0.05, 1.22, 0.42], from: [0, 1.13, 0.22] },
  ] }] }, // prettier-ignore
};
