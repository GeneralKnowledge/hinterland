// The walls. From far off each is a row of plain blocks as high as the real one (this file); near by it is Hinterland's own wall, with everything that has
// happened to it (hinterland/js/rampart.js), drawn over those, which are a hand's breadth thinner and so vanish inside.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { OLD, STONE, WOOD } from 'base/stuff.js';
import { MASONRY } from 'base/towers.js';
import { hash } from 'base/random.js';
import { history, HALF, GATE } from 'hinterland/js/wall.js';
import { Rampart } from 'hinterland/js/rampart.js';

const { min, max, hypot, atan2, floor, PI, ceil } = Math,
  NEAR = 105; // from how far off the real wall is drawn
export class Walls {
  constructor(stage, past, homes) {
    Object.assign(this, { stage, past, homes, shown: new Map(), ramparts: [], year: null, off: true });
  }
  // How a wall stands that year: null, or [which look, how much of it is built, whether anybody still needs it]
  #how(r, y) {
    if (y < r.born) return null;
    if (y < r.done) return { key: `b${floor(((y - r.born) / (r.done - r.born)) * 12)}`, part: (y - r.born) / (r.done - r.born), old: false }; // prettier-ignore
    if (r.left === null || y < r.left) return { key: 's', part: 1, old: false };
    const t = min(y, r.left + 150);
    return {
      key: `o${ceil((t - r.left) / 12)}/${this.past.holes(r, y).length}`,
      part: 1,
      old: true,
      years: r.left + 12 * ceil((t - r.left) / 12),
    };
  }
  set(year) {
    const y = floor(year);
    if (y === this.year) return;
    this.year = y;
    for (const r of this.past.rings) {
      const how = this.#how(r, y),
        was = this.shown.get(r.id);
      if (was?.key === how?.key) continue;
      if (was) {
        this.stage.take(was.e);
        was.e.object.geometry.dispose();
        this.shown.delete(r.id);
      }
      if (how) this.shown.set(r.id, { key: how.key, e: this.#block(r, how, y) });
    }
  }
  #block(r, { part, old, years }, y) {
    const b = new Mason(0.4),
      L = Object.create(r.L, {
        ...(old ? {} : { left: { value: null } }),
        breach: { value: this.past.holes(r, y) },
      }),
      h = history(L, this.past.seed, { years: years ?? max(y, r.done) }),
      N = h.parts.length,
      st = { course: 0.55, solid: false },
      wall = (s, u0, u1, y0, y1, g, half, o) => {
        const p = r.L.at(s.i, (u0 + u1) / 2);
        b.block(p[0], g + y0, p[1], u1 - u0, y1 - y0, half * 2, { ...st, ...o, yaw: atan2(-s.uz, s.ux) });
      };
    h.parts.forEach((p, i) => {
      if (p.fate === 'gone') return;
      const done = part >= 1 ? 1 : min(1, max(0, part * 1.5 - hash(floor(i / 5), r.id, 4301) * 0.5)), // gangs begin in several places
        s = r.L.sides[p.side],
        g = min(p.g0, p.g1),
        top = p.high * (p.fate === 'stump' ? 0.3 : 1) * done;
      if (top < 0.4) return;
      const mat = { ...(MASONRY[p.style] ?? { mat: STONE }), seed: 0.3 + 0.2 * hash(i, r.id, 4302) };
      // where something goes through it
      let u = p.u0 + 0.05;
      for (const o of [...p.holes].sort((a, b) => a.u - b.u)) {
        const a = p.u0 + o.u - o.half,
          e = p.u0 + o.u + o.half;
        if (a > u + 0.3) wall(s, u, a, -3, top, g, HALF - 0.25, mat);
        if (top > 4.6) wall(s, max(u, a), min(p.u1, e), 3.6, top, g, HALF - 0.25, mat);
        u = max(u, e);
      }
      if (p.u1 - 0.05 > u) wall(s, u, p.u1 - 0.05, -3, top, g, HALF - 0.25, mat);
      if (done === 1 && p.fate !== 'stump') wall(s, p.u0 + 0.3, p.u1 - 0.3, top, top + 1.2, g, HALF - 0.6, { ...mat, solid: false, tz: 0.55 }); // prettier-ignore
    });
    if (part >= 0.9)
      for (const t of h.towers) {
        if (t.left === 'gone') continue;
        const s = r.L.sides[t.side];
        b.block(t.x + s.nx, t.y - 3, t.z + s.nz, 5.4, old ? 8 : 13, 5.4, { ...st, mat: OLD, seed: 0.35, tx: 0.94, tz: 0.94, yaw: atan2(-s.uz, s.ux) }); // prettier-ignore
      }
    if (part > 0.4)
      for (const g of r.L.gates) {
        const yaw = atan2(g.nx, g.nz);
        for (const e of [-1, 1])
          // as wide as the real ones, which reach to where the wall begins
          b.block(g.x + g.nz * e * 10.6, g.y - 3 + min(0, g.down), g.z - g.nx * e * 10.6, 12.6, (old ? 17 : 24) * min(1, part) - min(0, g.down), 10, { ...st, mat: OLD, seed: 0.3, tx: 0.95, tz: 0.92, yaw }); // prettier-ignore
        if (part >= 1) b.block(g.x, g.y + 6.4, g.z, 9, old ? 5 : 9, 8, { ...st, mat: OLD, seed: 0.33, yaw });
      }
    const m = new THREE.Mesh(given(b.geometry()), this.homes.mat);
    m.renderOrder = 1;
    return this.stage.put(m, { x: 0, y: 0, z: 0 });
  }
  // ------------------------------------------------------------------ the real one, near the eye
  // Whoever walks calls this when the year stands still.
  begin(year) {
    this.end();
    const y = floor(year),
      { past } = this,
      now = past.rings.filter(r => r.done <= y),
      groups = new Map();
    for (const r of now.filter(r => r.left === null || r.left > y)) groups.set(r.id, { r, old: [] });
    for (const o of now.filter(r => r.left !== null && r.left <= y)) {
      // the wall that took its place, or the one that took that one's
      let q = o;
      while (q && !groups.has(q.id)) q = now.find(r => r.over.includes(q.id));
      if (q) groups.get(q.id).old.push(o);
    }
    this.ramparts = [...groups.values()].map(({ r, old }) => {
      const site = past.site(
          r,
          y,
          old.sort((a, b) => a.born - b.born),
        ),
        t = r.town === 2 ? 0 : r.town,
        def = { dye: [3, 4, 6][r.town], sign: [2, 4, 5][r.town] },
        city = { name: site.id, side: site.id, at: { x: 0, y: 0, z: 0 }, stage: this.stage, homes: this.homes, kind: { def, dyes: [3, 4, 0, 7] }, g: { st: { seed: past.seed, era: 0, T: 0.2 } } }, // prettier-ignore
        w = new Rampart(city, { site });
      w.look(true);
      w.todo = w.cells.map((c, i) => ({ c, i, at: this.#middle(w, i), done: false }));
      for (const c of w.cells) c.dirty = false;
      return w;
    });
  }
  #middle(w, i) {
    // the pieces that belong to one of its cells
    const l = w.all.flatMap(h => h.parts.filter(p => w.cellOf(h, p.i / h.parts.length) === i));
    return l.map(p => [p.x, p.z]);
  }
  end() {
    for (const w of this.ramparts)
      for (const c of w.cells)
        for (const e of c.meshes) {
          this.stage.take(e);
          e.object.geometry.dispose();
        }
    this.ramparts = [];
  }
  // One piece of it, if there is one to do. Gives true if it did something.
  tend({ x, z }) {
    for (const w of this.ramparts)
      for (const o of w.todo) {
        const d = min(1e9, ...o.at.map(p => hypot(p[0] - x, p[1] - z)));
        if (o.done && d > NEAR * 1.5) {
          for (const e of o.c.meshes) {
            this.stage.take(e);
            e.object.geometry.dispose();
          }
          Object.assign(o.c, { meshes: [], things: [], leaves: [], fine: null });
          o.done = false;
          return true;
        }
        if (o.done || d > NEAR) continue;
        o.c.dirty = true;
        w.tend();
        o.done = true;
        return true;
      }
    return false;
  }
  around(x, z, r) {
    return this.ramparts.flatMap(w => w.around(x, z, r));
  }
}
