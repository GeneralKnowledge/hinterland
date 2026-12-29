// What soldiers do with a spear while they march: entries for THINGS in held.js and USES in uses.js, which say how both are written. A person's `time` says
// how far into it they are, so that a whole column does it as one.
import { WOOD, IRON } from './homes.js';
import { stick } from './goods.js';

const w = { mat: WOOD, solid: false },
  I = { mat: IRON, solid: false },
  AHEAD = [0, 0, 1];
// Where a standard is held: to the right, how high, in front (standards.js draws it there)
export const CARRY = [0.08, 1, 0.33];
export const THINGS = {
  pike: {
    build(b) {
      stick(b, [0, -0.98, 0], [0, 1.02, 0], 0.0155, w);
      stick(b, [0, 0.96, 0], [0, 1.07, 0], 0.02, I);
      b.hex([[-0.032, 1.07, -0.007], [0.032, 1.07, -0.007], [0.004, 1.3, -0.002], [-0.004, 1.3, -0.002], [-0.032, 1.07, 0.007], [0.032, 1.07, 0.007], [0.004, 1.3, 0.002], [-0.004, 1.3, 0.002]], I); // prettier-ignore
    },
    grips: [
      { at: [0, -0.3, 0], r: 0.0165, free: [-0.35, 0.35] },
      { at: [0, 0.1, 0], r: 0.0165, free: [-0.75, 0.45] },
    ],
    end: [0, 1.3, 0],
  },
  // the pole of a standard: standards.js draws it, so that it is seen from far off too
  standard: {
    bare: true,
    grips: [
      { at: [0, 0.24, 0], r: 0.02 },
      { at: [0, -0.06, 0], r: 0.02 },
    ],
    end: [0, 1.5, 0],
  },
};
const SHOULDER = { end: [0.3, 2.3, -0.72], from: [0.24, 0.92, 0.27], face: AHEAD },
  UPRIGHT = { end: [0.1, 2.6, 0.36], from: [0.1, 0.9, 0.34] },
  LEVEL = { end: [0.05, 1.36, 1.75], from: [0.24, 1.08, 0.1] },
  ALOFT = { end: [0.12, 2.95, 0.3], from: [0.12, 1.2, 0.32] };
export const USES = {
  bears: {
    long: 1,
    walks: true,
    things: [{ thing: 'standard', keys: [{ u: 0, end: [CARRY[0], CARRY[1] + 1.5, CARRY[2]], from: CARRY }] }],
  },
  march: { long: 1, walks: true, things: [{ thing: 'pike', hands: [1], keys: [{ u: 0, ...SHOULDER }] }] },
  // from the shoulder upright, down against whoever is in front, up as high as it goes, and back
  display: { long: 8, together: true, walks: true, things: [{ thing: 'pike', keys: [
    { u: 0, ...SHOULDER },
    { u: 0.07, ...SHOULDER },
    { u: 0.14, ...UPRIGHT },
    { u: 0.27, ...UPRIGHT },
    { u: 0.33, ...LEVEL, hit: true },
    { u: 0.5, ...LEVEL },
    { u: 0.57, ...UPRIGHT },
    { u: 0.64, ...ALOFT, hit: true },
    { u: 0.7, ...UPRIGHT },
    { u: 0.76, ...ALOFT, hit: true },
    { u: 0.83, ...UPRIGHT },
    { u: 0.94, ...SHOULDER },
  ] }] }, // prettier-ignore
};
