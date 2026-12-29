// The ages of an island: towns, what they eat and trade, who rules whom, and what a realm does with what it can spare. No drawing.
// `new Ages(isle, seed)`, then step() once a year. Read `places`, `realms`, `events`.
//
// Towns are numbers here, not people one by one as in history/: a thousand years of a whole island have to pass while somebody watches.
// Rulers, prophets and the like are somebody. Nothing decides that there will be an empire, or what kind: see README.md, "What leads where".
import { hash, stream, clamp, exp, ln } from '../../history/sums.js';
import { given, family, placeName, peopleName, tongues } from '../../history/names.js';
import { COVER, Queue } from './isle.js';
import * as realms from './realms.js';
import * as minds from './minds.js';
const { min, max, sqrt, round, floor } = Math;
export { clamp, exp, ln, hash };

const FROM = ['the sea took their low islands', 'their wells failed three summers running', 'they lost a war', 'a sickness emptied their towns', 'they were driven out for their beliefs', 'their lord took every second child for his army'];
export const KNOWS = minds.KNOWS;
const has = (p, k) => (p.known >> minds.KNOW[k]) & 1;
export { has };

export class Ages {
  // placed: first landings at squares of somebody else's choosing, [{ at, name, n }], for the film "from birth to battle"
  constructor(isle, seed = 1, placed = []) {
    this.isle = isle;
    this.seed = seed;
    this.year = 0;
    this.places = [null];
    this.realms = [null];
    this.folks = [null];
    this.creeds = [null];
    this.people = [null]; // rulers, prophets, founders: those with a name
    this.events = [null];
    this.used = new Set();
    this.alive = [];
    this.holds = new Uint16Array(isle.N); // which place works a square
    this.region = new Uint16Array(isle.N); // which place a square is nearest to
    this.far = new Float32Array(isle.N).fill(99); // hours to it
    this.moved = []; // squares whose region changed since somebody last asked: [square, place]
    this.streams = {};
    this.sky = 1;
    this.dryness = 0;
    this.left = Object.fromEntries(['silver', 'iron'].map(k => [k, isle[k].map(() => (k === 'silver' ? 90000 : 1e9))])); // what is left in the ground
    this.rows = []; // the island as a whole, one a year
    this.tongues = tongues(this.c('folk'));
    this.#arrivals();
    placed.forEach((p, k) => (this.boats[k] = { year: 0, folk: k, ...p }));
  }
  c(k) {
    return (this.streams[k] ??= stream(this.isle.seed, this.seed, k));
  }
  log(kind, o = {}, why = [], w = 1) {
    const e = { id: this.events.length, year: this.year, kind, w, ...o, why: [...new Set(why.filter(Boolean))] };
    this.events.push(e);
    return e.id;
  }
  person(folk, o = {}) {
    const c = this.c('who'),
      female = o.female ?? c() < 0.35,
      t = this.folks[folk].tongue,
      p = {
        id: this.people.length, folk, female, name: given(t, female ? 1 : 0, hash(this.seed, 'who', this.people.length)), line: family(t, hash(this.seed, 'line', this.people.length)), born: this.year - (o.age ?? c.int(24, 45)), died: null,
        // what they are like, about -1 to 1: it leans what they do, it does not decide it
        bold: c.bell() / 2, vain: c.bell() / 2, pious: c.bell() / 2, keen: c.bell() / 2, just: c.bell() / 2, able: c.bell() / 2,
        ...o,
      }; // prettier-ignore
    this.people.push(p);
    return p;
  }
  // ------------------------------------------------------------------ who comes over the sea, and when
  #arrivals() {
    const c = this.c('folk'),
      l = (this.boats = [{ year: 0, folk: 0, n: 160 }]);
    l.push({ year: c.int(4, 14), folk: 1, n: 140 });
    const more = c.int(1, 3);
    for (let k = 0; k < more; k++) l.push({ year: c.int(25, 130), n: c.int(120, 300) });
    for (let y = 220; y < 3000; y += c.int(90, 260)) if (c() < 0.45) l.push({ year: y, n: c.int(200, 1400) });
  }
  folk() {
    const c = this.c('folk'),
      id = this.folks.length,
      tongue = this.tongues[(id - 1) % this.tongues.length];
    let name = peopleName(tongue, hash(this.seed, 'folk', id));
    for (let q = 1; this.folks.some(f => f?.name === name); q++) name = q > 8 ? 'New ' + name : peopleName(tongue, hash(this.seed, 'folk', id, q));
    this.folks.push({ id, name, tongue, since: this.year, from: FROM[(hash(this.seed, 'from') + 5 * id) % FROM.length], hue: c(), bold: c.bell() / 4, open: c.span(0.2, 0.9), pious: c.bell() / 4, keen: c.bell() / 4, craft: c.bell() / 4 });
    return id;
  }
  #land(b) {
    const { isle } = this,
      c = this.c('folk'),
      folk = b.folk ? (this.first ?? this.folk()) : this.folk();
    this.first ??= folk;
    const creed = this.folks[folk].creed ?? (this.folks[folk].creed = minds.oldWays(this, folk));
    // they follow the coast until they see a good place
    let best = b.at === undefined ? null : { i: b.at };
    for (let k = 0; k < 260 && b.at === undefined; k++) {
      const i = c.int(0, isle.N - 1);
      if (!isle.shore[i] || isle.shore[i] === 2 || !isle.dry[i]) continue;
      const v = (isle.rich[i] + (isle.fresh[i] ? 120 : 0)) * (0.7 + 0.6 * c()) * (this.far[i] > 1 ? 1 : 0.1);
      if (!best || v > best.v) best = { v, i };
    }
    if (!best) return;
    const why = this.log('arrive', { folk, n: b.n, text: this.folks[folk].from, at: best.i }, [], 3),
      host = b.at === undefined && this.far[best.i] < 1 ? this.places[this.region[best.i]] : null;
    if (host && host.end === null) {
      const strong = b.n * 0.3 > host.pop * 0.12 * (1 + host.wall);
      if (!strong || this.folks[folk].bold < 0) {
        this.settle(host, b.n, { [folk]: 1 }, { [creed]: 1 });
        this.log('welcome', { place: host.id, folk, n: b.n }, [why], 2);
      } else {
        realms.seize(this, host, folk, b.n, why);
      }
    } else {
      const p = this.found(best.i, b.n, { [folk]: 1 }, { [creed]: 1 }, 0, why);
      if (b.name) this.realms[p.realm].name = p.name = b.name;
    }
  }
  // Adds people to a place: how many, and which shares of them belong to which people and belief.
  settle(p, n, folks, creeds) {
    mix(p.folks, folks, n / (p.pop + n));
    mix(p.creeds, creeds, n / (p.pop + n));
    p.pop += n;
    p.folk = most(p.folks);
    p.creed = most(p.creeds);
  }
  // ------------------------------------------------------------------ places
  found(i, n, folks, creeds, mother = 0, why = 0) {
    const { isle } = this,
      id = this.places.length,
      folk = most(folks),
      by = this.person(folk),
      ruin = this.places.find(p => p && p.end !== null && isle.gap(p.at, i) < 0.8),
      p = {
        id, at: i, name: '', by: by.id, since: this.year, end: null, mother, pop: n, folks: { ...folks }, creeds: { ...creeds }, folk, creed: most(creeds),
        crop: 0, ditch: 0, wild: 0, cells: [], reach: [], next: 0, store: n * 0.5, coin: n * 0.2, income: 0, spent: 0, trade: 0, tolls: 0, crowd: 0.6, room: n, made: 0, fed: 1, was: n,
        links: [], close: [], ore: {}, court: 0, temple: 0, school: 0, fort: 0, wall: 0, works: 0, known: mother ? this.places[mother].known : 0, dread: 0.1, loyal: 0.75, realm: 0, hours: 0, ruled: this.year, peak: n, sick: 0, great: 0, order: 0, sold: 0,
      }; // prettier-ignore
    p.name = placeName(this.folks[folk].tongue, ruin && hash(id) % 2 ? 'ruin' : isle.look(i), by.name, hash(this.seed, 'place', id), this.used);
    this.used.add(p.name);
    for (const k of ['iron', 'stone', 'salt', 'silver']) isle[k].forEach((j, q) => isle.gap(i, j) < 4 && (p.ore[k] = q + 1));
    this.places.push(p);
    this.alive.push(p);
    p.event = this.log(why && !mother ? 'landed' : 'found', { place: id, by: by.id, from: mother, n, folk, ruin: ruin?.id ?? 0 }, [why, ruin?.fell], 1 + (this.alive.length < 6 ? 1 : 0));
    // who lives how far away, which ground is theirs to work, and which ground is called after them
    const cells = [],
      met = [];
    isle.walk(i, 9, (j, h) => {
      if (h < 2.2 && isle.worth(j) > 0.3) cells.push(j, h);
      if (h < 3 && isle.dry[j] && h < this.far[j]) {
        this.far[j] = h;
        this.region[j] = id;
        this.moved.push(j, id);
      }
      const q = this.seat?.get(j);
      if (q && q !== p) {
        const way = isle.way(j);
        // not through another town: that one is their neighbour
        if (!way.slice(2, -2).some(k => met.some(m => m.at !== p.at && isle.gap(m.at, k) < 0.5))) this.#link(p, q, h, way);
        met.push(q);
      }
      return met.length >= 9;
    }, this.sail());
    (this.seat ??= new Map()).set(i, p);
    const l = [];
    for (let k = 0; k < cells.length; k += 2) l.push([(isle.worth(cells[k]) + 0.5 * isle.ditch[cells[k]]) * (1 - 0.36 * cells[k + 1]), cells[k], cells[k + 1]]);
    l.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    p.reach = l.filter(a => a[0] > 0.25).map(a => a[1]);
    p.hour = l.filter(a => a[0] > 0.25).map(a => a[2]);
    this.#claim(p);
    const m = this.places[mother];
    // a daughter town answers to its mother's ruler if that ruler is near enough, and strong enough, to say so
    const r = this.realms[m?.realm];
    if (r && r.rule !== 'elders' && this.c('go')() < 0.12 + 0.35 * min(1, r.force / 160) + 0.2 * !!r.titled - 0.035 * (m.hours + (m.links.find(l => l.to === p)?.l.hours ?? 6))) realms.join(this, p, r, 0.72);
    else realms.free(this, p, p.event);
    return p;
  }
  #link(a, b, hours, way) {
    if (a.links.some(l => l.to === b)) return;
    let wet = 0;
    for (const i of way) wet += this.isle.dry[i] ? 0 : 1;
    const l = { a, b, hours, way, wet: wet / way.length, vol: 0, road: 0, wear: 0 };
    a.links.push({ to: b, l });
    b.links.push({ to: a, l });
  }
  sail() {
    return this.boatsKnown ? 0.6 : 1;
  }
  // how long a stretch takes now: a road is quicker than a path, a ship than a raft
  hours(l) {
    const land = [1, 0.75, 0.55][l.road];
    return l.hours * (l.wet * (this.boatsKnown ? 0.65 : 1) + (1 - l.wet) * land);
  }
  #claim(p) {
    const { isle } = this;
    // as far as people walk to a field: a town's people go further than a hamlet's
    const furthest = 0.5 + 0.22 * ln(1 + p.pop / 60),
      want = p.pop * 1.12 + p.order;
    let k = 0,
      had = this.harvest(p, 1);
    const room = p.pop * 1.9; // nobody works more ground than they have hands for
    for (; p.next < p.reach.length && had < want && had < room && k < 60; p.next++) {
      const i = p.reach[p.next];
      if (this.holds[i] || p.hour[p.next] > furthest) {
        if (p.hour[p.next] > furthest) (p.later ??= []).push(p.next);
        continue;
      }
      this.#work(p, i);
      had = this.harvest(p, 1);
      k++;
    }
    if (p.next >= p.reach.length && p.later?.length && had < want && furthest > (p.tried ?? 0) + 0.12) {
      p.tried = furthest;
      const l = p.later;
      p.later = [];
      for (const q of l) {
        if (p.hour[q] <= furthest && !this.holds[p.reach[q]] && this.harvest(p, 1) < want) this.#work(p, p.reach[q]);
        else p.later.push(q);
      }
    }
  }
  #work(p, i) {
    const { isle } = this;
    this.holds[i] = p.id;
    p.cells.push(i);
    p.crop += isle.crop[i];
    p.ditch += isle.ditch[i];
    p.wild += isle.wild[i];
  }
  // What its ground feeds, as well as people know how to work it.
  harvest(p, sky) {
    const plough = 1 + 0.25 * has(p, 'plough') + 0.22 * has(p, 'rotation') + 0.1 * has(p, 'mills') + 0.06 * has(p, 'stars') + 0.12 * has(p, 'engines');
    return (p.crop * plough + (has(p, 'ditches') ? p.ditch : 0)) * sky + p.wild * (1 + 0.15 * has(p, 'ships'));
  }
  shut(p, why = 0) {
    p.end = this.year;
    for (const i of p.cells) this.holds[i] = 0;
    this.seat.delete(p.at);
    this.alive.splice(this.alive.indexOf(p), 1);
    p.fell = this.log('ruin', { place: p.id, n: round(p.peak) }, [why], p.peak > 1500 ? 3 : 1);
    realms.leave(this, p);
    // those who went through it now go past it
    for (const { to } of p.links) to.links.splice(to.links.findIndex(l => l.to === p), 1);
    const l = p.links.filter(l => l.to.end === null);
    for (let a = 0; a < l.length; a++)
      for (let b = a + 1; b < l.length; b++) {
        const A = l[a],
          B = l[b];
        if (A.to.links.some(x => x.to === B.to) || this.isle.gap(A.to.at, B.to.at) > 9 || A.to.links.length > 8) continue;
        const go = q => (q.l.a === q.to ? q.l.way : [...q.l.way].reverse()); // from there to here
        this.#link(A.to, B.to, A.l.hours + B.l.hours, [...go(A), ...[...go(B)].reverse().slice(1)]);
      }
    // its ground is called after whoever is next
    for (const { to } of l)
      this.isle.walk(to.at, 3, (j, h) => {
        if (!this.isle.dry[j] || (this.region[j] !== p.id && this.far[j] <= h)) return;
        this.region[j] = to.id;
        this.far[j] = h;
        this.moved.push(j, to.id);
      });
  }
  // ------------------------------------------------------------------ a year
  step() {
    this.year++;
    this.#weather();
    for (const b of this.boats) if (b.year === this.year || (b.year === 0 && this.year === 1)) this.#land(b);
    const l = [...this.alive];
    this.#near(l);
    this.#trade(l);
    this.#eat(l);
    minds.year(this);
    realms.year(this);
    this.#live(l);
    this.#plague();
    this.#pioneers();
    this.#row();
  }
  #weather() {
    const c = this.c('sky');
    this.dryness = 0.45 * this.dryness + 0.55 * c.bell(); // good and bad years come in runs
    this.sky = clamp(1 - 0.1 * this.dryness * (this.dryness > 0 ? 1.5 : 0.7), 0.5, 1.12);
    if (this.sky < 0.76 && this.alive.length > 5) this.drought = this.log('drought', { n: round((1 - this.sky) * 100) }, [], 1);
  }
  // Which towns one trades with, and through which: a fifth of the island is looked over each year.
  #near(l) {
    for (const p of l) {
      if (p.close.length && (p.id + this.year) % 5) continue;
      const d = new Map([[p, 0]]),
        done = new Set(),
        from = new Map(),
        heap = new Queue();
      heap.put(0, p);
      p.close = [];
      while (heap.size && p.close.length < 26) {
        const h = heap.k[0],
          q = heap.take();
        if (done.has(q)) continue;
        done.add(q);
        if (q !== p) p.close.push({ to: q, h, by: from.get(q) });
        for (const { to, l: k } of q.links) {
          const v = h + this.hours(k) + 0.15;
          if (v < 22 && !(d.get(to) <= v)) {
            d.set(to, v);
            from.set(to, { q, k });
            heap.put(v, to);
          }
        }
      }
      p.by = from;
    }
  }
  #trade(l) {
    for (const p of l) {
      p.tolls = 0;
      p.trade = 0;
      for (const { l: k } of p.links) if (k.a === p) k.vol = 0;
    }
    for (const p of l) {
      // how much there is to buy and sell within reach
      let market = 0;
      const deals = [];
      for (const { to, h } of p.close) {
        if (to.end !== null) continue;
        const f = this.friendly(p, to),
          v = (sqrt(p.pop * to.pop) / (6 + h * h * 0.7)) * f;
        market += (to.pop * f) / (4 + h * h * 0.5);
        if (v > 1) deals.push([to, v, h]);
      }
      p.market = market;
      deals.sort((a, b) => b[1] - a[1]);
      for (const [to, v] of deals.slice(0, 8)) {
        p.trade += v;
        for (let q = to; q !== p; ) {
          const e = p.by.get(q);
          if (!e || e.k.a.end !== null || e.k.b.end !== null) break;
          e.k.vol += v;
          q = e.q;
          if (q !== p) q.tolls += v * 0.035;
        }
      }
    }
    for (const p of l)
      for (const { l: k } of p.links) {
        if (k.a !== p) continue;
        // feet make a road, and grass takes back one that nobody uses
        k.wear += (k.vol - k.wear) * 0.05;
        if (k.road < 1 && k.wear > 45) k.road = 1;
        else if (k.road === 1 && k.wear < 12) k.road = 0;
      }
  }
  friendly(a, b) {
    if (a.realm === b.realm) return 1.2;
    const A = this.realms[a.realm];
    return A.wars.some(w => w.a === b.realm || w.b === b.realm) ? 0.15 : a.creed !== b.creed ? 0.8 : 1;
  }
  #eat(l) {
    for (const p of l) {
      if ((p.id + this.year) % 3 === 0) this.#claim(p);
      const hands = p.pop * 0.52,
        tools = 2.75 * (1 + 0.12 * has(p, 'steel') + 0.22 * has(p, 'plough') + 0.1 * has(p, 'mills') + 0.45 * has(p, 'engines')), // how many a pair of hands in the fields feeds
        local = clamp(1 - 0.05 * p.dread * 0, 0.9, 1),
        could = this.harvest(p, this.sky) * local,
        want = p.pop * 1.15 + p.order,
        made = min(could, hands * 0.94 * tools, want);
      p.made = made;
      p.free = max(0, hands - made / tools); // hands not needed in the fields
      // crafts pay where there are many to sell to
      const reach = clamp(0.35 + 0.17 * ln(1 + p.market / 40), 0.3, 1.7),
        skill = 1 + 0.15 * has(p, 'steel') + 0.2 * has(p, 'mills') + 0.12 * has(p, 'lenses') + 0.8 * has(p, 'engines') + 0.12 * this.folks[p.folk].craft;
      p.craft = min(p.free, 30 + (0.12 * p.market + 0.5 * p.trade) * skill + p.spent) * reach * skill;
      let mine = 0;
      if (p.ore.silver && this.left.silver[p.ore.silver - 1] > 0 && p.pop > 150) {
        mine = min(260, p.free * 0.5) * 1.4;
        this.left.silver[p.ore.silver - 1] -= mine;
        if (this.left.silver[p.ore.silver - 1] <= 0) p.mined = this.log('mine', { place: p.id }, [], 2);
      }
      if (p.ore.iron) mine += min(90, p.free * 0.25) * 0.8;
      if (p.ore.salt) mine += min(70, p.free * 0.25) * 0.9;
      p.mine = mine;
      p.income = p.craft + mine + p.tolls;
      const grain = this.realms[p.realm].seat === p ? (this.realms[p.realm].grain ?? 0) : 0;
      p.store = min(p.store * 0.9 + made + grain - p.pop, p.pop * (0.7 + 0.5 * has(p, 'letters')));
      p.sells = max(0, p.store - p.pop * 0.12);
      p.sold = 0;
      p.asked = 0;
    }
    // who lacks bread buys it where the way is short, as long as there is money
    for (const p of [...l].sort((a, b) => b.coin - a.coin || a.id - b.id)) {
      p.bought = 0;
      p.coin = p.coin * 0.94 + p.income + p.spent; // the realm's own people eat here too, and pay
      if (p.store < 0) {
        const lack = -p.store;
        let got = 0;
        for (const { to, h } of p.close) {
          if (got >= lack || h > 16) break;
          if (to.end !== null || to.sells < 1) continue;
          const f = this.friendly(p, to);
          if (f < 0.5) continue;
          // within a realm the ruler's town gets its bread cheaper: part of it is owed anyway
          const price = (0.75 + 0.055 * h) * (p.realm === to.realm && this.realms[p.realm].seat === p ? 0.6 : 1);
          if (p.coin > price) to.asked += (lack - got) / (3 + h);
          const n = min(lack - got, to.sells * 0.75, p.coin / price);
          if (n <= 0) continue;
          got += n;
          to.sells -= n;
          to.store -= n;
          to.sold += n;
          p.coin -= n * price;
          to.coin += n * price * 0.7;
        }
        p.bought = got;
        p.fed = clamp(1 - (lack - got) / p.pop, 0.2, 1);
        p.store = 0;
      } else p.fed = 1;
    }
    // what others would have bought is worth ploughing for next year
    for (const p of l) p.order += (min(p.pop * 1.2, p.sold * 1.05 + p.asked) - p.order) * 0.25;
  }
  #live(l) {
    const c = this.c('life');
    for (const p of l) {
      if (p.end !== null) continue;
      // how many could live here, by its own ground and by what it earns
      const room = max(0, this.ground(p) - p.made / this.sky),
        can = (p.room = p.made / this.sky + room * 0.7 + (p.income + p.spent + min(p.coin * 0.04, p.pop * 0.2)) * 0.72);
      p.crowd = p.pop / max(20, p.fed < 0.97 ? min(can, p.pop * p.fed) : can);
      const town = 0.0042 * ln(1 + p.pop / 1300) * (has(p, 'water') ? 0.45 : 1) * (has(p, 'remedies') ? 0.8 : 1);
      let r = 0.0175 * (1 - max(0, p.crowd) ** 2.2);
      r = clamp(r, -0.025, 0.0175) - town;
      if (p.fed < 0.94) {
        const dead = (0.94 - p.fed) * 0.3;
        r -= dead;
        p.dread = min(1, p.dread + dead * 1.8);
        if (dead > 0.05 && p.pop > 400) {
          if (!(p.lean > this.year - 15)) p.famine = this.log('famine', { place: p.id, n: round(dead * p.pop) }, [this.sky < 0.8 ? this.drought : 0], p.pop > 4000 ? 2 : 1);
          p.lean = this.year;
        }
      }
      p.pop *= 1 + r;
      p.dread *= 0.975;
      p.sick = max(0, p.sick - 0.12);
      p.was += (p.pop - p.was) * 0.05;
      p.peak = max(p.peak, p.pop);
      // and people go where there is work and bread
      if (p.crowd > 0.55 && p.pop > 30) {
        let best = null;
        for (const { to, h } of p.close) {
          if (to.end !== null || to.crowd > p.crowd - 0.08 || this.friendly(p, to) < 0.5) continue;
          const v = ((p.crowd - to.crowd) * max(1, to.room - to.pop)) / (4 + h);
          if (!best || v > best.v) best = { v, to };
        }
        if (best) {
          const n = min(p.pop * 0.06 * min(1, p.crowd - best.to.crowd), 0.2 * max(0, best.to.room - best.to.pop));
          if (n > 0.5) {
            p.pop -= n;
            this.settle(best.to, n, p.folks, p.creeds);
          }
        }
      }
      if (p.pop < 14 || (p.pop < 45 && c() < 0.03)) {
        const to = p.links.filter(l => l.to.end === null).sort((a, b) => a.to.crowd - b.to.crowd)[0]?.to;
        if (to) this.settle(to, p.pop, p.folks, p.creeds);
        this.shut(p, p.lean > this.year - 30 ? p.famine : p.hurt);
      }
    }
  }
  ground(p) {
    // what it could still plough: guessed from the next free squares
    if (p.next >= p.reach.length) return p.made / this.sky;
    const per = p.cells.length ? (p.made / this.sky) / p.cells.length : 2;
    let free = 0;
    for (let k = p.next; k < min(p.reach.length, p.next + 60); k += 3) if (!this.holds[p.reach[k]]) free += 3;
    return p.made / this.sky + free * per * 0.8;
  }
  #plague() {
    const c = this.c('plague');
    let all = 0,
      ways = 0;
    for (const p of this.alive) {
      all += p.pop;
      ways += p.trade;
    }
    if (c() < 0.001 + 0.004 * min(1, all / 30000) + 0.005 * min(1, ways / 12000)) {
      // it comes with goods, so to the busiest first
      const from = [...this.alive].sort((a, b) => b.trade + b.pop / 20 - a.trade - a.pop / 20)[c.int(0, 5)] ?? this.alive[0],
        kills = 0.07 + 0.3 * c() ** 2;
      if (from.pop > 450) this.ill = { kills, id: this.log('plague', { place: from.id, n: 0 }, [], 3), on: new Map([[from, 0]]), had: new Set([from]) };
    }
    const i = this.ill;
    if (!i) return;
    for (const p of i.on.keys()) {
      i.on.delete(p);
      if (p.end !== null) continue;
      const dead = p.pop * i.kills * (0.7 + 0.6 * c()) * (has(p, 'remedies') ? 0.45 : 1) * (has(p, 'water') ? 0.8 : 1) * min(1, 0.5 + p.pop / 1500);
      p.pop -= dead;
      this.events[i.id].n += round(dead);
      p.dread = min(1, p.dread + 1.6 * (dead / p.pop));
      p.sick = 1;
      p.hurt = i.id;
      for (const { to, l } of p.links) if (!i.had.has(to) && to.end === null && c() < 0.25 + l.vol / 60) (i.on.set(to, 1), i.had.add(to));
    }
    if (!i.on.size) this.ill = null;
  }
  // Those without land go and look for some; a few go because nobody else has been there yet.
  #pioneers() {
    const c = this.c('go'),
      { isle } = this;
    if (this.alive.length > 640) return;
    for (const p of [...this.alive]) {
      if (p.pop < 95 || c() > (p.crowd > 0.82 ? 0.075 : p.crowd > 0.6 ? 0.02 : 0.006) * (p.barren > this.year ? 0.04 : 1)) continue;
      const n = min(p.pop * 0.35, c.int(35, 90) + p.pop * 0.02),
        sail = this.sail();
      let best = null;
      const km = has(p, 'ships') ? 7 : 4 + 2 * c();
      isle.walk(p.at, km, (i, h) => {
        if (h < 0.7 || !isle.dry[i] || (i & 1) || this.far[i] < 0.62) return;
        if (!isle.fresh[i] && !(has(p, 'water') && isle.crop[i] > 2)) return;
        let v = isle.rich[i] * (0.8 + 0.4 * (hash(i, this.year) / 4294967296)) + (isle.shore[i] ? 25 : 0) + (isle.river[i] > 40 ? 40 : 0);
        for (const [k, w] of [['iron', 90], ['salt', 90], ['silver', 160], ['stone', 25]]) for (const j of isle[k]) if (isle.gap(i, j) < 2.5) v += w; // prettier-ignore
        if (this.far[i] < 1.3) v *= 0.4 + 0.46 * this.far[i];
        v -= h * 9 + isle.steep(i) * 500;
        if (v > (best?.v ?? 62)) best = { v, i };
      }, sail);
      if (!best) {
        p.barren = this.year + 60;
        continue;
      }
      // enough of the good ground there must still be free
      let free = 0;
      for (const [x, y] of isle.disk) {
        const j = isle.off(best.i, x, y);
        if (j >= 0 && !this.holds[j]) free += isle.worth(j);
      }
      if (free < 55) {
        p.barren = this.year + 40;
        continue;
      }
      p.pop -= n;
      this.found(best.i, n, p.folks, p.creeds, p.id, p.crowd > 0.82 ? p.lean > this.year - 10 && p.famine : 0);
    }
  }
  #row() {
    let all = 0,
      top = null;
    for (const p of this.alive) {
      all += p.pop;
      if (!top || p.pop > top.pop) top = p;
    }
    let first = null,
      many = 0;
    for (const r of this.realms) {
      if (!r || r.end !== null) continue;
      r.pop = r.places.reduce((s, p) => s + p.pop, 0);
      many++;
      if (!first || r.pop > first.pop) first = r;
    }
    this.pop = all;
    this.rows.push({ year: this.year, pop: round(all), places: this.alive.length, top: top?.id ?? 0, topPop: round(top?.pop ?? 0), first: first?.id ?? 0, share: first ? first.pop / all : 0, realms: many, sky: this.sky });
  }
}
export const most = o => {
  let b = 0;
  for (const k in o) if (!b || o[k] > o[b]) b = +k;
  return b;
};
export function mix(a, b, w) {
  for (const k in a) a[k] *= 1 - w;
  for (const k in b) a[k] = (a[k] ?? 0) + b[k] * w;
  for (const k in a) if (a[k] < 0.004) delete a[k];
  let s = 0;
  for (const k in a) s += a[k];
  for (const k in a) a[k] /= s;
}
export { COVER, given, family, sqrt, floor };
