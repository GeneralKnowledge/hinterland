// The water as it is seen: a sheet over the wet squares of a Flow, made anew whenever the water has moved, in the look of base/water.js.
import * as THREE from 'base/vendor/three.module.min.js';
import { Water } from 'base/water.js';

const MOST = 26000; // corners
export class Skin {
  // built: Map of squares that are a wooden trough in the air ('trough') or its walls ('wall').
  constructor(stage, flow, built) {
    Object.assign(this, { stage, flow, built });
    this.water = new Water(stage);
    this.water.trees.value.set(0.35, 0);
    this.at = { x: 0, y: 0, z: 0 };
    this.id = new Int32Array(flow.nx * flow.nz).fill(-1);
    this.used = [];
    const g = (this.g = new THREE.BufferGeometry()),
      A = (n, name) => {
        const a = new THREE.BufferAttribute(new Float32Array(MOST * n), n).setUsage(THREE.DynamicDrawUsage);
        g.setAttribute(name, a);
        return a;
      };
    this.pos = A(3, 'position');
    this.run = A(4, 'aFlow');
    this.ix = new THREE.BufferAttribute(new Uint32Array(MOST * 6), 1).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(this.ix);
    const m = new THREE.Mesh(g, this.water.mat);
    m.frustumCulled = false;
    m.renderOrder = 7;
    stage.put(m, this.at, false);
  }
  update() {
    const { flow: f, id, built, pos, run, ix } = this,
      { nx, nz, h, bed, size, lo, hi } = f,
      P = pos.array,
      R = run.array,
      I = ix.array,
      WET = 0.012;
    for (const c of this.used) id[c] = -1;
    this.used.length = 0;
    let n = 0,
      k = 0;
    const from = j => Math.max(1, Math.min(lo[j], lo[j - 1] ?? nx, lo[j + 1] ?? nx) - 1),
      to = j => Math.min(nx - 2, Math.max(hi[j], hi[j - 1] ?? -1, hi[j + 1] ?? -1) + 1);
    for (let j = 1; j < nz - 1; j++)
      for (let i = from(j), e = to(j), c = j * nx + i; i <= e && n < MOST; i++, c++) {
        let y,
          vx = 0,
          vz = 0,
          white = 0;
        if (h[c] > WET) {
          y = bed[c] + h[c];
          const q = 0.5 / Math.max(0.06, h[c]);
          vx = Math.max(-4, Math.min(4, (f.qx[c] + f.qx[c + 1]) * q));
          vz = Math.max(-4, Math.min(4, (f.qz[c] + f.qz[c + nx]) * q));
          // it breaks up where it runs fast and where it drops
          const v = Math.hypot(vx, vz);
          let drop = 0;
          for (const o of [c - 1, c + 1, c - nx, c + nx]) if (h[o] > WET) drop = Math.max(drop, Math.abs(bed[o] + h[o] - y));
          white = Math.max(0, v - 1.5) * 0.28 + Math.max(0, drop - 0.1) * 1.7 * Math.min(1, v);
        } else {
          // a dry square beside the water carries the surface on into the bank, so that the shore is where the land cuts it
          const wall = built.get(c) === 'wall';
          let s = 0,
            m = 0;
          for (let b = -nx; b <= nx; b += nx)
            for (let a = -1; a <= 1; a++) {
              const o = c + a + b;
              if (h[o] > WET && (!wall || built.get(o) === 'trough')) {
                s += bed[o] + h[o];
                m++;
              }
            }
          if (!m) continue;
          y = s / m - (wall ? 0 : 0.03);
        }
        // over an edge it falls: the corners above and below are drawn together, or a fall would look like a slope of three paces
        let toEdge = 0;
        if (h[c] > WET) {
          const a = c + nx,
            b = c - nx;
          if (h[a] > WET && bed[c] - bed[a] > 0.25 && y - bed[a] - h[a] > 0.18) toEdge = 0.34 * size;
          else if (h[b] > WET && bed[b] - bed[c] > 0.25 && bed[b] + h[b] - y > 0.18) toEdge = -0.36 * size;
        }
        id[c] = n;
        this.used.push(c);
        P[n * 3] = f.x0 + (i + 0.5) * size;
        P[n * 3 + 1] = y;
        P[n * 3 + 2] = f.z0 + (j + 0.5) * size + toEdge;
        const l = Math.hypot(vx, vz) || 1;
        R[n * 4] = vx / l;
        R[n * 4 + 1] = vz / l;
        R[n * 4 + 2] = l === 1 && !vx ? 0 : l;
        R[n * 4 + 3] = Math.min(0.44, white * 0.6); // more would paint it over, and nothing would show that it runs
        n++;
      }
    for (const c of this.used) {
      const a = id[c],
        b = id[c + 1],
        d = id[c + nx],
        e = id[c + nx + 1];
      if (b < 0 || d < 0 || e < 0) continue;
      if (h[c] <= WET && h[c + 1] <= WET && h[c + nx] <= WET && h[c + nx + 1] <= WET) continue;
      // what falls out of the trough is drawn as falling water, not as a slope
      if (built.has(c) || built.has(c + 1) || built.has(c + nx) || built.has(c + nx + 1)) {
        const y = [a, b, d, e].map(q => P[q * 3 + 1]);
        if (Math.max(...y) - Math.min(...y) > 0.7) continue;
      }
      I[k++] = a;
      I[k++] = d;
      I[k++] = b;
      I[k++] = b;
      I[k++] = d;
      I[k++] = e;
    }
    // where all of it is now, so that only that much is sent
    for (const [a, s] of [
      [pos, n * 3],
      [run, n * 4],
      [ix, k],
    ]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, s);
      a.needsUpdate = true;
    }
    this.g.setDrawRange(0, k);
    this.corners = n;
  }
}
