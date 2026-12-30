// What people run short of. Every place of base/trade.js has a larder of small everyday goods: they are made there or not, used every day, spoil, and
// are carried to the neighbours by hand. Out of what is missing come prices, and people who ask whoever walks by: for eggs, for fifteen fish, for a sword.
// Nothing here is a mission by itself. A new good is one line in GOODS, and from then on somewhere somebody lacks it.
//
// Others meet these needs too, and the needs end by themselves, so an ask is only there for a while.
//
// Kept in trade.s.needs, plain data:
//   has   { place: { good: how many } }
//   asks  { id, node, kind, name, day, until, ... } with `over` (the day) and `how` once it has ended: 'you', 'other', 'late'. kind:
//         'want'   n of good, for pay in coin; why: which reason, a number for whoever puts it into words
//         'guard'  somebody on a post who can't leave it, and is hungry
//         'dear'   a place that is short of grain and pays for it: pay is for each
//         'spite'  somebody who can't bear somebody else: foe their name, over: which quarrel, deed: what is to be done to them
//         'who'    foe wants to know who did it
//         'stray'  an animal has got out (raised by a game that has them), and holder: whoever has it by now
//         'key'    somebody has lost one. shed: what it opens (folk.js), which may be nothing much
//         who: the id of whoever asks (folk.js). Everything here is wanted by somebody who is there anyway.
//   post  { place: { until, fed } } what became of the guard: one who has eaten sees more, and one who hasn't goes home
import { hash } from './random.js';
import { Folk } from './folk.js';

// one, many: the words. coin: what one is worth where there is enough. use: how many somebody uses in a day. farm, town: how many a day a place makes
// that makes them at all, and share: how many places do. spoils: how much of it a day. asks: how many somebody wants at once.
export const GOODS = {
  eggs: { one: 'an egg', many: 'eggs', coin: 1, use: 0.06, farm: 5, town: 2, share: 0.6, spoils: 0.05, asks: [4, 6, 12] }, // prettier-ignore
  fish: { one: 'a fish', many: 'fish', coin: 2, use: 0.05, farm: 0, town: 5, share: 0.35, spoils: 0.15, asks: [3, 6, 15] }, // prettier-ignore
  tea: { one: 'a packet of tea', many: 'packets of tea', coin: 3, use: 0.02, farm: 2, town: 0, share: 0.2, spoils: 0.005, asks: [1, 2, 3] }, // prettier-ignore
  carrots: { one: 'a carrot', many: 'carrots', coin: 1, use: 0.08, farm: 8, town: 1, share: 0.55, spoils: 0.03, asks: [5, 8, 10] }, // prettier-ignore
  milk: { one: 'a jug of milk', many: 'jugs of milk', coin: 1, use: 0.05, farm: 6, town: 1, share: 0.5, spoils: 0.4, asks: [1, 2, 3] }, // prettier-ignore
  cheese: { one: 'a cheese', many: 'cheeses', coin: 4, use: 0.02, farm: 1.6, town: 0.5, share: 0.4, spoils: 0.01, asks: [1, 2, 3] }, // prettier-ignore
  onions: { one: 'an onion', many: 'onions', coin: 1, use: 0.06, farm: 6, town: 1, share: 0.5, spoils: 0.02, asks: [4, 6, 9] }, // prettier-ignore
  cabbages: { one: 'a cabbage', many: 'cabbages', coin: 1, use: 0.04, farm: 4, town: 1, share: 0.5, spoils: 0.04, asks: [1, 2, 4] }, // prettier-ignore
  honey: { one: 'a jar of honey', many: 'jars of honey', coin: 6, use: 0.01, farm: 0.6, town: 0.6, share: 0.25, spoils: 0, asks: [1, 1, 2] }, // prettier-ignore
  wax: { one: 'a cake of wax', many: 'cakes of wax', coin: 7, use: 0.008, farm: 0.4, town: 0.3, share: 0.25, spoils: 0, asks: [1, 1, 2] }, // prettier-ignore
  mushrooms: { one: 'a mushroom', many: 'mushrooms', coin: 1, use: 0.04, farm: 1, town: 5, share: 0.35, spoils: 0.2, asks: [6, 8, 10] }, // prettier-ignore
};
export const SMALL = Object.keys(GOODS),
  BULK = { food: 1, wood: 1 }; // what trade.js itself carries about, and what one of it is worth
export const some = (g, n) => (n === 1 ? GOODS[g].one : `${n} ${GOODS[g].many}`);
export const QUARRELS = 4,
  DEEDS = ['wheel', 'salt', 'tea'];
const SNACKS = ['eggs', 'cheese', 'carrots', 'fish'],
  KEEPS = 6, // days one that is over is still talked about
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Needs {
  constructor(trade) {
    this.trade = trade;
    this.people = new Folk(this);
    this.keyless = () => false; // (node) => true where a game has lost keys of its own
    this.known = new Map(); // from(): what a game knows about who makes what; the rest is a guess
    this.ask = () => null; // (node, kind) => { id, name } where a game knows the people of a place
  }
  // f(node) => { good: how many a day }, or null where it can't say. Several parts of a game may know something: hens here, gardens there.
  from(name, f) {
    this.known.set(name, f);
  }
  get s() {
    return (this.trade.s.needs ??= { has: {}, asks: [], next: 1, folk: {}, sheds: [], post: {} });
  }
  get day() {
    return this.trade.day;
  }
  r() {
    return this.trade.r('needs');
  }
  one(l) {
    return l[Math.floor(this.r() * l.length)];
  }
  folk(n) {
    const N = this.trade.s.nodes[n.id];
    return n.kind === 'city' ? 45 : N.folk; // of a city's thousand most see to themselves
  }

  // ---------------------------------------------------------------- the larder
  guess(n) {
    const k = Math.round(n.x) * 7 + Math.round(n.z),
      l = {};
    SMALL.forEach((g, i) => {
      const o = GOODS[g],
        v = n.kind === 'farm' ? o.farm : n.kind === 'town' ? o.town : 0;
      if (v && hash(k, i, 1601) < o.share) l[g] = v * (0.7 + 0.6 * hash(k, i, 1602));
    });
    return l;
  }
  // Everybody together makes a little more than everybody together uses, and it is never spread evenly: hens stop, nets come up empty, and a good week
  // here is a bad one there. So what is short, and where, keeps changing.
  made(n) {
    const { nodes } = this.trade.set;
    this.even ??= Object.fromEntries(
      SMALL.map(g => {
        const all = nodes.reduce((t, o) => t + (this.guess(o)[g] ?? 0), 0),
          used = nodes.reduce((t, o) => t + { city: 45, town: 40, farm: 8 }[o.kind], 0) * GOODS[g].use; // not how many there are now: this is worked out once
        return [g, all ? (used * (1.3 + 4 * GOODS[g].spoils)) / all : 0];
      }),
    );
    const l = this.guess(n),
      k = Math.round(n.x) * 7 + Math.round(n.z);
    SMALL.forEach((g, i) => {
      if (!l[g]) return;
      const week = Math.floor(this.day / 9 + hash(k, i, 1603));
      l[g] *= this.even[g] * (0.25 + 1.5 * hash(k + week * 131, i, 1604));
    });
    const sum = {};
    for (const f of this.known.values())
      for (const [g, m] of Object.entries(f(n) ?? {})) if (g in GOODS) sum[g] = (sum[g] ?? 0) + m;
    return Object.assign(l, sum);
  }
  of(id) {
    const { s, trade } = this;
    return (s.has[id] ??= Object.fromEntries(
      SMALL.map((g, i) => [g, ({ city: 45 }[trade.node[id].kind] ?? trade.node[id].folk ?? 8) * GOODS[g].use * 8 * hash(i, id.length, trade.s.seed ?? 1)]), // prettier-ignore
    ));
  }
  count(id, g) {
    return g in BULK ? this.trade.s.nodes[id].stock[g] : (this.of(id)[g] ?? 0);
  }
  put(id, g, n) {
    if (g in BULK) this.trade.s.nodes[id].stock[g] = Math.max(0, this.trade.s.nodes[id].stock[g] + n);
    else this.of(id)[g] = Math.max(0, this.count(id, g) + n);
  }
  // How near a place is to having enough: 1 is a week's worth.
  full(id, g) {
    const n = this.trade.node[id];
    return this.count(id, g) / (g in BULK ? (n.kind === 'city' ? 60 : 22) : Math.max(2, this.folk(n) * GOODS[g].use * 7)); // prettier-ignore
  }
  // What one is worth there today: from two thirds where there is plenty to three times as much where there is none.
  price(id, g) {
    const N = this.trade.s.nodes[id],
      full = this.full(id, g),
      dear = clamp(2.6 - 2 * full, 0.65, 2.6) + (g === 'food' ? 1.2 * N.hunger : 0);
    return (BULK[g] ?? GOODS[g].coin) * Math.min(3, dear);
  }
  // How many can be bought there: nobody sells their last ones.
  spare(id, g) {
    return Math.max(0, Math.floor(this.count(id, g) - (g in BULK ? 8 : 1)));
  }

  // ---------------------------------------------------------------- once a day
  dawn() {
    for (const n of this.trade.set.nodes) this.of(n.id); // what is in a larder does not wait until somebody looks
    const { trade, s } = this,
      { nodes } = trade.set;
    this.near ??= Object.fromEntries(
      nodes.map(n => [
        n.id,
        nodes
          .filter(o => o !== n)
          .sort((a, b) => Math.hypot(a.x - n.x, a.z - n.z) - Math.hypot(b.x - n.x, b.z - n.z))
          .slice(0, n.kind === 'city' ? 6 : 3)
          .map(o => o.id),
      ]),
    );
    for (const n of nodes) {
      const has = this.of(n.id),
        folk = this.folk(n),
        made = folk > 1 ? this.made(n) : {};
      for (const g of SMALL) {
        const o = GOODS[g];
        has[g] = Math.max(0, Math.min(160, (has[g] ?? 0) * (1 - o.spoils) + (made[g] ?? 0) * (0.6 + 0.8 * this.r()) - folk * o.use)); // prettier-ignore
        has[g] = Math.round(has[g] * 100) / 100;
        // what somebody carries over to the next place in a basket, when there is more there of a want than here
        const to = this.one(this.near[n.id]);
        if (has[g] > 1.5 && this.full(n.id, g) > this.full(to, g) * 1.4) {
          const k = Math.round(has[g] * 30) / 100;
          has[g] -= k;
          this.of(to)[g] = Math.round((this.of(to)[g] + k) * 100) / 100;
        }
      }
    }
    this.people.dawn();
    for (const a of s.asks) if (!a.over) this.#wait(a);
    s.asks = s.asks.filter(a => !a.over || this.day - a.over < KEEPS);
    for (const n of nodes) {
      if (n.kind === 'farm' || this.folk(n) < 7) continue;
      const here = s.asks.filter(a => a.node === n.id && !a.over);
      if (here.length < (n.kind === 'city' ? 4 : 2) && this.r() < 0.3) this.#rise(n, here);
      if (this.price(n.id, 'food') > 1.7 && !here.some(a => a.kind === 'dear') && this.r() < 0.5)
        this.#new(n, 'dear', 12, { good: 'food', n: 10 + 5 * Math.floor(5 * this.r()), pay: Math.max(2, Math.round(this.price(n.id, 'food') * 1.2)) }); // prettier-ignore
    }
  }
  // who: somebody of the place (folk.js), or whoever has nothing else on their mind
  #new(n, kind, days, o, who = null) {
    const { s, people } = this,
      busy = new Set(s.asks.filter(a => !a.over).flatMap(a => [a.who, a.foeId])),
      free = people.at(n.id).filter(p => !busy.has(p.id)),
      known = !who && kind !== 'guard' && kind !== 'dear' && this.ask(n, kind);
    if (known && busy.has(known.id)) return null;
    who ??= known || people.whose(free, { guard: 'guard', dear: 'leader' }[kind] ?? null);
    if (!who) return null;
    const a = { id: s.next++, node: n.id, kind, name: who.name, who: who.id, day: this.day, until: this.day + days, ...o }; // prettier-ignore
    if (kind === 'spite') {
      const foe = people.one(free.filter(p => p !== who));
      if (!foe) return null;
      a.foe = foe.name;
      a.foeId = foe.id;
    }
    s.asks.push(a);
    return a;
  }
  // Something has come up that a game knows of and this doesn't. Kept, and forgotten, like the others.
  raise(node, kind, days, o, who) {
    return this.#new(this.trade.node[node], kind, days, o, who);
  }
  // p has been robbed out of shed o, by the one with the id `thief`, and doesn't know it.
  robbed(o, p, thief) {
    return this.#new(this.trade.node[o.node], 'who', 9, { foe: null, deed: o.had?.[0] === 'grain' ? 'grain' : 'key', thief, shed: o.id, by: thief, pay: 5 }, p); // prettier-ignore
  }
  // Something is missing here. What, and who minds?
  #rise(n, here) {
    const { trade } = this,
      N = trade.s.nodes[n.id],
      has = kind => here.some(a => a.kind === kind),
      war = !!trade.s.war?.of.includes(N.side),
      robbed = N.lost && this.day - N.lost.day < 20,
      ways = [];
    for (const [v, g] of SMALL.map(g => [this.price(n.id, g) / GOODS[g].coin + 0.8 * this.r(), g])
      .sort((a, b) => b[0] - a[0])
      .slice(0, 3))
      // whatever there is least of
      if (v > 1.2 && !here.some(a => a.good === g)) ways.push([v - 0.6, () => this.want(n, g)]);
    if (!has('guard')) ways.push([1.3, () => this.#guard(n)]);
    if ((war || robbed) && !here.some(a => a.good === 'sword'))
      ways.push([
        1.4,
        () => this.#new(n, 'want', 9, { good: 'sword', n: 1, pay: 26, why: Math.floor(3 * this.r()) }),
      ]);
    if (!has('spite') && !has('who'))
      ways.push([1.5, () => this.#new(n, 'spite', 8, { quarrel: Math.floor(QUARRELS * this.r()), deed: this.one(DEEDS), pay: 8 + Math.floor(9 * this.r()) })]); // prettier-ignore
    if (!has('key') && !this.keyless(n)) ways.push([1.2, () => this.#key(n)]);
    let v = this.r() * ways.reduce((t, w) => t + w[0], 0);
    for (const [w, f] of ways) if ((v -= w) <= 0) return f();
    return null;
  }
  // Anybody can lose a key. What it opens is whatever they have: savings, grain, somebody else's things, or a shed with a chair in it.
  #key(n) {
    const { s, people } = this,
      busy = new Set(s.asks.filter(a => !a.over).map(a => a.who)),
      free = people.at(n.id).filter(p => !busy.has(p.id)),
      lock = free.filter(p => s.sheds.some(o => o.who === p.id && !o.over && o.holds !== 'savings')),
      p = people.one(lock.length && this.r() < 0.6 ? lock : free); // whoever goes to their shed every night loses a key sooner
    if (!p) return null;
    let o = s.sheds.find(o => o.who === p.id && !o.over);
    if (!o)
      s.sheds.push(
        (o = {
          id: s.next++,
          node: n.id,
          who: p.id,
          holds: 'nothing',
          n: 0,
          day: Math.floor(this.day),
          known: {},
        }),
      );
    return this.#new(
      n,
      'key',
      8,
      { shed: o.id, pay: 3 + Math.floor(4 * this.r()), why: Math.floor(3 * this.r()) },
      p,
    );
  }
  want(n, g) {
    const m = this.one(GOODS[g].asks);
    return this.#new(n, 'want', 4 + Math.floor(5 * this.r()), { good: g, n: m, pay: Math.max(3, Math.round(m ** 0.75 * this.price(n.id, g) * 1.6)), why: Math.floor(3 * this.r()) }); // prettier-ignore
  }
  #guard(n) {
    return this.#new(n, 'guard', 1.4, { any: SNACKS, good: this.one([...SNACKS, 'tea']), n: 1, pay: 2 + Math.floor(3 * this.r()), why: Math.floor(4 * this.r()) }); // prettier-ignore
  }
  // One more day, and nobody has come. Or somebody has.
  #wait(a) {
    const { trade } = this;
    if (a.taken) return this.day > a.until ? this.end(a, 'late') : null; // promised to the traveller: they wait as long as they can
    if (a.kind === 'stray') {
      // the animal is a real one: whoever raised this knows how it does
    } else if (a.kind === 'dear') {
      if (this.price(a.node, 'food') < 1.3) this.end(a, 'other');
    } else if (a.kind === 'spite') {
      if (a.did) return;
      if (this.r() < 0.08) {
        // they have done it themselves, in the night, and not very well
        a.by = a.name;
        this.spoil(a, a.name);
      }
    } else if (a.kind === 'key') {
      // anybody may see it lying there, and then it depends on who it is, and how they have been doing
      const o = this.people.shed(a.shed),
        here = this.people.at(a.node).filter(p => p.id !== a.who);
      if (!o || o.over) return this.end(a, 'late');
      if (!a.found && here.length && this.r() < 0.1) {
        const p = this.people.one(here);
        a.by = p.name;
        a.finder = p.id;
        a.did = this.people.meets(p, o, true);
        return a.over ? null : this.end(a, 'other');
      }
    } else if (a.kind === 'guard') {
      // nobody has thought of it. So he goes home to eat, and there is nobody on the road
      if (this.day - a.day > 1) {
        this.people.s.post[a.node] = { until: this.day + 1.5, fed: false };
        return this.end(a, 'late');
      }
      const p = this.people.at(a.node).find(p => p.id !== a.who && p.bread > 6 && p.care > 0.5); // somebody who has more than they need, and minds
      if (p && this.r() < 0.4) {
        p.bread--;
        this.fed(a);
        a.by = p.name;
        return this.end(a, 'other');
      }
    } else if (a.kind !== 'who') {
      // somebody from the next place has some to spare, and wants the money
      const g = a.good,
        k = g in GOODS && this.near[a.node].find(id => this.count(id, g) > a.n + 4);
      if (this.r() < (k ? 0.22 : 0.06)) {
        if (k) this.put(k, g, -a.n);
        a.by = trade.name('needs', [a.name]);
        a.from = k || null;
        return this.end(a, 'other');
      }
    }
    if (!a.over && this.day > a.until) this.end(a, 'late');
  }
  fed(a) {
    this.people.s.post[a.node] = { until: this.day + 3, fed: true };
  }
  end(a, how) {
    a.over = this.day;
    a.how = how;
    this.onEnd?.(a);
  }
  // What was asked for is handed over by the traveller. Gives back what it was worth.
  meet(a, n = a.n) {
    if (a.kind === 'dear') {
      this.put(a.node, 'food', n);
      const N = this.trade.s.nodes[a.node];
      N.hunger = Math.max(0, N.hunger - 0.01 * n);
      a.n -= n;
      if (a.n <= 0) this.end(a, 'you');
      return n * a.pay;
    }
    if (a.kind === 'guard') this.fed(a);
    this.end(a, 'you');
    const N = this.trade.s.nodes[a.node];
    if (N.loyal !== undefined) N.loyal = Math.min(1, N.loyal + 0.01);
    return a.pay;
  }
  // The foe of a quarrel has had something spoilt. They want to know by whom.
  spoil(a, by) {
    const n = this.trade.node[a.node];
    a.did = this.day;
    if (!a.by) a.by = by;
    this.end(a, by === 'you' ? 'you' : 'other');
    const w = this.#new(n, 'who', 7, { foe: a.name, quarrel: a.quarrel, deed: a.deed, by, pay: 6 }, this.people.person(a.foeId) ?? { id: a.foeId, name: a.foe }); // prettier-ignore
    w.at = a.foeAt;
    w.foeAt = a.at;
    return w;
  }
}
