// An oasis when somebody is near: its water, the birds over it, and the gazelles that come down to drink. Where it is and how its ground
// lies is oasis.js; frogs, fish, lilies and reeds come by themselves, because habitats.js finds still water there. Nothing of it is kept.
import { Water } from 'base/water.js';
import { Drinkers } from 'base/drinkers.js';
import { Birds } from 'base/birds.js';
import { Mason } from 'base/blocks.js';
import { bound } from 'base/bounds.js';
import { KINDS as GOODS, put } from 'base/goods.js';
import { hash } from 'base/random.js';
import { YEAR } from 'base/season.js';
import { oasesNear, reach } from './oasis.js';
import { steppe } from './steppe.js';
import { sample, water } from './map.js';

const SEEN = 1500,
  STONES = 420, // the trap is only drawn when somebody is this near to its ring
  BACK = YEAR / 4; // so many days until another has grown up in the place of one that was killed
export class Watering {
  constructor(g, stage, homes) {
    Object.assign(this, { g, stage, built: homes, on: new Map(), looking: 0 });
    this.water = new Water(stage);
    this.water.trees.value.set(0.16, 0); // open sky over most of it
    this.herd = new Drinkers(stage, homes.U, { h: sample });
    // They are hunted like deer; the herd remembers how many it has lost (st.herds: { id of the oasis: [the day of each] }).
    this.herd.hunt = true;
    this.herd.gone = id => this.#lost(id).length;
    this.herd.onDead = b => this.#lost(b.of).push(g.date());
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
  #lost(id) {
    const all = (this.g.st.herds ??= {}),
      l = (all[id] ?? []).filter(d => this.g.date() - d < BACK);
    return (all[id] = l);
  }
  // The old trap, in pieces, so that no one of them is large. Low, and fallen down in places.
  #trap(id, t) {
    const piece = (k, line, high, more) => {
      const [x, z] = line[line.length >> 1],
        y = sample(x, z),
        b = new Mason(hash(k, 1, 2620)),
        g = (X, Z) => sample(x + X, z + Z) - y;
      bound(b, line.map(([X, Z]) => [X - x, Z - z]), g, { seed: hash(k, Math.round(x), 2621), kinds: { wall: 1 }, high, years: 1, means: 0, bald: true }); // prettier-ignore
      more?.(b, (X, Z) => [X - x, g(X - x, Z - z), Z - z]);
      this.built.thing(`${id} trap ${k}`, { x, y, z, yaw: 0 }, b, { reach: 24 });
      return `${id} trap ${k}`;
    };
    const l = [];
    t.walls.forEach((w, j) => {
      for (let i = 0; i + 1 < w.length; i += 7) {
        const k = j * 10 + i / 7;
        // here and there a stretch has gone altogether
        l.push(piece(k, w.slice(i, i + 8 - (hash(k, Math.round(t.x), 2622) < 0.3 ? 1 : 0)), 0.72));
      }
    });
    l.push(
      piece(20, t.ring.slice(0, 12), 1.25, (b, at) => {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4 + t.a,
            r = t.r * (0.35 + 0.5 * hash(i, Math.round(t.z), 2623));
          GOODS.bones.make(put(b, ...at(t.x + Math.sin(a) * r, t.z + Math.cos(a) * r), a * 3));
        }
      }),
      piece(21, t.ring.slice(11), 1.25),
    );
    return l;
  }
  tend(all) {
    const { eye } = this.stage,
      near = oasesNear(eye.x, eye.z, SEEN),
      keep = new Set(near.map(o => o.id));
    for (const [id, e] of this.on)
      if (!keep.has(id)) {
        for (const k of e.stones ?? []) this.built.drop(k);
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
        const land = steppe(o),
          sheet = this.water.disc(o.x, o.y, o.z, a => edge(a) + 3, undefined, 10);
        this.on.set(o.id, {
          o,
          sheet,
          stones: null,
          pool: { id: o.id, x: o.x, z: o.z, r: o.r, out: a => edge(1.5708 - a), rest: land.rest, trees: land.trees.slice(0, Math.min(land.old, 3)), kite: land.kite }, // prettier-ignore
        });
        if (!all) break;
      }
    for (const e of this.on.values()) {
      const { kite: t } = e.pool,
        d = t ? Math.hypot(t.x - eye.x, t.z - eye.z) : 1e9;
      if (!e.stones && d < STONES) {
        e.stones = this.#trap(e.o.id, t);
        if (!all) break;
      } else if (e.stones && d > STONES + 80) {
        for (const k of e.stones) this.built.drop(k);
        e.stones = null;
      }
      if (d < t?.r + 20 && !this.g.st.seen.kite && this.g.shell?.playing) {
        this.g.st.seen.kite = 1;
        this.g.hint?.(
          'Two old walls, coming together, and a ring of stones with bones in it. Somebody used to drive gazelles in here.',
          7,
        );
      }
    }
    const [o] = near.sort(
      (a, b) => Math.hypot(a.x - eye.x, a.z - eye.z) - Math.hypot(b.x - eye.x, b.z - eye.z),
    );
    this.near = o && Math.hypot(o.x - eye.x, o.z - eye.z) < 420 ? o : null;
    this.herd.pools = [...this.on.values()].map(e => e.pool).filter(p => Math.hypot(p.x - eye.x, p.z - eye.z) < 620); // prettier-ignore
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
