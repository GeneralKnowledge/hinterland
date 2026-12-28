// What people eat with and out of, and how, and the pail and stool of whoever milks: entries for THINGS in held.js and USES in uses.js, where the form of
// both is explained. Pottage out of a bowl, a piece of bread on the ground or at a table, a basket with the dinner in it, and a pot stirred by its fire.
import { WOOD, DAUB, STRAW, IRON } from './homes.js';
import { drum, wicker } from './homestead.js';
import { stick, put, rag } from './goods.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  C = { mat: DAUB, ...no },
  T = { mat: STRAW, ...no },
  FWD = [0, 0, 1],
  DOWN = [0, -1, 0],
  crust = (b, x, y, z, s, o) => b.block(x, y, z, 0.2 * s, 0.1 * s, 0.14 * s, { ...T, seed: 0.62, tx: 0.72, tz: 0.6, ...o }); // prettier-ignore

export const THINGS = {
  // pottage in a turned wooden bowl, held from below
  bowlful: {
    build(b) {
      drum(b, [0, -0.055, 0], [0, 0, 0], 0.045, { ...w, thin: 1.8, seed: 0.35 }, 9);
      drum(b, [0, -0.014, 0], [0, -0.004, 0], 0.071, { ...T, seed: 0.3 }, 9);
      for (const [x, z] of [[0.03, 0.02], [-0.035, 0.01], [0.005, -0.035]]) b.block(x, -0.008, z, 0.018, 0.012, 0.018, { ...C, seed: 0.5 + x, yaw: x * 40 }); // prettier-ignore
    },
    grips: [{ at: [-0.03, -0.058, 0.02], way: DOWN, flat: true }],
    end: [0, 0, 0],
  },
  spoon: {
    build(b) {
      stick(b, [0, -0.09, 0], [0, 0.075, 0], 0.006, w);
      b.block(0, 0.07, 0, 0.034, 0.05, 0.014, { ...w, seed: 0.6 });
    },
    grips: [{ at: [0, -0.045, 0], r: 0.007 }],
    end: [0, 0.105, 0],
  },
  // a piece off a loaf, bitten into at the top
  crust: {
    build(b) {
      b.block(0, -0.07, 0, 0.075, 0.12, 0.055, { ...T, seed: 0.62, tx: 0.86, tz: 0.7 });
      b.block(0.008, 0.045, 0, 0.05, 0.025, 0.04, { ...T, seed: 0.2, tx: 0.7 });
    },
    grips: [{ at: [0, -0.03, 0], r: 0.034 }],
    end: [0, 0.065, 0],
  },
  // bread, a cheese and a jug of ale in a basket, a cloth over the edge
  dinner: {
    build(b) {
      wicker(put(b, 0, -0.4, 0), 1, 0.17, 0.2);
      const at = a => [0, -0.2 + Math.sin(a) * 0.2, Math.cos(a) * 0.19];
      for (let i = 0; i < 8; i++) stick(b, at((i * Math.PI) / 8), at(((i + 1) * Math.PI) / 8), 0.009, T);
      crust(b, 0.05, -0.23, 0.05, 1, { yaw: 0.5 });
      crust(b, 0.03, -0.2, -0.05, 0.85, { yaw: -0.4, seed: 0.7 });
      drum(b, [-0.085, -0.32, 0.03], [-0.085, -0.15, 0.03], 0.05, { ...C, thin: 0.7, seed: 0.3 }, 8);
      drum(b, [-0.085, -0.15, 0.03], [-0.085, -0.12, 0.03], 0.02, w, 6);
      b.block(-0.03, -0.215, -0.11, 0.22, 0.012, 0.13, { ...rag(1), yaw: 0.2 });
      b.block(-0.03, -0.31, -0.182, 0.2, 0.1, 0.01, { ...rag(1), yaw: 0.2 });
    },
    grips: [{ at: [0, 0, 0], way: [1, 0, 0], r: 0.011 }],
    end: [0, -0.4, 0],
  },
  // a pail that stands on the ground between their feet, with what is in it so far
  milkpail: {
    build(b) {
      drum(b, [0, -0.27, 0], [0, 0, 0], 0.115, { ...w, thin: 1.15, seed: 0.8 }, 10);
      for (const y of [-0.22, -0.07]) drum(b, [0, y, 0], [0, y + 0.02, 0], 0.122 + 0.01 * (y > -0.1), { mat: IRON, ...no }, 10); // prettier-ignore
      drum(b, [0, -0.03, 0], [0, 0.004, 0], 0.112, { ...C, seed: 0.05 }, 10);
    },
    end: [0, -0.27, 0],
  },
  // what whoever milks sits on: they bring it along
  creepie: {
    build(b) {
      drum(b, [0, -0.05, 0], [0, 0, 0], 0.15, { ...w, seed: 0.4 }, 9);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.094 + 0.5;
        stick(b, [Math.sin(a) * 0.09, -0.03, Math.cos(a) * 0.09], [Math.sin(a) * 0.15, -0.42, Math.cos(a) * 0.15], 0.017, w); // prettier-ignore
      }
    },
    grips: [{ at: [0.13, -0.3, 0], way: [1, 0, 0], r: 0.017 }], // by one of its legs
    end: [0, 0, 0],
  },
  // a pot that stands in the embers, stirred with a stick
  potstick: {
    build: b => stick(b, [0, -0.4, 0], [0, 0.4, 0], 0.011, { ...w, seed: 0.3 }),
    grips: [{ at: [0, -0.3, 0], r: 0.012, free: [-0.06, 0.1] }],
    end: [0, 0.4, 0],
  },
};

const stands = (thing, [x, y, z]) => ({ thing, hands: [], fixed: true, keys: [{ u: 0, end: [x, y, z], from: [x, y - 1, z], face: FWD }] }); // prettier-ignore
const teats = y =>
  [1, -1].map(s => ({
    thing: 'hold',
    hands: [s],
    keys: [
      { u: 0, end: [s * 0.075, y + s * 0.03, 0.56], from: [s * 0.075, 0, 0.56], face: FWD },
      { u: 0.5, end: [s * 0.075, y - s * 0.03, 0.56], from: [s * 0.075, 0, 0.56] },
    ],
  }));
export const USES = {
  // on a low stool against her side, a hand going down as the other comes up
  ...Object.fromEntries(
    // a cow, and a goat or a ewe
    Object.entries({ milk: [0.57, 0.95], milklow: [0.41, 0.8] }).map(([k, [y, long]]) => [
      k,
      { long, seat: true, clip: 'sitting-idle', lean: 0.42, rests: 0.1, things: [...teats(y), stands('milkpail', [0, 0, 0.56]), stands('creepie', [0, 0.42, 0])] }, // prettier-ignore
    ]),
  ),
  // on a seat, the bowl in one hand
  sup: { long: 4.2, seat: true, clip: 'sitting-idle', lean: 0.14, mouth: [0.3, 0.46, 0.6, 0.74], things: [
    { thing: 'bowlful', hands: [-1], still: true, keys: [{ u: 0, end: [-0.02, 0.9, 0.31], from: [-0.02, 0, 0.31], face: FWD }] },
    { thing: 'spoon', hands: [1], level: true, keys: [
      { u: 0, end: [0.0, 0.885, 0.32], from: [0.13, 1.02, 0.3], face: FWD },
      { u: 0.14, end: [-0.04, 0.88, 0.3], from: [0.12, 1.01, 0.3] },
      { u: 0.24, end: [0.0, 0.9, 0.32], from: [0.16, 0.98, 0.32] },
      { u: 0.86, end: [0.02, 0.92, 0.32], from: [0.17, 1.0, 0.32] },
    ] },
  ] }, // prettier-ignore
  // bread out of the hand: on a seat, and on the ground
  bread: { long: 6.2, seat: true, clip: 'sitting-idle', mouth: [0.14, 0.26, 0.42, 0.56], things: [{ thing: 'crust', hands: [1], keys: [
    { u: 0, end: [0.13, 0.8, 0.24], from: [0.15, 0.64, 0.22], face: FWD },
  ] }] }, // prettier-ignore
  munch: { long: 6.6, clip: 'sit-ground-idle', mouth: [0.14, 0.26, 0.42, 0.56], things: [{ thing: 'crust', hands: [1], keys: [
    { u: 0, end: [0.12, 0.52, 0.38], from: [0.16, 0.36, 0.33], face: FWD },
  ] }] }, // prettier-ignore
  // the same sitting on the ground, the bowl on a knee
  supground: { long: 4.4, clip: 'sit-ground-idle', lean: 0.1, mouth: [0.3, 0.46, 0.6, 0.74], things: [
    { thing: 'bowlful', hands: [-1], still: true, keys: [{ u: 0, end: [-0.06, 0.56, 0.32], from: [-0.06, 0, 0.32], face: FWD }] },
    { thing: 'spoon', hands: [1], level: true, keys: [
      { u: 0, end: [-0.04, 0.545, 0.33], from: [0.1, 0.68, 0.31], face: FWD },
      { u: 0.14, end: [-0.08, 0.54, 0.31], from: [0.09, 0.67, 0.31] },
      { u: 0.24, end: [-0.04, 0.56, 0.33], from: [0.13, 0.64, 0.33] },
      { u: 0.86, end: [-0.02, 0.58, 0.33], from: [0.14, 0.66, 0.33] },
    ] },
  ] }, // prettier-ignore
  // before a hearth, bent over the pot: the end goes round in it
  pot: { long: 2.4, lean: 0.3, rests: 0.25, things: [{ thing: 'potstick', hands: [1], keys: [
    { u: 0, end: [0.09, 0.42, 0.72], from: [0.17, 1.0, 0.4], face: FWD },
    { u: 0.25, end: [0.0, 0.42, 0.8], from: [0.14, 1.0, 0.43] },
    { u: 0.5, end: [-0.09, 0.42, 0.72], from: [0.11, 1.0, 0.41] },
    { u: 0.75, end: [0.0, 0.42, 0.64], from: [0.14, 1.0, 0.38] },
  ] }] }, // prettier-ignore
  // ---- carried
  dinner: { walks: true, things: [{ thing: 'dinner', hands: [1], hang: true }] },
  pail: { walks: true, things: [{ thing: 'bucket', hands: [1], hang: true }, { thing: 'creepie', hands: [-1], hang: true }] }, // prettier-ignore
};
// What a household eats out of when it sits on the ground before its door: a pot on three stones, a loaf on a cloth and a jug.
export function spread(b, k = 0) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + k;
    b.block(Math.cos(a) * 0.15, -0.03, Math.sin(a) * 0.15, 0.13, 0.12, 0.11, {
      ...C,
      seed: 0.3 + 0.2 * i,
      yaw: a,
    });
  }
  drum(b, [0, 0.09, 0], [0, 0.17, 0], 0.13, { mat: IRON, ...no, thin: 1.25 }, 10);
  drum(b, [0, 0.17, 0], [0, 0.3, 0], 0.165, { mat: IRON, ...no, thin: 0.9 }, 10);
  drum(b, [0, 0.27, 0], [0, 0.285, 0], 0.142, { ...T, seed: 0.3 }, 10);
  stick(b, [0.05, 0.24, 0.03], [0.2, 0.5, 0.12], 0.01, w);
  const p = put(b, 0.36, 0, 0.12, k);
  p.block(0, 0.004, 0, 0.36, 0.014, 0.3, { ...rag(1 + (Math.floor(k * 7) % 4)), yaw: 0.1 });
  crust(p, -0.04, 0.02, 0.02, 1.1, { yaw: 0.4 });
  drum(p, [0.13, 0.015, -0.06], [0.13, 0.17, -0.06], 0.055, { ...C, thin: 0.7, seed: 0.3 }, 8);
}
