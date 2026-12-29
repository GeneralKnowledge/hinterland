// Flowers one can kneel down to: each kind with its own petals, leaves, height and weeks of the year. Close by every kind has a shape of its own; from some metres on
// they are four corners each in the same places and colours, all kinds at once. Which grow where is for a land to say, as with everything in plants.js.
//   const set = beds(make, { kinds: ['oxeye', 'clover'], want, only, wants })   covers for a land's list; make(o): a new Cover (plants.js)
//   bloom(year)                                                                 0..1 from the first of spring: once a frame, or they stay as in early summer
import * as THREE from './vendor/three.module.min.js';
import { rng } from './random.js';

const { sin, cos, PI, hypot, max, min } = Math,
  TAU = PI * 2,
  CELL = 4;

// high: metres. from, till: the weeks it is in flower, as parts of the year from the first of spring (about 20 March); it comes and goes over some days.
// petal: near its middle and at its rim. heart: the middle. patch: how much it keeps to stands of its own, 0..1. far: how wide its head looks from some way off, deep: and how high, if that is more.
export const FLOWERS = {
  windflower: { high: 0.17, from: 0, till: 0.13, petal: [[0.72, 0.74, 0.6], [0.8, 0.77, 0.77]], heart: [0.62, 0.48, 0.06], patch: 0.9, far: 0.034, heads: 3 },
  primrose: { high: 0.13, from: 0, till: 0.13, petal: [[0.72, 0.5, 0.05], [0.76, 0.72, 0.3]], heart: [0.4, 0.42, 0.06], patch: 0.6, far: 0.032, heads: 5 },
  bluebell: { high: 0.36, from: 0.06, till: 0.2, petal: [[0.09, 0.09, 0.4], [0.12, 0.11, 0.5]], heart: [0.5, 0.48, 0.4], patch: 1, far: 0.035, deep: 0.12, heads: 3 },
  campion: { high: 0.62, from: 0.12, till: 0.5, petal: [[0.62, 0.3, 0.42], [0.56, 0.06, 0.2]], heart: [0.68, 0.5, 0.55], patch: 0.5, far: 0.03, heads: 5 },
  foxglove: { high: 1.25, from: 0.2, till: 0.42, petal: [[0.55, 0.3, 0.4], [0.44, 0.045, 0.21]], heart: [0.3, 0.05, 0.12], patch: 0.7, far: 0.045, deep: 0.45, heads: 2 },
  oxeye: { high: 0.55, from: 0.16, till: 0.5, petal: [[0.74, 0.74, 0.68], [0.82, 0.82, 0.78]], heart: [0.68, 0.42, 0.02], patch: 0.75, far: 0.05, heads: 3 },
  buttercup: { high: 0.5, from: 0.08, till: 0.38, petal: [[0.62, 0.42, 0.01], [0.76, 0.58, 0.02]], heart: [0.5, 0.42, 0.03], patch: 0.55, far: 0.027, heads: 4 },
  clover: { high: 0.27, from: 0.12, till: 0.55, petal: [[0.68, 0.5, 0.54], [0.54, 0.13, 0.3]], heart: [0.5, 0.16, 0.3], patch: 0.6, far: 0.034, heads: 4 },
  bent: { high: 0.62, from: 0.14, till: 0.62, petal: [[0.2, 0.15, 0.1], [0.3, 0.21, 0.16]], heart: [0.3, 0.2, 0.1], patch: 0.3, far: 0.03, deep: 0.14, heads: 4 },
  plantain: { high: 0.36, from: 0.1, till: 0.6, petal: [[0.5, 0.48, 0.38], [0.6, 0.57, 0.46]], heart: [0.075, 0.05, 0.03], patch: 0.3, far: 0.014, deep: 0.03, heads: 4 },
  knapweed: { high: 0.66, from: 0.24, till: 0.54, petal: [[0.3, 0.03, 0.22], [0.42, 0.07, 0.34]], heart: [0.09, 0.055, 0.03], patch: 0.55, far: 0.042, heads: 3 },
}; // prettier-ignore
export const NAMES = Object.keys(FLOWERS);
// How many of a kind are in flower: none, more every day for a fortnight of the game's year, and fewer again.
export const open = ({ from, till }, year) => {
  const y = ((year % 1) + 1) % 1,
    soft = 0.035;
  return max(0, min(1, from ? (y - from) / soft : 1, (till - y) / soft));
};
const uBloom = { value: NAMES.map(() => 1) };
export const bloom = year => NAMES.forEach((n, i) => (uBloom.value[i] = open(FLOWERS[n], year)));
export const out = name => uBloom.value[NAMES.indexOf(name)];
bloom(0.27);

// ------------------------------------------------------------------ shapes, in metres; made one high at the end
// What a dot belongs to is in aBlade.w: 0 green, 1 petal (uv.x: from the middle 0 to the rim 1; uv.y: across), 2 the middle.
class Shape {
  constructor(high, seed) {
    Object.assign(this, { high, R: rng(seed), P: [], N: [], U: [], B: [], I: [] });
  }
  v(x, y, z, n, u, w, part, light = 1) {
    this.P.push(x, y, z);
    this.N.push(...n);
    this.U.push(u, w);
    const h = max(0, y / this.high);
    this.B.push(min(1.2, h * h) * 0.8, light, 0, part);
    return this.P.length / 3 - 1;
  }
  // A stalk from the ground: leaning over to [x, y, z], thinner to the top.
  stalk(x0, z0, [x, y, z], w = 0.004, y0 = 0) {
    const a = this.R() * PI,
      l = [];
    for (let j = 0; j <= 2; j++) {
      const u = j / 2,
        k = u * u,
        q = w * (1 - 0.4 * u);
      for (const s of [-1, 1]) l.push(this.v(x0 + (x - x0) * k + s * cos(a) * q, y0 + (y - y0) * u, z0 + (z - z0) * k + s * sin(a) * q, [-sin(a) + s * 0.5 * cos(a), 0.3, cos(a) + s * 0.5 * sin(a)], 0.5, u, 0, 0.35 + 0.6 * u * (y / this.high))); // prettier-ignore
    }
    for (const j of [0, 2]) this.I.push(l[j], l[j + 1], l[j + 2], l[j + 1], l[j + 3], l[j + 2]);
  }
  // A petal, or a leaf: from c out towards e, rising by `up` and then by `on` (radians), l long, w wide at `at` of its length. end: how wide its tip is, notch: how deep it is cut in.
  blade([x, y, z], e, l, w, { up = 0.3, on = 0, at = 0.6, end = 0.5, notch = 0, part = 1, light = 1, root = 0 } = {}) {
    const c = cos(e),
      s = sin(e),
      p = (r, side, h, u) => this.v(x + c * r - s * side, y + h, z + s * r + c * side, [-c * sin(up) * 0.8 - s * side * 6, 1, -s * sin(up) * 0.8 + c * side * 6], u, side / w + 0.5, part, light), // prettier-ignore
      r1 = l * at * cos(up),
      h1 = l * at * sin(up),
      r2 = r1 + l * (1 - at) * cos(on),
      h2 = h1 + l * (1 - at) * sin(on),
      b = p(root, 0, 0, 0),
      L = p(r1, -w / 2, h1 + w * 0.08, at),
      Q = p(r1, w / 2, h1 + w * 0.08, at);
    this.I.push(b, L, Q);
    if (!end) return void this.I.push(L, p(r2, 0, h2, 1), Q);
    const A = p(r2, (-w / 2) * end, h2, 1),
      E = p(r2, (w / 2) * end, h2, 1),
      M = p(r2 - l * notch, 0, h2 - (notch ? l * 0.02 : 0), 1 - notch);
    this.I.push(L, A, M, L, M, Q, Q, M, E);
  }
  // A small dome.
  dome([x, y, z], r, h, n = 6, part = 2, light = 1) {
    const m = this.v(x, y + h, z, [0, 1, 0], 0.5, 1, part, light),
      l = Array.from({ length: n }, (_, i) => {
        const a = (i / n) * TAU;
        return this.v(x + cos(a) * r, y, z + sin(a) * r, [cos(a), 0.4, sin(a)], 0.5, 0, part, light * 0.8);
      });
    for (let i = 0; i < n; i++) this.I.push(m, l[(i + 1) % n], l[i]);
  }
  // A bell that hangs or leans: from [x, y, z] along the way d, l long, r wide at its mouth.
  bell([x, y, z], d, l, r, n = 5) {
    const k = hypot(...d),
      [a, b, c] = d.map(v => v / k),
      f = hypot(a, c) || 1e-3,
      sx = -c / f,
      sz = a / f, // sideways
      tx = b * sz,
      ty = c * sx - a * sz,
      tz = -b * sx,
      ring = (t, q, u) =>
        Array.from({ length: n }, (_, i) => {
          const g = (i / n) * TAU,
            X = cos(g) * sx + sin(g) * tx,
            Y = sin(g) * ty,
            Z = cos(g) * sz + sin(g) * tz;
          return this.v(x + a * t + X * q, y + b * t + Y * q, z + c * t + Z * q, [X, Y + 0.25, Z], u, i / n, 1);
        }),
      one = ring(0, r * 0.4, 1),
      two = ring(l * 0.72, r * 0.72, 0.8),
      rim = ring(l, r * 1.25, 0.15);
    for (const [p, q] of [[one, two], [two, rim]]) // prettier-ignore
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.I.push(p[i], q[i], p[j], p[j], q[i], q[j]);
      }
  }
  done() {
    const g = new THREE.InstancedBufferGeometry(),
      a = (d, k) => new THREE.BufferAttribute(new Float32Array(d), k);
    g.setAttribute('position', a(this.P.map(v => v / this.high), 3)); // prettier-ignore
    g.setAttribute('normal', a(this.N, 3));
    g.setAttribute('uv', a(this.U, 2));
    g.setAttribute('aBlade', a(this.B, 4));
    g.setIndex(this.I);
    g.instanceCount = 0;
    return g;
  }
}
// n stalks from about one root, each with its head at [x, y, z].
const stalks = (s, n, r, low, head, w) => {
  for (let i = 0; i < n; i++) {
    const a = ((i + s.R() * 0.7) / n) * TAU,
      d = r * (0.5 + 0.5 * s.R()),
      y = s.high * (i ? low + (1 - low) * s.R() : 1), // the first is the tallest
      at = [cos(a) * d, y, sin(a) * d];
    s.stalk(cos(a) * d * 0.2, sin(a) * d * 0.2, at, w);
    head(at, a, i);
  }
};
const rosette = (s, n, l, w, o = {}) => {
  for (let i = 0; i < n; i++) s.blade([0, 0.01, 0], ((i + s.R() * 0.5) / n) * TAU, l * (0.7 + 0.5 * s.R()), w, { up: 0.75, on: 0.05, at: 0.6, end: 0.35, part: 0, light: 0.45 + 0.3 * s.R(), ...o }); // prettier-ignore
};
const star = (s, at, n, l, w, o, turn = s.R() * TAU) => {
  for (let i = 0; i < n; i++) s.blade(at, turn + (i / n) * TAU, l, w, o);
};
const DRAW = {
  windflower(s) {
    stalks(s, 3, 0.09, 0.7, (at, a) => {
      star(s, at, 6, 0.019, 0.012, { up: 0.55, on: 0.1, end: 0.55 });
      s.dome([at[0], at[1] + 0.002, at[2]], 0.004, 0.003);
      // three leaves in a ring half way up, each in three
      const y = at[1] * 0.62;
      for (let k = 0; k < 3; k++) for (const o of [-0.45, 0, 0.45]) s.blade([at[0] * 0.5, y, at[2] * 0.5], a + (k / 3) * TAU + o, 0.045, 0.014, { up: 0.3, on: -0.4, end: 0.25, part: 0, light: 0.7 }); // prettier-ignore
    }, 0.0014); // prettier-ignore
  },
  primrose(s) {
    rosette(s, 8, 0.12, 0.042, { end: 0.55 });
    stalks(s, 5, 0.07, 0.7, at => {
      star(s, at, 5, 0.017, 0.017, { up: 0.3, on: 0, at: 0.65, end: 0.8, notch: 0.22 });
      s.dome([at[0], at[1] + 0.001, at[2]], 0.003, 0.001, 5);
    }, 0.0015); // prettier-ignore
  },
  bluebell(s) {
    rosette(s, 6, 0.3, 0.014, { up: 1.05, on: 0.1, end: 0.1 });
    stalks(s, 3, 0.1, 0.72, ([x, y, z], a) => {
      // bells on one side of a stalk whose top nods
      const c = cos(a),
        q = sin(a);
      for (let k = 0; k < 7; k++) {
        const u = k / 6,
          b = (k % 2 ? 0.5 : -0.5) * (1 - u * 0.5),
          r = 0.012 + 0.03 * u,
          p = [x * (0.55 + 0.45 * u) + c * r, y * (0.66 + 0.34 * u) + 0.006, z * (0.55 + 0.45 * u) + q * r];
        s.bell(p, [cos(a + b) * 0.35, -1, sin(a + b) * 0.35], 0.019 - 0.005 * u, 0.0065 - 0.002 * u, 4);
      }
    }, 0.002); // prettier-ignore
  },
  campion(s) {
    rosette(s, 4, 0.1, 0.03);
    stalks(s, 3, 0.13, 0.75, ([x, y, z], a, i) => {
      for (const k of i ? [0, 1] : [0]) {
        const at = k ? [x * 0.72 + 0.035 * cos(a + 1.5), y * 0.86, z * 0.72 + 0.035 * sin(a + 1.5)] : [x, y, z];
        if (k) s.stalk(x * 0.45, z * 0.45, at, 0.0015, y * 0.68);
        star(s, at, 5, 0.013, 0.012, { up: 0.15, on: 0.1, at: 0.6, end: 1, notch: 0.4 });
        s.dome([at[0], at[1] + 0.001, at[2]], 0.003, 0.002, 5);
        s.bell([at[0], at[1] - 0.013, at[2]], [0.05, 1, 0], 0.012, 0.0035, 4);
      }
      for (const [u, o] of [[0.35, 0], [0.35, PI], [0.62, 1.57], [0.62, 4.71]]) s.blade([x * u * u, y * u, z * u * u], a + o, 0.07, 0.024, { up: 0.6, on: -0.1, at: 0.45, end: 0, part: 0, light: 0.6 }); // prettier-ignore
    }, 0.002); // prettier-ignore
  },
  foxglove(s) {
    rosette(s, 7, 0.26, 0.085, { end: 0.25 });
    stalks(s, 2, 0.1, 0.68, ([x, y, z], a) => {
      // the lowest are open and the topmost still buds; all of them look the same way
      for (let k = 0; k < 15; k++) {
        const u = k / 14,
          g = a + (((k * 2.4) % 3.4) - 1.7) * 0.75,
          h = y * (0.46 + 0.54 * u),
          t = h / y,
          big = 1 - 0.72 * u ** 1.6;
        s.bell([x * t * t + 0.006 * cos(g), h, z * t * t + 0.006 * sin(g)], [cos(g), -0.55 - 0.3 * (1 - u), sin(g)], 0.05 * big, 0.0125 * big, 5);
      }
      for (let k = 0; k < 4; k++) s.blade([x * 0.05 * k, y * (0.1 + 0.09 * k), z * 0.05 * k], a + k * 2.4, 0.15 - 0.025 * k, 0.045 - 0.006 * k, { up: 0.6, on: -0.2, at: 0.5, end: 0, part: 0, light: 0.6 }); // prettier-ignore
    }, 0.0045); // prettier-ignore
  },
  oxeye(s) {
    rosette(s, 5, 0.08, 0.02);
    stalks(s, 3, 0.14, 0.7, ([x, y, z], a) => {
      star(s, [x, y, z], 15, 0.026, 0.0085, { up: 0.08, on: -0.08, at: 0.7, end: 0.55, root: 0.006 });
      s.dome([x, y, z], 0.009, 0.0045, 8);
      for (const u of [0.25, 0.5]) s.blade([x * u * u, y * u, z * u * u], a + u * 9, 0.05, 0.009, { up: 0.8, on: 0.2, end: 0.6, part: 0, light: 0.6 }); // prettier-ignore
    }, 0.002); // prettier-ignore
  },
  buttercup(s) {
    for (let i = 0; i < 4; i++) for (const o of [-0.5, 0, 0.5]) s.blade([0.03 * cos(i * 1.57), 0.05, 0.03 * sin(i * 1.57)], i * 1.57 + o, 0.06, 0.016, { up: 0.5, on: -0.2, end: 0.3, part: 0, light: 0.5 }); // prettier-ignore
    stalks(s, 4, 0.15, 0.68, at => {
      star(s, at, 5, 0.0145, 0.0135, { up: 0.75, on: 0.35, at: 0.55, end: 0.75 });
      s.dome([at[0], at[1] + 0.002, at[2]], 0.004, 0.0035);
    }, 0.0014); // prettier-ignore
  },
  clover(s) {
    stalks(s, 4, 0.12, 0.65, ([x, y, z], a) => {
      s.dome([x, y - 0.007, z], 0.009, 0.014, 6);
      for (let k = 0; k < 18; k++) {
        const u = k / 17,
          g = k * 2.4;
        s.blade([x, y - 0.006 + 0.012 * u, z], g, 0.015 - 0.003 * u, 0.0045, { up: -0.1 + 1.4 * u, on: 0.2 + 1.3 * u, end: 0, root: 0.004 }); // prettier-ignore
      }
      for (const [u, q] of [[0.55, 0], [0.9, 2.3]]) for (const o of [-2.09, 0, 2.09]) s.blade([x * u * 0.6 + 0.02 * cos(a + q), y * u * 0.72, z * u * 0.6 + 0.02 * sin(a + q)], a + q + o, 0.021, 0.014, { up: 0.15, on: 0, end: 0.45, part: 0, light: 0.75 }); // prettier-ignore
    }, 0.0016); // prettier-ignore
  },
  // Grass in ear: a loose plume of small grains on side twigs.
  bent(s) {
    stalks(s, 4, 0.16, 0.7, ([x, y, z], a) => {
      for (let k = 0; k < 15; k++) {
        const u = k / 14,
          t = 0.68 + 0.32 * u,
          g = a + k * 2.4,
          r = 0.034 * (1 - u) ** 0.7 + 0.002;
        s.blade([x * t * t + r * 0.5 * cos(g), y * t, z * t * t + r * 0.5 * sin(g)], g, r + 0.008, 0.0035, { up: 0.85, on: 0.5, at: 0.75, end: 0 });
      }
      s.blade([x * 0.12, y * 0.35, z * 0.12], a + 1, 0.16, 0.007, { up: 0.9, on: 0, at: 0.4, end: 0, part: 0, light: 0.6 });
    }, 0.0011); // prettier-ignore
  },
  plantain(s) {
    rosette(s, 7, 0.17, 0.021, { up: 0.95, on: 0.35, at: 0.5, end: 0 });
    stalks(s, 4, 0.09, 0.65, ([x, y, z]) => {
      s.dome([x, y - 0.018, z], 0.0055, 0.022, 6);
      star(s, [x, y - 0.006, z], 9, 0.011, 0.0022, { up: 0.1, on: 0, end: 1 });
    }, 0.0013); // prettier-ignore
  },
  knapweed(s) {
    stalks(s, 3, 0.16, 0.7, ([x, y, z], a) => {
      s.dome([x, y, z], 0.0075, 0.004, 6);
      s.bell([x, y - 0.015, z], [0.01, 1, 0], 0.013, 0.006, 5);
      for (let i = 0; i < 15; i++) s.blade([x, y, z], (i / 15) * TAU, 0.015 + 0.006 * s.R(), 0.0045, { up: i % 2 ? 0.5 : 1.0, on: i % 2 ? 0.3 : 0.9, at: 0.65, end: 0.9, notch: 0.25, root: 0.003 }); // prettier-ignore
      for (const u of [0.2, 0.4, 0.6, 0.78]) s.blade([x * u * u, y * u, z * u * u], a + u * 11, 0.08 - 0.05 * u, 0.014, { up: 0.7, on: 0, end: 0, part: 0, light: 0.55 }); // prettier-ignore
    }, 0.0025); // prettier-ignore
  },
};
export const shape = (name, seed = 0.37) => {
  const s = new Shape(FLOWERS[name].high, seed + NAMES.indexOf(name) * 0.07);
  DRAW[name](s);
  return s.done();
};
// All kinds from some way off: a few corners each. How many heads and how wide is for the shader, by kind.
function specks(seed = 0.2) {
  const s = new Shape(1, seed);
  for (let i = 0; i < 5; i++) {
    const a = ((i + s.R() * 0.7) / 5) * TAU,
      y = 0.7 + 0.3 * s.R(),
      at = [cos(a), sin(a)];
    // a stalk of three corners; the head lies across it. uv.x: which of them, uv.y: 0 at its middle
    const I = s.P.length / 3;
    for (const [k, h] of [[-1, 0], [1, 0], [0, y]]) s.v(at[0], h, at[1], [0.5, 0.5, 0.5], i, k, 0, 0.3 + 0.6 * h); // prettier-ignore
    s.I.push(I, I + 1, I + 2);
    const J = s.P.length / 3;
    for (let k = 0; k < 4; k++) s.v(at[0], y, at[1], [cos(k * 1.57) * 0.4, 1, sin(k * 1.57) * 0.4], i, 2 + k, 1);
    s.I.push(J, J + 2, J + 1, J, J + 3, J + 2);
  }
  return s.done();
}

// ------------------------------------------------------------------ in beds
const f = v => v.toFixed(3),
  rgb = c => `vec3(${c.map(f)})`,
  // Of all kinds, what belongs to the one that `by` counts.
  pick = (all, of, by = 'tint') => `(${all.map((F, i) => (i < all.length - 1 ? `${by}<${f(i + 0.5)}?` : '') + (v => (typeof v === 'number' ? f(v) : v))(of(F))).join(':')})`, // prettier-ignore
  // Stands: where one kind is, others are fewer, and between them they mix.
  stand = (i, patch) => `mix(1.,1.7*smoothstep(.42,.62,textureLod(tN,W/41.+vec2(${f((i * 0.37) % 1)},${f((i * 0.61) % 1)}),0.).x*.7+m2.y*.3),${f(patch)})`; // prettier-ignore
// want: a line of shader that sets want for all of them; more: { name: a line that says more of one }. per: how many to four metres square.
// near: [until where they have their shape, and where the last one is gone].
export function beds(make, { kinds, want, more = {}, per = 12, near = [6.5, 9], far = [34, 48], prefix = '', ...o }) {
  const all = kinds.map(n => FLOWERS[n]),
    K = kinds.length,
    head = `uniform float uBloom[${NAMES.length}];`,
    size = [0.75, 1.15, 1, -0.01],
    says = (n, i) => `want*=uBloom[${NAMES.indexOf(n)}]*${stand(NAMES.indexOf(n), FLOWERS[n].patch)};tall=${f(FLOWERS[n].high)};tint=${f(i)};${more[n] ?? ''}`, // prettier-ignore
    set = {};
  kinds.forEach((n, i) => {
    const F = FLOWERS[n];
    set[prefix + n] = make({
      ...o,
      geometry: shape(n),
      cell: CELL,
      per,
      every: [K, i],
      reach: [0, 0, ...near],
      size,
      tell: 0.8,
      also: head,
      uniforms: { uBloom },
      grows: want + says(n, i),
      petal: `if(vU.z>1.5)alb=${rgb(F.heart)}*(.55+.45*vU.y);else if(vU.z>.5)alb=mix(${rgb(F.petal[0])},${rgb(F.petal[1])},smoothstep(.05,.6,vU.x))*(1.-.16*smoothstep(.12,.0,abs(vU.y-.5)));else alb=mix(vec3(.028,.058,.014),vec3(.085,.15,.032),h);`, // prettier-ignore
    });
    set[prefix + n].flower = n;
  });
  set[prefix + 'afar'] = make({
    ...o,
    geometry: specks(),
    cell: CELL,
    per: per * K,
    reach: [near[0] - 0.5, near[1], ...far],
    size,
    tell: 0.8,
    also: head,
    uniforms: { uBloom },
    grows: `${want}{int q=k%${K};${kinds.map((n, i) => `${i ? 'else ' : ''}if(q==${i}){${says(n, i)}}`).join('')}}`,
    // where its heads are, and how wide: written over what the shape says
    bend: `{float wide=${pick(all, F => F.far)}*(1.+.02*d),deep=max(wide*.7,${pick(all, F => F.deep ?? 0)}),many=${pick(all, F => F.heads)};p.xz=p.xz/max(s,.001)*(.05+.16*tall);float e=uv.y-2.;vec2 side=vec2(-rel.y,rel.x)/max(d,.1);if(uv.x>=many)p*=0.;else if(e>=0.){p.xz+=side*cos(e*1.5708)*wide*.55;p.y+=(sin(e*1.5708)-.8)*deep*.5;}else if(p.y<.01)p.xz+=side*uv.y*.003*(1.+d*.08);}`, // prettier-ignore
    petal: `if(vU.z>.5)alb=${pick(all, F => rgb(F.petal[1].map(v => v * (F.deep > 0.2 ? 0.55 : 0.85))), 'vC.x')};else alb=mix(vec3(.028,.058,.014),vec3(.085,.15,.032),h);`, // prettier-ignore
  });
  // One that is not in flower costs nothing.
  for (const n of kinds) {
    const c = set[prefix + n],
      was = c.update.bind(c);
    c.update = () => {
      const { amount } = c;
      if (!out(n)) c.amount = 0;
      was();
      c.amount = amount;
    };
  }
  return set;
}
