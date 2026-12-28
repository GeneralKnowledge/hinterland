// How things look when most of them has gone, when the grass has had them, and when somebody has made something else out of them: carts that were
// picked over, rubbish heaps, and the wheel, the boards and the barrel that turn up again beside a house. salvage.js says when. Built with a
// Mason in the stuff of homes.js, like goods.js.
import { hash } from './random.js';
import { STONE, WOOD, BURNT, STRAW, IRON, EARTH, cart } from './homes.js';
import { KINDS, put, stick, rag, wheel, chips, stool, skull } from './goods.js';

const no = { solid: false },
  w = { mat: WOOD, ...no },
  I = { mat: IRON, ...no },
  T = { mat: STRAW, ...no },
  E = { mat: EARTH, ...no },
  GREEN = [2, 9, 2]; // dyes: moss, clay for what is dry already
// Grass that has come up through something, within r of the middle.
export function tufts(b, n = 12, r = 0.9, k = 0, high = 0.42) {
  for (let i = 0; i < n; i++) {
    const h = q => hash(i, q, 1721 + k),
      a = h(1) * 6.283,
      d = r * Math.sqrt(h(2)),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    for (let j = 0; j < 4; j++) {
      const e = a + j * 1.7,
        l = high * (0.5 + 0.7 * h(3 + j));
      stick(b, [x + 0.03 * j, -0.05, z], [x + Math.cos(e) * l * 0.45, l, z + Math.sin(e) * l * 0.45], 0.013, rag(GREEN[(i + j) % 3], { thin: 0.15 })); // prettier-ignore
    }
  }
}
// What is left of a cart that broke down (cart() in homes.js, picked), with the chips of whoever took the rest.
export function remnant(b, stage, grown) {
  cart(b, 0, 0, 0, 0, { picked: stage });
  chips(b, 12, 1.2, 31);
  if (grown) tufts(b, 16, 1.3, 7);
}
export const WORN = {
  'spill picked': {
    far: 1,
    wide: 1,
    make: b => {
      remnant(b, 1);
      KINDS.wheel3.make(put(b, -1.7, 0, 0.4, 0.5));
      stick(b, [1.2, 0.04, 1.4], [2.3, 0.1, 0.7], 0.045);
    },
  },
  'cart picked': { far: 1, make: b => remnant(b, 1) },
  'cart grown': { far: 1, make: b => remnant(b, 1, true) },
  'heap picked': {
    far: 1,
    wide: 1,
    make: b => {
      KINDS.staves.make(put(b, 0.6, 0, 0.5, 0.4));
      KINDS.wheel3.make(put(b, -0.9, 0, -0.5));
      chips(b, 10, 1, 5);
    },
  },
};
for (const [k, r, n] of [
  ['spill', 1.9, 22],
  ['heap', 1.6, 20],
  ['planks', 0.9, 12],
  ['wheel', 0.6, 9],
  ['wheel2', 0.7, 9],
  ['barrel', 0.5, 7],
  ['crate', 0.6, 8],
]) {
  const { far, wide } = KINDS[k];
  WORN[k + ' grown'] = {
    far,
    wide,
    make: b => {
      // what grew over it is also what it has sunk into
      (k === 'spill' ? WORN['spill picked'] : KINDS[k]).make(put(b, 0, -0.07, 0));
      tufts(b, n, r, r * 10);
    },
  };
}

// ------------------------------------------------------------------ a rubbish heap
// Ashes, bones, potsherds and whatever broke and would not even burn. full: 0..1, how long ago it was last carted out to the fields.
export function midden(b, full, k, g = () => 0) {
  const h = q => hash(k, q, 1741),
    R = 0.8 + 1.3 * full;
  // one low mound, and what was tipped on it since: small loads, each lying its own way
  for (let i = 0; i < 24; i++) {
    const base = i < 5,
      a = i * 2.4 + h(i + 200),
      d = base ? R * 0.3 * (i > 0) : R * 0.86 * Math.sqrt((i - 4) / 20),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d * 0.8,
      up = (0.14 + 0.4 * full) * (1 - 0.8 * (d / R)) + (base ? 0 : 0.05 * h(i + 230)),
      wide = base ? R * 1.05 : (0.3 + 0.3 * h(i + 260)) * (0.6 + 0.4 * full);
    b.block(x, g(x, z) - 0.2, z, wide, up + 0.2, wide * (0.7 + 0.3 * h(i + 290)), {
      mat: base ? EARTH : [EARTH, BURNT, STRAW, EARTH, EARTH, STRAW, BURNT][Math.floor(h(i + 320) * 7)],
      solid: i === 0 && full > 0.5,
      yaw: a * 1.7,
      tx: base ? 0.6 : 0.62,
      tz: base ? 0.6 : 0.55,
      ...(base ? {} : { pitch: 0.3 * (h(i + 350) - 0.5), roll: 0.3 * (h(i + 380) - 0.5) }),
    });
  }
  const top = d => (0.14 + 0.34 * full) * (1 - 0.8 * d),
    lay = (i, f) => {
      const a = h(i) * 6.283,
        d = Math.sqrt(h(i + 40)) * 0.95,
        x = Math.cos(a) * d * R,
        z = Math.sin(a) * d * R * 0.8;
      f(put(b, x, g(x, z) + top(d), z, h(i + 80) * 6.283));
    },
    what = [
      o => { stool(put(o, 0, 0.12, 0)); }, // with a leg too few to sit on, and on its side below
      o => {
        o.block(0, 0.02, 0, 0.36, 0.05, 0.32, { ...w, roll: 1.2 });
        stick(o, [0.1, 0.1, 0.1], [0.5, 0.14, 0.2], 0.024);
        stick(o, [0.1, 0.25, -0.1], [0.42, 0.36, -0.2], 0.022);
      },
      KINDS.shards.make,
      o => skull(o),
      KINDS.bones.make,
      KINDS.rag.make,
      KINDS.staves.make,
      KINDS.boot.make,
      o => { for (let i = 0; i < 6; i++) o.block(0.12 * i - 0.3, 0.01, 0.1 * Math.sin(i * 2), 0.16, 0.05, 0.13, rag(i % 2 ? 2 : 9, { yaw: i, tx: 0.5 })); }, // peelings
      o => o.block(0, -0.02, 0, 0.42, 0.2, 0.42, { ...T, tx: 1.2, tz: 1.2, roll: 0.5 }), // a basket without a bottom
      o => o.block(0, 0, 0, 0.2, 0.24, 0.2, { ...E, roll: 1.3, tx: 1.2, tz: 1.2 }),
    ]; // prettier-ignore
  for (let i = 0; i < 3 + 8 * full; i++) lay(i + 1, what[Math.floor(h(i + 120) * what.length)]);
  if (h(5) < 0.6) stick(b, [R * 0.7, g(R * 0.7, 0) - 0.1, 0.1], [R * 0.45, g(R * 0.7, 0) + 1.15, 0.2], 0.018); // the fork it is done with
}
// How full it is on a day: little by little through the year, and in the first days of spring it is spread on the fields.
export const heaped = (day, year, k) => {
  const part = (((day / year) % 1) + 1) % 1,
    cart = 0.04 + 0.06 * hash(k, 9, 1741);
  return part < cart ? 1 : 0.12 + 0.88 * ((part - cart) / (1 - cart));
};

// ------------------------------------------------------------------ made into something else
// Each stands against a wall that is 34 cm off towards +z, as the things of household() in goods.js do. back: for the back of the house, being wide.
export const REUSED = [
  {
    // two boards of a wagon over a hole in the wall, one of them still painted
    make: (b, k) => {
      const dye = [3, 4, 0, 11][k % 4];
      b.block(0, 0.62, 0.33, 1.05, 0.17, 0.05, { ...w, roll: 0.05, seed: 0.9 });
      b.block(0.06, 0.82, 0.32, 0.92, 0.17, 0.05, { ...w, roll: -0.07, seed: 0.15 });
      b.block(0.06, 0.845, 0.29, 0.9, 0.1, 0.01, rag(dye, { roll: -0.07 }));
      for (const x of [-0.38, 0.42]) b.block(x, 0.6, 0.29, 0.05, 0.42, 0.02, I);
    },
  },
  {
    // a wheel for beans to climb
    make: (b, k) => {
      wheel(put(b, 0.1, 0.1, 0.12, 1.5708), 0.52, 0.14);
      for (let i = 0; i < 7; i++) {
        const x = -0.4 + i * 0.14,
          y = 0.5 + 0.6 * hash(i, k, 1751);
        stick(b, [x * 0.7, -0.05, 0.05], [x, y, 0.16], 0.011, rag(2, { thin: 0.6 }));
        for (let j = 0; j < 3; j++) b.block(x * (0.75 + 0.09 * j), y * (0.4 + 0.25 * j), 0.08, 0.1, 0.09, 0.02, rag(2, { yaw: i + j, roll: 0.6 }));
      }
    }, // prettier-ignore
  },
  {
    // the bed of a cart, tipped up for the hens to sit under
    back: 1,
    make: b => {
      b.block(0, 0.3, 0.02, 1.5, 0.07, 1.0, { mat: WOOD, pitch: -0.75 });
      for (const x of [-0.74, 0.74]) b.block(x, 0.32, 0.0, 0.05, 0.22, 0.98, { ...w, pitch: -0.75 });
      b.block(0, -0.02, 0, 1.2, 0.09, 0.55, { ...T, tx: 0.8, tz: 0.7 });
      stick(b, [-0.36, 0.45, -0.3], [-0.42, 0.02, -1.3], 0.027);
    },
  },
  {
    // two shafts and some rungs: a ladder
    back: 1,
    make: b => {
      for (const x of [-0.2, 0.2]) stick(b, [x, -0.05, -0.35], [x * 0.85, 2.15, 0.28], 0.028);
      for (let i = 0; i < 6; i++) {
        const u = (i + 0.7) / 6.6;
        stick(b, [-0.23, 2.15 * u, -0.35 + 0.63 * u], [0.23, 2.15 * u + 0.02, -0.35 + 0.63 * u], 0.016);
      }
    },
  },
  {
    // half a barrel with something green in it
    make: b => {
      for (const yaw of [0, 0.785]) b.block(0, 0, 0, 0.5, 0.36, 0.5, { mat: WOOD, yaw, tx: 1.14, tz: 1.14, solid: !yaw });
      b.block(0, 0.2, 0, 0.56, 0.05, 0.56, { ...I, yaw: 0.4 });
      b.block(0, 0.33, 0, 0.46, 0.05, 0.46, E);
      tufts(put(b, 0, 0.36, 0), 7, 0.2, 3, 0.34);
    }, // prettier-ignore
  },
  {
    // the tailboard on two stones: somewhere to sit
    make: b => {
      for (const x of [-0.42, 0.42]) b.block(x, -0.1, 0, 0.26, 0.45, 0.3, { mat: STONE, course: -1, tx: 0.8, tz: 0.8 });
      b.block(0, 0.34, 0, 1.25, 0.07, 0.36, { ...w, roll: 0.03 });
      b.block(0.3, 0.405, 0, 0.05, 0.015, 0.36, I);
    }, // prettier-ignore
  },
];
// Against a house at (x, z), front to -z of its own frame, as household() has it. k: which, and where; y(x, z): the ground.
export function reuse(b, x, y, z, yaw, { w: W, d: D }, k) {
  const o = REUSED[Math.floor(hash(k, 1, 1752) * REUSED.length)],
    c = Math.cos(yaw),
    s = Math.sin(yaw),
    e = hash(k, 2, 1752) < 0.5 ? -1 : 1,
    [u, v, a] = o.back ? [e * W * 0.2, D / 2 + 0.34, Math.PI] : [e * (W / 2 + 0.34), -D * 0.27, -e * 1.5708],
    X = x + u * c + v * s,
    Z = z - u * s + v * c;
  o.make(put(b, X, y(X, Z), Z, yaw + a), Math.floor(hash(k, 3, 1752) * 97));
}
