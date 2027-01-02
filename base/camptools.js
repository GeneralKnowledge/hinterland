// What people have in their hands who live in the wild, by the fire of base/camp.js: entries for THINGS in held.js and USES in uses.js, where the form of
// both is explained. A kill carried between two, its hide from there to a coat, water in skins, meat, and the paint for the night.
import { WOOD, DAUB, EARTH, BURNT } from './homes.js';
import { GLOW, STRAW } from './stuff.js';
import { drum } from './homestead.js';
import { stick, rag } from './goods.js';
import { hash } from './random.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  H = { mat: EARTH, ...no }, // hide, with the hair on it
  B = { mat: DAUB, ...no }, // bone, and the inner side of a hide
  FWD = [0, 0, 1],
  DOWN = [0, -1, 0],
  UP = [0, 1, 0],
  line = (b, l, r, o) => l.slice(1).forEach((q, i) => stick(b, l[i], q, r, o));

// A deer that hangs by its feet from (0, 0) at height 0 and `long` metres along z, head at -z. skinned: only what is under the hide.
export function hung(b, { skinned = false } = {}) {
  const o = skinned ? { mat: DAUB, ...no, seed: 0.9 } : H;
  drum(b, [0, -0.5, -0.42], [0, -0.56, 0.02], 0.15, { ...o, thin: 1.12 }, 8);
  drum(b, [0, -0.56, 0.02], [0, -0.5, 0.44], 0.165, { ...o, thin: 0.8 }, 8);
  for (const s of [-1, 1]) {
    line(b, [[s * 0.07, -0.44, -0.36], [s * 0.05, -0.2, -0.3], [s * 0.015, 0.03, -0.32]], 0.024, o); // prettier-ignore
    line(b, [[s * 0.08, -0.42, 0.36], [s * 0.05, -0.2, 0.4], [s * 0.015, 0.03, 0.33]], 0.028, o); // prettier-ignore
  }
  for (const z of [-0.32, 0.33]) drum(b, [0, -0.05, z], [0, 0.04, z], 0.05, rag(3), 6);
  if (skinned) return;
  // the head hangs back over
  drum(b, [0, -0.5, -0.42], [0, -0.82, -0.6], 0.085, { ...o, thin: 0.8 }, 7);
  drum(b, [0, -0.8, -0.58], [0, -1.04, -0.55], 0.07, { ...o, thin: 0.5 }, 7);
  for (const s of [-1, 1]) {
    stick(b, [s * 0.05, -0.8, -0.63], [s * 0.15, -0.76, -0.7], 0.02, o);
    line(b, [[s * 0.03, -0.82, -0.66], [s * 0.13, -1.0, -0.82], [s * 0.2, -1.2, -0.78]], 0.013, B); // prettier-ignore
    stick(b, [s * 0.13, -1.0, -0.82], [s * 0.08, -1.12, -0.93], 0.01, B);
  }
  stick(b, [0, -0.5, 0.44], [0, -0.6, 0.55], 0.03, B);
}
const hare = (b, x, z, k) => {
  stick(b, [x * 0.3, 0, z], [x, -0.17, z], 0.012, H);
  drum(b, [x, -0.16, z], [x, -0.42, z], 0.05 * k, { ...H, thin: 1.1 }, 7);
  drum(b, [x, -0.42, z], [x, -0.54, z - 0.01], 0.038, { ...H, thin: 0.7 }, 6);
  for (const s of [-1, 1]) stick(b, [x + s * 0.016, -0.53, z], [x + s * 0.03, -0.66, z + 0.015], 0.011, H);
};
export const THINGS = {
  // ---- of peoples with ways of their own (camps.js)
  // strapped to a shin (gaits.js), from the knee, which is at 0, down past the foot to the ground
  stilt: {
    build(b) {
      drum(b, [0.0, 0.0, 0.075], [0.0, -1.39, 0.0], 0.034, { ...w, thin: 0.75 }, 7);
      b.block(0, -0.485, -0.03, 0.12, 0.04, 0.27, w);
      stick(b, [0, -0.6, 0.02], [0, -0.48, -0.12], 0.016, w);
      for (const y of [-0.07, -0.13, -0.33, -0.38])
        drum(b, [0, y, 0.012], [0, y - 0.028, 0.012], 0.078, rag(14), 8);
    },
    grips: [],
    end: [0, -1.39, 0],
  },
  // fire from the one that never goes out, in clay
  ember: {
    build(b) {
      drum(b, [0, -0.075, 0], [0, 0.0, 0], 0.075, { ...H, seed: 0.3, thin: 1.75 }, 10);
      drum(b, [0, 0.0, 0], [0, 0.03, 0], 0.132, { ...H, seed: 0.3 }, 10);
      drum(b, [0, 0.02, 0], [0, 0.045, 0], 0.112, { mat: BURNT, ...no }, 10);
      for (let i = 0; i < 5; i++) drum(b, [0.05 * Math.sin(i * 2.5), 0.03, 0.05 * Math.cos(i * 2.5)], [0.035 * Math.sin(i * 2.5 + 0.6), 0.1 + 0.05 * hash(i, 1, 1971), 0.035 * Math.cos(i * 2.5 + 0.6)], 0.028, { mat: GLOW, ...no, thin: 0.2 }, 5); // prettier-ignore
    },
    grips: [
      { at: [0.125, -0.02, 0], way: [1, 0, 0], flat: true },
      { at: [-0.125, -0.02, 0], way: [-1, 0, 0], flat: true },
    ],
    end: [0, 0.03, 0],
    glow: [0, 0.12, 0],
  },
  // a small boat of reeds with a light in it
  reedboat: {
    build(b) {
      for (const s of [-1, 0, 1]) line(b, [[s * 0.035, 0.17, -0.34], [s * 0.05, 0.04, -0.22], [s * 0.065, 0, 0], [s * 0.05, 0.04, 0.22], [s * 0.035, 0.17, 0.34]], 0.036, { mat: STRAW, ...no }); // prettier-ignore
      for (const z of [-0.24, 0.24]) drum(b, [-0.07, 0.03, z], [0.07, 0.03, z], 0.043, rag(4), 6);
      drum(b, [0, 0.03, 0], [0, 0.08, 0], 0.045, { ...H, seed: 0.4, thin: 1.4 }, 8);
      drum(b, [0, 0.07, 0], [0, 0.17, 0], 0.03, { mat: GLOW, ...no, thin: 0.15 }, 6);
    },
    grips: [
      { at: [0.09, 0, 0], way: [1, 0, 0], flat: true },
      { at: [-0.09, 0, 0], way: [-1, 0, 0], flat: true },
    ],
    end: [0, 0.03, 0],
    glow: [0, 0.16, 0],
  },
  // sharpened, on its way to the others
  stake: {
    build(b) {
      drum(b, [0, 0, -0.9], [0, 0, 1.15], 0.047, { ...w, thin: 0.9, seed: 0.8, course: 1 }, 7);
      drum(b, [0, 0, -0.9], [0, 0, -1.25], 0.045, { ...B, thin: 0.06, seed: 0.9 }, 7);
    },
    grips: [{ at: [0, 0, -0.3], way: [0, 0, -1], r: 0.045, free: [-0.1, 0.12] }],
    end: [0, 0, 0],
  },
  // a year of days, each a knot
  cord: {
    build(b) {
      const at = i => [-0.3 + 0.05 * i, -0.16 * Math.sin(((i + 0.0) / 12) * Math.PI), 0];
      for (let i = 0; i < 12; i++) { stick(b, at(i), at(i + 1), 0.007, { mat: STRAW, ...no }); b.block(at(i)[0], at(i)[1] - 0.013, 0, 0.026, 0.026, 0.026, { mat: STRAW, ...no, yaw: i }); if (i % 3 === 1) stick(b, at(i), [at(i)[0] + 0.01, at(i)[1] - 0.2, 0.01], 0.011, rag(i === 7 ? 4 : 5, { seed: 0.9 })); } // prettier-ignore
    },
    grips: [
      { at: [0.3, 0, 0], way: [1, 0, 0], r: 0.01 },
      { at: [-0.3, 0, 0], way: [1, 0, 0], r: 0.01 },
    ],
    end: [0, 0, 0],
  },
  // on the shoulder of whoever goes first, a deer hanging from it; whoever goes second has the other end (`under`)
  slung: {
    build(b) {
      drum(b, [0, 0, -0.55], [0, 0, 2.5], 0.028, { ...w, thin: 0.85 }, 6);
      hung(shifted(b, 1.08));
    },
    grips: [{ at: [0, 0, -0.3], way: [0, 0, -1], r: 0.028, free: [-0.1, 0.12] }],
    end: [0, 0, 0],
  },
  // hares by their hind legs
  hares: {
    build(b) {
      drum(b, [-0.06, 0, 0], [0.06, 0, 0], 0.013, rag(3), 6);
      hare(b, -0.055, 0.02, 1);
      hare(b, 0.06, -0.02, 0.9);
    },
    grips: [{ at: [0, 0, 0], way: [1, 0, 0], r: 0.014 }],
    end: [0, -0.3, 0],
  },
  // a whole hide, folded over a shoulder with the hair in, one end down in front and the other behind
  pelt: {
    build(b) {
      const l = [[-0.6, -0.2], [-0.42, -0.21], [-0.22, -0.2], [-0.05, -0.15], [0.04, -0.02], [-0.04, 0.13], [-0.24, 0.19], [-0.46, 0.2], [-0.66, 0.19]]; // prettier-ignore
      l.slice(1).forEach(([y, z], i) => {
        const [v, u] = l[i],
          a = 0.07 + 0.07 * hash(i, 1, 1971),
          c = 0.07 + 0.07 * hash(i + 1, 1, 1971),
          out = q => [q * Math.sign(u || -1) * 0.02, q * 0.035];
        b.hex([[-a, v, u], [a, v, u], [c, y, z], [-c, y, z], ...[[-a, v, u], [a, v, u], [c, y, z], [-c, y, z]].map(p => [p[0], p[1] + out(1)[1], p[2] + out(1)[0]])], i % 5 ? H : B); // prettier-ignore
      });
    },
    grips: [{ at: [0, -0.22, -0.225], way: [0, 0.2, -1], flat: true }],
    end: [0, 0, 0],
  },
  waterskin: {
    build(b) {
      stick(b, [0, 0, -0.06], [0, 0, 0.06], 0.012, rag(3));
      for (const s of [-1, 1]) stick(b, [0, 0, s * 0.06], [0, -0.17, s * 0.09], 0.008, rag(3));
      drum(b, [0, -0.15, 0], [0, -0.24, 0], 0.05, { ...H, thin: 2 }, 8);
      drum(b, [0, -0.24, 0], [0, -0.44, 0], 0.1, { ...H, thin: 1.15 }, 8);
      drum(b, [0, -0.44, 0], [0, -0.52, 0], 0.115, { ...H, thin: 0.45 }, 8);
    },
    grips: [{ at: [0, 0, 0], way: [0, 0, 1], r: 0.013 }],
    end: [0, -0.3, 0],
  },
  // the edge of a hide that lies over the knees
  sewing: {
    build(b) {
      const l = [[0.02, 0.02], [-0.03, -0.1], [-0.05, -0.27], [-0.2, -0.4], [-0.42, -0.43]]; // prettier-ignore
      l.slice(1).forEach(([y, z], i) => {
        const [v, u] = l[i],
          a = 0.2 + 0.05 * hash(i, 2, 1971),
          c = 0.2 + 0.05 * hash(i + 1, 2, 1971),
          q = [[-a, v, u], [a, v, u], [c, y, z], [-c, y, z]]; // prettier-ignore
        b.hex([...q, ...q.map(p => [p[0], p[1] + 0.02, p[2] - 0.012])], H);
      });
    },
    grips: [{ at: [-0.1, 0.02, 0.02], way: [1, 0, 0], r: 0.014 }],
    end: [0, 0, 0],
  },
  awl: {
    build(b) {
      drum(b, [0, -0.045, 0], [0, 0.03, 0], 0.012, w, 6);
      stick(b, [0, 0.03, 0], [0, 0.11, 0], 0.005, { ...B, thin: 0.3 });
    },
    grips: [{ at: [0, -0.01, 0], r: 0.012 }],
    end: [0, 0.11, 0],
  },
  // the head of a beast, to go over somebody's own: ears, brow and muzzle, empty below
  headskin: {
    build(b) {
      drum(b, [0, -0.02, 0.06], [0, 0.13, 0.03], 0.1, { ...H, thin: 0.75 }, 8);
      drum(b, [0, 0.07, -0.04], [0, 0.03, -0.24], 0.062, { ...H, thin: 0.55 }, 7);
      for (const s of [-1, 1]) {
        stick(b, [s * 0.055, 0.11, 0.04], [s * 0.085, 0.22, 0.05], 0.027, { ...H, thin: 0.25 });
        stick(b, [s * 0.025, 0.02, -0.2], [s * 0.025, -0.02, -0.2], 0.006, { ...B, thin: 0.3 });
      }
      b.hex([[-0.11, 0, 0.09], [0.11, 0, 0.09], [0.08, -0.2, 0.17], [-0.1, -0.23, 0.17], [-0.11, 0, 0.12], [0.11, 0, 0.12], [0.08, -0.2, 0.19], [-0.1, -0.23, 0.19]], H); // prettier-ignore
    },
    grips: [{ at: [0, -0.03, 0.05], way: [0, 1, 0], r: 0.03 }],
    end: [0, 0.1, 0],
  },
  joint: {
    build(b) {
      drum(b, [0, -0.07, 0], [0, 0.09, 0], 0.011, B, 6);
      drum(b, [0, 0.05, 0], [0, 0.12, 0], 0.022, { ...H, thin: 1.3, seed: 0.2 }, 7);
      drum(b, [0, 0.12, 0], [0, 0.18, 0], 0.029, { ...H, thin: 0.6, seed: 0.2 }, 7);
    },
    grips: [{ at: [0, -0.02, 0], r: 0.012 }],
    end: [0, 0.15, 0],
  },
  // a hollow stone with colour in it, and the pebble that grinds it
  dish: {
    build(b) {
      drum(b, [0, -0.03, 0], [0, 0.03, 0], 0.085, { ...B, thin: 1.25, seed: 0.3 }, 9);
      drum(b, [0, 0.025, 0], [0, 0.034, 0], 0.08, { mat: BURNT, ...no }, 9);
    },
    grips: [{ at: [-0.03, -0.035, 0.02], way: DOWN, flat: true }],
    end: [0, 0.03, 0],
  },
  pebble: {
    build: b => drum(b, [0, -0.035, 0], [0, 0.05, 0], 0.024, { ...B, thin: 1.1, seed: 0.6 }, 7),
    grips: [{ at: [0, 0, 0], r: 0.025 }],
    end: [0, -0.035, 0],
  },
};
// hung(), so far along z
function shifted(b, z) {
  const at = p => [p[0], p[1], p[2] + z];
  return new Proxy(b, {
    get: (t, k) =>
      k === 'hex' ? (c, o) => t.hex(c.map(at), o)
      : k === 'block' ? (x, y, q, ...r) => t.block(x, y, q + z, ...r)
      : typeof t[k] === 'function' ? t[k].bind(t) : t[k], // prettier-ignore
  });
}

export const USES = {
  // at a beast that hangs before them: the left hand has hold of the hide, the knife goes down behind it
  skin: { long: 2.3, lean: 0.08, rests: 0.15, things: [
    { thing: 'hold', hands: [-1], keys: [
      { u: 0, end: [-0.12, 1.3, 0.46], from: [-0.12, 0, 0.46], face: FWD },
      { u: 0.55, end: [-0.16, 1.12, 0.4], from: [-0.16, 0, 0.4] },
      { u: 0.75, end: [-0.17, 1.08, 0.36], from: [-0.17, 0, 0.36] },
    ] },
    { thing: 'knife', hands: [1], keys: [
      { u: 0, end: [0.02, 1.34, 0.52], from: [0.18, 1.3, 0.34], face: DOWN },
      { u: 0.5, end: [0.0, 1.05, 0.5], from: [0.18, 1.08, 0.32] },
      { u: 0.7, end: [0.1, 1.1, 0.42], from: [0.26, 1.12, 0.26] },
    ] },
  ] }, // prettier-ignore
  sew: { long: 2.6, seat: true, clip: 'sitting-idle', lean: 0.24, rests: 0.16, things: [
    { thing: 'sewing', hands: [-1], keys: [{ u: 0, end: [0.03, 0.84, 0.32], from: [0.03, 0, 0.32], face: FWD }] },
    { thing: 'awl', hands: [1], keys: [
      { u: 0, end: [0.06, 0.88, 0.33], from: [0.17, 0.99, 0.35], face: FWD },
      { u: 0.25, end: [0.04, 0.84, 0.32], from: [0.15, 0.95, 0.34] },
      { u: 0.45, end: [0.07, 0.9, 0.33], from: [0.18, 1.0, 0.34] },
      { u: 0.75, end: [0.24, 1.08, 0.36], from: [0.32, 1.12, 0.32] },
    ] },
  ] }, // prettier-ignore
  mask: { long: 2.2, seat: true, clip: 'sitting-idle', lean: 0.18, rests: 0.22, things: [
    { thing: 'headskin', hands: [-1], keys: [
      { u: 0, end: [-0.05, 0.99, 0.4], from: [-0.06, 0.6, 0.4], face: [0.75, 0, 0.6] },
      { u: 0.5, end: [-0.05, 0.99, 0.4], from: [-0.03, 0.6, 0.38], face: [0.95, 0, 0.2] },
    ] },
    { thing: 'awl', hands: [1], keys: [
      { u: 0, end: [0.07, 0.95, 0.41], from: [0.21, 0.96, 0.33], face: UP },
      { u: 0.3, end: [0.03, 0.94, 0.41], from: [0.18, 0.95, 0.33] },
      { u: 0.65, end: [0.15, 1.0, 0.4], from: [0.28, 1.02, 0.31] },
    ] },
  ] }, // prettier-ignore
  // on the ground by the fire, with a bone in one hand
  gnaw: { long: 5.4, clip: 'sit-ground-idle', mouth: [0.14, 0.28, 0.56, 0.7], things: [{ thing: 'joint', hands: [1], keys: [
    { u: 0, end: [0.12, 0.52, 0.4], from: [0.17, 0.36, 0.34], face: FWD },
  ] }] }, // prettier-ignore
  // grinding colour for the night, on a seat
  pigment: { long: 1.6, seat: true, clip: 'sitting-idle', lean: 0.26, rests: 0.12, things: [
    { thing: 'dish', hands: [-1], keys: [{ u: 0, end: [0, 0.76, 0.36], from: [0, 0, 0.36], face: FWD }] },
    { thing: 'pebble', hands: [1], keys: [
      { u: 0, end: [0.04, 0.775, 0.36], from: [0.07, 1.0, 0.33], face: FWD },
      { u: 0.25, end: [0, 0.775, 0.39], from: [0.04, 1.0, 0.36] },
      { u: 0.5, end: [-0.03, 0.775, 0.36], from: [0.02, 1.0, 0.33] },
      { u: 0.75, end: [0.01, 0.775, 0.33], from: [0.05, 1.0, 0.3] },
    ] },
  ] }, // prettier-ignore
  // somebody else's face, who sits before them; the dish in the other hand
  paint: { long: 3.2, lean: 0.22, rests: 0.15, things: [
    { thing: 'dish', hands: [-1], keys: [{ u: 0, end: [-0.16, 1.0, 0.32], from: [-0.16, 0, 0.32], face: FWD }] },
    { thing: 'hold', hands: [1], keys: [
      { u: 0, end: [-0.05, 1.08, 0.36], from: [0.1, 1.2, 0.2], face: DOWN },
      { u: 0.25, end: [0.09, 1.26, 0.58], from: [0.13, 1.2, 0.3] },
      { u: 0.5, end: [0.07, 1.14, 0.58], from: [0.13, 1.12, 0.3] },
      { u: 0.62, end: [-0.01, 1.26, 0.58], from: [0.08, 1.2, 0.3] },
      { u: 0.8, end: [-0.01, 1.14, 0.58], from: [0.08, 1.12, 0.3] },
    ] },
  ] }, // prettier-ignore
  // ---- of peoples with ways of their own
  ember: { long: 1, walks: true, lean: -0.05, things: [{ thing: 'ember', keys: [{ u: 0, end: [0, 1.17, 0.4], from: [0, 0, 0.4], face: FWD }] }] }, // prettier-ignore
  reedboat: { long: 1, walks: true, things: [{ thing: 'reedboat', keys: [{ u: 0, end: [0, 1.08, 0.38], from: [0, 0, 0.38], face: FWD }] }] }, // prettier-ignore
  stake: { long: 1, walks: true, lean: 0.06, things: [{ thing: 'stake', hands: [1], keys: [{ u: 0, end: [0.2, 1.52, 0], from: [0.2, 0.6, 0], face: FWD }] }] }, // prettier-ignore
  cord: { long: 1, walks: true, things: [{ thing: 'cord', keys: [{ u: 0, end: [0, 1.22, 0.42], from: [0, 0, 0.42], face: FWD }] }] }, // prettier-ignore
  // ---- carried
  slung: { long: 1, walks: true, lean: 0.07, things: [{ thing: 'slung', hands: [1], keys: [
    { u: 0, end: [0.2, 1.52, 0], from: [0.2, 0, 0], face: FWD },
  ] }] }, // prettier-ignore
  under: { long: 1, walks: true, lean: 0.07, things: [{ thing: 'hold', hands: [1], keys: [
    { u: 0, end: [0.2, 1.52, 0.27], from: [0.2, 1.52, 0], face: DOWN },
  ] }] }, // prettier-ignore
  hares: { walks: true, things: [{ thing: 'hares', hands: [1], hang: true }] },
  waterskins: { walks: true, things: [{ thing: 'waterskin', hands: [1], hang: true }, { thing: 'waterskin', hands: [-1], hang: true }] }, // prettier-ignore
  pelt: { long: 1, walks: true, lean: 0.05, things: [{ thing: 'pelt', hands: [1], keys: [
    { u: 0, end: [0.2, 1.5, 0], from: [0.2, 0, 0], face: FWD },
  ] }] }, // prettier-ignore
};
