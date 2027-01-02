// Washing and dairy work: what people have in their hands for it (entries for THINGS in held.js and USES in uses.js, where the form of both is
// explained), and what stands about where it is done: washplace(), line(), dairy(), churn(). Linen is soaked with lye in a tub, rubbed on a board in
// the trough, beaten on a block, wrung by two hands and hung up. Milk is warmed in the vat, curdles, is cut and ladled into moulds, pressed under a
// beam with a stone on it, salted, and lies on the shelf until it is ripe.
// Whoever fills a day with it needs to know where people stand: AT.washplace, AT.line and AT.dairy, as [x, z, turned] in the frame of the thing.
import { WOOD, STONE, DAUB, IRON, STRAW, BURNT, THATCH, GLOW } from './homes.js';
import { drum, wicker } from './homestead.js';
import { stick, put, rag, bucket, billets } from './goods.js';
import { hash } from './random.js';

const no = { solid: false },
  W = { mat: WOOD },
  w = { mat: WOOD, ...no },
  s = { mat: STONE, course: -1, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  D = { mat: DAUB, ...no },
  WATER = { ...rag(12), glyph: 0, seed: 0.5 },
  LINEN = [5, 14, 5, 0, 5, 12, 14, 3, 5, 2], // mostly never dyed
  FWD = [0, 0, 1],
  DOWN = [0, -1, 0],
  { sin, cos, PI, min, max, floor } = Math,
  shaft = (b, a, c, r) => drum(b, [0, a, 0], [0, c, 0], r, { ...w, thin: 0.9 }, 6);

// A wheel of cheese lying flat, its foot at y. old: 0 fresh and white, 1 ripe, more: with a rind like leather.
export function wheel(b, x, y, z, old = 1, k = 0, r = 0.15) {
  const h = 0.1 + 0.02 * hash(k, 1, 1971),
    m = old < 0.35 ? rag(5, { seed: 0.9 }) : old < 1 ? { ...T, seed: 0.9 } : { ...D, seed: 0.2 + 0.5 * hash(k, 2, 1971) }; // prettier-ignore
  drum(b, [x, y, z], [x, y + h, z], r * (0.94 + 0.12 * hash(k, 3, 1971)), { ...m, thin: 0.97 }, 8);
}
// Cloth as it hangs from its upper edge at y 0: a sheet, a shirt with its arms out, or a pair of hose. k: which. wide: of a sheet.
export const HANGS = 6;
export function hung(b, k = 0) {
  const kind = floor(hash(k, 1, 1972) * HANGS),
    dye = rag(LINEN[floor(hash(k, 2, 1972) * LINEN.length)], { seed: 0.3 + 0.5 * hash(k, 3, 1972) }),
    tilt = 0.05 * (hash(k, 4, 1972) - 0.5);
  if (kind < 2) {
    // a shirt, hung up by its hem would dry faster, but they never do
    b.block(0, -0.72, 0, 0.44, 0.74, 0.022, { ...dye, tx: 0.86, roll: tilt });
    for (const e of [-1, 1]) stick(b, [e * 0.17, -0.06, 0], [e * 0.36, -0.44, 0.015], 0.055, { ...dye, thin: 0.8 }); // prettier-ignore
  } else if (kind === 2) {
    for (const e of [-1, 1])
      stick(b, [e * 0.08, 0, 0], [e * 0.1 + 0.02, -0.82, 0], 0.05, { ...dye, thin: 0.7 });
  } else {
    // over the line, so that it hangs on both sides, the far one shorter
    const L = 0.62 + 0.3 * hash(k, 5, 1972),
      H = 0.62 + 0.3 * hash(k, 6, 1972);
    b.block(0, -H, -0.02, L, H + 0.02, 0.014, { ...dye, roll: tilt, pitch: 0.03 });
    b.block(0.01, -H * 0.6, 0.02, L * 0.98, H * 0.6 + 0.02, 0.014, { ...dye, roll: -tilt, pitch: -0.03 });
  }
}
const crumpled = (b, k, n = 6, r = 0.1, dye = 5) => {
  for (let i = 0; i < n; i++) {
    const h = q => hash(k * 17 + i, q, 1973),
      a = i * 2.4;
    b.block(cos(a) * r * 0.55, -0.02 + 0.03 * h(1), sin(a) * r * 0.55, r * (0.9 + 0.5 * h(2)), 0.05 + 0.03 * h(3), r * (0.8 + 0.5 * h(4)), { ...rag(i % 4 ? dye : 14), yaw: a, pitch: 0.5 * (h(5) - 0.5), tx: 0.7, tz: 0.7, seed: h(6) }); // prettier-ignore
  }
};

export const THINGS = {
  // a wet shirt in both fists, going up and down the board
  suds: {
    build: b => crumpled(b, 1, 7, 0.12),
    grips: [1, -1].map(q => ({ at: [q * 0.085, 0.045, 0], way: [q, 0.25, 0], r: 0.02 })),
    end: [0, 0, 0],
  },
  // a flat bat with a short handle
  bat: {
    build(b) {
      drum(b, [0, -0.09, 0], [0, 0.1, 0], 0.0155, w, 6);
      b.block(0, 0.09, 0, 0.115, 0.3, 0.034, { ...w, seed: 0.6 });
    },
    grips: [{ at: [0, 0, 0], r: 0.0155 }],
    end: [0, 0.26, -0.017],
  },
  // twisted like a rope between two hands
  twist: {
    build(b) {
      for (let i = 0; i < 8; i++) {
        const a = i * 1.05,
          x = q => -0.25 + (0.5 * (i + q)) / 8,
          p = (q, t) => [x(q), 0.018 * sin(a + t), 0.018 * cos(a + t)];
        stick(b, p(0, 0), p(1.1, 1.05), 0.026, { ...rag(5), thin: 1, seed: 0.3 + 0.08 * (i % 3) });
        stick(b, p(0, PI), p(1.1, PI + 1.05), 0.026, { ...rag(5), thin: 1, seed: 0.5 + 0.08 * (i % 3) });
      }
      for (const e of [-1, 1]) b.block(e * 0.3, -0.12, 0, 0.09, 0.16, 0.05, { ...rag(5), tx: 0.5, tz: 0.5 });
      for (let i = 0; i < 4; i++)
        b.block(-0.06 + 0.04 * i, -0.12 - 0.09 * (i % 3), 0, 0.01, 0.03, 0.01, WATER); // drops
    },
    grips: [1, -1].map(q => ({ at: [q * 0.2, 0, 0], way: [q, 0, 0], r: 0.03 })),
    end: [0, 0, 0],
  },
  // spread between two hands on its way up to the line
  sheet: {
    build(b) {
      b.block(0, -0.68, 0, 0.62, 0.7, 0.014, { ...rag(5), pitch: 0.04 });
    },
    grips: [1, -1].map(q => ({ at: [q * 0.27, -0.015, 0], way: [q, 0.3, 0], r: 0.012 })),
    end: [0, 0, 0],
  },
  // a basket heaped with washing, held before them by its two handles
  washing: {
    build(b) {
      wicker(put(b, 0, -0.1, 0), 1, 0.22, 0.2);
      crumpled(put(b, 0, 0.1, 0), 3, 9, 0.2);
      stick(b, [0.14, 0.12, -0.14], [0.2, -0.14, -0.23], 0.045, { ...rag(5), thin: 0.6 });
      for (const e of [-1, 1])
        stick(b, [e * 0.255, 0.02, -0.06], [e * 0.255, 0.02, 0.06], 0.013, { ...w, thin: 1 });
    },
    grips: [1, -1].map(q => ({ at: [q * 0.255, 0.02, 0], way: [0, 0, -1], r: 0.013 })),
    end: [0, 0, 0],
  },
  // a wooden bowl on a long handle, the curd in it
  ladle: {
    build(b) {
      drum(b, [0, -0.14, 0], [0, 0.42, 0], 0.012, { ...w, thin: 0.9 }, 6);
      drum(b, [0, 0.47, 0.03], [0, 0.47, -0.05], 0.055, { ...w, thin: 1.2, seed: 0.6 }, 8);
      drum(b, [0, 0.47, -0.045], [0, 0.47, -0.062], 0.056, rag(5), 8);
    },
    grips: [{ at: [0, 0, 0], r: 0.012 }],
    end: [0, 0.47, 0],
  },
  cheese: {
    build: b => wheel(b, 0, -0.05, 0, 0.7, 3, 0.165),
    grips: [1, -1].map(q => ({ at: [q * 0.165, 0, 0], way: [q, -0.25, 0], flat: true })),
    end: [0, 0, 0],
  },
  // a very small child, wrapped up as they all are: along x, the head at the left arm of whoever has it
  swaddled: {
    build(b) {
      const l = { ...rag(5), thin: 0.86 };
      drum(b, [-0.15, 0, 0], [0.24, -0.02, 0], 0.085, l, 8);
      for (const x of [-0.05, 0.04, 0.13])
        drum(b, [x, -0.004, 0], [x + 0.016, -0.006, 0], 0.088 - x * 0.05, { ...rag(0), thin: 1 }, 8);
      drum(b, [-0.15, 0.0, 0], [-0.27, 0.012, 0], 0.074, { ...rag(14), thin: 0.8 }, 8);
      drum(b, [-0.2, 0.03, 0.02], [-0.215, 0.07, 0.035], 0.045, { mat: DAUB, ...no, thin: 0.85 }, 8);
    },
    grips: [
      { at: [0.1, -0.075, 0], way: [0, -1, 0.3], flat: true },
      { at: [-0.16, -0.07, 0], way: [0, -1, 0.3], flat: true },
    ],
    end: [0, 0, 0],
  },
  // the stick of a churn: the cross at its foot is in the cream
  dasher: {
    build(b) {
      shaft(b, -0.3, 0.98, 0.0135);
    },
    grips: [
      { at: [0, 0, 0], r: 0.0135, free: [-0.06, 0.1] },
      { at: [0, -0.17, 0], r: 0.0135, free: [-0.08, 0.06] },
    ],
    end: [0, 0.98, 0],
  },
  // wool on a stick, under the arm
  distaff: {
    build(b) {
      drum(b, [0, -0.3, 0], [0, 0.62, 0], 0.011, { ...w, thin: 0.8 }, 6);
      drum(b, [0, 0.36, 0], [0, 0.5, 0], 0.045, { ...rag(5), thin: 1.35, seed: 0.8 }, 7);
      drum(b, [0, 0.5, 0], [0, 0.66, 0], 0.06, { ...rag(5), thin: 0.45, seed: 0.8 }, 7);
      drum(b, [0, 0.45, 0], [0, 0.47, 0], 0.061, rag(3), 7);
    },
    grips: [{ at: [0, 0, 0], r: 0.012 }],
    end: [0, 0.6, 0],
  },
  // one needle with all that is done so far hanging from it, the other with the stitch
  knitting: {
    build(b) {
      drum(b, [0, -0.1, 0], [0, 0.2, 0], 0.0045, { ...w, thin: 0.8, seed: 0.8 }, 5);
      for (let i = 0; i < 6; i++)
        b.block(0.025 + 0.045 * i, -0.055 + 0.006 * (i % 2), 0.004 * i, 0.048, 0.17 + 0.006 * i, 0.014, { ...rag(i % 3 ? 12 : 5), roll: 0.02 * (i % 2) }); // prettier-ignore
    },
    grips: [{ at: [0, -0.07, 0], r: 0.011 }],
    end: [0, 0.2, 0],
  },
  // a shirt over the knees, with the place that is through in the middle of it
  mended: {
    build(b) {
      const l = [[0.015, 0.02], [-0.11, -0.03], [-0.23, -0.1], [-0.3, -0.22], [-0.44, -0.28]]; // prettier-ignore
      l.slice(1).forEach(([y, z], i) => {
        const [v, u] = l[i],
          a = [0.13, 0.19, 0.17, 0.2, 0.16][i],
          c = [0.13, 0.19, 0.17, 0.2, 0.16][i + 1],
          q = [[-a, v, u], [a, v, u], [c, y, z], [-c, y, z]]; // prettier-ignore
        b.hex([...q, ...q.map(p => [p[0], p[1] + 0.008, p[2] - 0.005])], rag(5));
      });
      b.block(0.05, -0.27, -0.155, 0.08, 0.02, 0.07, { ...rag(8), yaw: 0.2 });
    },
    grips: [{ at: [-0.09, 0.012, 0.02], way: [1, 0, 0], r: 0.012 }],
    end: [0, 0, 0],
  },
  needle: {
    build: b => drum(b, [0, -0.13, 0], [0, 0.2, 0], 0.0045, { ...w, thin: 0.8, seed: 0.8 }, 5),
    grips: [{ at: [0, 0, 0], r: 0.009 }],
    end: [0, 0.2, 0],
  },
  // turning at the end of its thread
  spindle: {
    build(b) {
      stick(b, [0, 0, 0], [0, 0.34, 0], 0.0028, { ...rag(5), thin: 1 });
      drum(b, [0, 0.32, 0], [0, 0.58, 0], 0.007, { ...w, thin: 0.7 }, 5);
      drum(b, [0, 0.4, 0], [0, 0.49, 0], 0.013, { ...rag(5), thin: 1.7 }, 7);
      drum(b, [0, 0.5, 0], [0, 0.52, 0], 0.031, { ...s, seed: 0.4 }, 8);
    },
    grips: [{ at: [0, 0, 0], way: [1, 0, 0], r: 0.008 }],
    end: [0, 0.58, 0],
  },
};

const both = (thing, keys) => [{ thing, keys }];
export const USES = {
  // on a board that slopes away from them into the trough: down with weight, and up again
  rub: { long: 1.15, lean: 0.34, most: 0.9, high: 0.7, rests: 0.22, things: both('suds', [
    { u: 0, end: [0.0, 0.77, 0.4], from: [0, 0, 0.4], face: FWD },
    { u: 0.42, end: [0.02, 0.6, 0.62], from: [0.02, 0, 0.62] },
    { u: 0.55, end: [0.02, 0.61, 0.62], from: [0.02, 0, 0.62] },
  ]) }, // prettier-ignore
  // on a block 0.62 m high; the other hand turns the linen over
  beat: { long: 1.2, lean: 0.2, high: 0.62, rests: 0.2, things: [
    { thing: 'bat', hands: [1], keys: [
      { u: 0, end: [0.05, 0.69, 0.62], from: [0.22, 0.86, 0.36], face: DOWN },
      { u: 0.16, end: [0.06, 0.78, 0.6], from: [0.23, 0.9, 0.34] },
      { u: 0.56, end: [0.2, 1.5, 0.4], from: [0.28, 1.27, 0.24], face: [-0.1, -0.2, 1] },
      { u: 0.64, end: [0.2, 1.52, 0.37], from: [0.28, 1.28, 0.23] },
      { u: 0.84, end: [0.05, 0.68, 0.62], from: [0.22, 0.85, 0.36], face: DOWN, hit: true },
    ] },
    { thing: 'hold', hands: [-1], keys: [
      { u: 0, end: [-0.17, 0.71, 0.56], from: [-0.17, 0, 0.56], face: FWD },
      { u: 0.36, end: [-0.16, 0.76, 0.53], from: [-0.16, 0, 0.53] },
      { u: 0.62, end: [-0.17, 0.71, 0.56], from: [-0.17, 0, 0.56] },
    ] },
  ] }, // prettier-ignore
  wring: { long: 2.1, lean: 0.16, rests: 0.2, things: both('twist', [
    { u: 0, end: [0, 0.98, 0.42], from: [0, 0, 0.42], face: FWD },
    { u: 0.3, end: [0, 0.95, 0.45], from: [0.42, 0, 0.45], face: [0.2, 0.5, 1] },
    { u: 0.45, end: [0, 0.94, 0.46], from: [0.5, 0, 0.46] },
    { u: 0.8, end: [0, 0.96, 0.44], from: [-0.42, 0, 0.44], face: [-0.2, -0.4, 1] },
  ]) }, // prettier-ignore
  // out of the basket at their feet, and up over a line 1.62 m high
  hang: { long: 5.2, lean: 0.02, most: 0.75, things: [
    { thing: 'sheet', when: [0.14, 0.93], keys: [
      { u: 0, end: [0, 0.72, 0.5], from: [0, 0, 0.5], face: FWD },
      { u: 0.14, end: [0, 0.72, 0.5], from: [0, 0, 0.5] },
      { u: 0.34, end: [0, 1.25, 0.4], from: [0, 0, 0.36] },
      { u: 0.4, end: [0, 1.12, 0.46], from: [0, 0, 0.3] },
      { u: 0.62, end: [0, 1.66, 0.42], from: [0, 0, 0.42] },
      { u: 0.94, end: [0, 1.62, 0.42], from: [0, 0, 0.42] },
    ] },
  ] }, // prettier-ignore
  // from the vat before them into the moulds on their left
  ladle: { long: 3.4, lean: 0.22, high: 0.75, rests: 0.1, things: [{ thing: 'ladle', hands: [1], keys: [
    { u: 0, end: [0.05, 0.68, 0.66], from: [0.16, 1.1, 0.42], face: DOWN },
    { u: 0.16, end: [0.02, 0.66, 0.56], from: [0.16, 1.1, 0.4] },
    { u: 0.34, end: [0.0, 0.95, 0.6], from: [0.2, 1.05, 0.22], face: [0, 1, 0] },
    { u: 0.56, end: [-0.42, 1.0, 0.6], from: [-0.05, 1.08, 0.32] },
    { u: 0.68, end: [-0.44, 0.96, 0.6], from: [-0.06, 1.1, 0.34], face: [-1, -0.4, 0] },
    { u: 0.86, end: [-0.1, 0.96, 0.62], from: [0.12, 1.1, 0.34], face: DOWN },
  ] }] }, // prettier-ignore
  // their weight on the end of the beam
  press: { long: 3.6, lean: 0.3, most: 0.7, things: [1, -1].map(q => (
    { thing: 'hold', hands: [q], keys: [
      { u: 0, end: [q * 0.11, 0.99, 0.4], from: [q * 0.11, 0, 0.4], face: FWD },
      { u: 0.4, end: [q * 0.11, 0.945, 0.41], from: [q * 0.11, 0, 0.41] },
      { u: 0.8, end: [q * 0.11, 0.945, 0.41], from: [q * 0.11, 0, 0.41] },
    ] })) }, // prettier-ignore
  // a wheel on the table, turned a little by one hand while the other rubs salt into it
  salt: { long: 2.4, lean: 0.18, high: 0.8, rests: 0.2, things: [
    { thing: 'cheese', hands: [0, 0], keys: [
      { u: 0, end: [0, 0.855, 0.46], from: [0, 0, 0.46], face: FWD },
    ] },
    { thing: 'hold', hands: [1], keys: [
      { u: 0, end: [0.09, 0.935, 0.46], from: [0.09, 0, 0.46], face: FWD },
      { u: 0.25, end: [0.0, 0.935, 0.54], from: [0, 0, 0.54] },
      { u: 0.5, end: [-0.07, 0.935, 0.46], from: [-0.07, 0, 0.46] },
      { u: 0.75, end: [0.0, 0.935, 0.38], from: [0, 0, 0.38] },
    ] },
  ], on: [null, { at: [-0.165, 0.87, 0.41], flat: [1, 0, 0] }] }, // prettier-ignore
  // the churn stands before them, 0.7 m high, and the stick goes up and down in it
  churn: { long: 1.05, lean: 0.12, rests: 0.18, things: both('dasher', [
    { u: 0, end: [0, 0.12, 0.44], from: [0, 1.1, 0.4], face: FWD },
    { u: 0.5, end: [0, 0.42, 0.44], from: [0, 1.4, 0.38] },
  ]) }, // prettier-ignore
  // standing or on the way somewhere: wool from the stick under one arm, the spindle dropping from the other hand
  spin: { long: 3.8, walks: true, lean: 0.03, things: [
    { thing: 'distaff', hands: [-1], keys: [{ u: 0, end: [-0.42, 1.55, 0.3], from: [-0.25, 1.0, 0.2], face: FWD }] },
    { thing: 'spindle', hands: [1], keys: [
      { u: 0, end: [0.1, 0.62, 0.42], from: [0.1, 1.2, 0.42], face: FWD },
      { u: 0.12, end: [0.12, 0.7, 0.42], from: [0.12, 1.3, 0.42], face: [1, 0, 0] },
      { u: 0.62, end: [0.16, 0.86, 0.4], from: [0.16, 1.46, 0.4], face: [0, 0, -1] },
      { u: 0.8, end: [0.12, 0.74, 0.4], from: [0.12, 1.34, 0.4], face: [-1, 0, 0] },
    ] },
  ] }, // prettier-ignore
  // ---- carried
  // sitting, the hands before the breast: in, round, through and off
  knit: { long: 1.5, seat: true, clip: 'sitting-idle', lean: 0.14, rests: 0.12, things: [
    { thing: 'knitting', hands: [-1], keys: [
      { u: 0, end: [0.01, 1.0, 0.41], from: [-0.2, 0.94, 0.32], face: FWD },
      { u: 0.5, end: [0.015, 0.99, 0.4], from: [-0.2, 0.935, 0.315] },
    ] },
    { thing: 'needle', hands: [1], keys: [
      { u: 0, end: [-0.02, 1.0, 0.415], from: [0.17, 0.95, 0.32], face: FWD },
      { u: 0.3, end: [-0.05, 1.03, 0.43], from: [0.155, 0.945, 0.34] },
      { u: 0.6, end: [-0.01, 1.045, 0.39], from: [0.185, 0.98, 0.33] },
      { u: 0.8, end: [0.03, 1.02, 0.39], from: [0.2, 0.96, 0.32] },
    ] },
  ] }, // prettier-ignore
  // sitting, the cloth held and the thread drawn out to the side
  darns: { long: 2.6, seat: true, clip: 'sitting-idle', lean: 0.22, rests: 0.16, things: [
    { thing: 'mended', hands: [-1], keys: [{ u: 0, end: [0.03, 0.84, 0.32], from: [0.03, 0, 0.32], face: FWD }] },
    { thing: 'needle', hands: [1], keys: [
      { u: 0, end: [0.06, 0.88, 0.33], from: [0.17, 0.99, 0.35], face: FWD },
      { u: 0.25, end: [0.04, 0.84, 0.32], from: [0.15, 0.95, 0.34] },
      { u: 0.45, end: [0.07, 0.9, 0.33], from: [0.18, 1.0, 0.34] },
      { u: 0.75, end: [0.24, 1.08, 0.36], from: [0.32, 1.12, 0.32] },
    ] },
  ] }, // prettier-ignore
  washing: { long: 1, walks: true, lean: -0.05, things: both('washing', [{ u: 0, end: [0, 1.0, 0.36], from: [0, 0, 0.36], face: FWD }]) }, // prettier-ignore
  // to and fro with the smallest of the house, standing or going about with it
  cradles: { long: 2.3, walks: true, lean: 0.03, things: both('swaddled', [
    { u: 0, end: [0.05, 1.13, 0.27], from: [0.05, 0, 0.27], face: FWD },
    { u: 0.5, end: [-0.05, 1.15, 0.26], from: [-0.03, 0, 0.26] },
  ]) }, // prettier-ignore
  cheese: { long: 1, walks: true, lean: -0.04, things: both('cheese', [{ u: 0, end: [0, 1.08, 0.36], from: [0, 0, 0.36], face: FWD }]) }, // prettier-ignore
};

// ------------------------------------------------------------------ where people stand at it
export const AT = {
  washplace: {
    rub: [[-0.62, 0.66], [0.62, -0.66, PI], [0.62, 0.66], [-0.62, -0.66, PI]], // two and two, across from each other
    soak: [-2.15, 0.72],
    beat: [[2.15, 0.6], [2.15, -0.6, PI]],
  }, // prettier-ignore
  line: { n: 7, at: i => [-1.62 + 0.54 * i, -0.42, PI], grass: i => [-1.8 + 0.6 * i, -2.3 + 0.5 * (i % 2)] }, // on the line, or spread before it
  dairy: { stir: [-1.15, -0.72, PI], press: [0.42, -1.0, PI], salt: [1.3, -0.42, PI], take: [0.1, -1.5, PI] },
}; // prettier-ignore

// A hollowed trunk full of water with two boards on each side, a tub with a pot over a fire beside it, and a block to beat the linen on. The ground is
// g(x, z). busy: it is a washing day.
export function washplace(b, k = 0, { g = () => 0, busy = false } = {}) {
  const h = q => hash(floor(k * 999), q, 1974),
    L = 2.5;
  b.block(0, 0.12, 0, L, 0.4, 0.5, { ...W, tx: 1.02, tz: 1.12, seed: h(1) });
  for (const z of [-1, 1]) b.block(0, 0.5, z * 0.26, L + 0.04, 0.12, 0.07, { ...w, seed: h(2) });
  for (const x of [-1, 1]) {
    b.block(x * (L / 2 - 0.05), 0.5, 0, 0.1, 0.12, 0.5, { ...w, seed: h(3) });
    b.block(x * 0.85, g(x * 0.85, 0) - 0.3, 0, 0.2, 0.46 - g(x * 0.85, 0), 0.62, { mat: STONE });
  }
  b.block(0, 0.5, 0, L - 0.14, 0.07, 0.46, WATER);
  for (const [x, z, a = 0] of AT.washplace.rub) {
    const o = put(b, x, 0, z, a),
      at = (q, r) => [q, 0.75 - 0.24 * r, -0.36 - 0.36 * r];
    o.hex([at(-0.17, 0), at(0.17, 0), at(0.17, 1), at(-0.17, 1), ...[at(-0.17, 0), at(0.17, 0), at(0.17, 1), at(-0.17, 1)].map(p => [p[0], p[1] + 0.025, p[2]])], w); // prettier-ignore
    for (let i = 0; i < 6; i++) {
      const p = at(-0.15, 0.08 + i * 0.13),
        q = at(0.15, 0.08 + i * 0.13);
      p[1] += 0.032;
      q[1] += 0.032;
      stick(o, p, q, 0.011, { ...w, thin: 1, seed: 0.8 });
    }
  }
  // the tub in which it soaks in water run through ashes
  const t = put(b, -2.15, g(-2.15, 0), 0);
  drum(t, [0, -0.1, 0], [0, 0.5, 0], 0.44, { ...w, thin: 1.1 }, 12);
  for (const y of [0.1, 0.38]) drum(t, [0, y, 0], [0, y + 0.03, 0], 0.455 + y * 0.09, I, 12);
  drum(t, [0, 0.49, 0], [0, 0.505, 0], 0.44, WATER, 12);
  if (busy) crumpled(put(t, 0.03, 0.5, -0.02), 5, 8, 0.24);
  b.solidOnly([[-2.5, -0.2, -0.35], [-1.8, -0.2, -0.35], [-1.8, -0.2, 0.35], [-2.5, -0.2, 0.35], [-2.5, 0.5, -0.35], [-1.8, 0.5, -0.35], [-1.8, 0.5, 0.35], [-2.5, 0.5, 0.35]]); // prettier-ignore
  // a pot on three sticks
  const f = put(b, -2.35, g(-2.35, -1.35), -1.35, h(4) * 3);
  for (let i = 0; i < 3; i++)
    stick(f, [cos(i * 2.094) * 0.5, -0.05, sin(i * 2.094) * 0.5], [0, 1.25, 0], 0.024);
  stick(f, [0, 1.2, 0], [0, 0.62, 0], 0.008, I);
  drum(f, [0, 0.28, 0], [0, 0.56, 0], 0.17, { ...I, thin: 1.12 }, 9);
  billets(f, 4, 0.22, k);
  if (busy) f.block(0, 0.02, 0, 0.3, 0.12, 0.3, { mat: GLOW, ...no, tx: 0.4, tz: 0.4 });
  else f.block(0, -0.02, 0, 0.5, 0.05, 0.5, { mat: BURNT, ...no, tx: 0.6, tz: 0.6 });
  block(put(b, 2.15, g(2.15, 0), 0), busy, k);
  bucket(put(b, 2.85, g(2.85, 0.4), 0.4, h(6) * 6));
  bucket(put(b, -2.8, g(-2.8, -0.2), -0.2, h(7) * 6));
  if (busy) {
    const o = put(b, 2.9, g(2.9, -0.5) + 0.12, -0.5);
    THINGS.washing.build(o);
  }
}
// To beat it on: half a trunk on four legs, 0.62 m high.
export function block(b, busy = false, k = 0) {
  b.block(0, 0.42, 0, 0.62, 0.2, 0.5, { ...W, tx: 0.98, seed: hash(floor(k * 999), 5, 1974) });
  for (const x of [-1, 1]) for (const z of [-1, 1]) stick(b, [x * 0.27, -0.1, z * 0.22], [x * 0.2, 0.44, z * 0.14], 0.035); // prettier-ignore
  if (busy) for (const z of [-1, 1]) crumpled(put(b, -0.02, 0.63, z * 0.06), 6 + z, 6, 0.13);
}
// Spread on the grass to bleach.
export function sheet(b, k = 0) {
  b.block(0, -0.06, 0, 0.5, 0.09, 0.85, { ...rag(LINEN[k % LINEN.length]), yaw: 0.3 * (hash(k, 7, 1972) - 0.5), tx: 0.98, tz: 0.98 }); // prettier-ignore
}
// A rope between two forked posts, held up in the middle by a stick, with linen on it. has: at which places of AT.line; which: what they are.
export function line(b, k = 0, { g = () => 0, has = [], which = 0 } = {}) {
  const X = 2.05,
    at = x => {
      const u = x / X;
      return 1.63 + 0.05 * u * u + (g(-X, 0) * (1 - u) + g(X, 0) * (1 + u)) / 2;
    };
  for (const e of [-1, 1]) {
    const y = g(e * X, 0),
      t = 0.06 * (hash(floor(k * 999), e + 3, 1975) - 0.2);
    stick(b, [e * X, y - 0.4, 0], [e * (X + t), at(e * X) + 0.02, 0], 0.045, W);
    for (const q of [-1, 1]) stick(b, [e * (X + t), at(e * X) - 0.05, 0], [e * (X + t) + 0.03 * e, at(e * X) + 0.17, q * 0.09], 0.024); // prettier-ignore
  }
  stick(b, [0.3, g(0.3, 0.5) - 0.05, 0.5], [0.27, at(0.27) + 0.05, -0.02], 0.02);
  for (let i = 0; i < 8; i++) {
    const [p, q] = [-X + (i * X) / 4, -X + ((i + 1) * X) / 4];
    stick(b, [p, at(p), 0], [q, at(q), 0], 0.008, { ...T, thin: 1 });
  }
  for (const i of has) hung(put(b, AT.line.at(i)[0], at(AT.line.at(i)[0]), 0), which + i * 7);
}
// A roof against a wall, open to the front (-z), with the vat, the press and the salting table under it and shelves along the back.
// wheels: how old each cheese on the shelf is, 0 made today, 1 ripe. press: there is one under the beam. vat: 0 empty, 1 milk, 2 curds.
export function dairy(b, k = 0, { g = () => 0, wheels = [], press = false, vat = 0 } = {}) {
  const h = q => hash(floor(k * 999), q, 1976),
    low = min(g(-1.9, -1.2), g(1.9, -1.2), g(-1.9, 1.3), g(1.9, 1.3)) - 0.3;
  b.block(0, low, 0.02, 4.0, 0.02 - low, 2.7, { mat: STONE, course: 1 }); // laid with flat stones, to be kept clean
  for (const x of [-1.9, 1.9]) {
    b.block(x, -0.3, -1.2, 0.14, 2.45, 0.14, { ...W, roll: 0.04 * (h(x + 4) - 0.5) });
    b.block(x, 0, 0.35, 0.1, 2.0, 1.8, { mat: DAUB });
    b.block(x, 0, -0.55, 0.12, 2.12, 0.12, w);
  }
  b.block(0, 0, 1.25, 3.9, 1.85, 0.14, { mat: DAUB });
  stick(b, [-2.05, 2.14, -1.2], [2.05, 2.16, -1.2], 0.06);
  const R = [[-2.25, 2.1, -1.65], [2.25, 2.15, -1.65], [2.25, 2.72 - 0.75, 1.6], [-2.25, 1.93, 1.6]]; // prettier-ignore
  // higher in front, so that there is light to work by
  R[0][1] = 2.24;
  R[1][1] = 2.28;
  R[2][1] = 1.86;
  R[3][1] = 1.83;
  b.hex([...R, ...R.map(p => [p[0], p[1] + 0.2, p[2]])], { mat: THATCH, ...no });
  // three shelves the whole length of the back wall
  for (let j = 0; j < 3; j++) {
    b.block(0, 0.72 + j * 0.34, 1.0, 3.6, 0.035, 0.36, { ...w, seed: h(8 + j) });
    for (const x of [-1.2, 0, 1.2]) stick(b, [x, 0.55 + j * 0.34, 1.16], [x, 0.72 + j * 0.34, 0.88], 0.02);
  }
  wheels.slice(0, SHELF).forEach((old, i) => {
    const j = floor(i / 9);
    wheel(b, -1.56 + (i % 9) * 0.39, 0.755 + (2 - j) * 0.34 - 0.34 * 0, 0.99, old, floor(k * 999) + i);
  });
  // the vat, on three stones, and the moulds beside it
  const v = put(b, -1.15, 0, -0.08);
  for (let i = 0; i < 3; i++) v.block(0.24 * cos(i * 2.1), 0, 0.24 * sin(i * 2.1), 0.2, 0.12, 0.2, s);
  drum(v, [0, 0.1, 0], [0, 0.72, 0], 0.32, { ...w, thin: 1.1 }, 12);
  for (const y of [0.2, 0.6]) drum(v, [0, y, 0], [0, y + 0.03, 0], 0.335 + (y - 0.1) * 0.05, I, 12);
  if (vat) drum(v, [0, 0.7, 0], [0, 0.725, 0], 0.32, rag(5, { seed: 0.95 }), 12);
  if (vat > 1)
    for (let i = 0; i < 12; i++) v.block(0.08 * Math.sqrt(i) * cos(i * 2.4), 0.72, 0.08 * Math.sqrt(i) * sin(i * 2.4), 0.09, 0.03, 0.09, { ...rag(5), yaw: i }); // prettier-ignore
  b.solidOnly([[-1.45, 0, -0.35], [-0.85, 0, -0.35], [-0.85, 0, 0.2], [-1.45, 0, 0.2], [-1.45, 0.7, -0.35], [-0.85, 0.7, -0.35], [-0.85, 0.7, 0.2], [-1.45, 0.7, 0.2]]); // prettier-ignore
  table(put(b, -0.48, 0, -0.1), 0.44, 0.7, 0.8, h(5));
  for (let i = 0; i < 2; i++) drum(b, [-0.5 + 0.02 * i, 0.8, -0.27 + 0.34 * i], [-0.5 + 0.02 * i, 0.93, -0.27 + 0.34 * i], 0.135, { ...w, thin: 1.03, seed: 0.7 }, 9); // prettier-ignore
  if (vat > 1) drum(b, [-0.5, 0.92, -0.27], [-0.5, 0.95, -0.27], 0.125, rag(5), 9);
  // the press: a beam with one end in a post, a stone hung from it, and a mould under it on a stone with a gutter
  const p = put(b, 0.42, 0, 0);
  p.block(0, 0, 0.62, 0.16, 1.25, 0.14, w);
  p.block(0, 0, 0.28, 0.42, 0.5, 0.42, { mat: STONE });
  p.block(0, 0.5, 0.28, 0.46, 0.06, 0.5, s);
  const y = press ? 0.9 : 0.86;
  if (press) {
    drum(p, [0, 0.56, 0.28], [0, 0.72, 0.28], 0.15, { ...w, thin: 1.03, seed: 0.7 }, 9);
    drum(p, [0, 0.72, 0.28], [0, 0.84, 0.28], 0.13, { ...w, seed: 0.3 }, 9);
  } else p.block(0, 0.56, 0.28, 0.14, 0.27, 0.14, w);
  stick(p, [0, y, 0.68], [0, 0.96, -0.72], 0.045, { ...w, thin: 0.75, seed: 0.5 });
  stick(p, [0, 0.93, -0.32], [0, 0.55, -0.32], 0.012, T);
  p.block(0, 0.24, -0.32, 0.3, 0.32, 0.26, { ...s, tx: 0.8, tz: 0.8, seed: h(6) });
  // where they are salted
  table(put(b, 1.3, 0, 0.16), 0.9, 0.5, 0.8, h(7));
  drum(b, [1.62, 0.8, 0.2], [1.62, 0.9, 0.2], 0.09, { ...D, thin: 1.15 }, 9);
  drum(b, [1.62, 0.885, 0.2], [1.62, 0.905, 0.2], 0.09, rag(5, { seed: 0.95 }), 9);
  bucket(put(b, -1.62, 0, -0.62, h(9) * 6));
  bucket(put(b, 1.72, 0, -0.7, h(10) * 6));
}
export const SHELF = 27; // how many wheels there is room for
function table(b, L, Dp, H, k) {
  b.block(0, H - 0.05, 0, L, 0.05, Dp, { ...W, seed: k });
  for (const x of [-1, 1]) for (const z of [-1, 1]) stick(b, [x * (L / 2 - 0.05), -0.02, z * (Dp / 2 - 0.06)], [x * (L / 2 - 0.07), H - 0.04, z * (Dp / 2 - 0.08)], 0.026); // prettier-ignore
}
// A tub on a stand with a board in it, for one pair of hands (USES.rub): whoever washes stands at z = 0.4 and looks towards it.
export function washtub(b) {
  for (const [x, z] of [[-0.24, -0.2], [0.24, -0.2], [-0.24, 0.16], [0.24, 0.16]]) stick(b, [x * 1.15, 0, z * 1.15], [x, 0.44, z], 0.022); // prettier-ignore
  drum(b, [0, 0.42, 0], [0, 0.72, 0], 0.33, { ...w, thin: 1.1 }, 12);
  for (const y of [0.47, 0.64]) drum(b, [0, y, 0], [0, y + 0.025, 0], 0.335 + (y - 0.42) * 0.11, I, 12);
  drum(b, [0, 0.67, 0], [0, 0.685, 0], 0.325, WATER, 12);
  crumpled(put(b, -0.05, 0.68, -0.14), 3, 8, 0.15);
}
// A tall narrow tub with a lid; its stick is in the hands of whoever churns (USES.churn), or stands in it.
export function churn(b, k = 0, busy = false) {
  drum(b, [0, -0.03, 0], [0, 0.68, 0], 0.17, { ...w, thin: 0.78, seed: k }, 10);
  for (const y of [0.08, 0.34, 0.6]) drum(b, [0, y, 0], [0, y + 0.025, 0], 0.176 - y * 0.055, { ...w, seed: 0.9 }, 10); // prettier-ignore
  drum(b, [0, 0.67, 0], [0, 0.7, 0], 0.125, { ...w, seed: 0.3 }, 10);
  if (!busy) stick(b, [0, 0.6, 0], [0.02, 1.1, 0.02], 0.0135);
}
