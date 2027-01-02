// What stands under a roof: no rain falls there and no grass grows. A small map of roof heights round the eye, one number for every quarter of a
// metre, made anew when the eye has gone a few metres or something was built. Whatever people can bump into is asked how high its topmost solid is
// (floorAt), so a roof of any outline works by itself, as long as the finished building has solids over all of it. A roof too low to
// stand under, or one that nobody should bump into, says so itself (Mason.cover). Drawn by nothing: base/glsl-green.js looks it up.
import * as THREE from 'base/vendor/three.module.min.js';
import { floorAt } from './blocks.js';

const N = 128,
  CELL = 0.25,
  HEAD = 1.9, // lower than this over the ground it is a table, or a wall
  THIN = 0.2, // a door, or a board on its edge, is no roof
  STEP = 5,
  ROWS = 8, // made in a frame, so that nobody feels it
  NONE = -1e6;

// Heights of roofs in a square of n by n cells whose corner is x0, z0. things: as for base/walker.js; h(x, z): the ground. from, to: only these rows.
export function roofs(out, n, cell, x0, z0, things, h, from = 0, to = n) {
  out.fill(NONE, from * n, to * n);
  for (const e of things) {
    const { d, solids: all, covers = [] } = e;
    if (e.bare) trodden(out, n, cell, x0, z0, e, h, from, to);
    const solids = (all ?? []).filter(
      ({ lo, hi }) => hi[1] > 1 && Math.min(hi[0] - lo[0], hi[2] - lo[2]) > THIN,
    );
    if (!solids.length && !covers.length) continue;
    const c = Math.cos(d.yaw ?? 0),
      s = Math.sin(d.yaw ?? 0);
    let top = NONE,
      r = 0;
    for (const { lo, hi } of [...solids, ...covers]) {
      top = Math.max(top, hi[1]);
      r = Math.max(r, Math.hypot(Math.max(-lo[0], hi[0]), Math.max(-lo[2], hi[2])));
    }
    if (top < HEAD && !covers.length) continue;
    const at = v => Math.max(0, Math.min(n, v)),
      i1 = at(Math.ceil((d.x + r - x0) / cell)),
      j1 = Math.min(to, at(Math.ceil((d.z + r - z0) / cell)));
    for (let j = Math.max(from, at(Math.floor((d.z - r - z0) / cell))); j < j1; j++)
      for (let i = at(Math.floor((d.x - r - x0) / cell)); i < i1; i++) {
        const x = x0 + (i + 0.49) * cell, // not the very middle, which may lie on the seam between two slopes
          z = z0 + (j + 0.53) * cell,
          a = x - d.x,
          b = z - d.z,
          u = a * c - b * s,
          v = a * s + b * c,
          y = floorAt(solids, u, top, v) + d.y,
          under = covers.length ? floorAt(covers, u, top, v) + d.y : NONE;
        if (y > out[j * n + i] && y > h(x, z) + HEAD) out[j * n + i] = y;
        if (under > out[j * n + i] && under > h(x, z)) out[j * n + i] = under;
      }
  }
  return out;
}

// Ground that feet keep bare under the open sky, as in a camp: as if its roof lay on the ground, so that no grass grows but rain falls. bare: metres.
function trodden(out, n, cell, x0, z0, { d, bare }, h, from, to) {
  const R = bare * 1.2,
    at = v => Math.max(0, Math.min(n, v));
  for (
    let j = Math.max(from, at(Math.floor((d.z - R - z0) / cell)));
    j < Math.min(to, at(Math.ceil((d.z + R - z0) / cell)));
    j++
  )
    for (let i = at(Math.floor((d.x - R - x0) / cell)); i < at(Math.ceil((d.x + R - x0) / cell)); i++) {
      const x = x0 + (i + 0.5) * cell,
        z = z0 + (j + 0.5) * cell,
        a = Math.atan2(z - d.z, x - d.x),
        edge = bare * (1 + 0.1 * Math.sin(3 * a + d.x) + 0.08 * Math.sin(7 * a + d.z)); // nobody treads a circle
      if (Math.hypot(x - d.x, z - d.z) < edge) out[j * n + i] = Math.max(out[j * n + i], h(x, z));
    }
}

export class Roofs {
  constructor(stage) {
    this.U = stage.U;
    stage.roofs = this;
    this.data = new Float32Array(N * N).fill(NONE);
    this.tex = new THREE.DataTexture(this.data, N, N, THREE.RedFormat, THREE.FloatType);
    this.tex.needsUpdate = true;
    this.U.uRoof.value = this.tex;
    this.was = null;
    this.wait = 0;
    this.next = new Float32Array(N * N); // the map being made, and how: { x0, z0, l, j }
    this.job = null;
  }
  // around(x, z, r): what stands there; h(x, z): the ground. Looks once a second whether something has been built, or taken down.
  update(dt, x, z, around, h) {
    const at0 = this.eye,
      cut = !at0 || Math.hypot(x - at0.x, z - at0.z) > 2; // a film cuts, or somebody is put elsewhere: all of it at once
    this.eye = { x, z };
    if (cut) this.job = null;
    if (this.job) return this.#work(h, ROWS);
    const w = this.was,
      moved = !w || Math.hypot(x - w.x, z - w.z) > STEP;
    if ((this.wait -= dt) > 0 && !moved) return;
    this.wait = 1;
    const l = around(x, z, (N * CELL) / 2),
      mark = l.reduce((v, e) => v + (e.solids?.length ?? 0) + e.d.x, 0);
    if (!moved && w.mark === mark) return;
    this.was = { x, z, mark };
    const at = v => Math.floor(v / CELL - N / 2) * CELL;
    this.job = { x0: at(x), z0: at(z), l, j: 0 };
    if (cut) this.#work(h, N);
  }
  // Something was built or taken away just now, and nobody may see the rain stop late: all of it at the next look.
  anew() {
    this.eye = this.was = null;
  }
  #work(h, rows) {
    const o = this.job,
      to = Math.min(N, o.j + rows);
    roofs(this.next, N, CELL, o.x0, o.z0, o.l, h, o.j, to);
    if ((o.j = to) < N) return;
    this.job = null;
    this.data.set(this.next);
    this.tex.needsUpdate = true;
    this.U.uRoofAt.value.set(o.x0, o.z0, 1 / CELL, N);
  }
}
