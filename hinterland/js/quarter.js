// The part of a city that grew by itself (fabric.js), one quarter or more, as part of that city: its houses to be seen and bumped into, its doors, its days, and
// what is kept of it. It is drawn lane by lane, so that one new house does not mean building the whole quarter again.
import * as THREE from 'base/vendor/three.module.min.js';
import { Mason, given } from 'base/blocks.js';
import { rough } from 'base/handmade.js';
import { Soil, soilMesh } from 'base/soil.js';
import { Fabric, AGE } from './fabric.js';
import { raise, ground } from './raise.js';

const TAU = Math.PI * 2,
  C = 24,
  SAID = {
    fire: 'There was a fire below the wall. You could smell it up here. It began at a hearth, they say. It always begins at a hearth.',
    rule: 'No more straw on the roofs. That is what they have decided. They do not say who pays for boards.',
    built: 'Somebody is building again, down by the spring. In the gap. You would not think there was a gap.',
    'built back': 'They have put a house in the yard now. Behind the house. With people in it.',
    close:
      'Four doors where there was one yard. You go in sideways, and up some steps, and there they all are, looking at each other.',
    'worn out': 'They are taking an old house down. My grandmother was born in it. She said it leaned then.',
    'a floor more':
      'If they cannot go out they go up. One day we will hand each other bread across the street.',
    'stones carried off': 'That ruin gets smaller every night, and the walls round here get better.',
  };

const WIDE = 4, // lanes in one quarter: from one gate to the next
  UP = 6, // how high the terrace lies
  APART = 100000; // the houses of the other quarters are numbered from here, and from twice as much, and so on

export class Quarter {
  // from, to: lanes, whole quarters. keep: ground that stays open or belongs to somebody else (Fabric).
  // main: the lane where the quarter begins that has somebody's own street in it: `fabric` and `owner` are that one's.
  constructor(city, { from = 4, to = 8, main = 4, keep = [] } = {}) {
    this.city = city;
    this.from = from;
    this.to = to;
    this.parts = [];
    for (const where of ['outer', 'inner'])
      for (let l = from; l < to; l += WIDE)
        this.parts.push({
          where,
          key: where === 'outer' ? l : `in${l}`,
          from: l,
          to: l + WIDE,
          y: where === 'outer' ? 0 : UP,
          shift: (((l - main + 16) % 16) / WIDE + (where === 'outer' ? 0 : 4)) * APART,
          keep: keep
            .filter(k => k[1] < 141 === (where === 'inner'))
            .filter(k => Math.floor(((k[2] + k[3]) / 2 / TAU) * (16 / WIDE)) === l / WIDE),
          fabric: null,
          kept: null, // what was saved of it, as long as nobody has come near
          list: [],
        });
    this.high = new Map(); // by the number of a door: an upper window over it, once the house is drawn
    this.main = this.parts.find(p => !p.shift);
    this.cells = Array.from({ length: this.parts.length * WIDE }, () => ({
      meshes: [],
      things: [],
      dirty: false,
    }));
    this.grid = new Map();
    this.list = [];
    this.owner = null; // (id of a house) => { name, rich, heads, trade, left }, from whoever keeps the families; a door's `i` is that id and 1000
    this.fine = [];
  }
  get fabric() {
    return this.main.fabric;
  }
  // A world begins, or goes on from what was kept of it. The past is only worked out once somebody comes near, or at once if they are there.
  begin(seed, day, kept, now) {
    this.start = { seed, day };
    this.growing = null;
    for (const p of this.parts) {
      p.fabric = null;
      p.kept = kept?.[p.key] ?? null;
      p.list = [];
    }
    this.list = [];
    for (const c of this.cells) c.dirty = true;
    if (now) for (const _ of this.#grow());
  }
  *#grow() {
    const { seed, day } = this.start;
    for (const p of this.parts) {
      let f = null;
      if (p.kept)
        try {
          f = Fabric.load(p.kept, p.from, p.to, p.keep, p.where);
        } catch (e) {
          console.warn('a quarter could not be read and is grown again', e);
        }
      if (!f) {
        f = new Fabric(seed + (p.shift / APART) * 7919, p.from, p.to, p.keep, p.where);
        for (let y = 10; y <= AGE; y += 10) {
          f.grow(y);
          yield;
        }
      }
      f.advance(day);
      f.changed.clear();
      p.fabric = f;
      p.kept = null;
      p.list = this.#doors(p);
      this.list = this.parts.flatMap(p => p.list);
      yield;
    }
  }
  #doors(p) {
    return p.fabric.doors().map(d => (p.shift ? { ...d, i: d.i + p.shift } : d));
  }
  get grown() {
    return this.parts.every(p => p.fabric);
  }
  get ready() {
    return this.grown && this.cells.every(c => !c.dirty);
  }
  // Which of its four lanes something in one part lies in.
  laneOf(part, p) {
    const a = Math.atan2(p[1], p[0]);
    return Math.max(0, Math.min(WIDE - 1, Math.floor((((a + TAU) % TAU) / TAU) * 16) - part.from));
  }
  // One lane, if any has to be built or built again. True while there is more to do.
  tend() {
    if (!this.start) return false;
    if (!this.grown) {
      this.growing ??= this.#grow();
      this.growing.next();
      return true;
    }
    const i = this.cells.findIndex(c => c.dirty);
    if (i < 0) return false;
    const part = this.parts[Math.floor(i / WIDE)],
      lane = i % WIDE,
      f = part.fabric,
      { city } = this,
      { at: CITY, stage, homes } = city,
      cell = this.cells[i],
      near = new Mason(0.5),
      fine = new Mason(0.3),
      soil = new Soil(lane + 0.4);
    for (const o of cell.meshes) {
      stage.take(o);
      o.object.geometry.dispose();
    }
    cell.meshes = [];
    cell.things = [];
    cell.dirty = false;
    const add = (b, g, x, z) => {
      for (let i = 0; i < b.p.length; i += 3) g.p.push(b.p[i] + x, b.p[i + 1] + part.y, b.p[i + 2] + z);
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
        d: { x: CITY.x + x, z: CITY.z + z, y: CITY.y + part.y, yaw: 0 },
        solids: b.solids,
        rooms: [],
        R,
        reach: R,
      });
    };
    for (const h of f.s.houses) {
      if (this.laneOf(part, h.mid) !== lane) continue;
      const b = new Mason(h.look),
        s = new Mason(h.look);
      const id = 1000 + h.id + (part.shift || 0);
      this.high.delete(id);
      raise(b, s, { ...h, stage: f.stage(h) }, f.near(h), (x, y, z) =>
        this.high.set(id, {
          x: CITY.x + h.mid[0] + x,
          y: CITY.y + part.y + y,
          z: CITY.z + h.mid[1] + z,
          yaw: Math.atan2(-h.fx, -h.fz),
        }),
      );
      add(b, near, h.mid[0], h.mid[1]);
      add(s, fine, h.mid[0], h.mid[1]);
      thing(b, h.mid[0], h.mid[1]);
    }
    const b = new Mason(0.4);
    const low = new Mason(0.4);
    rough(b, 0.41 + 0.1 * lane, q => ground(q, low, f, p => this.laneOf(part, p) === lane, soil), 0.03);
    add(low, fine, 0, 0);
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
      const o = new THREE.Mesh(given(m.geometry()), homes.mat);
      o.renderOrder = 1;
      cell.meshes.push(stage.put(o, CITY, casts));
    }
    for (const h of f.s.houses)
      if (this.laneOf(part, h.mid) === lane && h.state === 'stands')
        soil.foot(h.out, 0.065, { wide: 0.5, full: 0.7, moss: 0.75 });
    if (soil.p.length) {
      const o = soilMesh(soil, stage, homes);
      cell.meshes.push(stage.put(o, { ...CITY, y: CITY.y + part.y }, false));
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
  // How far the ground lies above the street there: x, z from the middle of the city.
  lift(x, z) {
    if (x * x + z * z < 141 * 141) return 0; // no closes on the terrace. This is asked for everybody, every frame.
    for (const { where, fabric } of this.parts) {
      const y = where === 'outer' && fabric ? fabric.lift(x, z) : 0;
      if (y) return y;
    }
    return 0;
  }
  around(x, z, r) {
    return (this.grid.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) ?? []).filter(
      t => Math.hypot(t.d.x - x, t.d.z - z) < r + t.R,
    );
  }
  // The days go by. Nothing changes before the eyes of whoever stands beside it: it waits until they have gone a little way off.
  update(day, st) {
    if (!this.grown) return;
    const { at: CITY } = this.city,
      added = [],
      gone = [];
    this.parts.forEach((p, n) => {
      const f = p.fabric;
      if (Math.floor(day) > (f.s.day ?? -1e9)) f.advance(day, p === this.main ? this.owner : null);
      if (!f.changed.size) return;
      const l = f.s.houses.filter(h => f.changed.has(h.id));
      if (l.some(h => Math.hypot(CITY.x + h.mid[0] - st.x, CITY.z + h.mid[1] - st.z) < 45)) return;
      f.changed.clear();
      // a house also changes the look of its neighbours, and one that is gone can't be asked where it was: all four lanes, one at a time
      for (let i = 0; i < WIDE; i++) this.cells[n * WIDE + i].dirty = true;
      const now = this.#doors(p),
        was = new Set(p.list.map(d => d.i)),
        is = new Set(now.map(d => d.i));
      added.push(...now.filter(d => !was.has(d.i)));
      gone.push(...p.list.filter(d => !is.has(d.i)));
      p.list = now;
    });
    this.list = this.parts.flatMap(p => p.list);
    if (added.length || gone.length) this.city.moved(added, gone);
  }
  // What people say about it, if anything has happened lately.
  news(day, n) {
    const e = this.parts
      .flatMap(p => p.fabric?.log ?? [])
      .filter(e => e.day !== null && day - e.day < 30 && SAID[e.kind]);
    return e.length ? SAID[e.at(-1 - (n % e.length)).kind] : null;
  }
  save() {
    return Object.fromEntries(this.parts.map(p => [p.key, p.fabric?.save() ?? p.kept]).filter(([, v]) => v));
  }
}
