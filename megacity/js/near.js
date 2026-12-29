// What is near whoever walks: the houses as Hinterland builds them (hinterland/js/raise.js), the walls between yards, what lies about in those, square by
// square. A square is drawn for one year; when another is asked for, only those are drawn again in which something has changed.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { rough, fence, rick, heap } from 'base/handmade.js';
import { sign, TRADES as SIGNS, handcart } from 'base/oldways.js';
import { put } from 'base/goods.js';
import { hash } from 'base/random.js';
import { Soil, soilMesh } from 'base/soil.js';
import { ageAt } from 'base/ages.js';
import { EARTH, STRAW, WOOD } from 'base/stuff.js';
import { sides, inside } from 'hinterland/js/fabric.js';
import { raise, ground, aloft, stair } from 'hinterland/js/raise.js';
import { alive, climb } from './past.js';
import { clutter } from './clutter.js';

const { floor, hypot, max, min, cos, sin, atan2, abs } = Math,
  C = 16;
export const SQUARE = 48;
export class NearBy {
  constructor(stage, past, homes, model, { reach = 125, fine = 62 } = {}) {
    Object.assign(this, { stage, past, homes, model, reach, fine, cells: new Map(), grid: new Map(), year: null, drawing: null }); // prettier-ignore
    // which houses and plots of all years lie in which square
    this.of = new Map();
    const put = (k, n, o) => {
      if (!this.of.has(k)) this.of.set(k, { houses: [], plots: [], key: k });
      this.of.get(k)[n].push(o);
    };
    for (const h of past.houses) put(this.#cell(...h.mid), 'houses', h);
    for (const p of past.plots) put(this.#cell(...p.mid), 'plots', p);
    stage.before.push(() => {
      for (const c of this.cells.values()) {
        if (this.resting) continue;
        for (const [o, far] of [[c.small, 1], [c.extra?.object, 0.6]]) { const near = this.#off(c.key) < this.fine * far; if (o && o.visible !== near) ((o.visible = near), stage.dirty()); } // prettier-ignore
      }
    });
  }
  #cell(x, z) {
    return (floor(x / SQUARE) + 64) * 128 + floor(z / SQUARE) + 64;
  }
  #off(k) {
    const { eye } = this.stage,
      x = (floor(k / 128) - 64) * SQUARE - eye.x,
      z = ((k % 128) - 64) * SQUARE - eye.z;
    return hypot(max(x, -x - SQUARE, 0), max(z, -z - SQUARE, 0));
  }
  // The year from now on. Squares that looked different then go at once: the model stands in until they are drawn.
  begin(year) {
    this.year = floor(year);
    this.drawing = null;
    for (const [k, c] of [...this.cells]) if (this.#changed(k, c.year, this.year)) this.#drop(k);
    this.#hide();
  }
  // While the years run the model shows everything.
  rest(on) {
    if (this.resting === on) return;
    this.resting = on;
    this.drawing = null;
    for (const c of this.cells.values()) for (const e of c.meshes) e.object.visible = !on;
    this.#hide();
  }
  #changed(k, a, b) {
    if (a === b) return false;
    const [lo, hi] = a < b ? [a, b] : [b, a];
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      // prettier-ignore
      const o = this.of.get(k + i * 128 + j);
      if (o?.houses.some(h => (h.born > lo && h.born <= hi) || (h.died !== null && h.died > lo && h.died <= hi))) return true; // prettier-ignore
    }
    return false;
  }
  end() {
    for (const k of [...this.cells.keys()]) this.#drop(k);
    this.year = this.drawing = null;
    this.#hide();
  }
  #drop(k) {
    const c = this.cells.get(k);
    for (const e of c.meshes) {
      this.stage.take(e);
      e.object.geometry.dispose();
    }
    this.cells.delete(k);
  }
  // The model leaves out what stands here in full.
  #hide() {
    const { model } = this;
    model.hidden.clear();
    this.grid.clear();
    for (const c of this.resting ? [] : this.cells.values()) {
      for (const h of c.houses) model.hidden.add(h);
      for (const t of c.things) {
        const r = t.R + 1;
        for (let i = floor((t.d.x - r) / C); i <= floor((t.d.x + r) / C); i++)
          for (let j = floor((t.d.z - r) / C); j <= floor((t.d.z + r) / C); j++) {
            const k = i * 4096 + j;
            if (!this.grid.has(k)) this.grid.set(k, []);
            this.grid.get(k).push(t);
          }
      }
    }
    if (model.year >= 0) model.set(model.year, true);
  }
  around(x, z, r) {
    return (this.grid.get(floor(x / C) * 4096 + floor(z / C)) ?? []).filter(t => hypot(t.d.x - x, t.d.z - z) < r + t.R); // prettier-ignore
  }
  // Works on the nearest square for some milliseconds. True while there is something to do.
  tend(ms = 5) {
    if (this.year === null) return false;
    const t = performance.now();
    if (!this.drawing) {
      let key = null,
        d = this.reach;
      for (const k of this.of.keys()) {
        const e = this.#off(k),
          has = this.cells.has(k);
        if (has && e > this.reach + 40) return (this.#drop(k), this.#hide(), true);
        if (!has && e < d) ((d = e), (key = k));
      }
      if (key === null) {
        // the houses stand: now what lies about between them, nearest first
        key = this.treads?.year === this.year ? [...this.cells.values()].filter(c => !c.dressed).sort((a, b) => this.#off(a.key) - this.#off(b.key))[0]?.key : undefined; // prettier-ignore
        if (key === undefined) return false;
        this.drawing = this.#dress(key);
        return true;
      }
      this.drawing = this.#draw(key);
    }
    while (performance.now() - t < ms)
      if (this.drawing.next().done) {
        this.drawing = null;
        break;
      }
    return true;
  }
  // Where people walk has been worked out anew.
  dress() {
    for (const c of this.cells.values()) c.dressed = false;
  }
  *#dress(key) {
    const c = this.cells.get(key),
      { stage, homes } = this;
    c.dressed = true;
    if (c.extra) {
      stage.take(c.extra);
      c.extra.object.geometry.dispose();
      c.meshes.splice(c.meshes.indexOf(c.extra), 1);
      c.things = c.things.filter(t => !t.loose);
      c.small = c.small === c.extra.object ? null : c.small;
      c.extra = null;
    }
    const b = new Mason(0.4);
    yield* clutter(b, (key % 97) / 97, { past: this.past, year: this.year, treads: this.treads, houses: c.houses, thing: t => c.things.push({ ...t, loose: true }) }); // prettier-ignore
    if (this.cells.get(key) !== c) return;
    if (b.p.length) {
      const o = new THREE.Mesh(given(b.geometry()), homes.mat);
      o.renderOrder = 1;
      c.meshes.push((c.extra = stage.put(o, { x: 0, y: 0, z: 0 }, false)));
      o.visible = !this.resting && this.#off(key) < this.fine;
      c.tris[2] = b.p.length / 9;
    }
    this.#hide();
  }
  *#draw(key) {
    const { past, year, stage, homes } = this,
      all = this.of.get(key),
      houses = all.houses.filter(h => alive(h, year)),
      plots = all.plots.filter(p => alive(p, year)),
      near = new Mason(0.5),
      fine = new Mason(0.3),
      soil = new Soil((key % 7) / 7 + 0.1, {}),
      things = [],
      x0 = (floor(key / 128) - 63.5) * SQUARE,
      z0 = ((key % 128) - 63.5) * SQUARE;
    const add = (b, g, x, y, z, yaw = 0) => {
      const c = cos(yaw),
        s = sin(yaw);
      for (let i = 0; i < b.p.length; i += 3) {
        const u = b.p[i],
          w = b.p[i + 2],
          n = b.n[i],
          m = b.n[i + 2];
        g.p.push(x + u * c + w * s, y + b.p[i + 1], z - u * s + w * c);
        g.n.push(n * c + m * s, b.n[i + 1], -n * s + m * c);
      }
      for (const v of b.f) g.f.push(v);
      for (const v of b.m) g.m.push(v);
    };
    const thing = (solids, x, y, z, yaw = 0) => {
      if (!solids.length) return;
      let R = 0;
      for (const h of solids) for (const a of [h.lo[0], h.hi[0]]) for (const c of [h.lo[2], h.hi[2]]) R = max(R, hypot(a, c)); // prettier-ignore
      things.push({ d: { x, z, y, yaw }, solids, rooms: [], R });
    };
    // who stands round about, from the squares beside this one too
    const lots = past.around(x0, z0, SQUARE * 0.75 + 22, year),
      walls = lots.flatMap(p => past.on(p, year)).filter(n => n.state !== 'burnt' && n.state !== 'ruin').map(n => [n, sides(n.out)]); // prettier-ignore
    yield;
    for (const h of houses) {
      const b = new Mason(h.look),
        s = new Mason(h.look),
        f = max(...h.out.map(p => (p[0] - h.mid[0]) * h.fx + (p[1] - h.mid[1]) * h.fz)) + 0.6,
        y = past.y(h.mid[0] + h.fx * f, h.mid[1] + h.fz * f),
        low = min(...h.out.map(p => past.y(...p)));
      const o = {
        ...h,
        kind: h.work ? 'work' : h.kind,
        family: h.faced && ageAt(past.folk[h.town], h.faced),
        stage: 2,
        down: max(0, y - low),
      };
      raise(b, s, o, past.near(h, walls));
      if (h.up && h.state === 'stands') {
        const t = climb(h),
          top = aloft(h, t),
          b2 = new Mason(h.look),
          s2 = new Mason(h.look),
          [x, z] = top.house.mid;
        raise(b2, s2, top.house, top.house.out.map(() => ({ free: 9, other: null, high: 0 }))); // prettier-ignore
        add(b2, near, x, y + top.y, z);
        add(s2, fine, x, y + top.y, z);
        thing(b2.solids, x, y + top.y, z);
        stair(b, s, h, t, past.y(t.x, t.z) - y);
      }
      add(b, near, h.mid[0], y, h.mid[1]);
      add(s, fine, h.mid[0], y, h.mid[1]);
      thing(b.solids, h.mid[0], y, h.mid[1]);
      if (h.state === 'stands') {
        const from = soil.p.length;
        soil.foot(h.out, 0, { wide: 0.45, full: 0.6, moss: past.inner(...h.mid, year) ? 0 : 0.7 });
        for (let i = from; i < soil.p.length; i += 3)
          soil.p[i + 1] = past.y(soil.p[i], soil.p[i + 2]) + 0.065;
        if (
          h.kind === 'house' &&
          !h.work &&
          !h.hut &&
          hash(h.id, 1, 4401) < ({ street: 0.2, lane: 0.08 }[h.way] ?? 0)
        ) {
          const b = new Mason(h.look),
            e = 0.6 * (hash(h.id, 2, 4401) - 0.5);
          sign(b, SIGNS[floor(hash(h.id, 3, 4401) * SIGNS.length)], 2.7, h.id);
          add(b, fine, h.mid[0] + h.fx * (f - 0.7) - h.fz * e, y, h.mid[1] + h.fz * (f - 0.7) + h.fx * e, atan2(h.fx, h.fz) + Math.PI); // prettier-ignore
        }
      }
      yield;
    }
    // yards: walls between them, and what somebody has there
    const b = new Mason(0.4),
      low = new Mason(0.4),
      inner = p =>
        (p.within ??= new Map()).get(year) ?? p.within.set(year, past.inner(...p.mid, year)).get(year), // behind a wall nobody has ground to fence
      by = new Map(plots.map(p => [p.id, past.on(p, year)])),
      fab = {
        closes: () => [],
        s: { plots: plots.filter(p => !by.get(p.id).some(h => h.hut) && !inner(p)) },
        plots: { at: (x, z, r) => lots.filter(p => hypot(p.mid[0] - x, p.mid[1] - z) < r + p.R) },
        at: id =>
          by.get(id) ??
          past.on(
            lots.find(p => p.id === id),
            year,
          ),
      };
    rough(b, ((key % 13) + 1) / 14, q => ground(q, low, fab, () => true, past.y), 0.03);
    add(low, fine, 0, 0, 0);
    add(b, near, 0, 0, 0);
    for (const s of b.solids) {
      const x = (s.lo[0] + s.hi[0]) / 2,
        z = (s.lo[2] + s.hi[2]) / 2;
      thing([{ planes: s.planes.map(p => [p[0], p[1], p[2], p[3] - p[0] * x - p[2] * z]), lo: [s.lo[0] - x, s.lo[1], s.lo[2] - z], hi: [s.hi[0] - x, s.hi[1], s.hi[2] - z], mat: s.mat }], x, 0, z); // prettier-ignore
    }
    yield;
    for (const p of plots) {
      const own = by.get(p.id);
      for (let i = 0; i < 3; i++) {
        const q = k => hash(p.id, k + 10 * i, 4402),
          a = q(1) * 6.283,
          d = p.R * 0.75 * q(2),
          x = p.mid[0] + cos(a) * d,
          z = p.mid[1] + sin(a) * d;
        if (!inside(p.out, x, z, -0.9) || own.some(h => inside(h.out, x, z, 0.9))) continue;
        const m = new Mason(q(3)),
          y = past.y(x, z),
          what = inner(p) ? 0.5 + 0.5 * q(4) : q(4); // no beds or ricks behind a wall
        if (what < 0.3)
          for (let k = 0; k < 3; k++) {
            m.block(0, -0.2, -0.55 + 0.55 * k, 1.5, 0.32, 0.4, { mat: EARTH, solid: false });
            for (let j = 0; j < 4; j++) m.block(-0.55 + j * 0.37, 0.1, -0.55 + 0.55 * k, 0.24, 0.16 + 0.14 * q(5 + j), 0.24, { mat: STRAW, tx: 0.3, tz: 0.3, solid: false, yaw: j }); // prettier-ignore
          }
        else if (what < 0.5) rick(m, 0, 0, 0, 0.8, 1.3, q(5));
        else if (what < 0.8)
          for (let j = 0; j < 2; j++) for (let k = 0; k < 4 - j; k++) m.block(-0.45 + 0.3 * k + 0.15 * j, 0.24 * j, 0, 0.26, 0.25, 1.1, { mat: WOOD, seed: q(6 + k + j), solid: j === 0 }); // prettier-ignore
        else heap(m, 0, 0, 0, 0.7, 0.4, q(5));
        add(m, fine, x, y, z, a);
        break;
      }
    }
    yield;
    const meshes = [];
    let small = null;
    for (const m of [near, fine]) {
      if (!m.p.length) continue;
      const o = new THREE.Mesh(given(m.geometry()), homes.mat);
      o.renderOrder = 1;
      meshes.push(stage.put(o, { x: 0, y: 0, z: 0 }, m === near));
      if (m === fine) small = o;
      yield;
    }
    if (soil.p.length) meshes.push(stage.put(soilMesh(soil, stage, homes), { x: 0, y: 0, z: 0 }, false));
    this.tris = near.p.length / 9 + fine.p.length / 9;
    this.cells.set(key, {
      key,
      year,
      meshes,
      small,
      things,
      houses,
      tris: [near.p.length / 9, fine.p.length / 9],
    });
    this.#hide();
  }
}
