// The small streams above the brook as one sees them: threads of water in the beds that source.js found. How much each carries, how wide it is
// and from where on it shows at all follows from what is coming down: in a dry summer they begin further down, after rain higher up.
import * as THREE from 'base/vendor/three.module.min.js';
import { waterV, waterF } from 'base/glsl-green.js';
import { smooth } from 'base/random.js';
import { SHOWS, stream } from './source.js';
import { mid, TOP } from './land.js';

const COLS = 5;
export class Trickles {
  constructor(stage, water, source) {
    Object.assign(this, { stage, source });
    // they are thinner than the ground further off is fine: there they are lifted a little, and never thought dry
    this.mat = stage.mat(
      waterV.replace('.0009*d', '.0009*d+.0045*max(0.,d-14.)'),
      waterF.replace('float dep=y-groundAt(rel,l);', 'float dep=max(y-groundAt(rel,l),vR.y);').replace('fo*.92);\n  vec3 o', 'fo*.6);\n  vec3 o'),
      { uTrees: water.trees, tGlass: water.mat.uniforms.tGlass, uGlass: water.mat.uniforms.uGlass },
      { transparent: true, depthWrite: true, side: THREE.DoubleSide },
    );
    this.at = { x: 0, y: 0, z: TOP };
  }
  // rate: what the whole brook carries now
  set(rate) {
    if (this.rate === rate) return;
    this.rate = rate;
    if (this.e) this.stage.take(this.e);
    const P = [],
      F = [],
      R = [],
      I = [],
      show = SHOWS * this.source.full;
    for (const s of this.source.streams) {
      const l = s.points;
      let row = -1;
      for (let i = 0; i < l.length; i++) {
        const p = l[i],
          a = l[Math.max(0, i - 1)],
          b = l[Math.min(l.length - 1, i + 1)],
          q = p.a * rate;
        // where the brook itself is drawn it has run into it
        if (q < show * 0.55 || (s.joins === 'brook' && p.z > TOP && Math.abs(p.x - mid(p.z)) < 1.1)) {
          row = -1;
          continue;
        }
        const w = stream(q, p.fall),
          dx = b.x - a.x,
          dz = b.z - a.z,
          e = Math.hypot(dx, dz) || 1,
          here = smooth(show * 0.55, show * 1.3, q),
          half = Math.min(w.wide / 2, p.half * 1.5 + 0.1) * (0.35 + 0.65 * here),
          n = P.length / 3;
        for (let k = 0; k < COLS; k++) {
          const u = (k / (COLS - 1)) * 2 - 1,
            o = u * (half + 0.12);
          P.push(p.x - (dz / e) * o, p.y + w.deep, p.z + (dx / e) * o - TOP);
          F.push(dx / e, dz / e, Math.min(1.6, w.v) * (1 - 0.6 * u * u), Math.min(0.35, Math.max(0, p.fall - 0.1) * 1.1));
          R.push(0, here * Math.max(0, 1 - u * u) * (0.05 + 0.8 * w.deep) - 0.02);
        }
        if (row >= 0) for (let k = 0; k < COLS - 1; k++) I.push(row + k, n + k, row + k + 1, row + k + 1, n + k, n + k + 1);
        row = n;
      }
    }
    const g = new THREE.BufferGeometry(),
      attr = (name, d, n) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(d), n));
    attr('position', P, 3);
    attr('aFlow', F, 4);
    attr('aRun', R, 2);
    g.setIndex(I);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.mat);
    m.renderOrder = 6.9; // under a pond that has come up over them
    this.e = this.stage.put(m, this.at, false);
  }
}
