// What can be held in the hand: what each weapon can do, which movements go with it, and its shape. fight.js uses it.
import * as THREE from 'base/vendor/three.module.min.js';

// By number, as st.sword keeps it; numbers are in people's saves, so a new one goes at the end.
// name, short: what it is called, and what fits on a small button. reach in metres, hit: how hard, and more: by how much that varies.
// long: metres from the hand to its tip; weight: how much it shakes whoever it hits, 1 for a good blow.
// both: takes both hands, so no shield. other: where the second hand may be, in stretches of metres from the first, the point ahead (grips.js). ward: how much of a blow still gets through when it is held up against one (a shield does better).
// wary: how somebody stands with it when there is trouble. chain: what follows what when one keeps on striking: movement, how long it takes, when it lands,
// how much harder it is, and whether it sweeps everybody in front. back: how much harder it hits somebody who faces away. blunt: armour is no help against it.
// shot: it shoots: { draw: seconds until it is ready to let go, full: until it is drawn all the way, speed in metres a second, far, wait: seconds until the next }.
// throws: it is itself what flies. There are only so many of them (st.darts), up close it stabs, and it goes with a shield.
// What somebody has who has given up everything else: hands and teeth, and a leap from further off than anybody expects. Not one of ARMS: nobody owns it.
export const JAWS = {
  name: 'your hands and teeth',
  short: 'Teeth',
  long: 0,
  weight: 0.9,
  reach: 2,
  leap: 3.4,
  hit: 0.34,
  more: 0.14,
  ward: 0.9,
  wary: 'fighting-idle',
  chain: [
    ['punch-cross', 0.72, 0.36, 1], // only for where it lands: whoever goes on all fours is drawn leaping
    ['melee-hook', 0.72, 0.36, 1.25],
  ],
};
// The same, with iron on the right hand.
export const CLAWS = { ...JAWS, name: 'your teeth and a claw', short: 'Claw', hit: 0.62, more: 0.2 };
export const ARMS = [
  {
    name: 'your bare hands',
    short: 'Hands',
    long: 0,
    weight: 0.55,
    reach: 1.8,
    hit: 0.14,
    more: 0,
    ward: 0.75,
    wary: 'fighting-idle',
    chain: [
      ['punch-cross', 0.5, 0.2, 1],
      ['melee-hook', 0.5, 0.22, 1.2],
      ['kick-front', 0.75, 0.33, 1.7],
    ],
  },
  {
    name: 'a sword',
    short: 'Sword',
    long: 0.95,
    weight: 0.8,
    reach: 2.6,
    hit: 0.42,
    more: 0.2,
    ward: 0.4,
    wary: 'idle-sword',
    chain: [
      ['sword-regular-a', 0.5, 0.2, 1],
      ['sword-regular-b', 0.55, 0.22, 1],
      ['sword-regular-c', 0.95, 0.42, 1.7],
    ],
  },
  {
    name: 'an axe',
    short: 'Axe',
    long: 0.95,
    weight: 1.15,
    reach: 2.7,
    hit: 0.6,
    more: 0.25,
    ward: 0.5,
    wary: 'one-hand-weapon-idle',
    chain: [
      ['sword-regular-a', 0.6, 0.25, 1],
      ['sword-regular-b', 0.65, 0.27, 1],
      ['two-handed-overhead-slam', 1, 0.45, 1.6],
    ],
  },
  {
    name: 'a dagger',
    short: 'Dagger',
    long: 0.42,
    weight: 0.45,
    reach: 1.9,
    hit: 0.27,
    more: 0.1,
    back: 3,
    ward: 0.65,
    wary: 'fighting-idle',
    chain: [
      ['punch-jab', 0.32, 0.13, 1],
      ['sword-regular-a', 0.34, 0.14, 1],
      ['melee-hook', 0.36, 0.15, 1.3],
    ],
  },
  {
    name: 'a spear',
    short: 'Spear',
    long: 1.5,
    weight: 0.85,
    reach: 3.5,
    hit: 0.4,
    more: 0.15,
    both: true,
    other: [[-0.62, -0.18], [0.2, 0.6]], // prettier-ignore
    ward: 0.45,
    wary: 'polearm-idle',
    chain: [
      ['spear-thrust', 0.62, 0.27, 1],
      ['spear-thrust', 0.62, 0.27, 1],
      ['two-handed-horizontal-swing', 0.95, 0.4, 1.2, true],
    ],
  },
  {
    name: 'a long sword',
    short: 'Long sword',
    long: 1.25,
    weight: 1.2,
    reach: 3,
    hit: 0.68,
    more: 0.25,
    both: true,
    other: [[-0.2, -0.1]],
    ward: 0.35,
    wary: 'idle-sword',
    chain: [
      ['two-handed-horizontal-swing', 0.9, 0.38, 1, true],
      ['two-handed-overhead-slam', 1.05, 0.48, 1.5],
    ],
  },
  {
    name: 'a mace',
    short: 'Mace',
    long: 0.75,
    weight: 1.25,
    reach: 2.3,
    hit: 0.48,
    more: 0.2,
    blunt: true,
    ward: 0.5,
    wary: 'one-hand-weapon-idle',
    chain: [
      ['sword-regular-b', 0.62, 0.26, 1],
      ['sword-regular-a', 0.62, 0.26, 1],
      ['two-handed-overhead-slam', 0.95, 0.42, 1.5],
    ],
  },
  {
    name: 'a bow',
    short: 'Bow',
    long: 0,
    weight: 0.55,
    reach: 1.8,
    hit: 0.6,
    more: 0.2,
    both: true,
    wary: 'idle-subtle',
    shot: { draw: 0.4, full: 0.95, speed: 44, far: 55, wait: 0.35 },
  },
  {
    name: 'a crossbow',
    short: 'Crossbow',
    long: 0,
    weight: 0.55,
    reach: 1.8,
    hit: 1,
    more: 0.25,
    both: true,
    wary: 'idle-subtle',
    shot: { draw: 0.25, full: 0.25, speed: 60, far: 65, wait: 2.3, bolt: true },
  },
  {
    name: 'throwing spears',
    short: 'Javelins',
    long: 0.75,
    weight: 0.7,
    reach: 2.9,
    hit: 0.5,
    more: 0.2,
    ward: 0.6,
    wary: 'one-hand-weapon-idle',
    chain: [
      ['spear-thrust', 0.66, 0.29, 0.7],
      ['spear-thrust', 0.66, 0.29, 0.7],
    ],
    shot: { draw: 0.32, full: 0.75, speed: 21, far: 27, wait: 0.7, throws: true },
  },
  // three blades on a strap across the back of the hand: made by somebody who missed having claws (prowls.js)
  {
    name: 'a claw of iron',
    over: true, // on a strap over the hand: nothing is closed in the fist
    short: 'Claw',
    long: 0.2,
    weight: 0.65,
    reach: 2,
    hit: 0.38,
    more: 0.2,
    back: 3,
    ward: 0.7,
    wary: 'fighting-idle',
    chain: [
      ['melee-hook', 0.44, 0.19, 1],
      ['punch-cross', 0.46, 0.19, 1.1],
      ['melee-hook', 0.6, 0.26, 1.5],
    ],
  },
];
export const SWORD = 1,
  AXE = 2,
  DAGGER = 3,
  SPEAR = 4,
  LONG = 5,
  MACE = 6,
  BOW = 7,
  CROSSBOW = 8,
  DARTS = 9,
  CLAW = 10;
export const SHEAF = 3; // how many throwing spears somebody carries at most
// How much of a blow gets round a shield.
export const SHIELD = 0.08;

const WOOD = [0.13, 0.075, 0.04],
  DARK = [0.1, 0.06, 0.04],
  BRASS = [0.16, 0.13, 0.09],
  IRON = [0.085, 0.082, 0.085],
  STEEL = [0.34, 0.34, 0.33],
  CORD = [0.3, 0.27, 0.2];
// Triangles with a colour each. A polished grey shines (see fight.js).
class Shape {
  constructor() {
    this.P = [];
    this.C = [];
  }
  face(a, b, c, ka, kb = ka, kc = ka) {
    this.P.push(...a, ...b, ...c);
    this.C.push(...ka, ...kb, ...kc);
  }
  // Upright, x and z half as wide as it is; at the top t times that.
  bar(x, y0, y1, z, k, t = 1) {
    return this.rod([0, y0, 0], [0, y1, 0], [x, z], [x * t, z * t], k);
  }
  // The same, round, r thick: where a hand closes round it. No thicker than 0.017, or it comes out between the fingers.
  haft(r, y0, y1, k, t = 1, n = 8) {
    const at = (i, y, r) => [Math.cos((i / n) * 6.2831853) * r, y, Math.sin((i / n) * 6.2831853) * r];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [at(i, y0, r), at(i + 1, y0, r), at(i + 1, y1, r * t), at(i, y1, r * t)];
      this.face(a, c, b, k);
      this.face(a, d, c, k);
      this.face(d, [0, y1, 0], c, k);
      this.face(b, [0, y0, 0], a, k);
    }
    return this;
  }
  // From p to q, near enough upright, with four sides: half as wide along x and z as r says at p, and as s says at q.
  rod(p, q, r, s, k) {
    const at = (c, [x, z]) => [
        [c[0] - x, c[1], c[2] - z],
        [c[0] + x, c[1], c[2] - z],
        [c[0] + x, c[1], c[2] + z],
        [c[0] - x, c[1], c[2] + z],
      ],
      v = [...at(p, r), ...at(q, s)];
    for (const [a, b, c, d] of [
      [0, 1, 5, 4],
      [2, 3, 7, 6],
      [1, 2, 6, 5],
      [3, 0, 4, 7],
      [4, 5, 6, 7],
      [3, 2, 1, 0],
    ]) {
      this.face(v[a], v[b], v[c], k);
      this.face(v[a], v[c], v[d], k);
    }
    return this;
  }
  done() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.C, 3));
    g.computeVertexNormals();
    return g;
  }
}
// The hand is at the origin and the point along +y. An edge is towards +x.
const SHAPES = {
  [SWORD]: b =>
    b
      .haft(0.0155, -0.12, 0.05, DARK)
      .bar(0.1, 0.05, 0.075, 0.018, BRASS)
      .bar(0.026, 0.075, 0.8, 0.006, STEEL)
      .bar(0.026, 0.8, 0.93, 0.006, STEEL, 0.05)
      .haft(0.026, -0.155, -0.12, BRASS),
  [AXE](b) {
    const T = 0.026,
      p = ([x, y], z) => [x, y, z];
    b.haft(0.0145, -0.34, 0.7, WOOD).haft(0.019, -0.36, -0.33, IRON).bar(0.03, 0.47, 0.67, 0.034, IRON);
    const E = [
        [0.215, 0.38],
        [0.262, 0.46],
        [0.275, 0.55],
        [0.262, 0.64],
        [0.2, 0.735],
      ],
      I = [0.5, 0.53, 0.57, 0.61, 0.645].map(y => [0.02, y]),
      M = E.map((e, i) => [e[0] * 0.8 + I[i][0] * 0.2, e[1] * 0.8 + I[i][1] * 0.2]);
    for (const s of [1, -1])
      for (let i = 0; i < 4; i++) {
        const [a, c, e] = [p(I[i], s * T), p(M[i], s * T * 0.45), p(E[i], 0)],
          [a1, c1, e1] = [p(I[i + 1], s * T), p(M[i + 1], s * T * 0.45), p(E[i + 1], 0)];
        b.face(a, c, c1, IRON);
        b.face(a, c1, a1, IRON);
        b.face(c, e, e1, IRON, STEEL, STEEL);
        b.face(c, e1, c1, IRON, STEEL, IRON);
      }
    // a spike behind
    const lo = [-0.02, 0.5],
      hi = [-0.02, 0.64],
      tip = [-0.17, 0.57, 0];
    b.face(p(lo, T), p(hi, T), tip, IRON);
    b.face(p(lo, -T), p(hi, -T), tip, IRON);
    b.face(p(hi, T), p(hi, -T), tip, IRON);
    b.face(p(lo, T), p(lo, -T), tip, IRON);
  },
  [DAGGER]: b =>
    b
      .haft(0.0135, -0.075, 0.05, DARK)
      .bar(0.055, 0.05, 0.068, 0.014, BRASS)
      .bar(0.02, 0.068, 0.27, 0.005, STEEL, 0.75)
      .bar(0.015, 0.27, 0.37, 0.00375, STEEL, 0.05)
      .haft(0.02, -0.095, -0.075, BRASS),
  [SPEAR]: b =>
    b
      .haft(0.016, -0.78, 1.08, WOOD, 0.85)
      .bar(0.02, 1.0, 1.14, 0.02, IRON, 0.7)
      .bar(0.014, 1.14, 1.2, 0.006, STEEL, 2.6)
      .bar(0.036, 1.2, 1.44, 0.007, STEEL, 0.04)
      .haft(0.019, -0.82, -0.76, IRON),
  [LONG]: b =>
    b
      .haft(0.0155, -0.27, 0.05, DARK)
      .bar(0.135, 0.05, 0.078, 0.018, IRON)
      .bar(0.031, 0.078, 1.02, 0.007, STEEL, 0.8)
      .bar(0.0248, 1.02, 1.18, 0.0056, STEEL, 0.05)
      .haft(0.028, -0.31, -0.27, IRON),
  [MACE](b) {
    b.haft(0.016, -0.16, 0.5, WOOD, 0.9)
      .haft(0.021, -0.185, -0.155, IRON)
      .bar(0.03, 0.46, 0.68, 0.03, IRON, 0.8);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        c = Math.cos(a),
        s = Math.sin(a),
        at = (r, y, k) => [c * r - s * k, y, s * r + c * k];
      for (const k of [0.007, -0.007]) {
        b.face(at(0.02, 0.45, k), at(0.082, 0.53, k), at(0.082, 0.62, k), STEEL);
        b.face(at(0.02, 0.45, k), at(0.082, 0.62, k), at(0.02, 0.69, k), STEEL);
      }
      b.face(at(0.082, 0.53, 0.007), at(0.082, 0.53, -0.007), at(0.082, 0.62, 0), STEEL);
    }
  },
  [DARTS]: b => flies(b, 0.8),
  // the fist is closed: the blades stand out over the knuckles, towards +x, and bend back a little
  [CLAW](b) {
    const S = [0.09, 0.05, 0.03];
    b.rod([0.045, -0.052, 0], [0.045, 0.052, 0], [0.006, 0.036], [0.006, 0.036], S);
    for (const z of [-0.036, 0.036]) b.rod([-0.03, -0.012, z], [0.048, 0.012, z], [0.004, 0.003], [0.004, 0.003], S); // prettier-ignore
    for (const y of [-0.036, 0, 0.036]) {
      const p = [[0.03, y], [0.1, y * 1.15], [0.16, y * 1.35 + 0.004], [0.205, y * 1.5 + 0.016]], // prettier-ignore
        w = [0.0085, 0.0075, 0.0055, 0.0008];
      for (let i = 0; i < 3; i++)
        for (const t of [0.0026, -0.0026]) {
          const at = (q, s, r) => [q[0], q[1] + s * r, i === 2 && q === p[3] ? 0 : t],
            [a, c] = [p[i], p[i + 1]],
            k = i ? STEEL : IRON;
          b.face(at(a, -1, w[i]), at(a, 1, w[i]), at(c, 1, w[i + 1]), k);
          b.face(at(a, -1, w[i]), at(c, 1, w[i + 1]), at(c, -1, w[i + 1]), k);
        }
    }
  },
  // Held in the left hand, the limbs along y and the archer on the +z side.
  [BOW](b) {
    const N = 7,
      at = i => {
        const t = i / N;
        return [0, 0.06 + 0.64 * t, 0.17 * t * t + 0.02 * t - (t > 0.85 ? (t - 0.85) * 0.35 : 0)];
      };
    b.haft(0.0165, -0.07, 0.07, DARK);
    for (const s of [1, -1])
      for (let i = 0; i < N; i++) {
        const p = at(i),
          q = at(i + 1),
          r = k => [0.016 * (1 - 0.55 * (k / N)), 0.011 * (1 - 0.4 * (k / N))];
        p[1] *= s;
        q[1] *= s;
        b.rod(p, q, r(i), r(i + 1), WOOD);
      }
  },
  // Held by its stock, its point along y and its back to -z.
  [CROSSBOW](b) {
    b.bar(0.02, -0.3, -0.06, 0.024, WOOD, 0.8)
      .haft(0.0165, -0.06, 0.06, WOOD)
      .bar(0.017, 0.06, 0.42, 0.021, WOOD, 1.05)
      .bar(0.024, -0.36, -0.28, 0.045, WOOD)
      .bar(0.026, 0.34, 0.4, 0.034, IRON);
    const at = i => [0.05 * i + 0.012 * i, 0.385 - 0.0062 * i * i, -0.012];
    for (const s of [1, -1])
      for (let i = 0; i < 5; i++) {
        const p = at(i),
          q = at(i + 1),
          t = 0.014 * (1 - 0.1 * i);
        for (const z of [-0.026, 0.002]) {
          b.face([s * p[0], p[1] - t, z], [s * q[0], q[1] - t, z], [s * q[0], q[1] + t, z], IRON);
          b.face([s * p[0], p[1] - t, z], [s * q[0], q[1] + t, z], [s * p[0], p[1] + t, z], IRON);
        }
        for (const d of [-t, t]) {
          b.face(
            [s * p[0], p[1] + d, -0.026],
            [s * q[0], q[1] + d, -0.026],
            [s * q[0], q[1] + d, 0.002],
            IRON,
          );
          b.face(
            [s * p[0], p[1] + d, -0.026],
            [s * q[0], q[1] + d, 0.002],
            [s * p[0], p[1] + d, 0.002],
            IRON,
          );
        }
      }
  },
};
// Where a string is tied at both ends, and where its middle is: at rest, and drawn.
export const STRINGS = {
  [BOW]: { a: [0, 0.7, 0.137], b: [0, -0.7, 0.137], rest: [0, 0, 0.137], drawn: [0, 0, 0.57] },
  [CROSSBOW]: {
    a: [0.31, 0.23, -0.012],
    b: [-0.31, 0.23, -0.012],
    rest: [0, 0.23, -0.03],
    drawn: [0, -0.02, -0.03],
  },
};
const made = {};
// The shape of a weapon by its number; every one is made only once. 0 has none.
export function shape(i) {
  if (!SHAPES[i]) return null;
  if (!made[i]) {
    const b = new Shape();
    SHAPES[i](b);
    made[i] = b.done();
  }
  return made[i];
}
// What a blade hangs in: its mouth at 0, down along +y; made for the sword.
export function scabbard() {
  if (!made.scabbard) {
    const b = new Shape();
    b.bar(0.036, 0, 0.83, 0.014, [0.075, 0.04, 0.026], 0.55)
      .bar(0.04, -0.004, 0.05, 0.018, BRASS)
      .bar(0.022, 0.8, 0.88, 0.011, BRASS, 0.5);
    made.scabbard = b.done();
  }
  return made.scabbard;
}
// A stick with something on it that burns: base/flame.js makes the flame, at 0.6 up.
export function brand() {
  if (!made.brand) {
    const b = new Shape();
    b.haft(0.0165, -0.3, 0.42, WOOD, 0.95).bar(0.036, 0.38, 0.58, 0.036, [0.02, 0.016, 0.013], 0.85);
    made.brand = b.done();
  }
  return made.brand;
}
// Boards with an iron rim and a boss, painted in quarters. It faces +z.
export function shield() {
  const b = new Shape(),
    N = 20,
    R = 0.37,
    paint = [0.2, 0.045, 0.03],
    at = (r, i, z) => [Math.cos((i / N) * 6.2831853) * r, Math.sin((i / N) * 6.2831853) * r, z];
  for (let i = 0; i < N; i++) {
    const k = Math.floor((i / N) * 4) % 2 ? paint : [0.24, 0.2, 0.13],
      ring = (r0, z0, r1, z1, c) => {
        b.face(at(r0, i, z0), at(r1, i, z1), at(r1, i + 1, z1), c);
        b.face(at(r0, i, z0), at(r1, i + 1, z1), at(r0, i + 1, z0), c);
      };
    b.face([0, 0, 0.105], at(0.05, i, 0.09), at(0.05, i + 1, 0.09), STEEL);
    ring(0.05, 0.09, 0.09, 0.045, STEEL);
    ring(0.09, 0.045, R - 0.03, 0.005, k);
    ring(R - 0.03, 0.012, R, 0.004, IRON);
    ring(R, 0.004, R - 0.005, -0.016, IRON);
    ring(R - 0.005, -0.016, 0, 0.026, [0.25, 0.165, 0.1]);
  }
  return b.done();
}
// What somebody carries who sleeps outdoors: a sack with a flap, the tent rolled up across the top of it, a blanket below and a pot at the side.
// The back it lies against is at z = 0, up is +y. rolled: whether the tent is on it.
export function pack(rolled = true) {
  const b = new Shape(),
    SACK = [0.155, 0.115, 0.066],
    FLAP = [0.115, 0.076, 0.042],
    CLOTH = [0.25, 0.22, 0.155],
    WOOL = [0.085, 0.09, 0.07],
    STRAP = [0.07, 0.045, 0.028];
  const roll = (y, z, r, half, k) => {
    const N = 9,
      at = (i, x, q = r) => [x, y + Math.cos((i / N) * 6.2831853) * q, z + Math.sin((i / N) * 6.2831853) * q];
    for (let i = 0; i < N; i++) {
      b.face(at(i, -half), at(i, half), at(i + 1, half), k);
      b.face(at(i, -half), at(i + 1, half), at(i + 1, -half), k);
      for (const s of [-1, 1]) {
        const dark = k.map(v => v * 0.55);
        b.face([s * half, y, z], at(i, s * half, r * 0.55), at(i + 1, s * half, r * 0.55), k);
        b.face(at(i, s * half, r * 0.55), at(i, s * half), at(i + 1, s * half), dark);
        b.face(at(i, s * half, r * 0.55), at(i + 1, s * half), at(i + 1, s * half, r * 0.55), dark);
      }
      for (const x of [-0.6, 0.6]) {
        const u = x * half,
          q = r + 0.007;
        b.face(at(i, u - 0.014, q), at(i, u + 0.014, q), at(i + 1, u + 0.014, q), STRAP);
        b.face(at(i, u - 0.014, q), at(i + 1, u + 0.014, q), at(i + 1, u - 0.014, q), STRAP);
      }
    }
  };
  b.rod([0, -0.25, 0.1], [0, 0.02, 0.115], [0.155, 0.085], [0.17, 0.105], SACK)
    .rod([0, 0.02, 0.115], [0, 0.17, 0.09], [0.17, 0.105], [0.135, 0.07], SACK)
    .rod([0, 0.05, 0.12], [0, 0.185, 0.09], [0.176, 0.112], [0.14, 0.076], FLAP)
    .rod([0, -0.16, 0.115], [0, 0.07, 0.125], [0.02, 0.092], [0.02, 0.112], STRAP);
  roll(-0.29, 0.1, 0.07, 0.2, WOOL);
  if (rolled) roll(0.25, 0.075, 0.085, 0.36, CLOTH);
  b.rod([0.205, -0.2, 0.11], [0.205, -0.09, 0.11], [0.045, 0.05], [0.055, 0.06], IRON);
  return b.done();
}
// Its end at the origin, flying along +y. bolt: a short one, for a crossbow.
export function arrow(bolt) {
  const b = new Shape(),
    L = bolt ? 0.4 : 0.74,
    w = 0.03;
  b.bar(0.005, 0, L - 0.06, 0.005, WOOD).bar(0.011, L - 0.07, L, 0.005, STEEL, 0.05);
  for (const [x, z] of [
    [w, 0],
    [-w, 0],
    [0, w],
  ]) {
    b.face([0, 0.02, 0], [x, 0.02, z], [x, 0.1, z], CORD);
    b.face([0, 0.02, 0], [x, 0.1, z], [0, 0.15, 0], CORD);
  }
  return b.done();
}
// A throwing spear, held `at` so far from its end: a stout shaft, then a thin neck of iron and a small point.
function flies(b, at) {
  b.haft(0.013, -at, 0.95 - at, WOOD)
    .bar(0.021, 0.87 - at, 1 - at, 0.021, IRON, 0.7)
    .bar(0.0075, 1 - at, 1.36 - at, 0.0075, IRON)
    .bar(0.02, 1.33 - at, 1.45 - at, 0.007, STEEL, 0.05);
}
export function dart() {
  const b = new Shape();
  flies(b, 0);
  return b.done();
}
// A string from a to b by way of c, thin and square, written into the 24 corners of one geometry.
export class Cord {
  constructor() {
    const g = (this.geometry = new THREE.BufferGeometry()),
      I = [];
    this.at = new THREE.BufferAttribute(new Float32Array(9 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.at);
    g.setAttribute(
      'normal',
      new THREE.BufferAttribute(
        new Float32Array(27).map((_, i) => +(i % 3 === 2)),
        3,
      ),
    );
    g.setAttribute(
      'aCol',
      new THREE.BufferAttribute(
        Float32Array.from({ length: 27 }, (_, i) => CORD[i % 3]),
        3,
      ),
    );
    for (const j of [0, 3])
      for (let i = 0; i < 3; i++) {
        const k = (i + 1) % 3;
        I.push(j + i, j + k, j + 3 + i, j + k, j + 3 + k, j + 3 + i);
      }
    g.setIndex(I);
  }
  // k: how far it is drawn, 0 to 1.
  set({ a, b, rest, drawn }, k) {
    const c = rest.map((v, i) => v + (drawn[i] - v) * k),
      r = 0.0035;
    [a, c, b].forEach((p, j) => {
      for (let i = 0; i < 3; i++)
        this.at.setXYZ(
          j * 3 + i,
          p[0] + (a[0] === b[0] ? r * Math.cos(i * 2.1) : 0),
          p[1] + (a[0] === b[0] ? 0 : r * Math.cos(i * 2.1)),
          p[2] + r * Math.sin(i * 2.1),
        );
    });
    this.at.needsUpdate = true;
    return c;
  }
}
