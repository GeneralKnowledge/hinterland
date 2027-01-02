// A street full of people for the arena: some two hundred and forty walk up and down a stretch of a street in Meridian, a few stand about talking, and
// carts go through the middle of them. Nobody here knows of anybody else: each has a round of their own to go, straight up the street and back, and how
// they get through is left to base/weave.js. So this is where to look when that is changed. Four guards go up and down among them, two and two.
// With `troops`, a column of soldiers comes by every few minutes (column.js), and everybody makes way (base/makeway.js); some look on from the roofs.
// `triumph`: after a great battle, with cloths on the houses, flags over the street and petals thrown on them. `force`: only so that people have seen them,
// because there has been trouble, or because a king wants it. Nobody cheers, whoever is late is thrust aside, and somebody is pushed under their feet.
// `raid`: the street is searched from door to door (raided.js).
import { GEAR, WEAR } from 'base/crowd.js';
import { TOUCH } from 'base/stage.js';
import { Line } from 'base/makeway.js';
import { Column } from './column.js';
import { Mason, floorAt, within } from 'base/blocks.js';
import { WOOD } from 'base/stuff.js';
import { Raided } from './raided.js';
import { Festoon } from 'base/festoon.js';
import { Standards } from 'base/standards.js';
import { DYES } from 'base/homes.js';
import { Color } from 'base/vendor/three.module.min.js';
import { hash } from 'base/random.js';

const { PI, hypot, floor, sin, cos, atan2, abs, min, max } = Math,
  WIDE = 2.7, // to either side
  LONG = 30,
  CARTS = 4,
  GUARDS = 4,
  ABREAST = 6,
  MEN = TOUCH ? 50 : 86,
  ROOFS = 16,
  OPEN = TOUCH ? 90 : 130, // fewer where whoever is playing walks among them, so that something can be seen of what happens
  FROM = 118, // metres to either side from which soldiers come
  // somebody is pushed before them not far from whoever looks on
  MOODS = {
    triumph: { cheer: 0.72, hard: 0.15, every: 24 },
    force: { cheer: 0.02, hard: 0.75, every: 17, pushed: [FROM - 9, FROM + 14] },
  };
const GOLD = [0.62, 0.34, 0.05],
  PALE = [0.44, 0.39, 0.28],
  fresh = n => {
    // new cloth, that has not seen the sun yet
    const l = new Color(DYES[n]).toArray(),
      k = max(...l);
    return l.map(v => 0.46 * (v / k) ** 1.35);
  };
export const MANY = TOUCH ? 130 : 240,
  ALL = MANY + GUARDS + MEN + ROOFS;

// So far round something shaped like a running track: two straights of 2 * l, `w` to either side, and a half circle at each end. [along, beside]
export function lap(d, l, w) {
  const turn = PI * w,
    all = 4 * l + 2 * turn;
  d = ((d % all) + all) % all;
  if (d < 2 * l) return [d - l, w];
  d -= 2 * l;
  if (d < turn) return [l + w * sin(d / w), w * cos(d / w)];
  d -= turn;
  if (d < 2 * l) return [l - d, -w];
  d -= 2 * l;
  return [-l - w * sin(d / w), -w * cos(d / w)];
}
export class Throngs {
  constructor(city, { troops = null, things = () => [], inWall = () => false, stage, homes } = {}) {
    Object.assign(this, {
      city,
      things,
      inWall,
      t: 0,
      carts: [],
      troops: null,
      mood: troops,
      lost: new Map(),
      stage,
      homes,
    });
  }
  // Once the houses stand: where there is room for soldiers, and what can be hung from what.
  settle() {
    const { mood: troops, city, stage } = this;
    this.high = null;
    if (!troops) return;
    if (troops === 'raid')
      return void (this.raided = new Raided(this, { many: MANY, from: MANY + GUARDS + 1, homes: this.homes })); // prettier-ignore
    const way = [];
    for (let u = -FROM; u <= FROM; u += 2) way.push(this.at(u, 0.3 * sin(u / 11) + 0.15 * sin(u / 5.3 + 1)));
    this.troops = new Column({
      id: 'throng march',
      way,
      up: (x, z) => city.up(x, z),
      men: Array.from({ length: MEN }, (_, i) => MANY + GUARDS + 1 + i),
      riders: 2,
      most: ABREAST,
      bears: this.#colours(),
      ...MOODS[troops],
      wide: s => this.#room(s - FROM),
    });
    this.standards = new Standards(stage);
    if (troops === 'triumph') {
      this.festoon = new Festoon(stage);
      this.festoon.hang(this.#finery());
    }
  }
  // Who carries what. The first row has nothing else: the city's own in the middle, long flags outside. After a victory what was taken comes behind it.
  #colours() {
    const own = fresh(this.city.def.dye),
      other = fresh(5),
      won = this.mood === 'triumph',
      cloth = { kind: 0, dye: own, band: GOLD, device: 0 },
      flag = { kind: 1, dye: own, band: GOLD, device: 0 };
    return (row, file, files) => {
      const mid = file === files >> 1 || file === (files - 1) >> 1,
        edge = file === 0 || file === files - 1;
      if (row === 0) return edge ? flag : cloth;
      if (won && row === 2) return mid || edge ? { ...cloth, kind: 2 } : null;
      if (row % 5 === 4) return mid ? { ...cloth, dye: row % 2 ? GOLD : PALE, band: own, device: 1 + (floor(row / 5) % 3) } : null; // prettier-ignore
      if (row % 5 === 2) return edge ? { ...flag, dye: row % 2 ? own : other } : null;
      return null;
    };
  }
  // How far it is to the nearer house from the middle of the street.
  #room(u) {
    for (let v = 1; v < 5; v += 0.5) {
      for (const side of [-1, 1]) {
        const [x, z] = this.at(u, side * v);
        if (this.inWall(x, this.city.up(x, z), z)) return v - 0.5;
      }
    }
    return 5;
  }
  // Where a house begins on that side, `high` above the street: metres from the middle, or 0 if there is none.
  #front(u, side, high) {
    const y = this.city.up(...this.at(u, 0)) + high;
    for (let v = 2.4; v < 8; v += 0.1) {
      const [x, z] = this.at(u, side * v);
      for (const e of this.things(x, z, 0.5))
        if (!e.tree && e.solids && within(e.solids, e.d, x, y, z)) return v;
    }
    return 0;
  }
  #finery() {
    const own = fresh(this.city.def.dye),
      gold = GOLD,
      other = fresh(5),
      cloths = [],
      strings = [],
      petals = [],
      street = u => this.city.up(...this.at(u, 0));
    for (let u = -70; u <= 70; u += 1) {
      for (const side of [-1, 1]) {
        // one house in two has something to hang out, and nobody has measured where
        const h = k => hash(u, k, side > 0 ? 2261 : 2262);
        if (u % 4 === 0 && h(1) < 0.7) {
          const high = 3.9 + 1.4 * h(2),
            wide = 1 + 0.6 * h(3),
            l = [-wide / 2, 0, wide / 2].map(a => this.#front(u + a, side, high - 0.15)),
            v = min(...l);
          if (v && max(...l) - v < 0.25) {
            const [x, z] = this.at(u, side * (v - 0.14)),
              [X, Z] = this.at(u, 0),
              plain = h(4) < 0.6;
            cloths.push({ x, y: street(u) + high, z, yaw: atan2(X - x, Z - z), wide, long: 1.9 + 1.3 * h(5), dye: plain ? own : other, band: gold }); // prettier-ignore
          }
        }
        for (let j = 0; j < 2; j++) {
          const v = side * (0.8 + 2.2 * h(8 + j)),
            [x, z] = this.at(u + h(10 + j), v);
          petals.push({
            x,
            z,
            y: street(u) + (h(12 + j) < 0.6 ? 2.1 : 5),
            down: this.city.up(x, z),
            s: u + FROM,
          });
        }
      }
      if (u % 13 === 0) {
        const v = [-1, 1].map(side => this.#front(u + side, side, 5.2));
        if (v[0] && v[1]) {
          const [a, b] = [-1, 1].map((side, i) => {
            const [x, z] = this.at(u + side, side * v[i]);
            return [x, street(u) + 5.2, z];
          });
          strings.push({ a, b, dyes: [own, gold, other] });
        }
      }
    }
    const [x, z] = this.at(0, 0);
    return { at: [x, street(0), z], cloths, strings, petals };
  }
  update(dt) {
    this.t += dt;
    this.raided?.update(dt);
  }
  // Nobody looks on any more.
  gives() {
    this.homes.drop('throng scaffold');
    this.festoon?.clear();
    this.standards?.clear();
    this.raided?.clear();
  }
  // Whether whoever is playing may lay hands on them: not while there are soldiers in it.
  get open() {
    return !this.mood;
  }
  // The pairs who have stopped to talk know each other, and so do some of the rest.
  bond(p, q) {
    const n = p.id - CARTS - 1;
    if (n >= 0 && n < 14) return (n ^ 1) + CARTS + 1 === q.id ? 0.8 : 0;
    return hash(min(p.id, q.id), max(p.id, q.id), 2211) < 0.03 ? 0.7 : 0;
  }
  // Somebody was trodden to death. They are back in the next world, not in this one.
  dies(id) {
    this.lost.set(id, this.t);
  }
  // How far the first soldier has come. They are not far off when somebody begins to look on.
  get gone() {
    const { troops, t } = this,
      all = troops.line.long + troops.long + 45;
    return (t * troops.pace + FROM - 40) % all;
  }
  marches() {
    this.festoon?.goes(this.gone, this.gone - (this.troops?.long ?? 0), this.troops?.pace);
    const c = this.troops?.march(this.gone);
    return c ? [c] : [];
  }
  // Flat roofs by the street from which one can look down: [{ x, z, y, X, Z: further back, out of sight }]
  get roofs() {
    if (this.high) return this.high;
    const top = (u, v) => {
        const [x, z] = this.at(u, v);
        let y = -1e9;
        for (const e of this.things(x, z, 1)) {
          if (!e.solids?.length) continue;
          const c = cos(e.d.yaw ?? 0),
            s = sin(e.d.yaw ?? 0),
            a = x - e.d.x,
            b = z - e.d.z;
          y = Math.max(y, e.d.y + floorAt(e.solids, a * c - b * s, 60, a * s + b * c));
        }
        return y;
      },
      l = [];
    for (const side of [-1, 1])
      for (let u = -34; u < 36 && l.length < ROOFS; u += 2.1)
        for (let v = 3.2; v < 8; v += 0.25) {
          const y = top(u, side * v);
          if (y < this.city.up(...this.at(u, 0)) + 3.4) continue;
          const back = v + 0.45,
            flat = [0, 0.7, 1.4, 2.1, 2.8].every(b =>
              [-0.35, 0.35].every(a => abs(top(u + a, side * (back + b)) - y) < 0.06),
            );
          if (flat) {
            const [x, z] = this.at(u, side * back),
              [X, Z] = this.at(u, side * (back + 2.8));
            l.push({ x, z, y, X, Z, u });
          }
          break;
        }
    return (this.high = l);
  }
  // The street: the road from the gate to the market, and as straight a piece of it as there is. [the line, the middle of that piece]
  get street() {
    if (this.road) return this.road;
    const l = new Line(this.city.site.plan.ways[0].pts);
    let best = 0,
      least = 1e9;
    for (let m = min(FROM, l.long / 2); m <= max(l.long / 2, l.long - 75); m += 4) {
      let turns = 0,
        [, , x, z] = l.at(m - 36);
      for (let u = -32; u <= 36; u += 4) {
        const [, , X, Z] = l.at(m + u);
        turns += abs(atan2(x * Z - z * X, x * X + z * Z));
        [x, z] = [X, Z];
      }
      if (turns < least) [least, best] = [turns, m];
    }
    return (this.road = [l, best]);
  }
  // A place on the street, `u` metres along and `v` to the right of it.
  at(u, v) {
    const { x, z } = this.city.at,
      [l, m] = this.street,
      [X, Z, fx, fz] = l.at(m + u);
    return [x + X - fz * v, z + Z + fx * v];
  }
  // Boards on trestles beside the street, to look over everybody's heads towards whoever comes from the gate. It goes where there is room for it, and for
  // whoever looks on from behind them. Only known once the houses stand. A search is mostly further in: there they look the other way.
  scaffold() {
    const { city, homes } = this,
      HIGH = 1.9,
      to = this.raided ? -1 : 1, // 1: towards the gate
      free = (u, v, y) => {
        const [x, z] = this.at(u, v);
        return !this.inWall(x, city.up(x, z) + y, z);
      };
    const things = [...city.doors, ...(city.stalls ?? []), ...(city.stand ?? [])].map(o => ({
      x: city.at.x + o.x,
      z: city.at.z + o.z,
    }));
    let best = null,
      least = 1e9;
    for (let u = to > 0 ? -10 : -14; u <= (to > 0 ? 34 : 11); u++)
      for (const side of [-1, 1])
        for (let v = to > 0 ? 4.3 : 2.7; v < 7; v += 0.4) {
          let cost = abs(u - 6) * 0.15 + v;
          for (const a of [-1, 0, 1]) for (const b of [-0.8, 0, 0.8]) if (!free(u + a, side * v + b, 0)) cost += 50; // prettier-ignore
          // no awnings, stalls or carts before their eyes
          const [X, Z] = this.at(u, side * v),
            [X1, Z1] = this.at(u + 6.5 * to, side * (v + 0.4));
          for (const o of things) cost += 14 * max(0, 1 - hypot(o.x - X1, o.z - Z1) / 6) + 14 * max(0, 1 - hypot(o.x - X, o.z - Z) / 4); // prettier-ignore
          // over the shoulder, and along the street before them
          for (let a = -14; a <= 8; a++)
            if (!free(u + a * to, side * (v - max(0, -a) * 0.12), HIGH + 0.5)) cost += a > 0 ? 8 : 3;
          if (cost < least) [least, best] = [cost, [u, side * v]];
        }
    this.eyes = best[0];
    const [u, v] = best,
      [x, z] = this.at(u, v),
      [X, Z] = this.at(u - 16 * to, v * 1.15),
      yaw = atan2(x - X, z - Z),
      ground = city.up(x, z),
      b = new Mason(0.5),
      w = { mat: WOOD };
    for (let i = 0; i < 6; i++) b.block(-0.75 + 0.3 * i, HIGH - 0.07 - 0.008 * (i % 2), 0, 0.31, 0.07, 1.9 + 0.1 * (i % 2), { ...w, seed: 0.2 + 0.1 * i }); // prettier-ignore
    for (const s of [-1, 1]) {
      b.block(0, HIGH - 0.2, 0.75 * s, 1.75, 0.13, 0.12, w);
      for (const q of [-1, 1]) b.block(0.75 * q, -0.4, 0.75 * s, 0.13, HIGH + 0.2, 0.13, w);
    }
    // crates to get up by
    b.block(1.35, -0.2, 0.3, 0.8, 1.45, 0.9, w);
    b.block(2.05, -0.2, 0.3, 0.7, 0.85, 0.8, w);
    this.board = homes.thing('throng scaffold', { x, y: ground, z, yaw }, b, {});
    return { x, z, y: ground + HIGH + 0.01, yaw, pitch: -0.12 };
  }
  // Where whoever comes to look is put down, before anything of the street is there.
  get stand() {
    const [x, z] = this.at(-17, 2.6),
      [X, Z] = this.at(4, 0.5);
    return { x, z, yaw: atan2(x - X, z - Z), pitch: -0.06 };
  }
  folk() {
    const l = {};
    for (let i = 1; i <= (this.mood ? ALL : MANY + GUARDS); i++) {
      const h = k => hash(i, k, 2203);
      l[i] = {
        id: i,
        name: ['Ald', 'Bren', 'Cor', 'Dag', 'Edda', 'Fenn', 'Gar', 'Hild', 'Isk', 'Jor'][i % 10],
        folk: 'blue',
        dye: floor(h(1) * 6),
        job: 'farmer',
        trade: ['farmer', 'woodcutter', 'digger', 'gatherer'][floor(h(2) * 4)],
        rank: 0.15 + 0.6 * h(3) ** 2,
        home: null,
        health: 1,
        bold: h(5),
        born: -18 - 45 * h(4),
        grudge: {},
        parents: [],
      };
      if (i > MANY && i <= MANY + GUARDS + MEN)
        Object.assign(l[i], { job: 'guard', trade: undefined, dye: 3 });
    }
    return l;
  }
  show(add, world) {
    if (this.raided) return this.raided.show(add, world);
    const { city, t } = this,
      up = (x, z) => city.up(x, z);
    this.carts = [];
    const { people } = world.s;
    if (this.troops) {
      const d = this.gone;
      this.troops.each(d, (id, o) => add(world, people[id], o));
      this.standards.show(this.troops.standards);
      this.roofs.forEach((q, i) => {
        // they come to the edge when they hear it, and go again
        const p = people[MANY + GUARDS + MEN + 1 + i],
          s = q.u + FROM + 6 * hash(i, 1, 2208),
          k = min(1, max(0, (d - s + 42) / 3)) * min(1, max(0, (s + this.troops.long + 12 - d) / 3));
        if (!p || k <= 0) return;
        const x = q.X + (q.x - q.X) * k,
          z = q.Z + (q.z - q.Z) * k,
          [X, Z] = this.at(q.u, 0),
          near = d > s - 8 && d < s + this.troops.long;
        add(world, p, { x, z, y: q.y, yaw: atan2(x - X, z - Z), exact: true, gear: GEAR.none, doing: 'city', act: k < 1 ? undefined : near && hash(i, 2, 2208) < this.troops.cheer ? ['cheer-one-arms', 'cheer-two-arms', 'clapping'][i % 3] : 'idle-subtle' }); // prettier-ignore
      });
    }
    for (const p of Object.values(people)) {
      if (p.id > MANY + GUARDS) break;
      if (this.lost.has(p.id) || p.dead || (this.open && p.id > OPEN && p.id <= MANY)) continue;
      const h = k => hash(p.id, k, 2207),
        cart = p.id <= CARTS;
      if (!cart && p.id <= CARTS + 14) {
        // seven pairs who have stopped to talk, in everybody's way
        const n = p.id - CARTS - 1,
          s = n % 2 ? 1 : -1,
          q = n >> 1,
          [x, z] = this.at((q - 3) * 8.5 + s * 0.5, 2.2 * sin(q * 2.3)),
          [X, Z] = this.at((q - 3) * 8.5, 2.2 * sin(q * 2.3));
        add(world, p, {
          x,
          z,
          y: up(x, z),
          yaw: atan2(x - X, z - Z),
          gear: GEAR.none,
          act: s > 0 ? 'talk' : 'idle-subtle',
          doing: 'city',
        });
        continue;
      }
      if (p.id > MANY) {
        // guards: a little into the middle, as those go who own the place
        const n = p.id - MANY - 1,
          on = d =>
            this.at(
              ...lap((n < 2 ? 1 : -1) * (n * 47 + 1.05 * t + d), 26, 1 + 0.7 * (n % 2) + 0.3 * (n >> 1)),
            ),
          two = n % 2 ? -47 : 0,
          [x, z] = on(two),
          [X, Z] = on(two + 0.2);
        add(world, p, {
          x,
          z,
          y: up(x, z),
          yaw: atan2(x - X, z - Z),
          go: 1.05,
          doing: 'city',
          worn: WEAR.helmet,
        });
        continue;
      }
      if (this.troops && p.id < 3) {
        // two who unload in the middle of the street, of all days
        const s = p.id > 1 ? -1 : 1,
          put = (u, v) => {
            const [x, z] = this.at((this.eyes ?? 6) - (s > 0 ? 9 : 21) + u, v);
            return { x, z, y: up(x, z) };
          },
          rig = put(0, 0.7 * s),
          o = put(-1.45, 0.7 * s + 0.2),
          to = put(-4, 0.9 * s);
        Object.assign(rig, { id: `throng ${p.id}`, yaw: atan2(to.x - rig.x, to.z - rig.z) + 0.15 });
        this.carts.push(rig);
        add(world, p, { ...o, yaw: atan2(o.x - rig.x, o.z - rig.z), go: 0, doing: 'city', gear: GEAR.none, act: 'idle-subtle', rig }); // prettier-ignore
        continue;
      }
      const w = cart ? 0.8 + 0.35 * p.id : 0.5 + (WIDE - 0.5) * h(5),
        l = cart ? LONG + 14 : LONG * (0.6 + 0.6 * h(6)),
        v = cart ? 0.85 + 0.1 * p.id : 0.85 + 0.65 * h(7),
        way = h(8) < 0.5 ? -1 : 1,
        off = h(9) * 400,
        on = d => {
          const [a, b] = lap(way * (off + v * t + d), l, w);
          return this.at(a, b);
        },
        [x, z] = on(0),
        [X, Z] = on(0.15),
        yaw = atan2(x - X, z - Z),
        o = { x, z, y: up(x, z), yaw, go: v, doing: 'city', gear: cart ? GEAR.none : h(10) < 0.3 ? GEAR.basket : h(10) < 0.4 ? GEAR.pack : GEAR.none }; // prettier-ignore
      if (cart) {
        const back = d => {
            const [x, z] = on(-d),
              [X, Z] = on(-d + 1.2);
            return { x, z, y: up(x, z), yaw: atan2(x - X, z - Z) };
          },
          rig = Object.assign(back(1.7), { id: `throng ${p.id}` });
        this.carts.push(rig);
        o.hauls = o.rig = rig;
      }
      add(world, p, o);
    }
  }
}
