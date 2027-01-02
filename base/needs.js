// What people run short of. Every place of base/trade.js has a larder of small everyday goods: they are made there or not, used every day, spoil, and
// are carried to the neighbours by hand. Out of what is missing come prices, and people who ask whoever walks by: for eggs, for fifteen fish, for a sword.
// Nothing here is a mission by itself. A new good is one entry in everyday.js, and from then on somewhere somebody lacks it, and somewhere somebody has
// too many of it.
//
// Others meet these needs too, and the needs end by themselves, so an ask is only there for a while.
//
// Kept in trade.s.needs, plain data:
//   has   { place: { good: how many } }
//   asks  { id, node, kind, name, day, until, ... } with `over` (the day) and `how` once it has ended: 'you', 'other', 'late'. kind:
//         'want'   n of good, for pay in coin; why: which reason, a number for whoever puts it into words. dir: which way it turns (turn() below),
//                  absent for 'lack'; e: the deed that made it so; to: the other place; foe, foeId: whoever moved it; held: what is set aside for it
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
import { because } from './ledger.js';
import { GOODS, SMALL, SNACKS, WISHES, some } from './everyday.js';
import { Befalls } from './befalls.js';

export { GOODS, SMALL, some }; // the goods themselves are in everyday.js
export const BULK = { food: 1, wood: 1 }; // what trade.js itself carries about, and what one of it is worth
export const QUARRELS = 4,
  DEEDS = ['wheel', 'salt', 'tea'];
// What a deed about a good can mean for an ask, and to whom (turn() below). Each is read from the deed alone.
export const DIRS = ['lack', 'spare', 'carry', 'back', 'find', 'hush'];
const KEEPS = 6, // days one that is over is still talked about
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Needs {
  constructor(trade) {
    this.trade = trade;
    this.people = new Folk(this);
    this.befalls = new Befalls(this);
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
      if (o.from && !n.gives?.includes(o.from)) return;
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
        if (GOODS[g].from) return [g, 1]; // as much as the water there has, however many would like some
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
          this.of(to)[g] = Math.round((this.count(to, g) + k) * 100) / 100;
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
    this.befalls.dawn();
  }
  // How many asks a place has open, and may have: two, in a city four, and one more for something that has happened there (more: 1).
  #room(id, more = 0) {
    return this.s.asks.filter(a => a.node === id && !a.over).length < (this.trade.node[id].kind === 'city' ? 4 : 2) + more; // prettier-ignore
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
    if (kind === 'spite' && !a.foeId) {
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
    // whatever there is least of
    for (const [v, g] of SMALL.map(g => [this.price(n.id, g) / GOODS[g].coin + 0.8 * this.r(), g])
      .sort((a, b) => b[0] - a[0])
      .slice(0, 3))
      if (v > 1.2 && !here.some(a => a.good === g)) ways.push([v - 0.6, () => this.want(n, g)]);
    // and whatever there is so much of that it is cheap, and more than anybody here will eat before it goes off
    const [cheap, g] = SMALL.map(g => [GOODS[g].coin / this.price(n.id, g) - 0.4 * this.r(), g]).sort((a, b) => b[0] - a[0])[0]; // prettier-ignore
    if (cheap > 1 && !here.some(a => a.good === g) && this.spare(n.id, g) >= 2 * GOODS[g].asks[2])
      ways.push([2.2, () => this.turn(null, { dir: 'spare', node: n.id, good: g })]);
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
    return this.#new(n, 'guard', 1.4, { any: [...SNACKS], good: this.one(WISHES), n: 1, pay: 2 + Math.floor(3 * this.r()), why: Math.floor(4 * this.r()) }); // prettier-ignore
  }
  // One more day, and nobody has come. Or somebody has.
  #wait(a) {
    const { trade } = this;
    if (a.taken) return this.day > a.until ? this.end(a, 'late') : null; // promised to the traveller: they wait as long as they can
    // whoever asked has gone to sea since, or is dead: nobody is waiting for it any more
    if (a.kind !== 'wild' && a.who && trade.residents.at(a.node) && !this.people.person(a.who)) return this.end(a, 'late'); // prettier-ignore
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
    } else if (a.kind === 'want' && a.dir) {
      if (this.#turns(a)) return;
    } else if (a.kind !== 'who') {
      // somebody from the next place has some to spare, and wants the money
      const g = a.good,
        k = g in GOODS && this.near[a.node].find(id => this.count(id, g) > a.n + 4);
      if (this.r() < (k ? 0.22 : 0.06)) {
        if (k) this.put(k, g, -a.n);
        const p = k && this.people.one(this.people.at(k)); // somebody of that place, where it has people; else a name
        a.by = p?.name ?? trade.name('needs', [a.name]);
        if (p && a.e) a.byId = p.id; // for the deed that says so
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
    if (a.kind === 'want') this.#ended(a, how);
    this.onEnd?.(a);
  }

  // ---------------------------------------------------------------- one ask for a thing, and which way it turns
  // An ask for a good is made of the good, who has it, who lacks it, and the deed that made it so (e, or nothing where it is only the price). Which
  // way it turns is read from those alone, not from a list of errands:
  //   lack   whoever lacks it asks for some                           (a price, or a deed that took it from them)
  //   spare  whoever has too many asks for somebody who will take them (the price, needs.spare, or some that went off)
  //   carry  whoever gives it asks for somebody to carry it            (a gift set aside: 'gave away' with `carry`)
  //   back   whoever it was taken from asks for it back               (taken, and it is known by whom)
  //   find   whoever finds it gone asks who it was                    (gone, unseen: taken or given, they cannot tell)
  //   hush   whoever moved it unseen asks that nobody be told
  // o: { dir, node, good, n, who } where there is no deed, or to choose one of the ways a deed has. Gives the ask, or null.
  turn(e, o = {}) {
    const l = e ? this.ways(e) : [o];
    const w = (o.dir && l.find(w => w.dir === o.dir)) || l[Math.floor(this.r() * l.length)];
    if (!w || !this.trade.node[w.node] || !this.#room(w.node, e ? 1 : 0)) return null;
    const g = w.good ?? e?.what,
      G = GOODS[g];
    if (!G || !SMALL.includes(g)) return null;
    if (w.dir === 'spare' && this.spare(w.node, g) < 2) return null;
    const price = this.price(w.node, g),
      n = Math.max(1, Math.round(w.dir === 'spare' ? Math.min(this.spare(w.node, g), 2 * G.asks[2]) : (w.n ?? e?.n ?? this.one(G.asks)))), // prettier-ignore
      pay = {
        lack: Math.max(3, Math.round(n ** 0.75 * price * 1.6)),
        spare: Math.round(n * G.coin * 0.8), // what they want back for them: the rest is whoever sells them
        carry: Math.max(2, Math.round(n * G.coin * 0.3)),
        back: Math.max(3, Math.round(n ** 0.75 * price * 1.2)),
        find: 4 + Math.floor(4 * this.r()),
        hush: 3 + Math.floor(5 * this.r()),
      }[w.dir],
      days = { lack: 4 + Math.floor(5 * this.r()), spare: 6, carry: 5, back: 7, find: 9, hush: 9 }[w.dir],
      who = w.who ? this.people.person(w.who) : w.not ? this.people.one(this.people.at(w.node).filter(p => p.id !== w.not)) : null, // prettier-ignore
      a = this.#new(this.trade.node[w.node], 'want', days, { good: g, n, pay, ...(w.dir === 'lack' && !e && { why: Math.floor(3 * this.r()) }), ...(w.dir !== 'lack' && { dir: w.dir }), ...(e && { e: e.id }), ...(w.to && { to: w.to }), ...(w.foeId && { foeId: w.foeId, foe: w.foe }) }, who && !who.gone ? who : null); // prettier-ignore
    if (!a) return null;
    // what has to go somewhere is set aside for it
    if (w.dir === 'spare') this.put(a.node, g, -(a.held = Math.min(n, this.spare(a.node, g))));
    if (w.dir === 'carry') a.held = n;
    return a;
  }
  // The ways a deed about a good can turn, and where, and whose: [{ dir, node, who, to, foeId, foe }]. Taken and given look the same to whoever
  // finds them gone (`quiet`): they ask who it was. Who moved it knows, and asks that nobody be told.
  ways(e) {
    const g = e.what;
    if (e.kind === 'changed the pot') return [{ dir: 'lack', node: e.node, good: e.of }]; // the cook wants it back
    if (!(g in GOODS)) return [];
    const moved = e.kind === 'helped themselves' || e.kind === 'gave away',
      mover = { who: e.by, foeId: e.by, foe: e.name };
    if (e.kind === 'went off') return [{ dir: 'spare', node: e.node, who: e.mind }]; // there were too many, and there still are
    if (!moved) return [{ dir: 'lack', node: e.node, who: e.mind }];
    if (e.kind === 'gave away' && e.carry) return [{ dir: 'carry', node: e.node, who: e.by, to: e.to }];
    if (!e.quiet && e.kind === 'helped themselves')
      return [{ dir: 'back', node: e.node, to: e.to, foeId: e.by, foe: e.name }];
    return [
      { dir: 'find', node: e.node, to: e.to, not: e.by }, // not the one who gave it, who is of that house
      { dir: 'hush', node: e.kind === 'gave away' ? e.node : e.to, ...mover, to: e.node },
    ];
  }
  // One more day of an ask that turned. Gives true when it is over.
  #turns(a) {
    const { people } = this,
      g = a.good,
      r = this.r();
    if (a.dir === 'spare') {
      // somebody from where they are dearer comes for them
      const k = this.near[a.node].find(
        id => people.at(id).length && this.price(id, g) > this.price(a.node, g) * 1.3,
      );
      if (!k || r > 0.15) return false;
      this.put(k, g, a.held);
      delete a.held;
      return this.#by(a, people.one(people.at(k)), k);
    }
    if (a.dir === 'carry') {
      // one of the giver's neighbours goes that way anyway
      if (r > 0.12) return false;
      this.put(a.to, g, a.held);
      delete a.held;
      return this.#by(a, people.one(people.at(a.node).filter(p => p.id !== a.who)), a.node);
    }
    if (a.dir === 'back') {
      // somebody goes over and has a word, and they give it back, as much as there is
      if (r > 0.06) return false;
      const n = Math.min(a.n, this.count(a.to, g));
      this.put(a.to, g, -n);
      this.put(a.node, g, n);
      return this.#by(a, people.one(people.at(a.node).filter(p => p.id !== a.who)), a.node);
    }
    if (a.dir === 'find') {
      // it is seen where it is now; whom they take it for is another matter (befalls.js)
      if (r > 0.08) return false;
      this.#by(a, people.one(people.at(a.node).filter(p => p.id !== a.who)), a.node);
      this.befalls.found(a);
      return true;
    }
    return false; // nobody asks the one who keeps quiet anything: it runs out
  }
  #by(a, p, k) {
    a.by = p?.name ?? null;
    if (p && a.e) a.byId = p.id;
    a.from = k;
    this.end(a, 'other');
    return true;
  }
  // What whoever plays did about an ask: 'helped', 'refused', 'kept' (what was given them to carry or to sell), 'sold on' (sold it somewhere else),
  // 'told' (told the other side). Every one is written down, with the deed the ask came of, and the one who asked remembers it.
  answer(a, how) {
    if (how === 'refused') return this.#written(a, how, 'you');
    a.did = how;
    if (how === 'helped' && a.dir === 'carry') this.put(a.to, a.good, a.n); // it has come where it was going
    this.end(a, 'you');
    // whoever asked for silence hears that it was not kept, and the other way round
    if (how === 'told')
      for (const b of this.s.asks)
        if (b !== a && !b.over && b.e && b.e === a.e && b.dir !== a.dir) {
          b.did = 'told';
          this.end(b, 'you');
        }
  }
  // What is set aside for an ask goes with whoever plays, who said they would carry it or sell it. Gives how many.
  hand(a) {
    const n = a.held ?? 0;
    delete a.held;
    a.given = this.day;
    a.taken ??= this.day;
    return n;
  }
  #ended(a, how) {
    if (how === 'you') return this.#written(a, a.did ?? 'helped', 'you');
    if (a.given) return this.#written(a, 'kept', 'you'); // the traveller went off with it, and never came back
    if (how === 'other') {
      if (a.held) this.put(a.node, a.good, a.held); // nobody came: it goes back on the shelf
      delete a.held;
      if (a.e) this.#written(a, 'other', a.byId ?? a.from ?? null);
      return;
    }
    if (a.held) this.put(a.node, a.good, a.held);
    delete a.held;
    this.befalls.late(a); // nobody came, and that has its consequences
  }
  // The ask is over, or refused: what was done, by whom, and what it came of. The one who asked remembers it by name.
  #written(a, how, by) {
    const { trade } = this,
      n = trade.node[a.node],
      e = trade.note('ask over', n, { node: a.node, what: a.good, n: a.n, dir: a.dir ?? 'lack', how, by, name: a.name, mind: a.who, ...(a.by && by !== 'you' && { of: a.by }), why: because(a.e), w: 0 }); // prettier-ignore
    if (a.who && trade.lives?.happened)
      trade.lives.happened({ who: [a.who], thing: GOODS[a.good].many, did: `asked: ${how}`, ...(by === 'you' && { to: 'you' }), good: how === 'helped' || how === 'other' ? 0.3 : 0, wrong: ['refused', 'kept', 'sold on'].includes(how) ? 0.3 : how === 'told' ? 0.2 : 0, place: n.name }); // prettier-ignore
    return e;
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
