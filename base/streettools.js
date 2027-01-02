// What people have in their hands in a street besides loads: the crier's bell, the crank of a spit, a basket of apples or herbs on the arm; and the spit
// itself, as something that stands there. Entries for THINGS in held.js and USES in uses.js, where the form of both is explained.
import { WOOD, STRAW, IRON, BURNT, GLOW, STONE } from './stuff.js';
import { drum, wicker } from './homestead.js';
import { stick, put, rag } from './goods.js';
import { hash } from './random.js';

const { sin, cos, PI } = Math,
  no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  FWD = [0, 0, 1],
  UP = [0, 1, 0];
// A basket that hangs from the hand by its hoop, heaped with something.
const heaped = (b, heap) => {
  wicker(put(b, 0, -0.4, 0), 1, 0.17, 0.2);
  const at = a => [0, -0.2 + sin(a) * 0.2, cos(a) * 0.19];
  for (let i = 0; i < 8; i++) stick(b, at((i * PI) / 8), at(((i + 1) * PI) / 8), 0.0115, { ...w, thin: 1 });
  heap(put(b, 0, -0.21, 0));
};
const HOOP = [{ at: [0, 0, 0], way: [0, 0, 1], r: 0.0125 }];

export const THINGS = {
  // what somebody has bet, on a piece of paper torn off something else, and what they would still bet, in a purse with its string round a finger
  slip: {
    build(b) {
      b.block(0, 0.02, 0, 0.085, 0.09, 0.003, { ...rag(5), seed: 0.35, pitch: 0.12 });
      b.block(0.004, 0.1, 0.012, 0.08, 0.075, 0.003, { ...rag(5), seed: 0.35, pitch: 0.34 });
      for (let i = 0; i < 3; i++) b.block(-0.006, 0.045 + i * 0.026, 0.0045 + i * 0.004, 0.05 - 0.012 * (i & 1), 0.005, 0.002, { mat: BURNT, ...no, pitch: 0.15 }); // prettier-ignore
    },
    grips: [{ at: [0, 0.01, 0], way: [0, 0, 1], flat: true }],
    end: [0, 0.17, 0],
  },
  purse: {
    build(b) {
      drum(b, [0, -0.13, 0], [0, -0.06, 0], 0.042, { ...rag(1), thin: 0.9 }, 7);
      drum(b, [0, -0.06, 0], [0, -0.015, 0], 0.038, { ...rag(1), thin: 0.35 }, 7);
      drum(b, [0, -0.015, 0], [0, 0.02, 0], 0.013, { ...rag(1), thin: 1.9 }, 7);
      for (const [x, y] of [[-0.02, 0.045], [0.012, 0.055]]) drum(b, [x, y, -0.004], [x, y, 0.002], 0.016, { ...I, seed: 0.8 }, 8);
    }, // prettier-ignore
    grips: [{ at: [0, 0, 0], r: 0.013 }],
    end: [0, -0.13, 0],
  },
  handbell: {
    build(b) {
      stick(b, [0, -0.09, 0], [0, 0.06, 0], 0.015, w);
      drum(b, [0, 0.06, 0], [0, 0.1, 0], 0.028, I, 9);
      drum(b, [0, 0.1, 0], [0, 0.2, 0], 0.05, { ...I, seed: 0.7 }, 10);
      drum(b, [0, 0.19, 0], [0, 0.215, 0], 0.066, { ...I, seed: 0.6 }, 10);
    },
    grips: [{ at: [0, -0.02, 0], r: 0.015 }],
    end: [0, 0.21, 0],
  },
  apples: {
    build: b =>
      heaped(b, o => {
        for (let i = 0; i < 11; i++) {
          const h = q => hash(i, q, 2751),
            a = i * 2.4,
            r = 0.13 * Math.sqrt(i / 11);
          o.block(r * cos(a), 0.05 - r * 0.35, r * sin(a), 0.065, 0.06, 0.065, { ...rag(h(1) < 0.6 ? 3 : 15), yaw: a, seed: 0.4 + 0.3 * h(2) }); // prettier-ignore
        }
      }),
    grips: HOOP,
    end: [0, -0.4, 0],
  },
  greens: {
    build: b =>
      heaped(b, o => {
        for (let i = 0; i < 13; i++) {
          const h = q => hash(i, q, 2752),
            a = i * 2.4,
            r = 0.05 + 0.09 * h(1);
          stick(o, [r * cos(a) * 0.6, -0.04, r * sin(a) * 0.6], [r * cos(a) * 1.7, 0.1 + 0.08 * h(2), r * sin(a) * 1.7], 0.018, { ...rag(15), thin: 0.3, seed: h(3) }); // prettier-ignore
        }
      }),
    grips: HOOP,
    end: [0, -0.4, 0],
  },
  candles: {
    build: b =>
      heaped(b, o => {
        for (let i = 0; i < 12; i++) {
          const h = q => hash(i, q, 2753);
          stick(o, [0.09 * (h(1) - 0.5), 0.02 + 0.05 * h(2), -0.16], [0.09 * (h(3) - 0.5) + 0.05, 0.05 + 0.06 * h(4), 0.17], 0.013, { ...rag(0), thin: 0.8 }); // prettier-ignore
        }
      }),
    grips: HOOP,
    end: [0, -0.4, 0],
  },
};
const RING = [
  { u: 0, end: [0.36, 1.55, 0.42], from: [0.33, 1.2, 0.34], face: FWD },
  { u: 0.25, end: [0.2, 1.52, 0.5], from: [0.33, 1.21, 0.34] },
  { u: 0.5, end: [0.48, 1.52, 0.44], from: [0.33, 1.2, 0.34] },
  { u: 0.75, end: [0.24, 1.54, 0.46], from: [0.33, 1.21, 0.34] },
];
export const USES = {
  // the bell in one hand, and the other beside the mouth
  crier: { long: 1.1, rests: 0.6, things: [{ thing: 'handbell', hands: [1], keys: RING }], on: [null, { at: [-0.13, 1.58, 0.17], flat: [1, 0, 0] }] }, // prettier-ignore
  bell: { long: 1.6, walks: true, things: [{ thing: 'handbell', hands: [1], keys: [{ u: 0, end: [0.3, 0.72, 0.2], from: [0.29, 0.93, 0.12], face: FWD }] }] }, // prettier-ignore
  // somebody who has only a voice
  cry: { long: 3, lean: -0.05, things: [], on: [{ at: [0.13, 1.57, 0.17], flat: [-1, 0, 0] }, { at: [-0.13, 1.57, 0.17], flat: [1, 0, 0] }] }, // prettier-ignore
  // round and round with the crank of a spit, 0.72 m up and to their right
  turnspit: { long: 2.3, lean: 0.3, most: 0.8, high: 0.72, rests: 0.06, things: [{ thing: 'hold', hands: [1], keys: [0, 1, 2, 3, 4, 5].map(i => {
    const a = (i / 6) * 2 * PI;
    return { u: i / 6, end: [0.22, 0.72 + 0.15 * sin(a), 0.5 + 0.15 * cos(a)], from: [0.22, 0, 0.5], ...(i ? {} : { face: UP }) };
  }) }] }, // prettier-ignore
  apples: { walks: true, things: [{ thing: 'apples', hands: [1], hang: true }] },
  greens: { walks: true, things: [{ thing: 'greens', hands: [1], hang: true }] },
  candles: { walks: true, things: [{ thing: 'candles', hands: [1], hang: true }] },
};

// A spit over embers between two forked posts, 0.72 m up, with something on it that was a goose or half a pig. It lies along x and whoever turns it stands at -x
// 1.05, looking along x to the fire... which is why they lean back. k: which one it is.
export function spit(b, k = 0) {
  const h = q => hash(k, q, 2754);
  for (const x of [-0.72, 0.72]) {
    stick(b, [x, 0, 0], [x + 0.03 * (h(x + 2) - 0.5), 0.7, 0], 0.032);
    for (const e of [-1, 1]) stick(b, [x, 0.66, 0], [x, 0.82, e * 0.07], 0.022);
  }
  stick(b, [-1.02, 0.72, 0], [0.9, 0.73, 0], 0.014, I);
  stick(b, [-1.02, 0.72, 0], [-1.02, 0.72, 0.15], 0.012, I);
  stick(b, [-1.02, 0.72, 0.15], [-1.14, 0.72, 0.15], 0.014, w);
  const L = 0.3 + 0.14 * h(1);
  drum(b, [-L, 0.72, 0], [L, 0.72, 0], 0.13 + 0.05 * h(2), { mat: BURNT, ...no, seed: 0.8 }, 9);
  drum(b, [-L - 0.09, 0.72, 0], [-L, 0.72, 0], 0.08, { mat: BURNT, ...no, seed: 0.6 }, 8);
  for (const e of [-1, 1])
    stick(b, [L - 0.05, 0.75, e * 0.08], [L + 0.17, 0.82, e * 0.07], 0.03, { mat: BURNT, ...no });
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + h(3),
      r = 0.52 + 0.08 * h(10 + i);
    b.block(1.25 * r * cos(a), -0.05, r * sin(a), 0.2 + 0.08 * h(30 + i), 0.17 + 0.07 * h(50 + i), 0.18, { mat: STONE, ...no, yaw: a, seed: h(70 + i) }); // prettier-ignore
  }
  for (let i = 0; i < 8; i++) b.block(0.36 * (h(90 + i) - 0.5) * 2, 0.01, 0.24 * (h(110 + i) - 0.5) * 2, 0.24, 0.07, 0.08, { mat: i % 3 ? BURNT : GLOW, ...no, yaw: 6 * h(130 + i) }); // prettier-ignore
  b.block(0.1, 0.13, 0.02, 0.42, 0.03, 0.2, { ...I, seed: 0.3 }); // what drips is not wasted
  drum(b, [0.95, 0, -0.55], [0.95, 0.24, -0.55], 0.17, { mat: STRAW, ...no }, 9);
}
