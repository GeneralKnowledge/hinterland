// An oasis when somebody is near: its water, the birds over it, and the gazelles that come down to drink. Where it is and how its ground
// lies is oasis.js; frogs, fish, lilies and reeds come by themselves, because habitats.js finds still water there. Nothing of it is kept.
import { Water } from 'base/water.js';
import { Drinkers } from 'base/drinkers.js';
import { Birds } from 'base/birds.js';
import { oasesNear, reach } from './oasis.js';
import { sample, water } from './map.js';

const SEEN = 1500;
export class Watering {
  constructor(g, stage, homes) {
    Object.assign(this, { g, stage, on: new Map(), looking: 0 });
    this.water = new Water(stage);
    this.water.trees.value.set(0.16, 0); // open sky over most of it
    this.herd = new Drinkers(stage, homes.U, { h: sample });
    this.birds = new Birds(stage, {
      max: 34,
      ground: (x, z) => Math.max(stage.clip.h(x, z), water(x, z)),
      perches: (x, z, r, n) => g.grove.tops(x, z, r, n),
    });
    this.homes = [
      ['bright', 0.34, 14, 14],
      ['dark', 0.42, 12, 20],
    ].map(([look, size, n, shy]) => {
      const home = { x: 0, z: 1e6, r: 26 };
      this.birds.flock({ n, look, size, home, high: 9, shy, speed: 8 });
      return home;
    });
  }
  tend(all) {
    const { eye } = this.stage,
      near = oasesNear(eye.x, eye.z, SEEN),
      keep = new Set(near.map(o => o.id));
    for (const [id, e] of this.on)
      if (!keep.has(id)) {
        this.stage.take(e.sheet);
        e.sheet.object.geometry.dispose();
        this.on.delete(id);
      }
    for (const o of near)
      if (!this.on.has(o.id)) {
        // how far the water reaches, whichever way somebody looks: a quarter turn round, as atan2(z, x) has it
        const edge = a => {
          let q = o.r * 0.4;
          while (q < o.r * 2.2 && reach(o, o.x + Math.cos(a) * q, o.z + Math.sin(a) * q) < o.r) q += 0.4;
          return q;
        };
        const sheet = this.water.disc(o.x, o.y, o.z, a => edge(a) + 3, undefined, 10);
        this.on.set(o.id, {
          o,
          sheet,
          pool: { id: o.id, x: o.x, z: o.z, r: o.r, out: a => edge(1.5708 - a) },
        });
        if (!all) break;
      }
    const [o] = near.sort(
      (a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z),
    );
    this.near = o && Math.hypot(o.x - eye.x, o.z - eye.z) < 420 ? o : null;
    this.herd.pools = [...this.on.values()].map(e => e.pool).filter(p => Math.hypot(p.x - eye.x, p.z - eye.z) < 480); // prettier-ignore
    for (const h of this.homes)
      if (this.near && h.z > 9e5) Object.assign(h, { x: o.x, z: o.z });
      else if (!this.near) h.z = 1e6;
  }
  update(dt, { day, calm, v }) {
    const { st } = this.g;
    if ((this.looking -= dt) < 0) {
      this.looking = 0.8;
      this.tend();
    }
    this.herd.update(dt, st, v, day - Math.floor(day));
    if (this.near) this.birds.update(dt, { x: st.x, y: st.y, z: st.z, v }, calm);
  }
}
