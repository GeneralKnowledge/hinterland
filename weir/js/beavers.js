// A family of beavers. They look for a place by themselves, fell trees, carry them to the water and build, and mend what the water takes.
// Nothing says where the dam goes: they weigh how much still water a place would give for how much wood, and what there is to eat beside it.
// They are drawn to the sound of running water, as real ones are, so whoever carries something puts it where most water gets over.
// No drawing in it; runs in Node too.
import { SIZE, mid, bedAt } from './land.js';

const HIGH = 0.95, // of a dam over the bed in the middle
  LOAD = 0.15, // metres one load raises one square of the dam
  REACH = 48, // how far from the water they go for wood: most stay within 30 m, few go beyond 60
  // A family that does well makes its dam higher and longer every year. The largest known is about 850 m long; high ones stand over
  // four metres. Here the valley's sides are the end of it.
  MOST = { high: 2.7, long: 58, homes: 3, family: 7 },
  YEAR = 170, // seconds of the brook's time in which a year of theirs passes
  SWIM = 0.24; // from this depth on they float
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Beavers {
  // trees(x, z, r): [{ x, z, s, r: thickness }] still standing; fell(tree, towards): it comes down, returns how many loads are in it.
  // ground(x, z). rand: 0..1. from, to: the stretch of the brook that is theirs.
  constructor({ flow, dams, trees, fell, ground, rand = Math.random, many = 4, from = -112, to = -18, onSound = () => {} }) {
    Object.assign(this, { flow, dams, trees, fell, ground, rand, from, to, onSound });
    this.list = Array.from({ length: many }, (_, i) => {
      const z = to - 8 - i * 3;
      return { id: i, x: mid(z), z, y: 0, yaw: 0, v: 0, step: 0, mood: 'look', wait: 2 + i * 3, size: i < 2 ? 1 : 0.62, load: 0, under: 0, tail: 0 };
    });
    this.dam = null;
    this.logs = []; // felled trees with wood still on them: { x, z, left }
    this.lodges = []; // { x, z, y, done: 0..1 }, the first the oldest
    this.age = 0; // years since the first dam held
    this.year = 0;
    this.ids = many;
    this.sites = null;
    this.seen = null;
    this.scare = null;
    this.news = 'Looking for a place to live';
  }
  get lodge() {
    return this.lodges[0] ?? null;
  }
  get old() {
    return this.list.filter(b => b.size > 0.9).length;
  }
  // How much there is still to eat within reach of the water.
  get food() {
    const at = this.dam?.at;
    return at ? this.trees(at.x, at.z - 20, this.reach).length : 0;
  }
  // They go no further from the water than they dare, but a wider pond brings the water nearer to more trees.
  get reach() {
    return REACH + (this.dam?.wide ?? 0);
  }
  // Every place along the brook, weighed: the best first.
  survey() {
    const l = [],
      f = this.flow,
      others = this.dams.list;
    for (let z = this.from; z < this.to; z += SIZE) {
      const x = mid(z),
        base = f.ground[f.cell(x, z)],
        c = f.cell(x, z);
      if (f.h[c] > 0.65) continue; // deep enough already
      if (others.some(d => d.crest > base + 0.25 && f.at(d.row[0])[1] > z - 3)) continue; // under another one's pond
      if (others.some(d => Math.abs(f.at(d.row[0])[1] - z) < 14)) continue;
      const crest = base + HIGH,
        row = this.dams.line(x, z, crest, 1.1);
      if (!row) continue;
      let wood = 0,
        pond = 0;
      for (const k of row) wood += Math.max(0, crest - f.ground[k]);
      for (let u = z - 1.5; bedAt(u) < crest && u > this.from - 10; u -= 1.5)
        for (let w = -22; w <= 22; w += 1.5) {
          const k = f.cell(mid(u) + w, u);
          if (k > 0) pond += Math.max(0, Math.min(1, crest - f.ground[k])) * 2.25;
        }
      const food = this.trees(x, z, 32).length;
      if (food < 6) continue;
      l.push({ x, z, row, crest, wood, pond, food, good: (pond / (wood + 4)) * Math.min(1.5, 0.5 + food / 40) });
    }
    return l.sort((a, b) => b.good - a.good);
  }
  // Where the water gets over or through most.
  gap(d) {
    const f = this.flow;
    let best = null,
      most = 0;
    for (const c of d.row) {
      const short = this.dams.short(c);
      if (short < 0.06) continue;
      // low places first, and of those the one that can be heard
      const loud = short + 1.2 * Math.abs(f.qz[c + f.nx]) + (f.h[c] > 0.03 ? 0.15 : 0) + 0.12 * this.rand();
      if (loud > most) {
        most = loud;
        best = c;
      }
    }
    return best;
  }
  get built() {
    const d = this.dam;
    if (!d) return 0;
    let is = 0,
      all = 0;
    for (const c of d.row) {
      const want = d.crest - this.flow.ground[c];
      if (want <= 0) continue;
      all += want;
      is += Math.min(want, this.dams.at.get(c)?.top ?? 0);
    }
    return all ? is / all : 0;
  }
  deep(x, z) {
    const c = this.flow.cell(x, z);
    return c < 0 ? 0 : this.flow.h[c];
  }
  update(dt, person) {
    this.person = person;
    if (this.dam && !this.dams.list.includes(this.dam)) this.dam = null;
    for (const b of this.list) this.#one(b, dt);
    if (this.dam) {
      const k = this.built;
      if (k > 0.93 && !this.dam.done) {
        this.dam.done = true;
        this.news = 'The dam holds. Now a lodge in the deep of the pond';
      } else if (this.dam.done && k < 0.86) {
        this.dam.done = false;
        this.news = 'Mending the dam';
      }
    }
    this.logs = this.logs.filter(l => l.left > 0);
    if (this.dam?.done && this.lodge?.done >= 1 && (this.year += dt) > YEAR) {
      this.year = 0;
      this.#spring();
    }
  }
  // A year has gone well: young are born, last year's are a size larger, and the dam is to be higher.
  #spring() {
    this.age++;
    for (const b of this.list) b.size = Math.min(1, b.size + 0.2);
    const food = this.food,
      room = this.lodges.filter(l => l.done >= 1).length * MOST.family;
    let born = 0;
    if (food > 10)
      for (let i = 0; i < Math.min(4, 2 + Math.floor(this.rand() * 3), room - this.list.length); i++) {
        const o = this.lodges[this.lodges.length - 1];
        this.list.push({ id: this.ids++, x: o.x + this.rand(), z: o.z + 1.6, y: 0, yaw: this.rand() * 6, v: 0, step: 0, mood: 'rest', wait: 5 + 20 * this.rand(), size: 0.42, load: 0, under: 0, tail: 0 }); // prettier-ignore
        born++;
      }
    // too many for one house: some of the grown ones begin another
    if (this.list.length >= room && this.lodges.length < MOST.homes) {
      const l = this.#home();
      if (l) this.lodges.push(l);
    }
    const more = food > 6 && this.#higher(0.16 + 0.035 * Math.min(6, this.old));
    this.news = food <= 6 ? 'They have eaten the wood bare. The family stays as it is' : `Year ${this.age}: ${born ? `${born} young ones` : 'no young'}, ${this.list.length} beavers${more ? ', and the dam is to be higher' : ''}`; // prettier-ignore
  }
  // The same dam, by so much higher, as far out to the sides as it then has to go.
  #higher(by) {
    const d = this.dam,
      f = this.flow,
      base = f.ground[f.cell(d.at.x, d.at.z)],
      crest = Math.min(base + MOST.high, d.crest + by);
    if (crest < d.crest + 0.05) return false;
    const row = this.dams.line(d.at.x, d.at.z, crest, 1.1, MOST.long);
    if (!row || this.dams.list.some(o => o !== d && o.row.some(c => row.includes(c)))) return false;
    // never so high that the water would stand over the rocks at the head of the valley
    if (crest > bedAt(-116) + 2.1) return false;
    this.dams.extend(d, row, crest);
    d.done = false;
    const xs = row.map(c => f.at(c)[0]);
    d.wide = (Math.max(...xs) - Math.min(...xs)) / 2;
    d.long = d.wide * 2;
    // a house whose floor gets wet is built up
    for (const l of this.lodges) l.y = Math.max(l.y, crest - 0.6);
    return true;
  }
  // Years nobody sees: what would be built in them stands, the pond is full, and the trees are down. fell as ever.
  years(n) {
    if (!this.#settle()) return;
    const d = this.dam,
      f = this.flow,
      finish = () => {
        for (const c of d.row) if (this.dams.short(c) > 0.02) this.dams.raise(c, this.dams.short(c));
        d.done = true;
        const above = f.cell(d.at.x, d.at.z - 2.5);
        f.fill(above, d.crest - 0.02);
        if (!this.lodge) {
          const l = this.#home();
          if (l) this.lodges.push(l);
        }
        for (const l of this.lodges) l.done = 1;
      };
    finish();
    for (let k = 0; k < n; k++) {
      this.year = 0;
      this.#spring();
      const was = this.rand;
      for (let t = 0; t < 1 + this.old / 2; t++) {
        const w = this.#wood({ x: d.at.x, z: d.at.z - 10, id: -1 });
        if (!w?.tree) break;
        this.fell(w.tree, { x: mid(w.tree.z), z: w.tree.z });
        w.tree.gone = true;
      }
      this.rand = was;
      finish();
    }
    this.logs = [];
    for (const b of this.list) Object.assign(b, { ...this.#pool(), mood: 'rest', wait: 10 + 30 * this.rand(), goal: null, log: null, tree: null, load: 0, spot: null }); // prettier-ignore
    this.news = `After ${this.age} years: ${this.list.length} beavers, ${this.lodges.length === 1 ? 'one lodge' : `${this.lodges.length} lodges`}`;
  }
  #go(b, to, dt, near = 0.5) {
    const d = Math.hypot(to.x - b.x, to.z - b.z),
      deep = this.deep(b.x, b.z) > SWIM;
    if (d < near) {
      b.v *= Math.exp(-dt * 6);
      return true;
    }
    let want = Math.atan2(-(to.x - b.x), -(to.z - b.z));
    // round a trunk rather than through it
    if (!deep)
      for (const t of this.trees(b.x, b.z, 1.6)) {
        const a = Math.atan2(-(t.x - b.x), -(t.z - b.z)),
          off = Math.atan2(Math.sin(want - a), Math.cos(want - a));
        if (Math.abs(off) < 1 && Math.hypot(t.x - to.x, t.z - to.z) > 1.2) want = a + (off < 0 ? -1.25 : 1.25);
      }
    const turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    b.yaw += Math.max(-3 * dt, Math.min(3 * dt, turn));
    const top = (deep ? 1.15 : b.load ? 0.6 : 0.85) * (b.mood === 'flee' ? 2.2 : 1) * (1 - 0.7 * Math.min(1, Math.abs(turn)));
    b.v += (Math.min(top, d * 1.5 + 0.1) - b.v) * (1 - Math.exp(-dt * 4));
    // never so long a step that it goes past
    const s = Math.min(b.v * dt, d);
    b.x -= Math.sin(b.yaw) * s;
    b.z -= Math.cos(b.yaw) * s;
    b.step += (s / 0.42) * Math.PI;
    return false;
  }
  #one(b, dt) {
    const p = this.person;
    b.tail = Math.max(0, b.tail - dt * 1.6);
    const h = this.deep(b.x, b.z);
    b.swim = h > SWIM;
    b.under += ((b.mood === 'flee' && h > 0.5 ? 1 : 0) - b.under) * (1 - Math.exp(-dt * 2.5));
    b.y = this.ground(b.x, b.z) + (b.swim ? h - 0.17 * b.size - 0.6 * b.under : 0);
    if (p && b.mood !== 'flee' && Math.hypot(p.x - b.x, p.z - b.z) < (p.still ? 4 : 8)) {
      // a slap of the tail tells the others, and all are gone under water
      this.onSound(b.swim ? 'slap' : 'run', b);
      b.tail = 1;
      for (const o of this.list)
        if (far(o, b) < 22 && o.mood !== 'flee') Object.assign(o, { mood: 'flee', wait: 9 + 5 * this.rand(), goal: this.#hide(o) });
    }
    switch (b.mood) {
      case 'flee':
        if (this.#go(b, b.goal, dt, 1)) b.v = 0;
        if ((b.wait -= dt) < 0) Object.assign(b, { mood: b.load ? 'carry' : 'think', goal: null, spot: null });
        return;
      case 'look': {
        // up the brook once, before anything is begun
        if ((b.wait -= dt) > 0) return;
        b.goal ??= { x: 0, z: this.from + 10 + b.id * 4 };
        b.goal.x = mid(b.z - 1);
        const on = { x: mid(Math.max(b.goal.z, b.z - 3)), z: Math.max(b.goal.z, b.z - 3) };
        this.#go(b, on, dt, 0.8);
        if (b.id === 0 && !this.dam && b.z < this.to - 30) this.#settle();
        if (this.dam) Object.assign(b, { mood: 'think', goal: null });
        else if (b.z < b.goal.z + 2) this.#settle();
        return;
      }
      case 'think': {
        b.v = 0;
        if (!this.dam && !this.#settle()) return void (b.mood = 'rest');
        const c = this.gap(this.dam),
          home = this.dam.done && (!this.lodge || this.lodges.some(l => l.done < 1));
        if (c === null && !home) return void Object.assign(b, { mood: 'rest', wait: 12 + 20 * this.rand(), goal: this.#pool() });
        // the nearest wood that is lying about, or else a tree
        const at = this.#wood(b);
        if (!at) return void Object.assign(b, { mood: 'rest', wait: 20, goal: this.#pool() });
        return void Object.assign(b, { mood: 'fetch', ...at });
      }
      case 'fetch': {
        const t = b.log ?? b.tree;
        if (!t || (b.log && b.log.left <= 0) || (b.tree && b.tree.gone)) return void Object.assign(b, { mood: 'think', log: null, tree: null });
        if (!this.#go(b, t, dt, b.tree ? 0.45 + b.tree.r : 0.7)) return;
        b.mood = b.tree ? 'gnaw' : 'cut';
        b.wait = b.tree ? 9 + 34 * b.tree.r : 3 + 2 * this.rand();
        return;
      }
      case 'gnaw':
        b.v = 0;
        b.yaw = Math.atan2(-(b.tree.x - b.x), -(b.tree.z - b.z));
        if (b.tree.gone) return void Object.assign(b, { mood: 'think', tree: null });
        if (((b.chew = (b.chew ?? 0) + dt) > 0.55) && dt < 0.2) {
          b.chew = 0;
          this.onSound('gnaw', b);
        }
        if ((b.wait -= dt) > 0) return;
        {
          const t = b.tree,
            left = this.fell(t, { x: mid(t.z), z: t.z });
          t.gone = true;
          const log = { x: t.x, z: t.z, left };
          this.logs.push(log);
          Object.assign(b, { mood: 'cut', tree: null, log, wait: 5 });
        }
        return;
      case 'cut':
        b.v = 0;
        if ((b.wait -= dt) > 0) return;
        if (b.log.left <= 0) return void Object.assign(b, { mood: 'think', log: null });
        b.log.left--;
        Object.assign(b, { mood: 'carry', log: null, load: 1, spot: null });
        return;
      case 'carry': {
        if (!this.dam) return void Object.assign(b, { mood: 'think', load: 0 });
        if (!b.spot) {
          const c = this.gap(this.dam);
          b.cell = c;
          if (c !== null) {
            const [x, z] = this.flow.at(c);
            b.spot = { x, z: z - 0.7 }; // from the pond's side
          } else if (this.dam.done) {
            if (!this.lodge) {
              const l = this.#home();
              if (l) this.lodges.push(l);
            }
            const l = this.lodges.find(o => o.done < 1);
            if (!l) return void Object.assign(b, { mood: 'rest', load: 0, wait: 10 });
            const a = this.rand() * 6.283;
            b.spot = { x: l.x + Math.cos(a) * 1.5, z: l.z + Math.sin(a) * 1.5 };
          } else return void Object.assign(b, { mood: 'rest', load: 0, wait: 6 });
        }
        if (!this.#go(b, b.spot, dt, 0.5)) return;
        Object.assign(b, { mood: 'set', wait: 1.6 });
        return;
      }
      case 'set':
        b.v = 0;
        if ((b.wait -= dt) > 0) return;
        if (b.cell !== null && b.cell !== undefined) {
          this.dams.raise(b.cell, Math.min(LOAD * (0.8 + 0.5 * this.rand()), Math.max(0, this.dams.short(b.cell)) + 0.04));
          this.onSound('set', b);
        } else if (this.lodge) {
          const l = this.lodges.find(o => o.done < 1) ?? this.lodge;
          l.done = Math.min(1, l.done + 1 / 26);
          if (l.done >= 1) this.news = 'At home in the lodge. They mend the dam when they hear water run';
        }
        Object.assign(b, { mood: 'think', load: 0, spot: null });
        return;
      default: // rest: float about
        if (b.goal && this.#go(b, b.goal, dt, 0.8)) b.goal = this.rand() < dt * 0.3 ? this.#pool() : b.goal;
        if ((b.wait -= dt) < 0) Object.assign(b, { mood: 'think', goal: null });
    }
  }
  #settle() {
    if (this.dam) return true;
    this.sites = this.survey();
    const s = this.sites[0];
    if (!s) {
      this.news = 'They find no place here that is worth a dam';
      return false;
    }
    this.dam = this.dams.lay('stick', s.row, s.crest);
    this.dam.at = { x: s.x, z: s.z };
    this.news = 'They have chosen a place and begin to build';
    return true;
  }
  #wood(b) {
    const at = this.dam.at,
      log = this.logs.filter(l => l.left > 0 && Math.abs(l.z - at.z) < 80).sort((p, q) => far(p, b) - far(q, b))[0];
    if (log) return { log, tree: null };
    let best = null,
      least = 1e9;
    const taken = this.list.map(o => o.tree);
    // thin ones by the water first; upstream, so that the wood can float down
    for (const t of this.trees(at.x, at.z - 14, this.reach + 6)) {
      if (t.gone || taken.includes(t)) continue;
      const dry = Math.abs(t.x - mid(t.z));
      if (dry > this.reach * 0.8) continue;
      const cost = dry + 0.5 * Math.hypot(t.x - at.x, t.z - at.z) + 60 * t.r;
      if (cost < least) {
        least = cost;
        best = t;
      }
    }
    return best && { tree: best, log: null };
  }
  #pool() {
    const at = this.dam?.at ?? { z: this.to };
    const z = at.z - 2 - (12 + (this.dam?.wide ?? 0)) * this.rand(),
      x = mid(z) + (3 + (this.dam?.wide ?? 0) * 0.9) * (this.rand() - 0.5);
    return this.deep(x, z) > SWIM ? { x, z } : { x: mid(z), z };
  }
  #hide(b) {
    let best = { x: mid(b.z), z: b.z },
      most = -1;
    for (let u = -24; u <= 24; u += 2) {
      const z = Math.max(this.from, Math.min(this.to, b.z + u)),
        q = { x: mid(z), z },
        away = this.person ? Math.hypot(q.x - this.person.x, q.z - this.person.z) : 9,
        s = Math.min(1.1, this.deep(q.x, z)) * 12 - far(q, b) * 0.35 + Math.min(14, away) * 0.5;
      if (s > most) {
        most = s;
        best = q;
      }
    }
    return best;
  }
  // The lodge: in the pond, not far above the dam, off the current, in water a beaver can dive in.
  #home() {
    const f = this.flow,
      at = this.dam.at;
    let best = null,
      most = -1e9;
    for (let z = at.z - 5; z > at.z - 26 - 9 * this.lodges.length; z -= SIZE)
      for (let x = mid(z) - 14; x < mid(z) + 14; x += SIZE) {
        const c = f.cell(x, z);
        if (c < 0 || f.h[c] < 0.4 || this.lodges.some(l => Math.hypot(l.x - x, l.z - z) < 9)) continue;
        const s = -Math.abs(f.h[c] - 0.65) * 3 - Math.hypot(...f.speed(c)) * 6 - Math.abs(at.z - 12 - z) * 0.06 + Math.min(4, Math.abs(x - mid(z))) * 0.4;
        if (s > most) {
          most = s;
          best = { x, z, y: f.ground[c], done: 0 };
        }
      }
    return best;
  }
  save() {
    return { lodges: this.lodges, logs: this.logs };
  }
}
