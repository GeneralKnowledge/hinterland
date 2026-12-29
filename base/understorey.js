// What a wood drops and what lives on it: boughs under old trees, mushrooms, ant hills with their ants, butterflies where the sun gets in.
// Nothing here has a place of its own. Every tree is asked what lies about it, by its kind, its size and the ground it stands on, and every
// piece of dead wood what grows on it; so where the trees change, this changes with them. hinterland/FOREST-FLOOR.md says why each is where it is.
import * as THREE from 'base/vendor/three.module.min.js';
import { smallV, smallF, wingV, wingF } from './glsl-green.js';
import { hash, rng } from './random.js';

// Which mushrooms come up under which tree, or on dead wood. from, till: the time of year, 0..1 from spring. chance: how many trees in one have them.
export const FUNGI = {
  agaric: { shape: 'dotted', by: ['birch', 'fir', 'pine'], chance: 0.2, from: 0.45, till: 0.75, n: [2, 5], out: [1, 3.2], size: [0.8, 1.7], tint: [0.42, 0.035, 0.018] },
  boletus: { shape: 'cap', by: ['oak', 'beech'], chance: 0.1, from: 0.35, till: 0.7, n: [1, 3], out: [1.2, 4], size: [1, 1.8], tint: [0.13, 0.062, 0.026] },
  chanterelle: { shape: 'funnel', by: ['beech', 'oak'], chance: 0.1, from: 0.3, till: 0.68, n: [4, 9], out: [1, 3], size: [0.6, 1.1], tint: [0.46, 0.25, 0.045] },
  bonnet: { shape: 'tuft', by: ['fir', 'pine', 'beech', 'oak'], chance: 0.11, from: 0.4, till: 0.8, n: [2, 5], out: [0.8, 3.5], size: [0.5, 0.9], tint: [0.135, 0.095, 0.065] },
  honey: { shape: 'tuft', dead: 0.5, from: 0.45, till: 0.8, n: [2, 4], size: [0.9, 1.5], tint: [0.2, 0.105, 0.04] },
  bracket: { shape: 'bracket', dead: 0.75, from: 0, till: 1, n: [3, 7], size: [0.7, 1.5], tint: [0.11, 0.07, 0.042] },
}; // prettier-ignore
// Dead wood by the name things.js gives it: how long, how thick at each end, how high its middle lies; or a stump: how wide, how high.
const DEAD = {
  fallen: { long: 15, r: [0.5, 0.2], y: 0.25, limbs: 9, moss: 0.75 },
  fallen2: { long: 9, r: [0.34, 0.24], y: 0.3, limbs: 4, moss: 0.9 },
  rotten: { long: 4.5, r: [0.42, 0.38], y: 0.03, limbs: 0, moss: 1.5 },
  stump: { wide: 0.46, high: 0.5 },
};
const BIG = 0.75, // from this size on a tree sheds boughs
  SHEDS = new Set(['oak', 'beech', 'fir', 'pine', 'birch', 'alder']); // not what is cut every few years
const span = (h, [a, b]) => a + (b - a) * h;
export const inSeason = ({ from, till }, year) => year >= from && year <= till;

// ------------------------------------------------------------------ shapes, in metres
class Shape {
  P = [];
  N = [];
  C = [];
  I = [];
  dot(x, y, z, nx, ny, nz, c) {
    this.P.push(x, y, z);
    this.N.push(nx, ny, nz);
    this.C.push(...c);
    return this.P.length / 3 - 1;
  }
  // Turned on a lathe: rows of [radius, height, slope of the normal upwards, colour].
  turned(rows, sides = 8, x = 0, z = 0, lean = [0, 0]) {
    const b = this.P.length / 3;
    rows.forEach(([r, y, up, c]) => {
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * 6.2832;
        this.dot(x + Math.cos(a) * r + lean[0] * y, y, z + Math.sin(a) * r + lean[1] * y, Math.cos(a), up, Math.sin(a), c); // prettier-ignore
      }
    });
    for (let j = 0; j < rows.length - 1; j++)
      for (let i = 0; i < sides; i++) {
        const q = b + j * (sides + 1) + i;
        this.I.push(q, q + sides + 1, q + 1, q + 1, q + sides + 1, q + sides + 2);
      }
    return this;
  }
  // A crooked stick along points, thinner towards its end.
  stick(pts, r0, r1, c, sides = 5) {
    const b = this.P.length / 3,
      up = new THREE.Vector3(0, 1, 0);
    pts.forEach((p, j) => {
      const d = (pts[j + 1] ?? p)
          .clone()
          .sub(pts[j - 1] ?? p)
          .normalize(),
        x = new THREE.Vector3().crossVectors(up, d).normalize(),
        y = new THREE.Vector3().crossVectors(d, x),
        r = r0 + ((r1 - r0) * j) / (pts.length - 1);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * 6.2832,
          n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a));
        this.dot(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r, n.x, n.y, n.z, c);
      }
    });
    for (let j = 0; j < pts.length - 1; j++)
      for (let i = 0; i < sides; i++) {
        const q = b + j * (sides + 1) + i;
        this.I.push(q, q + sides + 1, q + 1, q + 1, q + sides + 1, q + sides + 2);
      }
    return this;
  }
  geometry() {
    const g = new THREE.InstancedBufferGeometry(),
      f = (d, n) => new THREE.BufferAttribute(new Float32Array(d), n);
    g.setAttribute('position', f(this.P, 3));
    g.setAttribute('normal', f(this.N, 3));
    g.setAttribute('aCol', f(this.C, 4));
    g.setIndex(this.I);
    g.instanceCount = 0;
    return g;
  }
}
const OWN = [0, 0, 0, 1], // takes the colour it is given
  STEM = [0.25, 0.21, 0.15, 0],
  GILL = [0.2, 0.155, 0.1, 0],
  V = (x, y, z) => new THREE.Vector3(x, y, z);
const toadstool = (s, h, r, { x = 0, z = 0, lean = [0, 0], sides = 8, dots = 0 } = {}) => {
  s.turned(
    [
      [0.16 * r + 0.004, -0.02, 0, STEM],
      [0.13 * r + 0.003, h * 0.92, 0, STEM],
    ],
    5,
    x,
    z,
    lean,
  );
  s.turned([[0.12 * r, h * 0.9, -1, GILL], [r * 0.96, h * 0.88, -1, GILL], [r, h * 0.93, 0.2, OWN], [r * 0.78, h + r * 0.28, 0.9, OWN], [r * 0.35, h + r * 0.48, 2.5, OWN], [0, h + r * 0.52, 9, OWN]], sides, x, z, lean); // prettier-ignore
  for (let i = 0; i < dots; i++) {
    const a = i * 2.4,
      u = Math.sqrt((i + 0.4) / dots),
      d = r * 0.9 * u,
      y = h + r * (0.53 - 0.42 * u * u),
      w = r * 0.11;
    const c = [0.6, 0.56, 0.46, 0],
      m = s.dot(x + Math.cos(a) * d, y + w * 0.7, z + Math.sin(a) * d, 0, 1, 0, c);
    for (let k = 0; k < 4; k++)
      s.dot(x + Math.cos(a) * d + Math.cos(k * 1.571) * w, y - w * 0.25, z + Math.sin(a) * d + Math.sin(k * 1.571) * w, Math.cos(k * 1.571), 0.8, Math.sin(k * 1.571), c); // prettier-ignore
    for (let k = 0; k < 4; k++) s.I.push(m, m + 1 + ((k + 1) % 4), m + 1 + k);
  }
  return s;
};
const SHAPES = {
  cap: () => toadstool(new Shape(), 0.085, 0.058),
  dotted: () => toadstool(new Shape(), 0.11, 0.06, { sides: 10, dots: 13 }),
  funnel: () =>
    new Shape().turned([[0.008, -0.02, 0, OWN], [0.01, 0.03, -0.2, OWN], [0.036, 0.062, -0.7, OWN], [0.034, 0.066, 1, OWN], [0, 0.045, 3, OWN]], 7), // prettier-ignore
  tuft() {
    const s = new Shape(),
      r = rng(0.37);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        d = 0.018 * Math.sqrt(i);
      toadstool(s, 0.045 + 0.04 * r(), 0.016 + 0.014 * r(), { x: Math.cos(a) * d, z: Math.sin(a) * d, lean: [Math.cos(a) * 0.35 * r(), Math.sin(a) * 0.35 * r()], sides: 6 }); // prettier-ignore
    }
    return s;
  },
  // Shelves one over the other, growing out towards +x from upright wood.
  bracket() {
    const s = new Shape(),
      pale = [0.23, 0.185, 0.12, 0];
    for (let q = 0; q < 3; q++) {
      const y = q * 0.045,
        z = (q % 2 ? 0.035 : -0.02) * (q ? 1 : 0),
        r = 0.085 - 0.014 * q,
        top = s.dot(-0.03, y + 0.02, z, 0, 1, 0, OWN),
        low = s.dot(-0.03, y - 0.015, z, 0, -1, 0, pale),
        b = s.P.length / 3;
      for (let i = 0; i <= 6; i++) {
        const a = -1.571 + (i / 6) * 3.1416,
          c = Math.cos(a) * r,
          e = Math.sin(a) * r;
        s.dot(c * 0.7, y + 0.012, z + e * 0.7, 0.2, 1, 0, OWN);
        s.dot(c, y, z + e, Math.cos(a), 0.4, Math.sin(a), pale);
      }
      for (let i = 0; i < 6; i++) {
        const k = b + i * 2;
        s.I.push(top, k + 2, k, k, k + 2, k + 1, k + 1, k + 2, k + 3, low, k + 1, k + 3);
      }
    }
    return s;
  },
  // One metre long: a bough with what is left of its side branches.
  bough() {
    const s = new Shape(),
      r = rng(0.61),
      line = (p, a, l, n, up) => {
        const o = [p];
        for (let i = 0; i < n; i++) {
          a += (r() - 0.5) * 0.5;
          p = p.clone().add(V((Math.cos(a) * l) / n, up / n, (Math.sin(a) * l) / n));
          o.push(p);
        }
        return o;
      },
      main = line(V(-0.5, 0.018, 0), 0, 1, 6, 0.01);
    s.stick(main, 0.028, 0.009, OWN, 6);
    for (const [i, side, l, up] of [
      [1, 1, 0.3, 0.06],
      [2, -1, 0.42, 0.02],
      [3, 1, 0.34, 0.1],
      [4, -1, 0.22, 0.03],
    ])
      s.stick(line(main[i], side * (0.6 + 0.4 * r()), l, 3, up), 0.013, 0.004, OWN, 4);
    return s;
  },
  // A whole trunk lying along z, thick at -z, with stubs where its boughs broke off.
  trunk({ long, r: [r0, r1], y, limbs }) {
    const s = new Shape(),
      r = rng(long * 0.07),
      at = u => V(0.12 * r0 * Math.sin(u * 9 + long), y + 0.1 * r0 * Math.sin(u * 13), (u - 0.5) * long),
      n = Math.max(3, Math.round(long / 1.5)),
      cut = [0.23, 0.16, 0.09, 0];
    s.stick(
      Array.from({ length: n + 1 }, (_, i) => at(i / n)),
      r0,
      r1,
      OWN,
      9,
    );
    for (const e of [0, 1]) {
      const c = at(e),
        m = s.dot(c.x, c.y, c.z, 0, 0, e ? 1 : -1, cut),
        w = e ? r1 : r0;
      for (let i = 0; i <= 9; i++) s.dot(c.x + Math.cos((i / 9) * 6.2832) * w, c.y + Math.sin((i / 9) * 6.2832) * w, c.z, 0, 0, e ? 1 : -1, cut); // prettier-ignore
      for (let i = 0; i < 9; i++) s.I.push(m, m + 1 + i, m + 2 + i);
    }
    for (let i = 0; i < limbs; i++) {
      const u = 0.35 + (0.6 * (i + 0.5)) / limbs,
        c = at(u),
        a = 0.2 + (r() - 0.5) * 0.8 + (i % 2 ? 0 : 2.7),
        l = 0.4 + 1.5 * r() ** 2,
        w = (r0 + (r1 - r0) * u) * 0.34;
      s.stick([c, c.clone().add(V(Math.cos(a) * l * 0.55, Math.sin(a) * l * 0.55, l * 0.2)), c.clone().add(V(Math.cos(a) * l, Math.sin(a) * l * 0.85, l * 0.5))], w, w * 0.45, OWN, 5); // prettier-ignore
    }
    return s;
  },
  // An ant hill: a dome of needles and twigs, steeper on one side, with bits sticking out of it.
  hill() {
    const s = new Shape(),
      r = rng(0.83);
    s.turned([1.15, 0.98, 0.82, 0.68, 0.55, 0.43, 0.31, 0.2, 0.09, 0].map((d, i) => [d, 0.6 * Math.exp(-d * d * 3.4) - (i ? 0.02 : 0.1), 0.35 / (d * Math.exp(-d * d * 3.4) + 0.06), OWN]), 14); // prettier-ignore
    for (let i = 0; i < 46; i++) {
      const a = r() * 6.283,
        d = Math.sqrt(r()) * 0.85,
        y = 0.6 * Math.exp(-d * d * 3.4),
        e = r() * 6.283,
        l = 0.05 + 0.08 * r(),
        p = V(Math.cos(a) * d, y + 0.004, Math.sin(a) * d),
        k = 0.7 + 0.9 * r(),
        fall = Math.cos(e - a) * 1.2 * d * 6.8 * y * 0.5;
      s.stick([p, p.clone().add(V(Math.cos(e) * l, 0.014 - fall * l, Math.sin(e) * l))], 0.004, 0.003, [0.13 * k, 0.085 * k, 0.045 * k, 0], 3); // prettier-ignore
    }
    return s;
  },
};
// 110 ants. aCol: how far out a way goes, where on it this one is, how fast, which way it leads.
function ants() {
  const s = new Shape(),
    r = rng(0.17);
  for (let i = 0; i < 110; i++) {
    const trail = i % 3 === 0,
      way = trail ? [0.4, 2.3, 4.4][i % 9 === 0 ? 0 : i % 9 === 3 ? 1 : 2] + (r() - 0.5) * 0.05 : r() * 6.283,
      c = [trail ? 4.5 : 0.9, r(), (r() < 0.5 ? 1 : -1) * (trail ? 1.1 : 2.2) * (0.7 + 0.6 * r()), way],
      l = 0.0075,
      m = s.dot(0, 0.007, 0, 0, 1, 0, c);
    for (const [x, z] of [
      [l, 0],
      [0, 0.0025],
      [-l, 0],
      [0, -0.0025],
    ])
      s.dot(x, 0.002, z, 0, 1, 0, c);
    for (let k = 0; k < 4; k++) s.I.push(m, m + 1 + ((k + 1) % 4), m + 1 + k);
  }
  return s;
}
function wings() {
  // aCol: how far out on a wing, which side, how far towards the tip
  const s = new Shape();
  for (const e of [-1, 1]) {
    const b = s.P.length / 3;
    for (const [x, z] of [
      [0, 0.25],
      [0.95, 0.75],
      [1.05, 0.25],
      [0.55, -0.05],
      [0.7, -0.6],
      [0.15, -0.65],
      [0, -0.3],
    ])
      s.dot(x * e, 0, z, 0, 1, 0, [x, e, z, 0]);
    for (const t of [
      [0, 1, 2],
      [0, 2, 3],
      [0, 3, 6],
      [3, 4, 5],
      [3, 5, 6],
    ])
      s.I.push(...t.map(q => b + q));
  }
  return s;
}
// Wing colours, inside and at the edge, and when they fly.
const FLIES = [
  { a: [0.55, 0.53, 0.44], b: [0.55, 0.2, 0.02], from: 0, till: 0.25 }, // orange-tip
  { a: [0.5, 0.47, 0.1], b: [0.46, 0.44, 0.12], from: 0, till: 0.6 }, // brimstone
  { a: [0.11, 0.07, 0.035], b: [0.36, 0.3, 0.17], from: 0.08, till: 0.68 }, // speckled wood
  { a: [0.4, 0.17, 0.03], b: [0.07, 0.035, 0.015], from: 0.25, till: 0.55 }, // fritillary
];

export class Understorey {
  // The stage's uniforms have to hold the litter of plants.js. grove: the trees. kind(t): 'oak', 'beech', 'fir', 'birch', another name for one nothing is known of, or null for a tree that is none of this wood's. sample, out: the ground.
  // dead(x, z, r): wood lying about, as things.js lists it. year(): 0..1 from spring. day(): 0..1 how fair and light it is. clear(x, z): whether anything may lie there.
  constructor(
    stage,
    { grove, kind, sample, out, dead = () => [], year = () => 0.5, day = () => 1, clear = () => true },
  ) {
    Object.assign(this, { stage, grove, kind, sample, out, dead, year, day, clear, amount: 1, known: new WeakMap(), logs: new Map(), last: null }); // prettier-ignore
    this.from = { value: new THREE.Vector3() };
    this.base = { x: 0, y: 0, z: 0 };
    this.sets = {};
    for (const [k, most, reach] of [
      ['fallen', 12, 175],
      ['fallen2', 14, 140],
      ['rotten', 14, 90],
      ['bough', 60, 62],
      ['cap', 40, 26],
      ['dotted', 40, 34],
      ['funnel', 60, 24],
      ['tuft', 60, 24],
      ['bracket', 70, 30],
      ['hill', 6, 60],
      ['ants', 3, 13],
    ])
      // prettier-ignore
      this.sets[k] = this.#set(k === 'ants' ? ants() : DEAD[k] ? SHAPES.trunk(DEAD[k]) : SHAPES[k](), most, reach, k === 'ants' ? { ANTS: 1 } : {});
    this.#flutter();
    stage.before.push(all => this.update(all));
  }
  #inst(g, most, names) {
    for (const k of names) {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
    }
    return g;
  }
  #set(shape, most, reach, defines) {
    const g = this.#inst(shape.geometry(), most, ['aAt', 'aHow', 'aTint']),
      gone = { value: new THREE.Vector2(reach * 0.8, reach) },
      m = new THREE.Mesh(g, this.stage.mat(smallV, smallF, { uFrom: this.from, uGone: gone }, { side: THREE.DoubleSide, defines })); // prettier-ignore
    m.frustumCulled = false;
    m.renderOrder = 1;
    m.visible = false;
    this.stage.scene.add(m);
    return { g, m, most, reach, gone };
  }
  // ---------------------------------------------------------------- what lies where
  #lay(l, shape, x, z, s, yaw, tint, more = {}) {
    if (!this.clear(x, z)) return;
    const { sample, out } = this,
      y = sample(x, z);
    if (Math.abs(out.rock) > 0.05) return;
    const e = shape === 'bough' ? s * 0.4 : 0.4,
      sx = (sample(x + e, z) - sample(x - e, z)) / e / 2,
      sz = (sample(x, z + e) - sample(x, z - e)) / e / 2;
    if (Math.hypot(sx, sz) > 0.7) return;
    l.push({
      shape,
      x,
      y,
      z,
      s,
      yaw,
      sx,
      sz,
      tint,
      luck: hash(Math.round(x * 31), Math.round(z * 31), 877),
      ...more,
    });
  }
  about(t) {
    let l = this.known.get(t);
    if (l) return l;
    this.known.set(t, (l = []));
    const kind = this.kind(t);
    if (!kind) return l;
    const h = q => hash(Math.round(t.x * 10), Math.round(t.z * 10), 820 + q),
      foot = this.grove.kinds[t.kind].trunk * t.s;
    if (SHEDS.has(kind) && t.s > BIG && h(0) < (kind === 'fir' || kind === 'pine' ? 0.18 : 0.34)) {
      const a = h(1) * 6.283,
        d = foot + 1.6 + 3.5 * h(2);
      this.#lay(l, 'bough', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, 1.6 + 2.8 * h(3) * t.s, h(4) * 6.283, [0.115, 0.09, 0.064, 0.5 + 0.6 * h(5)]); // prettier-ignore
    }
    Object.entries(FUNGI).forEach(([name, f], i) => {
      if (!f.by?.includes(kind) || h(10 + i) > f.chance || t.s < 0.55) return;
      const a = h(20 + i) * 6.283,
        d = foot + span(h(30 + i), f.out),
        n = Math.round(span(h(40 + i), f.n));
      for (let k = 0; k < n; k++) {
        const e = h(50 + i * 20 + k) * 6.283,
          r = 0.12 + 0.5 * h(60 + i * 20 + k) * Math.sqrt(n / 4);
        this.#lay(l, f.shape, t.x + Math.cos(a) * d + Math.cos(e) * r, t.z + Math.sin(a) * d + Math.sin(e) * r, span(h(70 + i * 20 + k), f.size), e, [...f.tint, 0], { name, from: f.from, till: f.till }); // prettier-ignore
      }
    });
    // Ants build beside a fir, a pine or an oak, on the side the midday sun comes from, where enough of it gets through.
    if (['fir', 'pine', 'oak'].includes(kind) && t.s > 0.7 && h(6) < 0.05) {
      const x = t.x + (h(7) - 0.5) * 2,
        z = t.z + foot + 1.5 + h(8);
      this.sample(x, z);
      if (this.out.hue < 0.94)
        this.#lay(l, 'hill', x, z, 0.7 + 0.75 * h(9), h(7) * 6.283, [0.12, 0.077, 0.042, 0.2]);
    }
    return l;
  }
  on(o) {
    let l = this.logs.get(o.id);
    if (l) return l;
    if (this.logs.size > 400) this.logs.clear();
    this.logs.set(o.id, (l = []));
    const D = DEAD[o.kind];
    if (!D) return l;
    const h = q => hash(Math.round(o.x * 10), Math.round(o.z * 10), 860 + q),
      bark = 0.7 + 0.6 * h(4);
    if (D.long) l.push({ shape: o.kind, x: o.x, y: o.y, z: o.z, s: 1, yaw: o.yaw, sx: o.slope[0], sz: o.slope[1], tint: [0.098 * bark, 0.078 * bark, 0.056 * bark, D.moss], luck: h(5) }); // prettier-ignore
    const c = Math.cos(o.yaw),
      s = Math.sin(o.yaw),
      put = (f, name, x, y, z, yaw, size) => {
        const X = c * x + s * z,
          Z = c * z - s * x;
        l.push({ shape: f.shape, name, x: o.x + X, y: o.y + y + X * o.slope[0] + Z * o.slope[1], z: o.z + Z, s: size, yaw, sx: 0, sz: 0, tint: [...f.tint, 0], luck: h(5), from: f.from, till: f.till }); // prettier-ignore
      };
    Object.entries(FUNGI).forEach(([name, f], i) => {
      if (!f.dead || h(i) > f.dead) return;
      const n = Math.round(span(h(10 + i), f.n)),
        at = (h(20 + i) - 0.5) * 0.7,
        side = h(30 + i) < 0.5 ? 1 : -1;
      for (let k = 0; k < n; k++) {
        const size = span(h(40 + i * 10 + k), f.size);
        if (D.wide) {
          const a = h(50 + i * 10 + k) * 6.283,
            low = f.shape === 'tuft';
          put(f, name, Math.cos(a) * D.wide * (low ? 1.15 : 0.97), low ? 0 : D.high * (0.2 + 0.6 * h(60 + k)), Math.sin(a) * D.wide * (low ? 1.15 : 0.97), a - o.yaw, size); // prettier-ignore
          continue;
        }
        const u = Math.max(-0.48, Math.min(0.48, at + (h(50 + i * 10 + k) - 0.5) * (1.6 / D.long))),
          r = D.r[0] + (D.r[1] - D.r[0]) * (u + 0.5);
        if (f.shape === 'bracket')
          put(f, name, side * r * 0.72, D.y + r * (0.15 + 0.4 * h(60 + k)), u * D.long, (side > 0 ? 0 : 3.1416) - o.yaw, size); // prettier-ignore
        else put(f, name, r * (h(60 + k) - 0.5) * 0.7, D.y + r * 0.98, u * D.long, h(k) * 6, size * 0.8);
      }
    });
    return l;
  }
  // Everything of a kind near a place, for whoever wants to pick it or sit on it: { shape, name, x, y, z, s }.
  near(x, z, r, shape) {
    const year = this.year(),
      l = [];
    for (const o of [...this.grove.about(x, z, r + 6).map(t => this.about(t)), ...this.dead(x, z, r + 8).map(d => this.on(d))].flat()) // prettier-ignore
      if ((!shape || o.shape === shape) && (o.from === undefined || inSeason(o, year)) && Math.hypot(o.x - x, o.z - z) < r) l.push(o); // prettier-ignore
    return l;
  }
  // ---------------------------------------------------------------- drawing it
  update(all) {
    const { stage, base, sets, amount } = this,
      { eye } = stage,
      off = this.quiet || amount <= 0 || stage.lift > 60,
      i = Math.floor(eye.x / 4),
      j = Math.floor(eye.z / 4),
      // looked at again every few seconds too: trees are felled, and mushrooms come and go with the year
      key = off ? 'off' : `${i},${j},${amount.toFixed(1)},${Math.floor(stage.frame / 240)}`;
    if (all || key !== this.last) {
      this.last = key;
      const count = {};
      for (const k in sets) count[k] = 0;
      if (!off) {
        Object.assign(base, { x: i * 4, y: eye.y, z: j * 4 });
        const R = 30 + 34 * Math.min(1, amount),
          found = this.near(eye.x, eye.z, R)
            .concat(
              this.dead(eye.x, eye.z, 175 * (0.5 + 0.5 * Math.min(1, amount))).flatMap(o =>
                this.on(o).filter(q => q.shape === o.kind && Math.hypot(q.x - eye.x, q.z - eye.z) >= R),
              ),
            ) // prettier-ignore
            .map(o => [Math.hypot(o.x - eye.x, o.z - eye.z), o])
            .sort((a, b) => a[0] - b[0]);
        for (const [d, o] of found) {
          this.#put(o.shape, o, d, count);
          if (o.shape === 'hill') this.#put('ants', o, d, count);
        }
      }
      for (const k in sets) {
        const { g, m } = sets[k];
        g.instanceCount = count[k];
        m.visible = count[k] > 0;
        if (count[k]) for (const a of ['aAt', 'aHow', 'aTint']) g.attributes[a].needsUpdate = true;
      }
    }
    this.from.value.set(base.x - eye.x, base.y - eye.y, base.z - eye.z);
    this.#fly(off);
  }
  #put(shape, o, d, count) {
    const { g, most, reach } = this.sets[shape],
      n = count[shape],
      { base } = this;
    if (n >= most || d > reach + 5) return;
    g.attributes.aAt.setXYZW(n, o.x - base.x, o.y - base.y, o.z - base.z, o.s);
    g.attributes.aHow.setXYZW(n, o.yaw, o.sx, o.sz, o.luck);
    g.attributes.aTint.setXYZW(n, ...o.tint);
    count[shape]++;
  }
  // ---------------------------------------------------------------- butterflies: a few, by day, where the sun reaches the ground
  #flutter() {
    const g = this.#inst(wings().geometry(), 6, ['aAt', 'aHow', 'aTint', 'aEdge']);
    this.wing = new THREE.Mesh(g, this.stage.mat(wingV, wingF, {}, { side: THREE.DoubleSide }));
    this.wing.frustumCulled = false;
    this.wing.visible = false;
    this.wing.renderOrder = 2;
    this.stage.scene.add(this.wing);
    this.flies = [];
    this.tried = 0;
  }
  #fly(off) {
    const { stage, flies, wing } = this,
      { eye } = stage,
      t = stage.U.uTime.value,
      dt = Math.max(0, Math.min(0.05, t - (this.t ?? t)));
    this.t = t;
    const fair = off ? 0 : this.day(),
      year = this.year();
    if (fair < 0.4 || amountless(this)) flies.length = 0;
    else if (flies.length < 5 && stage.frame % 40 === 0) {
      // a gap in the trees, some way ahead or aside
      const k = this.tried++,
        a = hash(k, 1, 890) * 6.283,
        d = 7 + 17 * hash(k, 2, 890),
        x = eye.x + Math.cos(a) * d,
        z = eye.z + Math.sin(a) * d,
        kinds = FLIES.filter(f => inSeason(f, year));
      this.sample(x, z);
      if (kinds.length && this.out.hue > 0.04 && this.out.hue < 0.72 && this.out.rock < 0.2)
        flies.push({ hx: x, hz: z, x, z, y: this.sample(x, z) + 1, k, way: a, tx: x, tz: z, ty: 1, rest: 0, kind: kinds[k % kinds.length], s: 0.024 + 0.008 * hash(k, 3, 890) }); // prettier-ignore
    }
    for (let i = flies.length; i--;) {
      const f = flies[i];
      if (Math.hypot(f.x - eye.x, f.z - eye.z) > 32) {
        flies.splice(i, 1);
        continue;
      }
      if (f.rest > 0) {
        f.rest -= dt;
        if (Math.hypot(f.x - eye.x, f.z - eye.z) < 1.6) f.rest = 0; // it is up again before anybody can touch it
        continue;
      }
      const dx = f.tx - f.x,
        dz = f.tz - f.z,
        d = Math.hypot(dx, dz);
      if (d < 0.25) {
        const h = q => hash(f.k, Math.floor(t * 10), 895 + q);
        if (f.ty < 0.1) f.rest = 2 + 5 * h(3);
        const a = h(0) * 6.283,
          r = 0.6 + 2.6 * h(1);
        f.tx = f.hx + Math.cos(a) * r;
        f.tz = f.hz + Math.sin(a) * r;
        f.ty = h(2) < 0.22 ? 0.04 : 0.4 + 1.3 * h(2);
        continue;
      }
      const go = Math.min(d, 1.5 * dt),
        turn = Math.atan2(dx, dz) + 0.9 * Math.sin(t * 5 + f.k);
      f.way = turn;
      f.x += Math.sin(turn) * go;
      f.z += Math.cos(turn) * go;
      const g = this.sample(f.x, f.z) + f.ty;
      f.y += (g - f.y) * Math.min(1, dt * 2.2) + Math.sin(t * 9 + f.k * 3) * 0.35 * dt;
    }
    const at = wing.geometry.attributes;
    flies.forEach((f, i) => {
      at.aAt.setXYZW(i, f.x - eye.x, f.y - eye.y, f.z - eye.z, f.s);
      at.aHow.setXYZW(i, f.way, f.rest > 0 ? 1 : 0, f.k, 0);
      at.aTint.setXYZW(i, ...f.kind.a, 0);
      at.aEdge.setXYZW(i, ...f.kind.b, 0);
    });
    wing.geometry.instanceCount = flies.length;
    wing.visible = flies.length > 0;
    if (flies.length) for (const k of ['aAt', 'aHow', 'aTint', 'aEdge']) at[k].needsUpdate = true;
  }
}
const amountless = u => u.amount < 0.3;
