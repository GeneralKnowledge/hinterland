// The tools and loads of people who live off the land, and how each is used: entries for THINGS in held.js and USES in uses.js, where the form of both
// is explained. Reaping, threshing, winnowing, grinding, baking, milking, ploughing, drawing water, and what is carried from one of them to the next.
import { WOOD, IRON, STRAW, DAUB } from './homes.js';
import { TOOLS, drum, wicker } from './homestead.js';
import { stick, put } from './goods.js';
import { hash } from './random.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  cord = { ...T, seed: 0.05 }, // twisted straw
  D = { mat: DAUB, ...no },
  FWD = [0, 0, 1],
  DOWN = [0, -1, 0],
  UP = [0, 1, 0],
  shaft = (b, a, c, r) => drum(b, [0, a, 0], [0, c, 0], r, { ...w, thin: 0.9 }, 6),
  line = (b, l, r, o) => l.slice(1).forEach((q, i) => stick(b, l[i], q, r, o)),
  // ears and straw, tied in the middle, along z: the ears at -z
  sheaf = (b, k = 1) => {
    drum(b, [0, 0, 0.5 * k], [0, 0, 0.02], 0.15 * k, { ...T, course: 0.2, thin: 0.55, seed: 0.2 });
    drum(b, [0, 0, 0.03], [0, 0, -0.02], 0.09 * k, cord, 6);
    drum(b, [0, 0, 0.02], [0, 0, -0.4 * k], 0.085 * k, { ...T, course: 0.2, thin: 1.9, seed: 0.6 });
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7,
        r = 0.05 + 0.11 * hash(i, 1, 1961);
      stick(b, [Math.cos(a) * r, Math.sin(a) * r, -0.3 * k], [Math.cos(a) * r * 1.7, Math.sin(a) * r * 1.7 - 0.03, -0.62 * k], 0.013, { ...T, thin: 1.3, seed: 0.8 }); // prettier-ignore
    }
  };

export const THINGS = {
  // Nothing to be seen, only a place for a hand: a rope, a teat, the peg of a millstone. Whoever draws the rest puts it where the use says.
  hold: { bare: true, grips: [{ at: [0, 0, 0], r: 0.014 }], end: [0, 0, 0] },
  sickle: {
    build(b) {
      drum(b, [0, -0.065, 0], [0, 0.065, 0], 0.0145, w, 6);
      const l = [[0, 0.065, 0], [0, 0.13, 0.035], [0, 0.22, 0.05], [0, 0.31, 0.02], [0, 0.37, -0.06], [0, 0.38, -0.15], [0, 0.345, -0.235], [0, 0.29, -0.29]]; // prettier-ignore
      for (let i = 1; i < l.length; i++) stick(b, l[i - 1], l[i], 0.012 - i * 0.001, { ...I, thin: 0.9 });
    },
    grips: [{ at: [0, 0, 0], r: 0.0145 }],
    end: [0, 0.36, -0.1],
  },
  // what the other hand has hold of while the sickle comes round
  stalks: {
    build(b) {
      for (let i = 0; i < 11; i++) {
        const h = q => hash(i, q, 1962),
          x = 0.03 * (h(1) - 0.5),
          z = 0.03 * (h(2) - 0.5);
        stick(b, [x * 3, -0.42, z * 3], [x, 0, z], 0.006, { ...T, seed: 0.3 });
        stick(b, [x, 0, z], [x * 6, 0.4 + 0.1 * h(3), z * 6], 0.006, { ...T, seed: 0.3 });
        stick(b, [x * 6, 0.38 + 0.1 * h(3), z * 6], [x * 7.5, 0.5 + 0.1 * h(3), z * 7.5], 0.013, { ...T, thin: 0.7, seed: 0.8 }); // prettier-ignore
      }
    },
    grips: [{ at: [0, 0, 0], r: 0.025 }],
    end: [0, -0.3, 0],
  },
  scythe: {
    // the pole along y; two short handles stand out from it to where the mower is, the blade goes off to the left at the foot
    build(b) {
      line(b, [[0, -0.44, 0.02], [0, -0.3, 0], [0, 0.3, 0], [0, 0.82, 0.05]], 0.016); // prettier-ignore
      stick(b, [0, -0.32, 0], [0, -0.32, 0.17], 0.013);
      stick(b, [0, 0.12, 0], [0, 0.12, 0.17], 0.013);
      for (let i = 0; i < 5; i++) {
        const at = q => [-0.02 - 0.16 * q, 0.83 - 0.012 * q * q + 0.02 * q, 0.05 - 0.035 * q + 0.011 * q * q];
        stick(b, at(i), at(i + 1), 0.02 - 0.003 * i, { ...I, thin: 0.85 });
      }
    },
    grips: [
      { at: [0, 0.12, 0.12], way: [0, 0, -1], r: 0.014 },
      { at: [0, -0.32, 0.12], way: [0, 0, -1], r: 0.014 },
    ],
    end: [-0.3, 0.83, 0.02],
  },
  flail: {
    build(b) {
      shaft(b, -0.62, 0.78, 0.0155);
      drum(b, [0, 0.74, 0], [0, 0.79, 0], 0.021, cord, 6);
    },
    grips: [
      { at: [0, 0, 0], r: 0.0155, free: [-0.15, 0.2] },
      { at: [0, -0.42, 0], r: 0.0155, free: [-0.14, 0.2] },
    ],
    end: [0, 0.79, 0],
  },
  // the part of a flail that does the beating, tied to the end of the other by a thong
  swipple: {
    build(b) {
      stick(b, [0, 0, 0], [0, 0.07, 0], 0.007, cord);
      drum(b, [0, 0.06, 0], [0, 0.66, 0], 0.024, { ...w, thin: 1.15, seed: 0.7 }, 6);
    },
    grips: [],
    end: [0, 0, 0],
  },
  fork: {
    build(b) {
      shaft(b, -0.7, 0.62, 0.0155);
      for (const s of [-1, 1])
        line(b, [[0, 0.6, 0], [s * 0.075, 0.68, 0], [s * 0.085, 0.86, -0.03], [s * 0.075, 1.0, -0.09]], 0.0095); // prettier-ignore
    },
    grips: [
      { at: [0, 0, 0], r: 0.0155, free: [-0.2, 0.3] },
      { at: [0, -0.45, 0], r: 0.0155, free: [-0.14, 0.2] },
    ],
    end: [0, 0.94, -0.05],
  },
  // a wad of hay or straw on the end of a fork
  wad: {
    build(b) {
      for (let i = 0; i < 7; i++) {
        const h = q => hash(i, q, 1963);
        b.block(0.22 * (h(1) - 0.5), -0.1 + 0.12 * h(2), 0.22 * (h(3) - 0.5), 0.34, 0.12, 0.3, { ...T, yaw: i, pitch: 0.7 * (h(4) - 0.5), tx: 0.6, tz: 0.6, seed: h(5) }); // prettier-ignore
      }
    },
    grips: [],
    end: [0, 0, 0],
  },
  // a wooden trough on a strap, at the hip, with the seed in it
  seedlip: {
    build(b) {
      drum(b, [0, -0.1, 0], [0, 0.07, 0], 0.17, { ...w, thin: 1.12 }, 10);
      drum(b, [0, 0.03, 0], [0, 0.055, 0], 0.172, { ...T, thin: 0.9, seed: 0.8 }, 10);
      stick(b, [-0.12, 0.06, 0.13], [0.06, 0.52, 0.08], 0.011, cord);
      stick(b, [0.06, 0.52, 0.08], [0.24, 0.5, 0.3], 0.011, cord);
    },
    grips: [{ at: [-0.16, 0.0, -0.08], way: [0, 1, 0], r: 0.02 }],
    end: [0, 0, 0],
  },
  // a handful of grain, and some of it in the air
  grain: {
    build(b) {
      for (let i = 0; i < 9; i++) {
        const h = q => hash(i, q, 1964);
        b.block(0.05 * (h(1) - 0.5), 0.04 + 0.03 * h(2), 0.05 * (h(3) - 0.5), 0.012, 0.012, 0.018, { ...T, yaw: i, seed: 0.9 }); // prettier-ignore
      }
    },
    grips: [{ at: [0, 0, 0], way: [0, 1, 0], r: 0.03 }],
    end: [0, 0, 0],
  },
  // wide and shallow: the corn is thrown up from it and the wind has the chaff
  fan: {
    build(b) {
      wicker(put(b, 0, -0.03, 0), 1, 0.3, 0.09);
      drum(b, [0, -0.01, 0], [0, 0.03, 0], 0.27, { ...T, thin: 1.02, seed: 0.8 }, 10);
    },
    grips: [1, -1].map(s => ({ at: [s * 0.33, 0.03, 0], way: [0, 0, -1], r: 0.016 })),
    end: [0, 0, 0],
  },
  sheaf: {
    build: b => sheaf(b),
    grips: [{ at: [0.02, 0.09, -0.05], way: [0.2, 1, -0.2], flat: true }],
    end: [0, 0, 0],
  },
  // loaves go in and come out on it
  peel: {
    build(b) {
      shaft(b, -0.55, 0.85, 0.016);
      b.block(0, 0.83, 0, 0.26, 0.34, 0.016, w);
      for (const [x, y] of [[-0.06, 0.93], [0.06, 1.07]]) drum(b, [x, y, -0.075], [x, y, -0.005], 0.062, { ...D, thin: 1.25, seed: 0.4 }); // prettier-ignore
    },
    grips: [
      { at: [0, 0, 0], r: 0.016, free: [-0.2, 0.4] },
      { at: [0, -0.4, 0], r: 0.016, free: [-0.12, 0.2] },
    ],
    end: [0, 1.0, 0],
  },
  // across both shoulders, a bucket on each side, and a hand on each rope so that they do not swing
  yoke: {
    build(b) {
      line(b, [[-0.68, 0.0, 0], [-0.24, 0.035, 0], [0.24, 0.035, 0], [0.68, 0.0, 0]], 0.026); // prettier-ignore
      for (const s of [-1, 1]) {
        stick(b, [s * 0.62, 0, 0], [s * 0.62, -0.52, 0], 0.007, cord);
        TOOLS.bucket(put(b, s * 0.62, -0.52, 0));
      }
    },
    grips: [1, -1].map(s => ({ at: [s * 0.62, -0.28, 0], way: [0, 1, 0], r: 0.012, free: [-0.1, 0.12] })),
    end: [0, 0, 0],
  },
  // sticks from the wood, on the back, held by a rope over each shoulder
  faggot: {
    build(b) {
      for (let i = 0; i < 17; i++) {
        const h = q => hash(i, q, 1965),
          a = i * 2.4,
          r = 0.035 * Math.sqrt(i) + 0.01,
          [x, y] = [Math.cos(a) * r, Math.sin(a) * r * 1.1];
        stick(b, [-0.55 + 0.14 * h(1), y + 0.03 * h(2), x + 0.33], [0.5 + 0.22 * h(3), y * 1.2 + 0.05 * h(4), x * 1.1 + 0.33], 0.013 + 0.012 * h(5), { ...w, seed: h(6) }); // prettier-ignore
      }
      for (const s of [-1, 1]) {
        drum(b, [s * 0.24 - 0.012, 0, 0.33], [s * 0.24 + 0.012, 0, 0.33], 0.17, cord, 8);
        line(b, [[s * 0.2, 0.17, 0.3], [s * 0.15, 0.26, 0.05], [s * 0.14, 0.18, -0.13], [s * 0.13, 0.02, -0.19]], 0.011, cord); // prettier-ignore
      }
    },
    grips: [1, -1].map(s => ({ at: [s * 0.13, 0.05, -0.185], way: [0, 1, 0], r: 0.012 })),
    end: [0, 0, 0],
  },
  crook: {
    build(b) {
      shaft(b, -0.42, 1.12, 0.0145);
      line(b, [[0, -0.42, 0], [0, -0.52, 0.02], [0, -0.6, -0.03], [0, -0.61, -0.11], [0, -0.55, -0.16], [0, -0.49, -0.13]], 0.011); // prettier-ignore
    },
    grips: [{ at: [0, 0, 0], r: 0.0145, free: [-0.1, 0.1] }],
    end: [0, 1.12, 0],
  },
  net: {
    build(b) {
      const n = 7,
        at = (i, j) => [-0.42 + (i / n) * 0.84, 0.02 - 0.62 * (j / n) - 0.09 * Math.sin((i / n) * 3.14) * (1 - j / n), -0.02 - 0.16 * Math.sin((j / n) * 2.6)]; // prettier-ignore
      for (let i = 0; i <= n; i++)
        for (let j = 0; j < n; j++) {
          stick(b, at(i, j), at(Math.min(n, i + (j % 2)), j + 1), 0.0035, { ...cord, thin: 1 });
          if (i < n) stick(b, at(i, j), at(i + 1, j), j ? 0.003 : 0.006, { ...cord, thin: 1 });
        }
    },
    grips: [{ at: [-0.08, -0.05, -0.02], way: [1, 0, 0], r: 0.014 }],
    end: [0, 0, 0],
  },
  needle: {
    build: b => b.block(0, -0.05, 0, 0.018, 0.2, 0.005, w),
    grips: [{ at: [0, -0.02, 0], r: 0.01 }],
    end: [0, 0.15, 0],
  },
  // a blade with a handle at each end, for hides and for bark
  scraper: {
    build(b) {
      stick(b, [-0.17, 0, 0], [0.17, 0, 0], 0.011, { ...I, thin: 1 });
      b.block(0, -0.03, 0, 0.3, 0.04, 0.005, I);
      for (const s of [-1, 1]) drum(b, [s * 0.16, 0, 0], [s * 0.28, 0, 0], 0.015, w, 6);
    },
    grips: [1, -1].map(s => ({ at: [s * 0.22, 0, 0], way: [1, 0, 0], r: 0.015 })),
    end: [0, -0.03, 0],
  },
  // stands on its share, which is at 0; two handles behind, the beam ahead to where the oxen are
  plough: {
    build(b) {
      line(b, [[0, 0.3, 0.42], [0, 0.42, -0.2], [0, 0.55, -1.5]], 0.038); // prettier-ignore
      // the pole goes up between two oxen, to the beam that lies on both their necks
      stick(b, [0, 0.5, -1.35], [0, 1.24, -3.32], 0.032);
      line(b, [[-0.86, 1.3, -3.3], [-0.5, 1.37, -3.32], [0, 1.29, -3.34], [0.5, 1.37, -3.32], [0.86, 1.3, -3.3]], 0.05); // prettier-ignore
      for (const s of [-0.72, -0.3, 0.3, 0.72]) stick(b, [s, 1.33, -3.31], [s, 0.86, -3.27], 0.014);
      b.hex([[-0.05, -0.12, 0.3], [0.03, -0.12, 0.3], [0.004, -0.12, -0.24], [-0.004, -0.12, -0.24], [-0.05, 0.1, 0.3], [0.03, 0.1, 0.3], [0.004, -0.08, -0.24], [-0.004, -0.08, -0.24]], I); // prettier-ignore
      b.block(0.07, -0.04, 0.24, 0.02, 0.26, 0.5, { ...w, yaw: -0.35 });
      stick(b, [0, 0.38, -0.32], [0, -0.1, -0.4], 0.014, { ...I, thin: 0.6 });
      for (const s of [-1, 1]) line(b, [[s * 0.03, 0.02, 0.28], [s * 0.18, 0.5, 0.72], [s * 0.27, 0.82, 1.12]], 0.021); // prettier-ignore
    },
    grips: [1, -1].map(s => ({ at: [s * 0.255, 0.77, 1.05], way: [s * 0.17, 0.6, 0.78], r: 0.02, either: true })), // prettier-ignore
    end: [0, 0, 0],
  },
};

// Two fists that draw a band together round something nobody has to hold.
const tying = (thing, end, from) => [
  ...[1, -1].map(s => ({
    thing: 'hold',
    hands: [s],
    keys: [
      { u: 0, end: [s * 0.1, 0.72, 0.42], from: [s * 0.1, 0, 0.42], face: FWD },
      { u: 0.45, end: [s * 0.24, 0.78, 0.38], from: [s * 0.24, 0, 0.38] },
      { u: 0.7, end: [s * 0.06, 0.68, 0.46], from: [s * 0.06, 0, 0.46] },
    ],
  })),
  { thing, hands: [], keys: [{ u: 0, end, from, face: FWD }] },
];
export const USES = {
  // bent low; the left hand gathers a handful, the sickle comes round behind it, and both lay it down to the side
  reap: { long: 2.7, lean: 0.62, most: 1.05, rests: 0.12, things: [
    { thing: 'sickle', hands: [1], keys: [
      { u: 0, end: [0.36, 0.3, 0.72], from: [0.42, 0.52, 0.42], face: [-1, 0, 0.1] },
      { u: 0.2, end: [0.3, 0.2, 0.86], from: [0.42, 0.46, 0.56], face: [-1, 0, 0] },
      { u: 0.42, end: [-0.04, 0.2, 0.68], from: [0.24, 0.43, 0.52], face: [-0.8, 0, -0.6] },
      { u: 0.55, end: [0.04, 0.4, 0.56], from: [0.26, 0.58, 0.36], face: [-1, 0, -0.2] },
      { u: 0.8, end: [0.28, 0.45, 0.62], from: [0.38, 0.64, 0.36], face: [-1, 0, 0.1] },
    ] },
    { thing: 'stalks', hands: [-1], keys: [
      { u: 0, end: [-0.05, 0.28, 0.84], from: [-0.07, 0.62, 0.72], face: FWD },
      { u: 0.24, end: [-0.02, 0.24, 0.8], from: [-0.03, 0.55, 0.74] },
      { u: 0.42, end: [-0.04, 0.24, 0.76], from: [-0.05, 0.55, 0.68] },
      { u: 0.56, end: [-0.12, 0.46, 0.68], from: [-0.18, 0.76, 0.52] },
      { u: 0.76, end: [-0.42, 0.3, 0.8], from: [-0.4, 0.5, 0.5] },
      { u: 0.86, end: [-0.36, 0.36, 0.8], from: [-0.34, 0.62, 0.56] },
    ] },
  ] }, // prettier-ignore
  mow: { long: 2.5, lean: 0.2, rests: 0.1, things: [{ thing: 'scythe', keys: [
    { u: 0, end: [0.62, 0.09, 0.95], from: [0.32, 1.12, 0.42], face: [0.5, 0, 1] },
    { u: 0.12, end: [0.7, 0.06, 0.92], from: [0.34, 1.12, 0.4] },
    { u: 0.48, end: [-0.5, 0.05, 1.0], from: [-0.04, 1.1, 0.42], face: [-0.7, 0, 1] },
    { u: 0.58, end: [-0.52, 0.1, 0.98], from: [-0.06, 1.12, 0.4] },
  ] }] }, // prettier-ignore
  thresh: { long: 1.75, lean: 0.12, rests: 0.12, things: [
    { thing: 'flail', keys: [
      { u: 0, end: [0.08, 0.42, 1.12], from: [0.06, 0.98, 0.3], face: DOWN },
      { u: 0.12, end: [0.08, 0.5, 1.12], from: [0.06, 1.0, 0.3] },
      { u: 0.5, end: [0.18, 2.0, 0.55], from: [0.1, 1.22, 0.3], face: FWD },
      { u: 0.64, end: [0.2, 2.06, 0.34], from: [0.1, 1.28, 0.28] },
      { u: 0.86, end: [0.08, 0.38, 1.12], from: [0.06, 0.96, 0.32], face: DOWN, hit: true },
    ] },
    { thing: 'swipple', hands: [0, 0], tied: 0, keys: [
      { u: 0, end: [0, -0.42, 0.9], from: [0, 0, 0], face: DOWN },
      { u: 0.14, end: [0, -0.7, 0.6], from: [0, 0, 0] },
      { u: 0.42, end: [0, -1, 0.1], from: [0, 0, 0], face: FWD },
      { u: 0.62, end: [0.1, -0.5, -0.8], from: [0, 0, 0] },
      { u: 0.76, end: [0, 0.75, -0.5], from: [0, 0, 0] },
      { u: 0.86, end: [0, -0.4, 0.92], from: [0, 0, 0], face: DOWN, hit: true },
    ] },
  ] }, // prettier-ignore
  // a forkful is taken up from the ground and thrown onto a stack or a cart
  pitch: { long: 3.1, lean: 0.12, rests: 0.18, things: [
    { thing: 'fork', keys: [
      { u: 0, end: [0.05, 0.12, 1.22], from: [0.0, 0.95, 0.35], face: DOWN },
      { u: 0.18, end: [0.05, 0.1, 1.36], from: [0.0, 0.86, 0.5] },
      { u: 0.3, end: [0.05, 0.5, 1.4], from: [0.0, 0.92, 0.35], face: [0, 0, -1] },
      { u: 0.55, end: [0.3, 2.05, 1.1], from: [0.12, 1.12, 0.36], face: [0, 0.4, -1] },
      { u: 0.64, end: [0.32, 2.15, 1.2], from: [0.12, 1.2, 0.42], face: [0, -0.5, 1] },
      { u: 0.84, end: [0.2, 1.0, 1.3], from: [0.05, 1.05, 0.36], face: [0, -1, 0.4] },
    ] },
    { thing: 'wad', hands: [0, 0], tied: 0, when: [0.16, 0.62], keys: [{ u: 0, end: [0, 1, 0], from: [0, 0, 0], face: FWD }] },
  ] }, // prettier-ignore
  // along the furrow, a cast of the right hand to every other step
  sow: { long: 1.9, walks: true, lean: 0.02, things: [
    { thing: 'seedlip', hands: [-1], keys: [{ u: 0, end: [-0.14, 1.0, 0.27], from: [-0.14, 0, 0.27], face: FWD }] },
    { thing: 'grain', hands: [1], keys: [
      { u: 0, end: [-0.02, 1.09, 0.31], from: [0.04, 0.6, 0.2], face: FWD },
      { u: 0.16, end: [0.0, 1.08, 0.32], from: [0.06, 0.6, 0.2] },
      { u: 0.44, end: [0.36, 1.12, 0.36], from: [0.1, 0.9, 0.0] },
      { u: 0.62, end: [0.56, 1.2, 0.2], from: [0.1, 1.0, -0.1] },
      { u: 0.8, end: [0.4, 1.16, 0.3], from: [0.1, 0.8, 0.0] },
    ] },
  ] }, // prettier-ignore
  // a handful out of a bag for whatever comes running
  scatter: { long: 2.6, lean: 0.1, rests: 0.3, things: [
    { thing: 'seedlip', hands: [-1], keys: [{ u: 0, end: [-0.16, 0.98, 0.27], from: [-0.16, 0, 0.27], face: FWD }] },
    { thing: 'grain', hands: [1], keys: [
      { u: 0, end: [-0.04, 1.07, 0.31], from: [0.04, 0.6, 0.2], face: FWD },
      { u: 0.3, end: [-0.02, 1.06, 0.32], from: [0.06, 0.6, 0.2] },
      { u: 0.55, end: [0.3, 0.9, 0.56], from: [0.1, 0.9, 0.1] },
      { u: 0.68, end: [0.36, 0.98, 0.56], from: [0.1, 0.9, 0.1] },
    ] },
  ] }, // prettier-ignore
  winnow: { long: 1.5, lean: 0.06, rests: 0.15, things: [{ thing: 'fan', keys: [
    { u: 0, end: [0, 0.96, 0.44], from: [0, 0, 0.44], face: FWD },
    { u: 0.3, end: [0, 0.9, 0.42], from: [0, 0, 0.36] },
    { u: 0.5, end: [0, 1.22, 0.5], from: [0, 0.3, 0.72] },
    { u: 0.7, end: [0, 1.04, 0.46], from: [0, 0, 0.44] },
  ] }] }, // prettier-ignore
  // a hand mill 0.5 m high: one hand goes round with the peg, the other drops corn into the eye of the stone
  grind: { long: 1.5, lean: 0.3, most: 0.8, high: 0.62, rests: 0.1, things: [
    { thing: 'hold', hands: [1], keys: [
      { u: 0, end: [0.19, 0.62, 0.62], from: [0.19, 0, 0.62], face: FWD },
      { u: 0.25, end: [0, 0.62, 0.81], from: [0, 0, 0.81] },
      { u: 0.5, end: [-0.19, 0.62, 0.62], from: [-0.19, 0, 0.62] },
      { u: 0.75, end: [0, 0.62, 0.43], from: [0, 0, 0.43] },
    ] },
  ], on: [null, { at: [-0.24, 0.8, 0.42], flat: [0, 1, 0] }] }, // prettier-ignore
  // the mouth of the oven is 1.1 m in front of them
  bake: { long: 5.2, lean: 0.12, high: 0.95, rests: 0.25, things: [{ thing: 'peel', keys: [
    { u: 0, end: [0.03, 1.0, 1.15], from: [0.05, 1.04, 0.2], face: UP },
    { u: 0.24, end: [0.0, 0.94, 1.95], from: [0.05, 1.0, 0.8] },
    { u: 0.36, end: [0.0, 0.93, 1.92], from: [0.05, 0.98, 0.8] },
    { u: 0.62, end: [0.03, 1.0, 1.1], from: [0.05, 1.04, 0.15] },
    { u: 0.8, end: [0.03, 1.02, 1.1], from: [0.05, 1.04, 0.15] },
  ] }] }, // prettier-ignore
  // on a low stool against her side, a hand going down as the other comes up
  milk: { long: 0.95, seat: true, clip: 'sitting-idle', lean: 0.42, rests: 0.1, things: [1, -1].map(s => (
    { thing: 'hold', hands: [s], keys: [
      { u: 0, end: [s * 0.075, 0.6 + s * 0.03, 0.6], from: [s * 0.075, 0, 0.6], face: FWD },
      { u: 0.5, end: [s * 0.075, 0.6 - s * 0.03, 0.6], from: [s * 0.075, 0, 0.6] },
    ] })) }, // prettier-ignore
  // hand over hand on the rope of a well
  draw: { long: 1.7, lean: 0.14, things: [0, 1].map(i => (
    { thing: 'hold', hands: [i ? -1 : 1], keys: [
      { u: i ? 0 : 0.5, end: [0.015, 0.98, 0.55], from: [0.015, 0, 0.55], face: FWD },
      { u: i ? 0.12 : 0.62, end: [i ? -0.09 : 0.1, 1.05, 0.46], from: [0.02, 0, 0.5] },
      { u: i ? 0.4 : 0.9, end: [0.015, 1.5, 0.55], from: [0.015, 0, 0.55] },
    ].sort((a, b) => a.u - b.u) })) }, // prettier-ignore
  mend: { long: 2.2, seat: true, clip: 'sitting-idle', lean: 0.24, rests: 0.16, things: [
    { thing: 'net', hands: [-1], keys: [{ u: 0, end: [0.0, 0.92, 0.4], from: [0, 0, 0.4], face: FWD }] },
    { thing: 'needle', hands: [1], keys: [
      { u: 0, end: [0.03, 0.9, 0.42], from: [0.2, 0.92, 0.36], face: UP },
      { u: 0.35, end: [-0.02, 0.86, 0.42], from: [0.16, 0.82, 0.38] },
      { u: 0.7, end: [0.2, 1.06, 0.4], from: [0.33, 1.0, 0.3] },
    ] },
  ] }, // prettier-ignore
  // down a beam or a trunk that leans towards them, 0.95 m high at the near end
  scrape: { long: 1.6, lean: 0.4, most: 0.95, rests: 0.18, things: [{ thing: 'scraper', keys: [
    { u: 0, end: [0, 0.94, 0.46], from: [0, 0, 0.36], face: [0, -0.4, 1] },
    { u: 0.45, end: [0, 0.68, 0.76], from: [0, 0, 0.6] },
    { u: 0.55, end: [0, 0.72, 0.76], from: [0, 0, 0.6] },
  ] }] }, // prettier-ignore
  // both hands about something at the height of the hips: a knot, a load on a cart, a basket on a stall
  tie: { long: 1.9, lean: 0.22, high: 0.85, rests: 0.25, things: [1, -1].map(s => (
    { thing: 'hold', hands: [s], keys: [
      { u: 0, end: [s * 0.07, 0.87, 0.46], from: [s * 0.07, 0, 0.46], face: FWD },
      { u: 0.45, end: [s * 0.2, 0.93, 0.42], from: [s * 0.2, 0, 0.42] },
      { u: 0.7, end: [s * 0.04, 0.84, 0.5], from: [s * 0.04, 0, 0.5] },
    ] })) }, // prettier-ignore
  // the band round a sheaf that stands in front of them, or round a bundle of sticks
  bind: {
    long: 1.9,
    lean: 0.3,
    high: 0.72,
    rests: 0.25,
    things: tying('sheaf', [0, 0.62, 0.46], [0.04, -0.6, 0.4]),
  },
  bundle: {
    long: 2.1,
    lean: 0.34,
    high: 0.7,
    rests: 0.25,
    things: tying('faggot', [0, 0.5, 0.5], [0, -0.6, 0.42]),
  },
  // ---- carried
  sheaf: { long: 1, walks: true, lean: 0.08, things: [{ thing: 'sheaf', hands: [1], keys: [
    { u: 0, end: [0.29, 1.56, -0.04], from: [0.29, 0, -0.12], face: FWD },
  ] }] }, // prettier-ignore
  yoke: { long: 1, walks: true, lean: 0.05, things: [{ thing: 'yoke', keys: [
    { u: 0, end: [0, 1.47, -0.06], from: [0, 0, -0.06], face: FWD },
  ] }] }, // prettier-ignore
  faggot: { long: 1, walks: true, lean: 0.24, things: [{ thing: 'faggot', keys: [
    { u: 0, end: [0, 1.24, 0.06], from: [0, 0, -0.24], face: FWD },
  ] }] }, // prettier-ignore
  crook: { long: 1.1, walks: true, things: [{ thing: 'crook', hands: [1], keys: [
    { u: 0, end: [0.33, 0.0, 0.42], from: [0.31, 1.1, 0.3], face: FWD },
    { u: 0.3, end: [0.33, 0.0, 0.1], from: [0.31, 1.1, 0.24] },
    { u: 0.6, end: [0.33, 0.16, 0.3], from: [0.31, 1.2, 0.26] },
  ] }] }, // prettier-ignore
  plough: { long: 1.4, walks: true, lean: 0.2, things: [{ thing: 'plough', keys: [
    { u: 0, end: [0.01, 0, 1.42], from: [0.01, -1, 1.42], face: FWD },
    { u: 0.5, end: [-0.01, 0.012, 1.42], from: [-0.03, -1, 1.42] },
  ] }] }, // prettier-ignore
};
