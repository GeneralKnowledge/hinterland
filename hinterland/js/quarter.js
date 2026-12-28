// The quarter of a city that grew by itself (fabric.js), as part of that city: its houses to be seen and bumped into, its doors, its days, and
// what is kept of it. It is drawn lane by lane, so that one new house does not mean building the whole quarter again.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason } from 'base/blocks.js';
import { Fabric } from './fabric.js';
import { rough } from 'base/handmade.js';
import { raise, ground } from './raise.js';

const TAU = Math.PI * 2,
  C = 24,
  SAID = {
    fire: 'There was a fire below the wall. You could smell it up here. It began at a hearth, they say. It always begins at a hearth.',
    rule: 'No more straw on the roofs. That is what they have decided. They do not say who pays for boards.',
    built: 'Somebody is building again, down by the spring. In the gap. You would not think there was a gap.',
    'built back': 'They have put a house in the yard now. Behind the house. With people in it.',
    'worn out': 'They are taking an old house down. My grandmother was born in it. She said it leaned then.',
    'a floor more':
      'If they cannot go out they go up. One day we will hand each other bread across the street.',
    'stones carried off': 'That ruin gets smaller every night, and the walls round here get better.',
  };

export class Quarter {
  // from, to: lanes. onDoors(added, gone) is told when houses have come or gone.
  constructor(city, { from = 4, to = 8 } = {}) {
    this.city = city;
    this.from = from;
    this.to = to;
    this.cells = Array.from({ length: to - from }, () => ({ meshes: [], things: [], dirty: false }));
    this.grid = new Map();
    this.fabric = null;
    this.list = [];
    this.owner = null; // (id of a house) => { name, rich, heads, trade, left }, from whoever keeps the families; a door's `i` is that id and 1000
    this.fine = [];
  }
  // A world begins, or goes on from what was kept of it. A world from before there was any of this gets a quarter as old as all the others.
  begin(seed, day, kept) {
    let f = null;
    if (kept)
      try {
        f = Fabric.load(kept, this.from, this.to);
      } catch (e) {
        console.warn('the quarter could not be read and is grown again', e);
      }
    this.fabric = f ?? new Fabric(seed, this.from, this.to).grow();
    this.fabric.advance(day);
    this.fabric.changed.clear();
    for (const c of this.cells) c.dirty = true;
    this.list = this.fabric.doors();
  }
  get ready() {
    return !!this.fabric && this.cells.every(c => !c.dirty);
  }
  cellOf(p) {
    const a = Math.atan2(p[1], p[0]);
    return Math.max(
      0,
      Math.min(this.cells.length - 1, Math.floor((((a + TAU) % TAU) / TAU) * 16) - this.from),
    );
  }
  // One lane, if any has to be built or built again. True while there is more to do.
  tend() {
    const i = this.cells.findIndex(c => c.dirty);
    if (i < 0 || !this.fabric) return false;
    const { fabric: f, city } = this,
      { at: CITY, stage, homes } = city,
      cell = this.cells[i],
      near = new Mason(0.5),
      fine = new Mason(0.3);
    for (const o of cell.meshes) {
      stage.take(o);
      o.object.geometry.dispose();
    }
    cell.meshes = [];
    cell.things = [];
    cell.dirty = false;
    const add = (b, g, x, z) => {
      for (let i = 0; i < b.p.length; i += 3) g.p.push(b.p[i] + x, b.p[i + 1], b.p[i + 2] + z);
      for (const v of b.n) g.n.push(v);
      for (const v of b.f) g.f.push(v);
      for (const v of b.m) g.m.push(v);
    };
    const thing = (b, x, z) => {
      if (!b.solids.length) return;
      let R = 0;
      for (const h of b.solids)
        for (const a of [h.lo[0], h.hi[0]])
          for (const c of [h.lo[2], h.hi[2]]) R = Math.max(R, Math.hypot(a, c));
      cell.things.push({
        d: { x: CITY.x + x, z: CITY.z + z, y: CITY.y, yaw: 0 },
        solids: b.solids,
        rooms: [],
        R,
        reach: R,
      });
    };
    for (const h of f.s.houses) {
      if (this.cellOf(h.mid) !== i) continue;
      const b = new Mason(h.look),
        s = new Mason(h.look);
      raise(b, s, { ...h, stage: f.stage(h) }, f.near(h));
      add(b, near, h.mid[0], h.mid[1]);
      add(s, fine, h.mid[0], h.mid[1]);
      thing(b, h.mid[0], h.mid[1]);
    }
    const b = new Mason(0.4);
    rough(b, 0.41 + 0.1 * i, q => ground(q, fine, f, p => this.cellOf(p) === i), 0.03);
    add(b, near, 0, 0);
    // walls between yards are many and short: each is a thing by itself
    for (const s of b.solids) {
      const x = (s.lo[0] + s.hi[0]) / 2,
        z = (s.lo[2] + s.hi[2]) / 2;
      thing(
        {
          solids: [
            {
              planes: s.planes.map(p => [p[0], p[1], p[2], p[3] - p[0] * x - p[2] * z]),
              lo: [s.lo[0] - x, s.lo[1], s.lo[2] - z],
              hi: [s.hi[0] - x, s.hi[1], s.hi[2] - z],
              mat: s.mat,
            },
          ],
        },
        x,
        z,
      );
    }
    for (const [m, casts] of [
      [near, true],
      [fine, false],
    ]) {
      const o = new THREE.Mesh(m.geometry(), homes.mat);
      o.renderOrder = 1;
      cell.meshes.push(stage.put(o, CITY, casts));
    }
    this.fine = this.cells
      .filter(c => c.meshes[1])
      .map(({ meshes: [, { object: o }] }) => {
        const g = o.geometry.boundingSphere;
        return [o, CITY.x + g.center.x, CITY.z + g.center.z, g.radius];
      });
    this.grid.clear();
    for (const c of this.cells)
      for (const t of c.things) {
        const r = t.R + 2;
        for (let i = Math.floor((t.d.x - r) / C); i <= Math.floor((t.d.x + r) / C); i++)
          for (let j = Math.floor((t.d.z - r) / C); j <= Math.floor((t.d.z + r) / C); j++) {
            const k = i * 4096 + j;
            if (!this.grid.has(k)) this.grid.set(k, []);
            this.grid.get(k).push(t);
          }
      }
    return this.cells.some(c => c.dirty);
  }
  around(x, z, r) {
    return (this.grid.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) ?? []).filter(
      t => Math.hypot(t.d.x - x, t.d.z - z) < r + t.R,
    );
  }
  // The days go by. Nothing changes before the eyes of whoever stands beside it: it waits until they have gone a little way off.
  update(day, st) {
    const f = this.fabric;
    if (!f) return;
    if (Math.floor(day) > (f.s.day ?? -1e9)) f.advance(day, this.owner);
    if (!f.changed.size) return;
    const { at: CITY } = this.city,
      l = f.s.houses.filter(h => f.changed.has(h.id));
    if (l.some(h => Math.hypot(CITY.x + h.mid[0] - st.x, CITY.z + h.mid[1] - st.z) < 45)) return;
    f.changed.clear();
    // a house also changes the look of its neighbours, and one that is gone can't be asked where it was: all four lanes, one at a time
    for (const c of this.cells) c.dirty = true;
    const now = f.doors(),
      was = new Map(this.list.map(d => [d.i, d])),
      is = new Set(now.map(d => d.i)),
      added = now.filter(d => !was.has(d.i)),
      gone = this.list.filter(d => !is.has(d.i));
    this.list = now;
    if (added.length || gone.length) this.city.moved(added, gone);
  }
  // What people say about it, if anything has happened lately.
  news(day, n) {
    const e = this.fabric?.log.filter(e => e.day !== null && day - e.day < 30 && SAID[e.kind]);
    return e?.length ? SAID[e.at(-1 - (n % e.length)).kind] : null;
  }
  save() {
    return this.fabric?.save();
  }
}
