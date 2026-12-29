// What whoever keeps bees works with: an empty hive of straw rope, carried by its rim, and a clay pot with a hole in it and something damp smouldering inside. Entries for
// THINGS in held.js and USES in uses.js, where the form of both is explained. The pot came long before the bellows: https://www.beekeepclub.com/medieval-beekeeping/
import { WOOD, DAUB, STRAW } from './homes.js';
import { drum } from './homestead.js';
import { stick } from './goods.js';

const no = { solid: false },
  FWD = [0, 0, 1],
  DOWN = [0, -1, 0];
// foot: the middle of its rim
export function skep(b, x, y, z, k = 1) {
  const R = [0.2, 0.215, 0.21, 0.195, 0.165, 0.125, 0.07];
  R.forEach((r, i) => drum(b, [x, y + i * 0.05 * k, z], [x, y + (i + 1) * 0.052 * k, z], r * k, { mat: STRAW, ...no, seed: 0.3 + 0.08 * (i % 3), thin: 1 }, 11)); // prettier-ignore
}
export const THINGS = {
  skep: {
    build: b => skep(b, 0, -0.16, 0),
    grips: [1, -1].map(s => ({ at: [s * 0.21, -0.08, 0], way: [0, -1, 0], flat: true })),
    end: [0, 0, 0],
  },
  smoker: {
    build(b) {
      drum(b, [0, -0.09, 0], [0, 0.0, 0], 0.075, { mat: DAUB, ...no, seed: 0.3, thin: 1.15 }, 9);
      drum(b, [0, 0.0, 0], [0, 0.075, 0], 0.086, { mat: DAUB, ...no, seed: 0.4, thin: 0.45 }, 9);
      drum(b, [0, 0.02, 0.05], [0, 0.05, 0.16], 0.02, { mat: DAUB, ...no, seed: 0.35, thin: 0.8 }, 6);
      stick(b, [0, -0.02, -0.07], [0, 0.0, -0.17], 0.016, { mat: WOOD, ...no });
    },
    grips: [{ at: [0, -0.01, -0.13], way: [0, 0, 1], r: 0.017 }],
    end: [0, 0.05, 0.17],
  },
};
export const USES = {
  skep: { long: 1, walks: true, lean: -0.05, things: [{ thing: 'skep', keys: [
    { u: 0, end: [0, 1.02, 0.36], from: [0, 0, 0.36], face: FWD },
  ] }] }, // prettier-ignore
  // held up under a bough, and given a shake
  catchswarm: { long: 4, lean: -0.08, things: [{ thing: 'skep', keys: [
    { u: 0, end: [0, 1.62, 0.42], from: [0, 2.6, 0.42], face: FWD },
    { u: 0.45, end: [0.02, 1.7, 0.44], from: [0, 2.7, 0.44], face: FWD },
    { u: 0.5, end: [-0.02, 1.62, 0.42], from: [0, 2.6, 0.42], face: FWD },
    { u: 0.55, end: [0.02, 1.7, 0.44], from: [0, 2.7, 0.44], face: FWD },
    { u: 0.62, end: [0, 1.62, 0.42], from: [0, 2.6, 0.42], face: FWD },
  ] }] }, // prettier-ignore
  // the pot goes slowly from side to side before the way in
  smokebees: { long: 5, lean: 0.24, rests: 0.12, things: [{ thing: 'smoker', hands: [1], keys: [
    { u: 0, end: [0.16, 0.92, 0.66], from: [0.2, 0.86, 0.2], face: DOWN },
    { u: 0.3, end: [-0.08, 0.86, 0.72], from: [0.08, 0.84, 0.2], face: DOWN },
    { u: 0.55, end: [0.05, 0.98, 0.7], from: [0.14, 0.86, 0.2], face: DOWN },
    { u: 0.8, end: [0.22, 0.88, 0.64], from: [0.24, 0.86, 0.2], face: DOWN },
  ] }] }, // prettier-ignore
};
