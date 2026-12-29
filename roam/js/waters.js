// Rivers, lakes and the sea as they are drawn: ribbons along every river near the eye, and a level sheet over all still water, so many squares at a
// time. A sheet reaches one square beyond its shore, and the ground, which rises through it there, is what shows where the shore is.
import * as THREE from 'base/vendor/three.module.min.js';
import { Water } from 'base/water.js';
import { land, reaches, isWet, levelOf } from './land.js';

const M = 20, // squares to a chunk's side
  { hypot, floor, max, min } = Math;
export class Waters {
  constructor(stage) {
    this.stage = stage;
    this.water = new Water(stage);
    this.rivers = new Map();
    this.sheets = new Map();
    this.wide = Math.ceil(land.n / M);
    this.#sea();
  }
  #mesh(at, P, F, I) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3));
    g.setAttribute('aFlow', new THREE.BufferAttribute(new Float32Array(F), 4));
    g.setAttribute('aRun', new THREE.BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
    g.setIndex(I);
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, this.water.mat);
    m.renderOrder = 7;
    return this.stage.put(m, at, false);
  }
  #drop(e) {
    if (!e) return;
    e.object.geometry.dispose();
    this.stage.take(e);
  }
  #middle(a, b) {
    const { size: C, half } = land;
    return { x: (a + 0.5) * M * C - half, z: (b + 0.5) * M * C - half };
  }
  // The rivers of a chunk. least: the narrowest that are drawn, since from afar nobody sees a brook.
  #ribbons(a, b, least) {
    const { n } = land,
      at = { ...this.#middle(a, b), y: 0 },
      P = [],
      F = [],
      I = [];
    at.y = land.g.h[min(n - 1, b * M + M / 2) * n + min(n - 1, a * M + M / 2)];
    for (let j = b * M; j < min(n, (b + 1) * M); j++)
      for (let i = a * M; i < min(n, (a + 1) * M); i++)
        for (const line of reaches(j * n + i)) {
          if (line.at(-1)[3] < least) continue;
          const from = P.length / 3,
            step = least > 3 ? 2 : 1;
          let rows = 0;
          for (let k = 0; k < line.length; k += step) {
            const p = line[k],
              q = line[max(0, k - 1)],
              r = line[min(line.length - 1, k + 1)],
              dx = r[0] - q[0],
              dz = r[1] - q[1],
              l = hypot(dx, dz) || 1,
              fall = max(0, q[2] - r[2]) / l,
              w = p[3] + 3;
            for (const u of [-1, 0, 1]) {
              P.push(p[0] - (dz / l) * w * u - at.x, p[2] - at.y, p[1] + (dx / l) * w * u - at.z);
              F.push(dx / l, dz / l, (0.55 + min(3.4, fall * 26)) * (u ? 0.35 : 1), min(0.75, max(0, fall - 0.045) * 5));
            }
            if (rows++) {
              const o = from + (rows - 2) * 3;
              I.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5);
            }
          }
        }
    return I.length ? this.#mesh(at, P, F, I) : null;
  }
  // Still water of a chunk: rows of squares at the same height in one piece.
  #sheet(a, b) {
    const { n, size: C, half } = land,
      at = { ...this.#middle(a, b), y: 0 },
      P = [],
      F = [],
      I = [],
      high = (i, j) => {
        let y = -1e9;
        for (let q = max(0, j - 1); q <= min(n - 1, j + 1); q++) for (let p = max(0, i - 1); p <= min(n - 1, i + 1); p++) if (isWet(q * n + p)) y = max(y, levelOf(q * n + p));
        return y;
      };
    let found = false;
    for (let j = max(0, b * M - 1); j < min(n, (b + 1) * M + 1) && !found; j++) for (let i = max(0, a * M - 1); i < min(n, (a + 1) * M + 1); i++) if (isWet(j * n + i)) found = true;
    if (!found) return null;
    for (let j = b * M; j < min(n, (b + 1) * M); j++) {
      let from = 0,
        y = -1e9;
      const end = min(n, (a + 1) * M);
      for (let i = a * M; i <= end; i++) {
        const h = i < end ? high(i, j) : NaN;
        if (h === y && i - from < 4) continue;
        if (y > -1e8) {
          const o = P.length / 3;
          for (const [x, z] of [[from, j], [i, j], [from, j + 1], [i, j + 1]]) P.push(x * C - half - at.x, y, z * C - half - at.z); // prettier-ignore
          for (let k = 0; k < 4; k++) F.push(0.6, 0.8, 0.4, 0);
          I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
        }
        from = i;
        y = h;
      }
    }
    return I.length ? this.#mesh(at, P, F, I) : null;
  }
  // The sea goes on where the map ends.
  #sea() {
    const { n, half, g } = land,
      P = [],
      F = [],
      I = [],
      S = 1500,
      far = 45000,
      put = (x0, z0, x1, z1) => {
        const o = P.length / 3;
        for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) P.push(x, 0, z), F.push(0.6, 0.8, 0.4, 0); // prettier-ignore
        I.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
      },
      cl = v => max(0, min(n - 1, floor(((v + half) / (2 * half)) * n)));
    for (let z = -half - far; z < half + far; z += S)
      for (let x = -half - far; x < half + far; x += S) {
        if (x >= -half && x + S <= half && z >= -half && z + S <= half) continue;
        if (isWet(cl(z + S / 2) * n + cl(x + S / 2)) === 1) put(x, z, x + S, z + S);
      }
    if (I.length) this.#mesh({ x: 0, y: g.sea, z: 0 }, P, F, I);
  }
  // Once a frame, a chunk or two. full: all that is wanted now.
  tend(full) {
    const { eye, lift = 0 } = this.stage,
      W = M * land.size,
      cx = (eye.x + land.half) / W,
      cz = (eye.z + land.half) / W,
      near = lift > 1500 ? 12000 : lift > 200 ? 9000 : 5200,
      seen = lift > 1500 ? 45000 : 26000;
    let left = full ? 1e9 : 1;
    const go = (map, reach, make) => {
      const r = Math.ceil(reach / W);
      let best = null,
        d = 1e9;
      for (;;) {
        best = null;
        d = 1e9;
        for (let b = max(0, floor(cz) - r); b <= min(this.wide - 1, floor(cz) + r); b++)
          for (let a = max(0, floor(cx) - r); a <= min(this.wide - 1, floor(cx) + r); a++) {
            const e = hypot(a + 0.5 - cx, b + 0.5 - cz) * W,
              least = map === this.rivers ? (e > 7000 ? 7 : e > 3200 ? 2.2 : 0) : 0,
              had = map.get(b * 1000 + a);
            if (e < reach && e < d && (!had || had.least > least)) ((best = [a, b, least]), (d = e));
          }
        if (!best || left-- <= 0) break;
        const k = best[1] * 1000 + best[0];
        this.#drop(map.get(k)?.e);
        map.set(k, { e: make(...best), least: best[2] });
      }
      if (map.size > 500 || map === this.rivers)
        for (const [k, o] of map) {
          const e = hypot((k % 1000) + 0.5 - cx, floor(k / 1000) + 0.5 - cz) * W;
          if (e > reach + 4000) (this.#drop(o.e), map.delete(k));
        }
    };
    go(this.sheets, seen, (a, b) => this.#sheet(a, b));
    if (left > 0) go(this.rivers, near, (a, b, l) => this.#ribbons(a, b, l));
  }
}
