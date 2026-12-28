// Where one thing meets another on the ground there is no line: earth is trodden out over the paving, and dust, moss or sand gathers along the foot of a wall.
// A Soil collects such places, `soilMat` draws them (homeF in glsl-folk.js, SOFT) in one go: thin, over whatever ground is already there, ragged at
// the edges and never solid. Outlines are [[x, z], ...], convex, going round either way.
import * as THREE from 'base/vendor/three.module.min.js';
import { hash } from 'base/random.js';
import { homeF, homeV } from 'base/glsl-folk.js';

const { hypot, max, round, abs } = Math;

export class Soil {
  // sand: it is sand that lies there, not earth
  constructor(seed = 1, { sand = false } = {}) {
    Object.assign(this, { seed, sand: +sand, p: [], f: [] });
  }
  #tri(A, B, C) {
    // faces up, whichever way round it was given
    const up = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]) > 0;
    for (const v of up ? [A, B, C] : [A, C, B]) {
      this.p.push(v[0], v[1], v[2]);
      this.f.push(v[3], v[4]);
    }
  }
  // From the outline outwards: `full` of it at the line itself and nothing left some `wide` further on, more here and less there.
  #rim(o, y, wide, full, moss) {
    const n = o.length,
      turn = o.reduce((s, [x, z], i) => s + x * o[(i + 1) % n][1] - z * o[(i + 1) % n][0], 0) > 0 ? 1 : -1, // prettier-ignore
      out = o.map(([x, z], i) => {
        const [X, Z] = o[(i + 1) % n],
          l = hypot(X - x, Z - z) || 1;
        return [(turn * (Z - z)) / l, (-turn * (X - x)) / l];
      }),
      ring = [];
    o.forEach(([x, z], i) => {
      const [X, Z] = o[(i + 1) % n],
        was = out[(i + n - 1) % n],
        k = 1 / max(0.5, 1 + was[0] * out[i][0] + was[1] * out[i][1]),
        parts = max(1, round(hypot(X - x, Z - z) / 0.9));
      ring.push([x, z, (was[0] + out[i][0]) * k, (was[1] + out[i][1]) * k]);
      for (let j = 1; j < parts; j++)
        ring.push([x + ((X - x) * j) / parts, z + ((Z - z) * j) / parts, ...out[i]]);
    });
    const at = ring.map(([x, z, a, c]) => {
      const w = wide * (0.45 + 0.9 * hash(round(x * 7) + this.seed, round(z * 7), 1951));
      return [[x, y, z, full, moss], [x + a * w, y, z + c * w, 0, moss]]; // prettier-ignore
    });
    at.forEach(([a, b], i) => {
      const [c, d] = at[(i + 1) % at.length];
      this.#tri(a, b, d);
      this.#tri(a, d, c);
    });
  }
  // A piece of open earth.
  patch(o, y, { wide = 0.55, moss = 0.15 } = {}) {
    const v = o.map(([x, z]) => [x, y, z, 1, moss]);
    for (let i = 1; i < v.length - 1; i++) this.#tri(v[0], v[i], v[i + 1]);
    this.#rim(o, y, wide, 1, moss);
  }
  // What lies along the foot of something that stands there.
  foot(o, y, { wide = 0.6, full = 0.75, moss = 0.6 } = {}) {
    this.#rim(o, y, wide, full, moss);
  }
  // The foot of something w wide and d deep, turned by yaw.
  square(x, z, w, d, yaw, y, how) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    this.foot([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + (a * w * c + b * d * s) / 2, z + (b * d * c - a * w * s) / 2]), y, how); // prettier-ignore
  }
  geometry() {
    const g = new THREE.BufferGeometry(),
      n = this.p.length / 3,
      up = new Int8Array(n * 3),
      face = new Float32Array(n * 4),
      mat = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      up[i * 3 + 1] = 127;
      face.set([this.f[i * 2], this.f[i * 2 + 1], 90, 90], i * 4);
      mat.set([8, 0, abs(this.seed % 1), this.sand], i * 4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(up, 3, true));
    g.setAttribute('aFace', new THREE.BufferAttribute(face, 4));
    g.setAttribute('aMat', new THREE.BufferAttribute(mat, 4));
    g.computeBoundingSphere();
    return g;
  }
}

const mats = new WeakMap();
export function soilMesh(soil, stage, homes) {
  let m = mats.get(homes);
  if (!m) {
    m = stage.mat(homeV, homeF, homes.U, {
      defines: { FOLKS: 16, SOFT: 1 },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    mats.set(homes, m);
  }
  const o = new THREE.Mesh(soil.geometry(), m);
  o.renderOrder = 5;
  return o;
}
