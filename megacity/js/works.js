// Great buildings take years. While one goes up it is cut off where the masons are, and stands in poles and planks that grow with it. A family that comes to
// power has the stronghold altered in its own way, and then the upper part of it is taken down and built again.
import { Mason, given } from 'base/blocks.js';
import { WOOD } from 'base/stuff.js';
import * as THREE from 'base/vendor/three.module.min.js';
import { homeV, homeF } from 'base/glsl-folk.js';
import { hash } from 'base/random.js';

const { max, floor, ceil, PI } = Math,
  LONG = { forecourt: 5, church: 7, seat: 11, cathedral: 58, guildhall: 6, exchange: 9, stage: 3, bath: 4 };

// Its years of building: [{ from, to, low }], low: how much of it stands when they begin.
export function works(p, past) {
  const n = LONG[p.kind],
    l = [];
  if (!n || p.was?.length > (p.burnt || p.kind === 'forecourt' ? 1e9 : 0)) return l;
  if (p.kind === 'forecourt' && p.level < 2) return l; // stones are laid, nothing goes up
  l.push({ from: p.born, to: p.born + n, low: p.burnt || p.kind === 'forecourt' ? 0.3 : 0 });
  if (p.kind === 'seat')
    for (const e of past.tale)
      if (e.kind === 'house' && e.town === p.town && e.year > p.born + n + 4 && (p.died ?? 1e9) > e.year + 6)
        l.push({ from: e.year + 1, to: e.year + 7, low: 0.45 });
  return l;
}
export const busy = (l, year) => l.find(w => year >= w.from && year < w.to) ?? null;

// Poles, planks and ladders round a piece of ground w by d, up to a height.
export function scaffold(w, d, high, seed) {
  const b = new Mason(0.3),
    q = i => hash(floor(seed), i, 4401),
    st = { mat: WOOD, course: 0, solid: false },
    n = ceil(high / 2.4);
  for (const [L, off, yaw] of [
    [w, d / 2, 0],
    [w, -d / 2, 0],
    [d, w / 2, PI / 2],
    [d, -w / 2, PI / 2],
  ]) {
    // prettier-ignore
    const m = max(2, ceil(L / 3.4)),
      put = (u, y, s, h, t, o = 0) => {
        const [x, z] = yaw ? [off + o, u] : [u, off + o];
        b.block(x, y, z, yaw ? t : s, h, yaw ? s : t, { ...st, seed: q(floor(u * 7 + y * 3)) });
      };
    for (let i = 0; i <= m; i++) {
      const u = (i / m - 0.5) * L;
      for (const o of [0, off > 0 ? 1.2 : -1.2]) put(u, -1, 0.15, high + 1.4 + q(i) * 0.8, 0.15, o);
    }
    for (let k = 1; k <= n; k++)
      for (let i = 0; i < m; i++) {
        const u = ((i + 0.5) / m - 0.5) * L;
        if (q(i * 31 + k * 7 + off) < 0.86)
          put(u, k * 2.4 - 0.1, L / m + 0.2, 0.09, 1.25, off > 0 ? 0.6 : -0.6);
        put(u, k * 2.4 + 0.9, L / m, 0.09, 0.09, off > 0 ? 1.2 : -1.2);
      }
  }
  return b;
}
// A material that leaves out all that is higher than so much, for one building site.
export class Cut {
  constructor(stage, homes) {
    const v = () => ({ value: new THREE.Vector4() });
    this.stage = stage;
    this.U = { uCutA: v(), uCutB: v(), uCutC: v(), uCutD: v(), uCutE: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uCutF: { value: Array(6).fill(-9) } }; // prettier-ignore
    this.mat = stage.mat(homeV, homeF, { ...homes.U, ...this.U }, { side: THREE.DoubleSide, defines: { FOLKS: 16, CUT: 1 } }); // prettier-ignore
  }
  // y: where it ends; { x, z, R }: what it covers.
  aim({ x, z }, R, y) {
    const { eye } = this.stage;
    this.U.uCutA.value.set(x - eye.x, y + 200 - eye.y, z - eye.z, 0);
    this.U.uCutB.value.set(R, 200, R, 0);
  }
}
export const mesh = (m, mat) => {
  const e = new THREE.Mesh(given(m.geometry()), mat);
  e.renderOrder = 1;
  return e;
};
