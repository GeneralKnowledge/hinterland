// One man in full plate with a two-handed sword in one hand, among as many as care to try. What he does is planned one movement at a time, from who stands where
// at that moment (staging.js, the same way the planned fights are made), and then really happens: the blade meets whoever it passes through, however many, and
// has less left in it after each. Nobody has decided how it ends. Iron keeps nearly everything out, but not his breath: they hang on to him, pull him
// down, and look for the gaps.
//
//   battle.add({...}) gives m; new Plated(m) makes him that. battle.js calls update() and struck(); battlefield.js draws `pose`, `blade` and the suit.
// Lengths in a movement are his own (he is S times as tall as others), [to the right, up, forwards] from where he stood when it began.
import { Keys, Man, add, sub, unit, smooth, times, about } from './staging.js';
import { forget } from './acting.js';
import { GEAR, WEAR } from './crowd.js';

const { sin, cos, atan2, hypot, abs, min, max, PI } = Math,
  RAD = PI / 180,
  UP = [0, 1, 0],
  BLADE = [0.22, 1.16], // from where to where on the sword it cuts
  HANG = 6, // so many find room to hang on to him
  wrap = a => a - 2 * PI * Math.round(a / (2 * PI)),
  dir = (az, el) => [sin(az * RAD) * cos(el * RAD), sin(el * RAD), cos(az * RAD) * cos(el * RAD)],
  // a fist on a long arm r from its shoulder, and the blade in it, both as [degrees to the right of ahead, degrees up], as the chest is turned
  arc = (t, [a, e], [b, f], r = 0.5, more) => ({
    t,
    at: add([0.18, 0, 0], dir(a, e), r),
    way: dir(b, f),
    ...more,
  }),
  // where the sword is between two blows: hanging at his right, or across him
  REST = {
    R: { at: [0.31, -0.55, 0.06], way: unit([0.16, -0.62, 0.76]), pole: [0.5, -0.4, -0.8] },
    L: { ...arc(0, [-50, -26], [-100, 14], 0.42), pole: [0.6, -0.7, 0.3] },
  },
  HAND = { at: [-0.31, -0.46, 0.14], way: [0, 0.2, 0.98] }, // and his other hand
  WAY = { at: [-0.42, -0.26, 0.02], way: [-0.35, 0.3, 0.9] }; // out of the way

// ---- the movements. c: { r(a, b): luck, from: which way he faces as it begins, in degrees to the right; side: where the sword is; at: [right, forwards] of whoever
// it is meant for }. Each gives { K, arms, end, cuts: [[from, to], ...], side: where it leaves the sword, free: from when on something else may begin, ... }.
const stand = c => new Keys().key(0, { p: [0, 0], h: 0.93, face: c.from, lean: [0, 0], bend: [0, 0, 0], L: [-0.17, 0.05], R: [0.18, -0.05] }), // prettier-ignore
  // so much longer because he has to turn first; and a key halfway if it is far
  turned = (K, c, t, face) => {
    const d = face - c.from;
    if (abs(d) > 70)
      K.key(t * 0.5, { face: c.from + d * 0.5, L: [-0.18, 0.08], R: [0.2, -0.06], long: t * 0.35 });
    return K;
  },
  late = c => (abs(c.from) / 180) * 0.36;
export const MOVES = {
  // From the right to the left with everything he has, or back again if the sword is over there.
  cleave(c) {
    const a = 0.6 * c.r(0.88, 1.2) + late(c),
      k = c.r(0.5, 1) * min(1.2, max(0.25, hypot(...c.at) - 0.9)), // how far he steps into it
      e = c.r(-24, 7), // how high it goes
      b = c.r(0.85, 1.15),
      K = stand(c);
    if (c.side === 'R') {
      turned(K, c, a - 0.34, 14)
        .key(a - 0.34, { p: [0.03, 0.06 * k], h: 0.9, face: 14, lean: [-0.06, 0.04], bend: [-6, 0, 40 * b], at: true, L: [-0.18, 0.28 * k + 0.04], R: [0.22, -0.2], long: 0.22 })
        .key(a - 0.12, { p: [-0.02, 0.26 * k], h: 0.87, face: 6, lean: [0.06, 0], bend: [0, 0, 26 * b], at: true, L: [-0.26, 0.74 * k + 0.06], long: 0.2 })
        .key(a, { p: [-0.04, 0.38 * k], h: 0.86 + e * 0.002, face: -4, lean: [0.12, -0.02], bend: [6, 0, -4] })
        .key(a + 0.13, { p: [-0.06, 0.48 * k], h: 0.86, face: -14, lean: [0.14, -0.05], bend: [10, 0, -30 * b] })
        .key(a + 0.34, { p: [-0.03, 0.6 * k], h: 0.88, face: -18, lean: [0.08, -0.03], bend: [8, 0, -40 * b], at: true, R: [0.2, 0.98 * k], long: 0.3 })
        .key(a + 0.75, { p: [-0.01, 0.66 * k], h: 0.92, face: -10, lean: [0.03, 0], bend: [4, 0, -30] }); // prettier-ignore
      return { K, end: a + 0.75, free: a + c.r(0.34, 0.5), side: 'L', cuts: [[a - 0.13, a + 0.2]], arms: {
        R: [
          { t: 0, ...REST.R }, arc(max(0.05, a - 0.62), [70, -24], [96, 14], 0.5), arc(a - 0.36, [98, 14], [150, 40], 0.52, { pole: [0.5, -0.6, -0.6] }), arc(a - 0.22, [92, 16 + e * 0.4], [140, 22], 0.54, { pole: [0.5, -0.6, -0.6] }),
          arc(a - 0.09, [56, 10 + e], [72, 8 + e], 0.56, { pole: [0.7, -0.6, 0] }), arc(a, [12, 2 + e], [-3, 2 + e], 0.57, { pole: [0.8, -0.5, 0.2] }), arc(a + 0.1, [-26, -8 + e], [-52, -4 + e], 0.54, { pole: [0.6, -0.6, 0.4] }),
          arc(a + 0.24, [-52, -14], [-104, 0], 0.44, { pole: [0.6, -0.7, 0.4] }), arc(a + 0.42, [-56, -18], [-118, 8], 0.42, { pole: [0.6, -0.7, 0.4] }), { ...REST.L, t: a + 0.75 },
        ],
        L: [{ t: 0, ...HAND }, { t: a - 0.2, at: [-0.36, -0.1, 0.36], way: [0.1, 0.6, 0.8] }, { t: a + 0.15, at: [-0.44, -0.28, -0.04], way: [-0.4, 0.2, 0.9] }, { t: a + 0.7, ...HAND }],
      } }; // prettier-ignore
    }
    turned(K, c, a - 0.25, -16)
      .key(a - 0.24, { p: [-0.04, 0.1 * k], h: 0.88, face: -16, lean: [0.03, -0.03], bend: [2, 0, -46 * b], at: true, L: [-0.2, 0.5 * k + 0.05], long: 0.22 })
      .key(a, { p: [0, 0.38 * k], h: 0.87 + e * 0.002, face: 0, lean: [0.1, 0], bend: [4, 0, -4] })
      .key(a + 0.14, { p: [0.03, 0.49 * k], h: 0.87, face: 10, lean: [0.1, 0.05], bend: [4, 0, 26 * b] })
      .key(a + 0.36, { p: [0.04, 0.64 * k], h: 0.9, face: 14, lean: [0.04, 0.02], bend: [0, 0, 32 * b], at: true, R: [0.22, 0.94 * k], long: 0.32 })
      .key(a + 0.8, { p: [0.03, 0.7 * k], h: 0.93, face: 8, lean: [0.02, 0], bend: [2, 0, 12] }); // prettier-ignore
    return { K, end: a + 0.8, free: a + c.r(0.36, 0.52), side: 'R', cuts: [[a - 0.12, a + 0.22]], arms: {
      R: [
        { ...REST.L, t: 0 }, arc(a - 0.3, [-54, -16], [-124, 12], 0.44, { pole: [0.6, -0.7, 0.4] }), arc(a - 0.18, [-50, -10], [-108, 6], 0.46, { pole: [0.6, -0.7, 0.4] }),
        arc(a - 0.07, [-18, e], [-52, 6 + e], 0.55, { pole: [0.7, -0.6, 0.4] }), arc(a, [18, 4 + e], [6, 6 + e], 0.57, { pole: [0.8, -0.5, 0.2] }), arc(a + 0.1, [54, 10 + e], [62, 12 + e], 0.56, { pole: [0.7, -0.6, 0] }),
        arc(a + 0.24, [84, 10], [112, 20], 0.52, { pole: [0.6, -0.6, -0.4] }), arc(a + 0.5, [80, -20], [100, 0], 0.48, { pole: [0.6, -0.5, -0.6] }), { ...REST.R, t: a + 0.8 },
      ],
      L: [{ t: 0, ...HAND }, { t: a - 0.1, at: [-0.34, -0.36, 0.2], way: [0, 0.4, 0.9] }, { t: a + 0.2, ...WAY }, { t: a + 0.75, ...HAND }],
    } }; // prettier-ignore
  },
  // From as high as he can reach, straight down.
  over(c) {
    const n = 0.72 * c.r(0.9, 1.15) + late(c),
      k = c.r(0.8, 1) * min(1.1, max(0.3, hypot(...c.at) - 0.85)),
      K = stand(c),
      w = c.r(-8, 8); // not quite straight
    turned(K, c, n - 0.36, 6)
      .key(n - 0.34, { p: [0, 0.02], h: 0.95, face: 6 + w, lean: [-0.08, 0], bend: [-16, 0, 26], at: true, L: [-0.18, 0.12], R: [0.18, -0.24], long: 0.22 })
      .key(n - 0.14, { p: [0, 0.16 * k], h: 0.94, face: 4 + w, lean: [0.0, 0], bend: [-8, 0, 14], at: true, L: [-0.2, 0.62 * k], long: 0.2 })
      .key(n, { p: [0, 0.32 * k], h: 0.85, face: 2 + w, lean: [0.2, 0], bend: [18, 0, -5] })
      .key(n + 0.13, { p: [0, 0.38 * k], h: 0.81, face: w, lean: [0.29, 0], bend: [27, 0, -11] })
      .key(n + 0.45, { p: [0, 0.38 * k], h: 0.84, face: w, lean: [0.2, 0], bend: [18, 0, -8] })
      .key(n + 0.95, { p: [0, 0.46 * k], h: 0.93, face: w, lean: [0.02, 0], bend: [2, 0, 4], at: true, R: [0.18, 0.4 * k], long: 0.35 }); // prettier-ignore
    return { K, end: n + 0.95, free: n + c.r(0.5, 0.7), side: 'R', cuts: [[n - 0.1, n + 0.1]], falls: true, arms: {
      R: [
        { ...REST[c.side], t: 0 }, arc(n - 0.42, [70, 55], [150, 62], 0.5, { pole: [0.8, 0.2, 0.3] }), arc(n - 0.26, [60, 66], [172, 40], 0.5, { pole: [0.8, 0.3, 0.4] }), arc(n - 0.1, [24, 60], [0, 84], 0.55, { pole: [0.8, 0, 0.4] }),
        arc(n, [2, 8], [-2, 6], 0.56, { pole: [0.8, -0.4, 0.1] }), arc(n + 0.12, [-12, -38], [-8, -34], 0.54, { pole: [0.8, -0.4, 0] }), arc(n + 0.35, [-12, -48], [-6, -42], 0.54, { pole: [0.8, -0.4, 0] }), { ...REST.R, t: n + 0.95 },
      ],
      L: [{ t: 0, ...HAND }, { t: n - 0.2, at: [-0.38, -0.1, 0.34], way: [0, 0.6, 0.8] }, { t: n + 0.1, at: [-0.42, -0.4, 0], way: [-0.2, 0.2, 0.95] }, { t: n + 0.9, ...HAND }],
    } }; // prettier-ignore
  },
  // All the way round, the sword at the end of his arm: when they are on every side of him, or hang on to him.
  whirl(c) {
    const a = 0.42 * c.r(0.9, 1.15),
      T = 0.62 * c.r(0.92, 1.12), // for the whole of it
      e = c.r(-7, 7),
      K = stand(c),
      f = c.from,
      R = [];
    // to the left if the sword begins at the right, and the other way about
    const s = c.side === 'R' ? -1 : 1,
      side = c.side === 'R' ? 'L' : 'R';
    K.key(a - 0.08, { h: 0.87, face: f - 24 * s, lean: [0.02, 0], bend: [2, 0, -34 * s] });
    for (let i = 1; i <= 6; i++)
      K.key(a + (T * i) / 6, { p: [0.03 * sin(i), 0.05 * i], h: 0.86, face: f - 24 * s + 64 * i * s, lean: [0.08, 0], bend: [4, 0, (i < 5 ? 10 : 26) * s], [(i % 2 === 0) === s > 0 ? 'L' : 'R']: (i % 2 === 0) === s > 0 ? [-0.24, 0.1] : [0.26, 0.08], long: T / 6 }); // prettier-ignore
    K.key(a + T + 0.5, {
      h: 0.92,
      face: f + 360 * s,
      lean: [0.02, 0],
      bend: [2, 0, 12 * s],
      L: [-0.18, 0.05],
      long: 0.25,
    });
    const at = u => (s < 0 ? 40 - 78 * u : -46 + 100 * u);
    for (let i = 0; i <= 5; i++) R.push(arc(a + (T * i) / 5, [at(i / 5), 3 + e], [at(i / 5) * (s < 0 ? 1.3 : 1.15) - 6 * s, 3 + e], 0.56, { pole: [0.7, -0.6, 0.1] })); // prettier-ignore
    return { K, end: a + T + 0.5, free: a + T + c.r(0.2, 0.35), side, whirls: a + T * 0.4, cuts: [[a + 0.03, a + T]], turns: 360 * s, arms: {
      R: [{ ...REST[c.side], t: 0 }, ...(s < 0 ? [arc(a - 0.12, [92, 6], [140, 16], 0.54, { pole: [0.5, -0.6, -0.6] })] : [arc(a - 0.1, [-54, -12], [-120, 8], 0.45, { pole: [0.6, -0.7, 0.4] })]), ...R, { ...REST[side], t: a + T + 0.45 }],
      L: [{ t: 0, ...HAND }, { t: a, at: [-0.5, -0.1, 0.02], way: [-0.6, 0.4, 0.6] }, { t: a + T, at: [-0.5, -0.12, 0.02], way: [-0.6, 0.4, 0.6] }, { t: a + T + 0.45, ...HAND }],
    } }; // prettier-ignore
  },
  // The sole of his boot, in the belly or the chest.
  kick(c) {
    const b = 0.44 * c.r(0.9, 1.2) + late(c),
      d = hypot(...c.at),
      p = max(0, d - 0.86),
      up = c.r(0.72, 0.98),
      K = stand(c);
    turned(K, c, b - 0.2, 0)
      .key(b - 0.17, { p: [-0.05, 0.08 + p * 0.7], h: 0.93, face: 6, lean: [-0.02, -0.04], bend: [10, 0, -6], at: true, L: [-0.12, 0.1 + p * 0.8], R: [0.14, 0.34 + p, 0.62], long: 0.22 })
      .key(b, { p: [-0.04, 0.18 + p], h: 0.94, face: -4, lean: [-0.16, -0.05], bend: [6, 0, 8], head: [8, 0, 0], at: true, R: [0.07, 0.78 + p, up], long: 0.13 })
      .key(b + 0.08, { p: [-0.03, 0.22 + p], h: 0.93, lean: [-0.17, -0.04], bend: [6, 0, 8], at: true, R: [0.07, 0.84 + p, up - 0.02], long: 0.08 })
      .key(b + 0.38, { p: [0.02, 0.42 + p], h: 0.9, face: 0, lean: [0.08, 0], bend: [6, 0, 2], head: [0, 0, 0], at: true, R: [0.16, 0.62 + p], long: 0.28 })
      .key(b + 0.75, { p: [0.0, 0.5 + p], h: 0.93, lean: [0.02, 0], bend: [2, 0, 2] }); // prettier-ignore
    const S = c.side === 'R' ? { at: [0.44, -0.42, -0.02], way: unit([0.5, -0.3, 0.6]) } : REST.L;
    return { K, end: b + 0.75, free: b + c.r(0.4, 0.55), side: c.side, foot: { t: b, at: [0.07, up, 0.86 + p], how: 'kick' }, arms: {
      R: [{ ...REST[c.side], t: 0 }, { ...S, t: b }, { ...REST[c.side], t: b + 0.7 }],
      L: [{ t: 0, ...HAND }, { t: b, at: [-0.44, -0.16, 0.18], way: [-0.2, 0.7, 0.6] }, { t: b + 0.7, ...HAND }],
    } }; // prettier-ignore
  },
  // Somebody who lies in his way.
  stamp(c) {
    const b = 0.5 * c.r(0.9, 1.15) + late(c),
      p = max(0, hypot(...c.at) - 0.42),
      K = stand(c);
    turned(K, c, b - 0.2, 0)
      .key(b - 0.22, { p: [-0.05, p * 0.8], h: 0.93, face: 0, lean: [0.02, -0.03], bend: [8, 0, 0], head: [16, 0, 0], at: true, L: [-0.14, 0.04 + p * 0.8], R: [0.1, 0.3 + p, 0.46], long: 0.24 })
      .key(b, { p: [-0.01, 0.16 + p], h: 0.92, lean: [0.1, 0], bend: [12, 0, 0], head: [16, 0, 0], at: true, R: [0.05, 0.42 + p, 0.14], long: 0.13 })
      .key(b + 0.35, { p: [0.02, 0.32 + p], h: 0.97, lean: [0.04, 0], bend: [4, 0, 0], head: [0, 0, 0] })
      .key(b + 0.75, { p: [0, 0.62 + p], h: 0.93, lean: [0.03, 0], bend: [2, 0, 0], at: true, L: [-0.18, 0.86 + p], long: 0.36 }); // prettier-ignore
    return { K, end: b + 0.8, free: b + 0.65, side: c.side, foot: { t: b, at: [0.05, 0.12, 0.42 + p], how: 'stamp' }, arms: { R: [{ ...REST[c.side], t: 0 }, { ...REST[c.side], t: b + 0.7 }], L: [{ t: 0, ...HAND }, { t: b, ...WAY }, { t: b + 0.7, ...HAND }] } }; // prettier-ignore
  },
  // By the collar, and his helmet in their face.
  butt(c) {
    const h = 0.56 * c.r(0.9, 1.15) + late(c),
      p = max(0, hypot(...c.at) - 0.62),
      K = stand(c),
      neck = [0, 1.46 / c.S, hypot(...c.at) - 0.05];
    turned(K, c, h - 0.25, 0)
      .key(h - 0.22, { p: [-0.03, p * 0.6 - 0.05], h: 0.94, face: 0, lean: [-0.1, 0], bend: [-14, 0, 10], head: [-16, 0, 0], at: true, L: [-0.18, 0.1 + p * 0.7], R: [0.18, -0.12 + p * 0.6], long: 0.24 })
      .key(h, { p: [-0.03, 0.12 + p], h: 0.9, lean: [0.24, 0], bend: [18, 0, 6], head: [22, 0, 0], at: true, L: [-0.2, 0.3 + p], long: 0.2 })
      .key(h + 0.12, { p: [-0.03, 0.14 + p], h: 0.9, lean: [0.24, 0], bend: [18, 0, 6], head: [20, 0, 0] })
      .key(h + 0.55, { p: [0, 0.2 + p], h: 0.93, lean: [0.02, 0], bend: [0, 0, 4], head: [0, 0, 0], at: true, R: [0.18, 0.12 + p], long: 0.3 }); // prettier-ignore
    const held = { by: (_, t) => ({ at: add(neck, [0, 0, -0.16 * smooth((t - h + 0.3) / 0.25)]), way: unit([0.9, 0.4, 0]), pole: [-0.7, -0.7, 0] }) }; // prettier-ignore
    return { K, end: h + 0.6, free: h + 0.4, side: c.side, stuns: h - 0.2, foot: { t: h, at: [0, 1.5 / c.S, hypot(...c.at)], how: 'butt' }, arms: {
      R: [{ ...REST[c.side], t: 0 }, { ...REST[c.side], t: h + 0.55 }],
      L: [{ t: 0, ...HAND }, { t: h - 0.24, ...held }, { t: h + 0.02, ...held }, { t: h + 0.3, at: [-0.34, -0.3, 0.36], way: [0.2, 0.5, 0.9] }, { t: h + 0.58, ...HAND }],
    } }; // prettier-ignore
  },
  // By the throat, off the ground, and down again. Two people in one movement: `other` is made from where he is and how tall they are.
  slam(c) {
    const g = 0.4 + late(c),
      q = c.r(0.72, 0.95), // how long he takes over it
      l = g + 0.6 * q,
      s = l + c.r(0.5, 0.95) * q,
      f = s + 0.36,
      d = hypot(...c.at),
      p = max(-0.05, d - 0.78),
      K = stand(c);
    turned(K, c, g, 8)
      .key(g, { p: [-0.02, p], h: 0.92, face: 8, lean: [0.07, 0], bend: [2, 0, 24], at: true, L: [-0.2, 0.18 + p], long: 0.26 })
      .key(g + 0.26 * q, { p: [-0.02, p + 0.08], h: 0.9, face: 8, lean: [0.03, 0], bend: [0, 0, 22] })
      .key(l, { p: [-0.02, p + 0.1], h: 0.95, face: 6, lean: [-0.05, 0.02], bend: [-8, 0, 20], head: [-6, 0, 0], at: true, R: [0.24, p - 0.3], long: 0.28 })
      .key(s - 0.1, { p: [-0.02, p + 0.1], h: 0.95, face: 6, lean: [-0.06, 0.02], bend: [-10, 0, 20], head: [-8, 0, 0] })
      .key(s + 0.2, { p: [0, p + 0.38], h: 0.78, face: 4, lean: [0.45, 0], bend: [16, 0, 16], head: [0, 0, 0], at: true, L: [-0.3, p + 0.76], long: 0.24 })
      .key(f, { p: [0.02, p + 0.82], h: 0.52, face: 2, lean: [0.95, 0], bend: [26, 0, 12], head: [-10, 0, 0], at: true, R: [0.3, p + 0.28, 0.04], long: 0.24 })
      .key(f + 0.25, { p: [0.02, p + 0.82], h: 0.53, face: 2, lean: [0.85, 0], bend: [24, 0, 10], head: [-8, 0, 0] })
      .key(f + 0.75, { p: [-0.02, p + 0.8], h: 0.9, face: 0, lean: [0.08, 0], bend: [6, 0, 4], head: [0, 0, 0], at: true, R: [0.2, p + 0.6], long: 0.4 }); // prettier-ignore
    const out = { at: [0.42, -0.48, -0.02], way: unit([0.4, -0.55, 0.6]) },
      by = { by: (_, t) => ({ at: c.neck(t), way: unit([0.95, 0.3, 0]), pole: [-0.8, -0.5, -0.1] }) };
    return { K, end: f + 0.75, free: f + 0.6, side: 'R', holds: [g, f], arms: {
      R: [{ ...REST[c.side], t: 0 }, { ...out, t: g }, { ...out, t: s }, { t: f - 0.05, at: [0.5, -0.12, 0.02], way: unit([0.86, 0.3, 0.3]) }, { t: f + 0.3, at: [0.5, -0.12, 0.02], way: unit([0.86, 0.3, 0.3]) }, { ...REST.R, t: f + 0.75 }],
      L: [{ t: 0, ...HAND }, { t: g - 0.15, at: [-0.26, -0.1, 0.4], way: [0.5, 0.8, 0.3], pole: [-0.7, -0.6, 0] }, { t: g, ...by }, { t: f + 0.25, ...by }, { t: f + 0.6, ...HAND }],
    }, other: v => throttled(v, { c, g, l, s, f, d, p: p + 0.76, k: c.S / v.tall }) }; // prettier-ignore
  },
  // He walks. Nobody has ever seen him run.
  walk(c) {
    const d = hypot(...c.at),
      v = c.r(1.45, 1.75),
      T = max(0.7, d / v),
      K = stand(c);
    if (abs(c.from) > 70) K.key(0.2, { face: c.from * 0.5 });
    K.go(0.02, T, [0, d], { clip: 'walk', wide: 1.2, slow: 0.25, speed: 0.3, lean: [0.03, 0], h: 0.93, foot: c.r(0, 1), fade: [0.25, 0.25] }); // prettier-ignore
    return { K, end: T, free: T - 0.08, side: c.side, walks: true, arms: { R: [{ ...REST[c.side], t: 0 }], L: [{ t: 0, free: true }] } }; // prettier-ignore
  },
  // A breath, looking for the next.
  stand(c) {
    const T = c.r(0.35, 0.8),
      K = stand(c).key(T, { h: 0.925, face: 0, bend: [3, 0, c.r(-8, 8)], L: [-0.18, 0.06], R: [0.19, -0.05], long: 0.25 }); // prettier-ignore
    return {
      K,
      end: T + 0.3,
      free: T,
      side: c.side,
      arms: { R: [{ ...REST[c.side], t: 0 }], L: [{ t: 0, ...HAND }] },
    };
  },
  // Too many of them. Onto a knee, and if he has it in him, up again.
  down(c) {
    const T = c.r(2.2, 3.6),
      K = stand(c)
        .key(0.45, { p: [0.03, 0.1], h: 0.72, lean: [0.2, 0.08], bend: [16, 6, 0], at: true, L: [-0.18, 0.36], R: [0.2, -0.24, 0.06], long: 0.35 })
        .key(0.8, { p: [0.04, 0.14], h: 0.53, lean: [0.34, 0.1], bend: [26, 8, 0], head: [10, 0, 0], at: true, R: [0.2, -0.36, 0.08], long: 0.25 })
        .key(T * 0.6, { h: 0.5, lean: [0.42, 0.04], bend: [30, -4, 6], head: [4, 0, 14] })
        .key(T, { h: 0.52, lean: [0.34, 0.06], bend: [24, 0, 0], head: [-6, 0, 0] })
        .key(T + 0.8, { p: [0, 0.2], h: 0.93, lean: [0.02, 0], bend: [2, 0, 0], head: [0, 0, 0], at: true, R: [0.18, 0.12], long: 0.4 }); // prettier-ignore
    const prop = { at: [0.34, -0.5, 0.34], way: unit([0.1, -0.86, 0.3]) };
    return { K, end: T + 0.8, free: T + 0.7, side: 'R', low: [0.5, T + 0.3], arms: { R: [{ ...REST[c.side], t: 0 }, { ...prop, t: 0.8 }, { ...prop, t: T + 0.2 }, { ...REST.R, t: T + 0.8 }], L: [{ t: 0, ...HAND }, { t: 0.8, at: [-0.26, -0.5, 0.3], way: [0.2, -0.5, 0.8] }, { t: T, at: [-0.26, -0.44, 0.3], way: [0.2, -0.5, 0.8] }, { t: T + 0.8, ...HAND }] } }; // prettier-ignore
  },
  // The end of him.
  dies(c) {
    const K = stand(c)
      .key(0.5, { p: [0.02, 0.06], h: 0.8, lean: [0.06, 0.06], bend: [10, 6, 0], head: [14, 0, 0] })
      .key(1.0, { p: [0.03, 0.08], h: 0.5, lean: [0.0, 0.03], bend: [12, 4, 0], head: [22, 0, 0], at: true, L: [-0.16, -0.32, 0.07], R: [0.2, -0.34, 0.07], long: 0.35 })
      .key(2.3, { h: 0.48, lean: [0.06, 0.06], bend: [16, 6, 0], head: [30, 0, 0] })
      .key(3.0, { drop: 1, p: [0.06, 0.44], h: 0.17, up: unit([0.08, 0.03, 1]), front: [0, -1, 0], bend: [2, 0, 0], head: [0, 0, 24] }); // prettier-ignore
    const low = { at: [0.34, -0.5, 0.2], way: [0.1, 0.1, 1] };
    return { K, end: 1e9, free: 1e9, side: 'R', still: 3.2, arms: { R: [{ ...REST[c.side], t: 0 }, { ...low, t: 1 }, { t: 3, at: [0.4, 0.1, 0.16], way: [0.1, 0.9, 0.1] }], L: [{ t: 0, ...HAND }, { t: 1, at: [-0.3, -0.52, 0.12], way: [0, 0, 1] }, { t: 3, at: [-0.34, -0.42, 0.14], way: [0, -0.9, 0.2] }] } }; // prettier-ignore
  },
};
// Whoever has his hand at their throat. v: { at: [right, forwards], face, tall }; k: his metre in theirs.
function throttled(v, { g, l, s, f, p, k }) {
  const [x0, z0] = v.at,
    z = p * k,
    K = new Keys()
      .key(0, { p: [x0 * k, z0 * k], h: 0.92, face: v.face, lean: [0, 0], bend: [2, 0, 0], L: [-0.15, 0.06], R: [0.16, -0.06] })
      .key(g, { p: [0, z], h: 0.92, face: 178, lean: [-0.04, 0], bend: [-3, 0, 2], head: [-10, 0, 0], L: 'free', R: 'free', long: 0.2 })
      .key(g + 0.25, { p: [0, z], h: 0.98, lean: [-0.06, 0], bend: [-6, 0, 2], head: [-18, 0, 0] })
      .key(l, { p: [-0.02, z - 0.03], h: 1.34, face: 180, lean: [-0.05, 0.02], bend: [4, 0, -4], head: [-20, 0, 0] })
      .key((l + s) / 2, { p: [0, z - 0.05], h: 1.42, lean: [-0.05, -0.04], bend: [8, -5, 7], head: [-20, 0, 0] })
      .key(s, { p: [0, z - 0.06], h: 1.44, lean: [-0.04, 0.02], bend: [4, 3, -4], head: [-18, 0, 0] })
      .key(s + 0.2, { p: [0.02, z + 0.12], h: 0.98, up: unit([0, 0.72, 0.7]), front: unit([0, 0.7, -0.72]), bend: [16, 0, 0], head: [6, 0, 0] })
      .key(f, { p: [0.03, z + 0.26], h: 0.15, up: [0, 0.04, 1], front: [0, 1, 0], bend: [4, 0, 0], head: [12, 0, 0] }), // prettier-ignore
    grips = i => ({ by: (m, t) => ({ at: m.shown(t, [0.05 * i, 0.03, 0.27]), way: m.shown(t, [-0.9 * i, 0.3, 0.2], true), pole: m.shown(t, [0.9 * i, -0.4, 0], true) }) }); // prettier-ignore
  return new Man('throttled', K, {
    alive: [[-9, 0.6], [l, 2.4]],
    jolts: [{ t: g, head: [-14, 0, 0], k: 8 }, { t: f, bend: [-8, 0, 0], head: [22, 0, 0] }],
    arms: {
      R: [{ t: 0, at: [0.34, -0.1, 0.3], way: [0.2, 0.8, 0.4] }, { t: g, at: [0.4, 0.05, 0.36], way: [0.4, 0.8, 0.3] }, { t: g + 0.35, ...grips(1) }, { t: s + 0.1, ...grips(1) }, { t: f, at: [0.5, 0.14, 0.12], way: [0.2, 0.9, 0] }],
      L: [{ t: 0, at: [-0.3, -0.1, 0.3], way: [0.3, 0.7, 0.5] }, { t: g + 0.15, ...grips(-1) }, { t: s + 0.1, ...grips(-1) }, { t: f, at: [-0.5, 0.1, 0.12], way: [-0.2, 0.9, 0] }],
    },
  }); // prettier-ignore
}

// a finished pose, turned about the upright line
const turnedBy = (a, yaw, out = new Float64Array(63)) => {
    const q = about(UP, yaw);
    out[1] = a[1];
    out[0] = out[2] = 0;
    for (let i = 3; i < 63; i += 4) {
      const v = times(q, [a[i], a[i + 1], a[i + 2], a[i + 3]]);
      for (let j = 0; j < 4; j++) out[i + j] = v[j];
    }
    return out;
  },
  // from one pose to another
  between = (a, b, u, out) => {
    for (let i = 0; i < 3; i++) out[i] = a[i] + (b[i] - a[i]) * u;
    for (let i = 3; i < 63; i += 4) {
      const s = a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2] + a[i + 3] * b[i + 3] < 0 ? -1 : 1;
      let l = 0;
      for (let j = 0; j < 4; j++) {
        const v = a[i + j] * (1 - u) * s + b[i + j] * u;
        out[i + j] = v;
        l += v * v;
      }
      l = Math.sqrt(l) || 1;
      for (let j = 0; j < 4; j++) out[i + j] /= l;
    }
    return out;
  };

export class Plated {
  constructor(m, { tall = 1.18 } = {}) {
    Object.assign(this, { m, battle: m.battle, S: tall, side: 'R', t: 0, rate: 1, last: '', felled: 0, met: 0, glanced: 0, wounds: 0, does: {}, sparks: [] }); // prettier-ignore
    m.iron = this;
    m.tall = tall;
    m.breath = m.health = 1;
    this.facing = m.yaw; // which way he faces, as yaw
    this.x = m.x;
    this.z = m.z;
    this.hangs = []; // who has hold of him
    this.pose = null;
    this.begins('stand', [0, 1]);
  }
  r = (a, b) => a + (b - a) * this.battle.r();
  // From his own measure of the movement that goes on into the world: [x, y above the ground, z].
  out([r, u, f]) {
    const { S, yaw, x0, z0 } = this,
      c = cos(yaw),
      s = sin(yaw);
    return [x0 + S * (c * r - s * f), S * u, z0 + S * (-s * r - c * f)];
  }
  // at: [right, forwards] in metres, as he faces now: the movement itself is made straight ahead.
  begins(name, [r, f], who = null) {
    const { m, S } = this,
      a = atan2(r, f), // to the right
      yaw = wrap(this.facing - a),
      c = { r: this.r, S, from: -a / RAD, side: this.side, at: [0, hypot(r, f) / S], neck: null };
    if (this.now) this.ends();
    this.was = this.pose && { pose: this.pose.slice(), blade: this.blade };
    this.x0 = m.x;
    this.z0 = m.z;
    this.yaw = yaw;
    this.t = 0;
    this.last = name;
    this.does[name] = (this.does[name] ?? 0) + 1;
    const M = (this.now = MOVES[name](c));
    M.name = name;
    M.who = who;
    M.hit = new Set();
    M.power = (0.7 + 0.3 * m.breath) * this.r(0.92, 1.08);
    M.man = new Man('plated', M.K, { arms: M.arms, alive: [[-9, 0.6 + 1.6 * (1 - m.breath)]] });
    m.breath = max(0, m.breath - ({ cleave: 0.016, over: 0.02, whirl: 0.05, slam: 0.035, kick: 0.012, down: -0.12 }[name] ?? 0) * (1 + 0.25 * this.hangs.length)); // prettier-ignore
    if (M.other && who) {
      // they are part of it from now on
      const d = this.back(who.x, who.z);
      M.two = M.other({ at: d, face: (wrap(yaw - who.yaw) / RAD), tall: who.tall ?? 1 }); // prettier-ignore
      const k = (who.tall ?? 1) / S;
      c.neck = t => M.two.shown(min(t, M.holds[1]), [0, 0.09, 0.075]).map(v => v * k);
      who.led = m;
      who.blow = who.ward = null;
      who.lands = 0;
      who.held = { pose: new Float64Array(63), by: this };
    }
  }
  // The other way about: where somebody in the world is, in this movement: [right, forwards].
  back(x, z) {
    const { S, yaw, x0, z0 } = this,
      c = cos(yaw),
      s = sin(yaw),
      a = (x - x0) / S,
      b = (z - z0) / S;
    return [c * a - s * b, -s * a - c * b];
  }
  ends() {
    const { two, who, man } = this.now;
    if (two) forget(two.name);
    forget(man.name);
    if (who?.held?.by === this && who.led === this.m) this.lets(who);
  }
  lets(q) {
    q.led = null;
    q.held = null;
  }
  // Everybody of the others who can be fought: [who, metres off, how far to the right of where he looks, in radians].
  around(r = 6) {
    const { m, battle, facing } = this,
      l = [];
    for (const q of battle.about(m.x, m.z, r)) {
      if (q.side === m.side || q.led || q.hangs) continue;
      const x = q.x - m.x,
        z = q.z - m.z,
        d = hypot(x, z);
      if (d < r) l.push([q, d, wrap(facing - atan2(-x, -z))]);
    }
    return l;
  }
  // What next. Everything that could be done now is weighed by who stands where.
  chooses() {
    const { m, battle } = this,
      l = this.around(7),
      up = l.filter(([q]) => q.mode === 'fight' && !(q.flat > 0)),
      near = up.filter(([, d]) => d < 2.35),
      n = this.hangs.length,
      best = { v: -1 },
      weigh = (v, name, at, who) => {
        v += battle.r() * 0.9 - (name === this.last ? 0.55 : 0);
        if (v > best.v) Object.assign(best, { v, name, at, who });
      },
      to = ([, d, a]) => [sin(a) * d, cos(a) * d];
    if (n >= 3 && battle.r() < 0.1 * n * (1.35 - m.breath) - 0.12) return this.begins('down', [0, 1]);
    if (n) weigh(0.7 + 0.8 * n, 'whirl', [0, 1]);
    for (const o of near) {
      const [q, d, a] = o,
        turn = (abs(a) / PI) * 0.9,
        many = near.filter(([, , b]) => abs(wrap(b - a)) < 0.95).length,
        board = battle.boarded(q);
      if (d > 0.8) weigh(0.6 + 1.1 * (1 - Math.exp(-many / 3)) - turn, 'cleave', to(o), q);
      if (d > 1) weigh((board ? 0.9 : 0.55) + 0.1 * many - turn, 'over', to(o), q);
      if (d < 1.55) weigh((board ? 1.6 : 1.05) - turn, 'kick', to(o), q);
      if (d < 1.6 && near.length < 9 && !n && abs(a) < 1.3) weigh(1.5 - turn - 0.05 * near.length, 'slam', to(o), q); // prettier-ignore
      if (d < 1.2 && abs(a) < 1) weigh(1.1 - turn, 'butt', to(o), q);
    }
    const sides = new Set(near.map(([, , a]) => Math.round(a / (PI / 2)) & 3)).size;
    if (near.length > 3 && sides > 2 && m.breath > 0.25) weigh(0.35 * near.length, 'whirl', [0, 1]);
    for (const o of l)
      if (o[0].flat > 0.4 && o[1] < 1.3 && abs(o[2]) < 1.2) weigh(0.75, 'stamp', to(o), o[0]);
    // the last few of so many: it is plain to them how this will go
    if (battle.count(1 - m.side) < 0.16 * battle.began[1 - m.side])
      for (const [q] of l) q.heart -= 0.05 * (1.3 - 0.6 * q.brave);
    if (best.name) return this.begins(best.name, best.at, best.who);
    // nobody within reach: towards them, a few steps at a time
    let goal = null,
      least = 1e9;
    for (const q of battle.men) {
      if (q.side === m.side || q.mode !== 'fight' || q.led) continue;
      const x = q.x - m.x,
        z = q.z - m.z,
        d = hypot(x, z),
        a = wrap(this.facing - atan2(-x, -z)),
        v = d + abs(a) * 0.8;
      if (v < least) ((least = v), (goal = [sin(a) * d, cos(a) * d]));
    }
    const d = goal && hypot(...goal);
    if (!goal || (m.breath < 0.3 && d > 3.5 && battle.r() < 0.6)) return this.begins('stand', goal ?? [0, 1]);
    const k = min(3.2, max(0.5, d - 1.5)) / d;
    this.begins(
      'walk',
      goal.map(v => v * k),
    );
  }
  update(dt) {
    const { m } = this;
    this.sparks = this.sparks.filter(s => (s.age += dt) < 0.1);
    m.breath = min(1, m.breath + dt * (this.now.name === 'stand' ? 0.05 : 0.012));
    // heavier with somebody at every limb, and slower when he is spent
    this.rate = (0.8 + 0.2 * m.breath) * (1 - 0.05 * this.hangs.length) * (1 - 0.35 * max(0, this.stop ?? 0));
    this.stop = max(0, (this.stop ?? 0) - dt * 9);
    const step = dt * this.rate,
      from = this.t,
      { cuts, foot, holds, whirls, stuns } = this.now;
    this.t += step;
    const past = t => t !== undefined && from < t && this.t >= t;
    for (const [a, b] of cuts ?? []) {
      // wherever the blade has been since
      const t0 = max(a, from),
        t1 = min(b, this.t);
      if (t1 <= t0) continue;
      const n = Math.ceil((t1 - t0) / 0.012);
      for (let i = 0; i <= n; i++) this.#passes(t0 + ((t1 - t0) * i) / n);
      this.edge = null;
    }
    if (past(foot?.t)) this.#meets(foot);
    if (past(whirls)) for (const q of [...this.hangs]) this.throws(q, this.r(2.5, 4));
    if (past(stuns) && this.now.who) this.now.who.stun = max(this.now.who.stun, 0.6);
    this.#stands();
    if (holds && this.now.who) this.#holds(past(holds[1]));
    if (this.dead) return;
    this.#clings(dt);
    if (this.t >= this.now.free || (this.now.walks && this.t > 0.25 && this.around(2.1).some(([q, , a]) => q.mode === 'fight' && !(q.flat > 0) && abs(a) < 2))) this.chooses(); // prettier-ignore
  }
  // Where all of him is now.
  #stands() {
    const { m, now, S } = this,
      t = min(this.t, now.still ?? 1e9),
      M = now.man.at(t),
      a = turnedBy(M.a, this.yaw, (this.fresh ??= new Float64Array(63))),
      c = cos(this.yaw),
      s = sin(this.yaw),
      u = this.was ? smooth(this.t / 0.2) : 1,
      h = M.hands[1],
      way = ([r, y, f]) => [c * r - s * f, y, -s * r - c * f],
      [x, , z] = this.out([M.x, 0, M.f]);
    const vx = (x - m.x) * 30,
      vz = (z - m.z) * 30;
    [m.x, m.z, m.vx, m.vz] = [x, z, max(-2, min(2, vx)), max(-2, min(2, vz))];
    // the blade: relative to him, in the world
    const at = add(way(sub(h.at, [M.x, 0, M.f])), [0, 0, 0]).map(v => v * S),
      B = { at, way: way(h.way), edge: way(h.edge) };
    this.pose ??= new Float64Array(63);
    if (u < 1) {
      between(this.was.pose, a, u, this.pose);
      const W = this.was.blade;
      this.blade = {
        at: mix(W.at, B.at, u),
        way: unit(mix(W.way, B.way, u)),
        edge: unit(mix(W.edge, B.edge, u)),
      };
    } else {
      this.pose.set(a);
      this.blade = B;
    }
    // his chest says which way he faces
    const [qx, qy, qz, qw] = a.slice(3, 7);
    if (this.now.name !== 'dies') this.facing = atan2(2 * (qx * qz + qw * qy), 1 - 2 * (qx * qx + qy * qy));
    m.yaw = this.facing;
  }
  // The blade at that moment, against everybody it could reach.
  #passes(t) {
    const { now, battle, m } = this,
      h = now.man.at(t).hands[1],
      A = this.out(add(h.at, h.way, BLADE[0])),
      B = this.out(add(h.at, h.way, BLADE[1])),
      was = this.edge;
    this.edge = [A, B];
    if (!was) return;
    for (const q of battle.about(m.x, m.z, 3.4)) {
      if (q === m || now.hit.has(q) || q.held || q.hangs || q.side === m.side) continue;
      if (now.power < 0.3) return;
      const dx = B[0] - A[0],
        dz = B[2] - A[2],
        l = dx * dx + dz * dz,
        u = l > 1e-4 ? max(0, min(1, ((q.x - A[0]) * dx + (q.z - A[2]) * dz) / l)) : 0.5,
        x = A[0] + dx * u,
        y = A[1] + (B[1] - A[1]) * u,
        z = A[2] + dz * u,
        tall = q.tall ?? 1,
        flat = q.flat > 0 || q.mode === 'hurt';
      if (hypot(q.x - x, q.z - z) > 0.25 || y > (flat ? 0.3 : 1.78 * tall) || y < 0) continue;
      now.hit.add(q);
      const p = was[0].map((v, i) => v + (was[1][i] - v) * u);
      this.#cuts(q, [x, y, z], unit(sub([x, y, z], p)), y / tall, flat);
    }
  }
  #cuts(q, at, way, y, flat) {
    const { now, battle, m } = this,
      { r } = battle,
      p = now.power,
      c = cos(q.yaw),
      s = sin(q.yaw),
      dx = q.x - m.x,
      dz = q.z - m.z,
      d = hypot(dx, dz) || 1,
      // the edge comes at one side of them first
      side = c * way[0] - s * way[2] > 0 ? -1 : 1,
      face = abs(wrap(atan2(q.x - m.x, q.z - m.z) - q.yaw)),
      hit = { x: at[0], y: at[1] + battle.up(q.x, q.z), z: at[2], dx: way[0], dy: way[1], dz: way[2], fx: dx / d, fz: dz / d, side, square: this.r(0.75, 1), fast: 17 * p, edge: true, splits: 11 * p }; // prettier-ignore
    let off = null;
    const plates = q.wear & WEAR.plates;
    if (!flat && battle.boarded(q) && !(q.open > 0) && face < 1.15 && r() < 0.8) hit.part = 'shield';
    else if (flat) hit.part = r() < 0.3 ? 'neck' : 'chest';
    else if (now.falls) {
      // from above: a head, or a shoulder and everything that hangs from it
      hit.part = r() < 0.5 ? 'head' : 'arm';
      if (hit.part === 'arm' && p > 0.6) off = { what: 'arm', side, low: false };
    } else if (y > 1.6) hit.part = 'head';
    else if (y > 1.43) ((hit.part = 'neck'), p > 0.45 && (off = { what: 'head', side }));
    else if (y > 1.18) {
      hit.part = r() < 0.5 ? 'arm' : 'chest';
      if (hit.part === 'arm' && p > 0.5 && !plates) off = { what: 'arm', side, low: y < 1.25 && r() < 0.5 };
      else if (p > 0.85 && !plates && r() < 0.5) off = { what: 'waist', side };
    } else if (y > 0.86) {
      hit.part = 'belly';
      if (p > (plates ? 1 : 0.62) && r() < 0.8) off = { what: 'waist', side };
    } else {
      hit.part = 'leg';
      if (p > 0.6 && r() < 0.6) off = { what: 'leg', side, low: y < 0.5 };
    }
    now.power *= hit.part === 'shield' ? 0.6 : off?.what === 'waist' ? 0.7 : off ? 0.85 : 0.76;
    this.stop = 1;
    this.#lands(q, hit, { weight: 2.3 * p, off });
    if (q.mode === 'fight' && (hit.part === 'shield' ? r() < 0.75 : true)) this.throws(q, 1.6 + 1.6 * p, way);
  }
  // Whatever he does to somebody goes this way; the one who draws it knows more than battle.js does about where they are.
  #lands(q, hit, how) {
    const { battle, m } = this,
      up = q.mode === 'fight' || q.mode === 'flee';
    this.met++;
    if (!battle.onIron?.(m, q, hit, how)) battle.struck(q, hit, { ...how, by: m });
    if (up && (q.mode === 'dead' || q.mode === 'hurt')) {
      this.felled++;
      battle.shock(q, 9, how.off ? 0.12 : 0.06); // nobody has seen anything like it
    }
  }
  // The boot, or the helmet.
  #meets({ at, how }) {
    const { battle, m } = this,
      [x, y, z] = this.out(at),
      l = battle
        .about(x, z, 1.2)
        .concat(how === 'stamp' ? battle.men.filter(q => q.mode === 'hurt') : [])
        .filter(
          q =>
            q.side !== m.side &&
            !q.led &&
            !q.hangs &&
            hypot(q.x - x, q.z - z) < (how === 'stamp' ? 0.7 : 0.5),
        ) // prettier-ignore
        .sort((a, b) => hypot(a.x - x, a.z - z) - hypot(b.x - x, b.z - z));
    const q = l[0];
    if (!q) return;
    const dx = q.x - m.x,
      dz = q.z - m.z,
      d = hypot(dx, dz) || 1,
      hit = { part: how === 'butt' ? 'head' : how === 'kick' && y < 1.1 ? 'belly' : 'chest', side: 1, x, y: y + battle.up(x, z), z, dx: dx / d, dy: 0, dz: dz / d, fx: dx / d, fz: dz / d, square: 1, fast: 9 }; // prettier-ignore
    if (how === 'stamp' && battle.r() < 0.45) Object.assign(hit, { part: battle.r() < 0.5 ? 'arm' : 'leg', low: battle.r() < 0.6, side: battle.r() < 0.5 ? -1 : 1 }); // prettier-ignore
    this.stop = 1;
    if (how === 'kick' && battle.boarded(q) && battle.r() < 0.7) hit.part = 'shield';
    this.#lands(q, hit, { weight: how === 'butt' ? 1.9 : how === 'stamp' ? 2.2 : 0.9, blunt: true });
    if (how === 'kick') this.throws(q, this.r(4, 6.5));
    else if (how === 'butt') this.throws(q, 1.5);
  }
  // Somebody goes that way, off their feet, and takes along whoever is behind them.
  throws(q, v, way = null) {
    const { battle, m } = this,
      dx = way ? way[0] * 0.7 + (q.x - m.x) * 0.5 : q.x - m.x,
      dz = way ? way[2] * 0.7 + (q.z - m.z) * 0.5 : q.z - m.z,
      d = hypot(dx, dz) || 1,
      X = dx / d,
      Z = dz / d;
    if (q.hangs) {
      this.hangs = this.hangs.filter(o => o !== q);
      q.hangs = null;
    }
    if (v > 2.2)
      for (const o of battle.about(q.x + X * 0.7, q.z + Z * 0.7, 1.1)) {
        const a = o.x - q.x,
          b = o.z - q.z;
        if (o === q || o === m || o.led || o.hangs || o.mode !== 'fight' || o.flat > 0 || hypot(a, b) > 1.25 || a * X + b * Z < 0.2) continue; // prettier-ignore
        if (battle.r() < 0.15 * v) battle.falls(o, X, Z);
        else o.stun = max(o.stun, 0.5);
        this.battle.flings?.(o, X, Z, v * 0.45);
      }
    battle.falls(q, X, Z);
    battle.flings(q, X, Z, v);
  }
  // Somebody at the end of his arm.
  #holds(down) {
    const { now, S, m, battle } = this,
      q = now.who;
    if (!q.held) return;
    if (q.mode === 'dead') return void this.lets(q);
    const t = min(this.t, now.holds[1]),
      k = q.tall ?? 1,
      M = now.two.at(t),
      f = k / S,
      [x, , z] = this.out([M.x * f, 0, M.f * f]);
    q.x = x;
    q.z = z;
    q.vx = q.vz = 0;
    turnedBy(M.a, this.yaw, q.held.pose);
    if (!down) return;
    const dx = x - m.x,
      dz = z - m.z,
      d = hypot(dx, dz) || 1;
    this.lets(q);
    // on their back, with the feet towards him
    q.yaw = atan2(dx, dz);
    for (const o of battle.about(x, z, 1.1)) if (o !== q && o.side !== m.side && hypot(o.x - x, o.z - z) < 0.9) battle.falls(o, dx / d, dz / d); // prettier-ignore
    this.felled++;
    this.met++;
    this.stop = 1;
    battle.fell(q, { part: 'chest', side: 1, dx: dx / d, dz: dz / d }, battle.r() < 0.45 ? 0 : 0.12, m);
    q.lies = 'back';
    q.t = 9;
    q.lay = true;
  }
  // Those behind him who dare take hold of him.
  #clings(dt) {
    const { m, battle } = this;
    if ((this.think = (this.think ?? 0) - dt) < 0) {
      this.think = 0.2;
      if (this.now.name !== 'whirl' && this.hangs.length < HANG)
        for (const [q, d, a] of this.around(1.25)) {
          if (q.mode !== 'fight' || q.flat > 0 || q.stun > 0 || abs(a) < (this.now.low ? 0.4 : 1.5)) continue;
          const bare = q.gear === GEAR.none ? 3 : 1;
          if (d > 1.15 || battle.r() > 0.055 * q.brave * bare * (0.6 + 0.35 * this.hangs.length)) continue;
          const at = atan2(q.x - m.x, q.z - m.z);
          if (this.hangs.some(o => abs(wrap(o.hangs.at - at)) < 0.7)) continue;
          this.hangs.push(q);
          q.hangs = { at, of: this, t: 0, high: this.r(0.85, 1.25), pose: null };
          q.blow = q.ward = null;
          q.lands = 0;
          // they need both hands for it
          battle.loses(q);
          if (this.hangs.length >= HANG) break;
        }
    }
    this.hangs = this.hangs.filter(q => q.hangs && q.mode === 'fight');
    for (const q of this.hangs) {
      const H = q.hangs;
      H.t += dt;
      m.breath = max(0, m.breath - 0.012 * dt);
      q.x += (m.x + sin(H.at) * 0.52 - q.x) * min(1, dt * 14);
      q.z += (m.z + cos(H.at) * 0.52 - q.z) * min(1, dt * 14);
      q.vx = q.vz = 0;
      q.yaw = H.at;
      if (q.near || q.body) this.#hugs(q, H);
    }
  }
  // Both arms round him, the feet dragged along.
  #hugs(q, H) {
    if (!H.man) {
      const l = this.r(0.24, 0.42),
        K = new Keys().key(0, { p: [0, 0], h: this.r(0.7, 0.84), face: 0, lean: [l, this.r(-0.1, 0.1)], bend: [8, this.r(-8, 8), 0], head: [this.r(-10, 14), 0, this.r(-50, 50)], L: [-0.2, -0.28], R: [0.2, -0.36] }), // prettier-ignore
        e = this.r(-0.1, 0.12),
        hug = i => ({
          t: 0,
          at: [0.16 * i, -0.12 + e, 0.44],
          way: [-0.9 * i, 0.3, 0.2],
          pole: [0.8 * i, -0.6, 0],
        });
      H.man = new Man('hangs', K, { arms: { L: [hug(-1)], R: [hug(1)] }, alive: [[-9, 3]] });
    }
    H.pose = turnedBy(H.man.at(0.5 + H.t).a, q.yaw, H.pose ?? new Float64Array(63));
  }
  // Somebody has struck him. Iron all over: it rings, and does nothing, unless it finds a gap; blunt weight comes through a little, and costs breath.
  struck(hit, { weight = 1, blunt = false, by = null, arrow = false }) {
    if (this.dead) return { stopped: true, out: true };
    const { m, battle, now } = this,
      low = now.low && this.t > now.low[0] && this.t < now.low[1],
      gap = (low ? 0.035 : 0.0032 + 0.0028 * this.hangs.length) * (blunt ? 0.5 : 1) * (arrow ? 0.4 : 1) * (hit.part === 'neck' || hit.part === 'head' ? 1.6 : 1) * (1.4 - 0.5 * m.breath); // prettier-ignore
    this.sparks.push({ age: 0, x: hit.x, y: hit.y, z: hit.z, dx: hit.dx, dz: hit.dz });
    m.breath = max(0, m.breath - (blunt ? 0.004 : 0.0016) * weight);
    if (blunt) m.health -= 0.0035 * weight * (hit.part === 'head' ? 2 : 1);
    if (battle.r() < gap) {
      this.wounds++;
      m.health -= this.r(0.09, 0.24) * min(1.3, weight);
    } else this.glanced++;
    if (m.health > 0) return { stopped: false, out: false };
    this.dies(by);
    return { stopped: false, out: true };
  }
  dies(by) {
    const { m, battle } = this;
    this.begins('dies', [0, 1]);
    this.dead = true;
    for (const q of [...this.hangs]) {
      q.hangs = null;
      q.think = 0;
    }
    this.hangs = [];
    m.mode = 'dead';
    m.t = 0;
    battle.fallen[m.side]++;
    battle.shock(m, 40, 0.3);
    battle.onFell?.(m, by);
    battle.onDies?.(m);
  }
  // Whether one more may go in at him: only so many at a time have room, and most would rather not be the first. From behind it takes less.
  room(q) {
    const { m, battle } = this,
      a = abs(wrap(this.facing - atan2(m.x - q.x, m.z - q.z)));
    let n = 0;
    for (const o of battle.about(m.x, m.z, 2.4)) if (o !== q && o.side !== m.side && hypot(o.x - m.x, o.z - m.z) < 1.9) n++; // prettier-ignore
    return n < 5 && sin(battle.t * (0.5 + 0.4 * q.hand) + q.hand * 40) > (a > 1.7 ? -0.5 : 0.35) - 0.8 * q.brave + (n < 2 ? 0 : -0.2); // prettier-ignore
  }
}
const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
// Him, and n who have been sent to stop him. who(side, i) gives { id, p, world }; he is side 0.
export function alone(battle, { x, z, n = 50, who }) {
  const { r } = battle,
    him = battle.add({ ...who(0, 0), side: 0, gear: GEAR.none, wear: WEAR.plates + WEAR.helmet, heart: 1, skill: 1, x, z, yaw: PI, chief: true }); // prettier-ignore
  him.brave = 1;
  new Plated(him);
  // in a half circle in front of him, two and three deep
  const deep = Math.ceil(n / 22);
  for (let i = 0; i < n; i++) {
    const row = i % deep,
      a = ((Math.floor(i / deep) + 0.5) / Math.ceil(n / deep) - 0.5) * 2.9,
      R = 9 + row * 1.7 + 0.8 * r(),
      gear = [GEAR.spear, GEAR.sword, GEAR.sword, GEAR.mace, GEAR.spear, GEAR.tool][Math.floor(r() * 6)];
    battle.add({
      ...who(1, i),
      side: 1,
      gear,
      wear: (r() < 0.6 ? WEAR.helmet : 0) + (gear !== GEAR.tool && r() < 0.35 ? WEAR.shield : 0) + (r() < 0.12 ? WEAR.plates : 0), // prettier-ignore
      heart: 0.75 + 0.35 * r(),
      skill: 0.3 + 0.4 * r(),
      health: 0.9 + 0.2 * r(),
      x: x + sin(a) * R,
      z: z + cos(a) * R,
      yaw: a,
      home: [x + sin(a) * 70, z + cos(a) * 70],
    });
  }
  return him;
}
