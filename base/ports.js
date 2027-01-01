// A place that lives off the sea. Who goes out in which boat, what they bring home, and what becomes of it: eaten, salted while there is salt, sent
// inland on the one cart the place has, or thrown back. Every pair of hands at the water is somebody, with a household, a purse and a life behind them,
// so a boat that does not come home leaves a widow, a debt and an empty place at an oar; and who takes that place may come from far inland.
// Part of trade.js; nothing here is drawn, and nobody has to be near. The rules are for any harbour; what is particular to one comes with the setting:
//   set.ports: [{ node, boats, sands, tables, fire: how many hands each has room for, trip(k, date, stay) => { off, home, n }: when boat k goes out
//                 with the tide and when it is back; stay(k, n) => true if it does not go that time }]
// What others need of it: trade.ports.of(node) => Port, with at(slot) who has that place now, boats[k], stay, says(slot): what weighs on them.
// Kept in trade.s.ports[node], plain data:
//   boats   [{ gone: day it was lost, done: day a new one will be ready, out: { off, home, n, bold: the deed of going out in foul weather }, gear: 'nets'
//             (many, and they must be salted at once) or 'lines' (fewer, and they keep better), turned: day, got: what it lands in a day, lately }]
//   folk    { id: { id, name, sex, born, house, slot, skill, hurt: until day } }, slot: 'b3.0' the first hand in boat 3, 's2' on the sands, 't1' at
//             the tables, 'f0' who keeps the fire
//   houses  { id: { id, coin, thin: days without enough, boat, owes: { by: who has to pay it, was: who borrowed it, if they are away, to, name, node, n, e } } }
//   fish, firm (the share of it caught on lines), kept, salt: what lies on the quay; empty: { slot: [since, deed] }; stays: { 'k,n': day }; why: { good:
//             the deed it is short for }; cart: { id, to, day }; bad: the days on which fish went off for want of salt
import { hash } from './random.js';
import { because } from './ledger.js';
import { KEPT } from './memory.js';
import { wet } from './climate.js';
import { GOODS } from './everyday.js';

const { floor, min, max, round } = Math,
  YEAR = 96,
  CATCH = 9.5, // fish for an ordinary boat, on an ordinary trip
  SEASON = [1, 0.85, 1.3, 0.6], // the herring comes in autumn
  SALTS = 11, // fish that one pair of hands salts in a day
  PINCH = 0.09, // of salt for each
  PANS = [1.35, 2, 1.5, 0.3], // salt from one salter's pans on a dry day
  MEAL = 0.4, // what a fish is beside a measure of grain
  BOAT = { coin: 34, wood: 9, days: 18 },
  EATS = 0.2, // of the price of grain, a day, for each head
  tidy = v => Math.round(v * 100) / 100,
  num = id => +String(id).split(':').at(-1);

export class Port {
  constructor(trade, set) {
    Object.assign(this, { trade, set, id: set.node });
    // does it stay in that time? key: changes whenever an answer does, for whoever keeps what followed from it
    this.stay = (k, n) => !!this.s.boats[k]?.gone || this.s.stays[`${k},${n}`] !== undefined;
    Object.defineProperty(this.stay, 'key', { get: () => Object.keys(this.s.stays).join() + this.s.boats.map(b => (b.gone ? 1 : 0)).join('') }); // prettier-ignore
    this.s = (trade.s.ports ??= {})[this.id] ?? this.#begin();
  }
  r(of = 'ports') {
    return this.trade.r(of);
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  get day() {
    return this.trade.day;
  }
  get N() {
    return this.trade.s.nodes[this.id];
  }
  get n() {
    return this.trade.node[this.id];
  }
  get boats() {
    return this.s.boats;
  }
  note(kind, o) {
    return this.trade.note(kind, this.n, { node: this.id, ...o });
  }
  tell(o) {
    this.trade.lives.happened({ place: this.n.name, ...o });
  }

  // ---------------------------------------------------------------- who
  name(id) {
    return `port:${this.id}:${id}`;
  }
  find(id) {
    return this.s.folk[num(id)] ?? null;
  }
  age(p) {
    return (this.day - p.born) / YEAR;
  }
  house(h) {
    return Object.values(this.s.folk).filter(p => p.house === h);
  }
  at(slot) {
    return Object.values(this.s.folk).find(p => p.slot === slot) ?? null;
  }
  get slots() {
    const { boats, sands, tables, fire } = this.set,
      l = [];
    for (let k = 0; k < boats; k++) l.push(`b${k}.0`, `b${k}.1`);
    for (const [c, n] of [['s', sands], ['t', tables], ['f', fire]]) for (let i = 0; i < n; i++) l.push(c + i); // prettier-ignore
    return l;
  }
  #person(house, sex, age, slot = null, name = this.trade.name('ports')) {
    const { s } = this,
      id = s.next++;
    return (s.folk[id] = { id, name, sex, born: round(this.day - age * YEAR), house, slot, skill: tidy(slot?.[0] === 'b' ? min(0.9, 0.25 + 0.016 * max(0, age - 14)) : 0.2) }); // prettier-ignore
  }
  #home(coin, more) {
    const { s } = this,
      id = s.next++;
    return (s.houses[id] = { id, coin: this.trade.purses.take(this.id, coin), thin: 0, ...more });
  }
  #begin() {
    const { boats, sands, tables, fire } = this.set,
      s = (this.s = this.trade.s.ports[this.id] = { next: 1, boats: [], folk: {}, houses: {}, fish: 10, firm: 0, kept: 30, salt: 12, empty: {}, stays: {}, why: {}, bad: [] }), // prettier-ignore
      r = () => this.r();
    let on = 0;
    const ashore = () => (on < tables ? `t${on++}` : on < tables + sands ? `s${on++ - tables}` : null);
    for (let k = 0; k < boats; k++) {
      s.boats.push({ gear: r() < 0.75 ? 'nets' : 'lines', got: 6 });
      const h = this.#home(14 + 22 * r(), { boat: k }),
        age = 27 + 28 * r(),
        sex = +(r() < 0.3);
      s.boats[k].owner = this.name(this.#person(h.id, sex, age, `b${k}.0`).id);
      this.#person(h.id, 1 - sex, age + 6 * (r() - 0.5), ashore());
      // the other hand: a child who is old enough, or a brother, or a sister
      if (age > 38) this.#person(h.id, +(r() < 0.4), age - 20 - 3 * r(), `b${k}.1`);
      else this.#person(h.id, +(r() < 0.4), max(16, age - 7 * r()), `b${k}.1`);
      for (let i = floor(2.6 * r()); i > 0; i--) this.#person(h.id, +(r() < 0.5), max(1, (age - 19) * r()));
    }
    while (on < tables + sands) {
      const h = this.#home(6 + 8 * r()),
        age = 30 + 30 * r();
      this.#person(h.id, 1, age, ashore());
      if (r() < 0.6) this.#person(h.id, +(r() < 0.5), max(2, age - 24 - 4 * r()), age > 42 ? ashore() : null);
    }
    for (let i = 0; i < fire; i++) this.#person(this.#home(8).id, +(r() < 0.5), 58 + 9 * r(), `f${i}`);
    return s;
  }
  // For base/residents.js.
  get residents() {
    const mine = id => String(id).startsWith(`port:${this.id}:`) && this.find(id),
      coin = (id, n) => {
        const h = this.s.houses[mine(id)?.house];
        if (h) h.coin = max(0, h.coin + n);
      },
      grown = () => Object.values(this.s.folk).filter(p => this.age(p) >= 15);
    return {
      at: node => (node === this.id ? grown().map(p => this.name(p.id)) : null),
      young: node => (node === this.id ? Object.values(this.s.folk).filter(p => this.age(p) > 5 && this.age(p) < 15).map(p => this.name(p.id)) : null), // prettier-ignore
      // of all who live there these are only some
      any: (node, u) => {
        if (node !== this.id) return undefined;
        const l = Object.values(this.s.folk),
          i = floor(u * max(l.length, this.N.folk));
        return i < l.length ? this.name(l[i].id) : false;
      },
      of: id => {
        const p = mine(id);
        return p ? { name: p.name, node: this.id, house: `port ${p.house}`, coin: this.s.houses[p.house]?.coin ?? 0, bread: min(9, this.N.stock.food / max(1, this.N.folk * 0.12)), post: null } : null; // prettier-ignore
      },
      pay: coin,
      feed: (id, n) => mine(id) && (this.N.stock.food = max(0, this.N.stock.food + 0.12 * n)),
      age: id => (mine(id) ? this.age(mine(id)) : undefined),
      self: id => {
        const p = mine(id);
        return p ? { age: this.age(p), sex: p.sex, kin: Object.fromEntries(this.house(p.house).filter(q => q !== p).map(q => [this.name(q.id), 'house'])), own: { skill: p.skill, slot: p.slot } } : null; // prettier-ignore
      },
      takes: (node, q) => (node === this.id ? this.#takes(q) : null),
      // their old place at the oar or on the quay, or whoever has it now
      work: (id, { own }, again) => {
        const p = mine(id),
          slot = again
            ? Object.keys(this.s.empty).find(k => k[0] !== 'b' || !this.s.boats[+k[1]].gone)
            : own?.slot;
        if (!p || p.slot || !slot) return null;
        const q = this.at(slot),
          what = slot[0] === 'b' ? 'oar' : 'quay';
        if (q) return { how: 'taken', what, of: q.name, by: this.name(q.id) };
        if (slot[0] === 'b' && this.s.boats[+slot[1]].gone) return null;
        p.slot = slot;
        delete this.s.empty[slot];
        return { how: again ? 'new' : 'again', what };
      },
      kin: id => (mine(id) ? this.house(mine(id).house).map(p => this.name(p.id)) : []),
      free: id => !!mine(id) && !this.house(mine(id).house).some(p => this.age(p) < 12),
      goes: (id, why, how) =>
        mine(id) && (why === 'dead' ? this.dies(mine(id), how) : this.#parts(mine(id), why)),
    };
  }
  // Somebody is dead: of the sea, of an illness, by somebody's hand. e: the deed they died of. The book says who they were; here are those who are left.
  dies(p, how, e = null) {
    const { s } = this,
      left = this.house(p.house).filter(q => q !== p);
    if (left.length) this.tell({ who: left.map(q => this.name(q.id)), thing: p.name, did: how === 'the sea' ? 'waited' : 'buried', loss: 0.85, facts: { how } }); // prettier-ignore
    this.trade.lives.forget(this.name(p.id));
    this.N.folk = max(0, this.N.folk - 1);
    this.#drops(p, e);
    delete s.folk[p.id];
    this.#leaves(p, e, false);
    this.#settles(p.house, e);
  }
  // The traveller has killed one of them.
  slain(id) {
    const p = this.find(id);
    if (p)
      this.dies(
        p,
        'violence',
        this.note('murdered', { by: 'you', to: this.id, name: p.name, who: id, w: 3 }),
      );
  }
  #drops(p, e) {
    if (p.slot) this.s.empty[p.slot] = [floor(this.day), e?.id ?? null];
    p.slot = null;
  }
  // A house with nobody grown left in it is no house any more.
  #settles(id, e) {
    const { s, trade } = this,
      h = s.houses[id],
      l = this.house(id);
    if (!h || l.some(p => this.age(p) >= 15)) return;
    // the children go to whoever there has most
    const to = Object.values(s.houses).filter(q => q !== h && this.house(q.id).some(p => this.age(p) >= 15)).sort((a, b) => b.coin - a.coin)[0]; // prettier-ignore
    for (const p of l) if (to) p.house = to.id;
    this.#leftover(h, e);
    trade.purses.put(this.id, h.coin);
    delete s.houses[id];
  }
  #skip(h) {
    const l = this.house(h.id).filter(p => this.age(p) >= 15);
    return l.find(p => p.slot?.endsWith('.0')) ?? l[0];
  }
  // p is gone from a house where others are left. The boat is for those who stay, unless p may come back for it: then it stays theirs, and the house has the use of
  // it. What was borrowed for it is the house's to pay either way.
  #leaves(p, e, back) {
    const h = this.s.houses[p.house],
      q = h && this.#skip(h),
      id = this.name(p.id);
    for (const B of this.s.boats)
      if (B.owner === id && !back) B.owner = q ? this.name(q.id) : `at:${this.id}`; // the town's, until somebody takes it
    if (!q) return;
    // somebody of the book is under another name by now
    const o = h.owes;
    if (!o || this.trade.owns.is(o.by)?.house === `port ${h.id}`) return;
    if (back) o.was ??= this.trade.owns.now(id); // and if none of them is left, it is theirs again
    o.by = this.name(q.id);
    o.why = this.note('left with the debt', { who: o.by, name: q.name, of: p.name, n: round(o.n), why: because(e?.id, o.e), w: 1 })?.id; // prettier-ignore
    this.tell({ who: this.house(h.id).filter(x => this.age(x) >= 15).map(x => this.name(x.id)), thing: 'the debt', did: 'was left with', loss: 0.35, place: this.n.name }); // prettier-ignore
  }
  // Nobody grown is left in that house. Somebody else takes the boat, and with it what is still owed for it. Whose it is stays as it was, if they are alive
  // somewhere. Where nobody takes it over, the debt is the word of whoever borrowed it, wherever they are.
  #leftover(h, e) {
    if (h.boat !== undefined) {
      const B = this.s.boats[h.boat],
        k = h.boat;
      delete h.boat;
      const to = this.#adopts(k, e);
      if (to && h.owes && !to.owes && !B.gone) {
        to.owes = { ...h.owes, by: this.name(this.#skip(to).id) };
        delete h.owes;
      }
    }
    this.#defaults(h, e);
  }
  // A boat that nobody looks after: whoever it belongs to, or those who row it already, or the richest of those who have none.
  #adopts(k, e) {
    const { s } = this,
      B = s.boats[k],
      l = Object.values(s.houses).filter(h => h.boat === undefined && this.#skip(h)),
      mine = h => this.house(h.id),
      to = l.find(h => mine(h).some(p => this.name(p.id) === B.owner)) ?? l.find(h => mine(h).some(p => p.slot?.startsWith(`b${k}.`))) ?? l.sort((a, b) => b.coin - a.coin)[0]; // prettier-ignore
    if (!to) return null;
    const p = this.#skip(to),
      of = this.trade.owns.awaits(B.owner);
    to.boat = k;
    B.paid = 0;
    if (!of) B.owner = this.name(p.id);
    if (B.owner !== this.name(p.id) || e) this.note('took over the boat', { who: this.name(p.id), name: p.name, n: k + 1, of: of?.name, what: B.gone ? 'gone' : undefined, why: because(e?.id, B.e), w: 1 }); // prettier-ignore
    return to;
  }
  // For owns.js: whose each boat is, who has it, and what those have put into it who are not its owner.
  get owned() {
    const P = this,
      at = id => `port:${this.id}:` === String(id).slice(0, this.name('').length) && this.find(id);
    return {
      all: () =>
        P.s.boats.flatMap((B, k) => {
          if (B.gone) return [];
          const h = Object.values(P.s.houses).find(h => h.boat === k),
            p = h && this.#skip(h);
          return [[`${this.id}.${k}`, B.owner, !p || at(B.owner)?.house === h.id ? B.owner : this.name(p.id), B.paid ?? 0]]; // prettier-ignore
        }),
      gives: (k, to) => {
        const B = P.s.boats[k],
          was = Object.values(P.s.houses).find(h => h.boat === k),
          p = at(to) || (was && this.#skip(was)),
          h = p && P.s.houses[p.house];
        if (!h) return void (B.owner = `at:${P.id}`);
        B.owner = this.name(p.id);
        B.paid = 0;
        if (h === was || h.boat !== undefined) return;
        h.boat = k;
        if (!was) return;
        delete was.boat;
        if (was.owes && !h.owes) ((h.owes = { ...was.owes, by: B.owner }), delete was.owes);
        // and they go out in it
        const q = this.at(`b${k}.0`);
        if (q && q.house !== h.id && !p.slot && this.age(p) < 66) ((p.slot = q.slot), (q.slot = null));
      },
      renamed: (a, b) => {
        for (const B of P.s.boats) if (B.owner === a) B.owner = b;
        for (const h of Object.values(P.s.houses))
          for (const f of ['by', 'to', 'was']) if (h.owes?.[f] === a) h.owes[f] = b;
      },
    };
  }
  // Somebody of here is home again, with their own where there are any left; or somebody new is sent.
  #takes(q) {
    const { s } = this,
      kin = Object.keys(q.kin)
        .filter(k => k.startsWith(this.name('')))
        .map(k => this.find(k))
        .find(Boolean),
      h = kin ? s.houses[kin.house] : this.#home(0),
      p = this.#person(h.id, q.sex ?? 0, q.age, null, q.name),
      was = q.was && +q.was.split(':').at(-1);
    if (was && !s.folk[was]) {
      delete s.folk[p.id];
      s.folk[(p.id = was)] = p;
    }
    if (q.own) p.skill = q.own.skill;
    h.coin += q.coin;
    this.N.folk += 1;
    return this.name(p.id);
  }
  // They go and live somewhere else, one or the whole house.
  #parts(p, why, e = null, all = false) {
    const { s, trade } = this,
      l = all ? this.house(p.house) : [p],
      h = s.houses[p.house],
      kept = KEPT.has(why),
      coin = kept ? 0 : all ? h.coin : min(h.coin, 3);
    h.coin -= coin;
    // whoever is with the wild, with robbers or under arms is kept there, and not on the road as well (memory.js)
    if (!kept) trade.residents.leaves({ from: this.id, why, coin, e: e?.id, folk: l.map(q => ({ name: q.name, sex: q.sex, age: this.age(q), mind: this.name(q.id) })) }); // prettier-ignore
    for (const q of l) {
      this.#drops(q, e);
      delete s.folk[q.id];
      this.N.folk = max(0, this.N.folk - 1);
    }
    this.#leaves(p, e, kept);
    this.#settles(p.house, e);
  }

  // ---------------------------------------------------------------- the water
  // Does it blow hard at any time between two moments? The one weather of the land (climate.js).
  blows(from, to) {
    for (let d = floor(from); d <= to; d++)
      for (const w of wet(d, this.trade.s.seed))
        if (w.hard && d + w.from < to && d + w.to > from) return true;
    return false;
  }
  fit(p) {
    const sick = this.trade.sickness.of(this.id);
    return !!p && !(p.hurt > this.day) && (!sick || hash(p.id, floor(this.day / 4), 3011) > sick);
  }
  step() {
    const { s, day } = this;
    for (let k = 0; k < s.boats.length; k++) {
      const B = s.boats[k];
      if (B.gone) continue;
      if (B.out) {
        if (day >= B.out.home) this.#lands(k, B);
        continue;
      }
      if (day < (this.next ??= [])[k]) continue; // asked already: not before then
      const t = this.set.trip(k, day, this.stay);
      if (!t) {
        this.next[k] = day + 0.5;
        continue;
      }
      if (t.off > day + 0.011) this.next[k] = t.off - 0.01;
      else if (t.off > day - 0.06) this.#casts(k, B, t);
      else this.next[k] = t.home; // they were not here to take that tide
    }
  }
  // The tide is there. Is somebody fit, and do they like the look of the sky? Whoever has thin days behind them, or hears that fish is dear, looks at it
  // with other eyes.
  #casts(k, B, t) {
    const { s, day } = this,
      hands = [this.at(`b${k}.0`), this.at(`b${k}.1`)].filter(p => this.fit(p)),
      no = () => void (s.stays[`${k},${t.n}`] = floor(day));
    if (!hands.length) return no();
    const now = this.blows(day, day + 0.06),
      soon = !now && this.blows(day, t.home) && hash(k, t.n, 3012) < 0.45 + 0.5 * hands[0].skill; // an old hand sees it coming
    if (!now && !soon) return void (B.out = { off: t.off, home: t.home, n: t.n });
    const p = hands[0],
      h = s.houses[p.house],
      dear = Object.values(s.asked ?? {}).find(([d]) => day - d < 12)?.[1], // a place inland has run out, and the carter said so
      { bold } = this.trade.lives.temper(this.name(p.id)),
      dares = 0.22 * bold + 0.05 * min(8, h?.thin ?? 0) + (dear ? 0.12 : 0) + (h?.owes ? 0.08 : 0);
    if (hash(k, t.n, 3013) < dares) {
      const e = this.note('went out in it', { who: this.name(p.id), name: p.name, what: h?.thin > 2 ? 'thin' : dear ? 'dear' : h?.owes ? 'owes' : 'bold', why: because(h?.thin > 2 || !dear ? h?.owes?.e : dear), w: 0 }); // prettier-ignore
      B.out = { off: t.off, home: t.home, n: t.n, bold: e?.id ?? 1 };
      return;
    }
    no();
    // one deed for all of them that stayed in
    const last = s.in && this.trade.ledger?.get(s.in);
    if (!last || day - last.day > 2) s.in = this.note('boats kept in', { w: 0 })?.id;
    s.why.fish = s.in;
  }
  // So many fish about, this fortnight: some weeks there are none, and nobody knows why.
  shoals(day = this.day) {
    return 0.4 + 1.1 * hash(floor(day / 15), this.trade.s.seed % 9973, 3014) ** 0.8;
  }
  #lands(k, B) {
    const { s, trade } = this,
      { out } = B,
      hands = [this.at(`b${k}.0`), this.at(`b${k}.1`)].filter(Boolean),
      foul = this.blows(out.off, out.home);
    delete B.out;
    (this.next ??= [])[k] = 0;
    if (!hands.length) return;
    const skill = max(...hands.map(p => p.skill));
    if (foul && this.r('sea') < (out.bold ? 0.15 : 0.04) * (1.4 - skill))
      return this.#sinks(k, B, hands, out);
    const season = floor((this.day % YEAR) / 24),
      n = CATCH * SEASON[season] * this.shoals() * (0.55 + 0.6 * skill) * (0.5 + this.r()) * (hands.length < 2 ? 0.55 : 1) * (foul ? 0.6 : 1) * (B.gear === 'lines' ? 0.55 : 1); // prettier-ignore
    for (const p of hands) p.skill = tidy(min(1, p.skill + 0.002));
    s.firm = (s.firm * s.fish + (B.gear === 'lines' ? n : 0)) / max(0.1, s.fish + n);
    s.fish += n;
    // the quay buys it from them: fewer of the better kind are worth as much as many of the other
    const coin = trade.purses.take(this.id, n * (B.gear === 'lines' ? 1.5 : 1) * GOODS.fish.coin * 0.42);
    B.got = tidy(B.got * 0.9 + 0.1 * n);
    const hs = [...new Set(hands.map(p => p.house))].map(id => s.houses[id]).filter(Boolean);
    for (const h of hs) h.coin += coin / hs.length;
  }
  #sinks(k, B, hands, out) {
    const { s, trade } = this,
      names = hands.map(p => p.name),
      ashore = hands.filter(() => this.r('sea') < 0.35),
      dead = hands.filter(p => !ashore.includes(p)),
      e = this.note('boat lost', { name: names[0], names: dead.map(p => p.name), dead: dead.length, n: k + 1, who: this.name(hands[0].id), why: because(out.bold > 1 ? out.bold : undefined), w: dead.length ? 3 : 2 }); // prettier-ignore
    B.gone = floor(this.day);
    B.e = e?.id;
    s.why.fish = e?.id;
    for (const p of ashore) {
      p.hurt = this.day + 5 + 9 * this.r('sea');
      this.tell({ who: [this.name(p.id)], thing: 'the sea', did: 'came out of it', danger: 0.95, loss: dead.length ? 0.6 : 0.2, relief: 0.4 }); // prettier-ignore
    }
    // it is told wherever the cart goes, and somebody there may have known them
    if (e) (s.word ??= []).push({ e: e.id, name: (dead[0] ?? hands[0]).name, house: (dead[0] ?? hands[0]).house, dead: dead.length, day: floor(this.day), at: [] }); // prettier-ignore
    for (const p of dead) this.dies(p, 'the sea', e);
    trade.s.dead += dead.length;
  }

  // ---------------------------------------------------------------- every day
  dawn() {
    const { s, N, trade } = this,
      { needs, purses } = trade,
      day = floor(this.day),
      season = floor((day % YEAR) / 24);
    for (const k in s.stays) if (day - s.stays[k] > 3) delete s.stays[k];
    this.#carts(day);
    // ---- salt, out of sea water and sun; the salters live off it
    const tables = Object.values(s.folk).filter(p => p.slot?.[0] === 't' && this.fit(p)),
      dry = !wet(day - 1, trade.s.seed).length,
      made = dry ? PANS[season] * tables.length : 0;
    s.salt = min(70, s.salt + made);
    if (made) s.wet = 0;
    else s.wet = (s.wet ?? 0) + 1;
    for (const p of tables) this.#pays(s.houses[p.house], 0.35 + (made / tables.length) * 0.5);
    // ---- what is eaten there, and what is eaten instead of bread
    const larder = N.folk * GOODS.fish.use * 5.5,
      took = min(s.fish, max(0, larder - needs.count(this.id, 'fish')));
    s.fish -= took;
    needs.put(this.id, 'fish', took);
    const low = max(0, 14 - N.stock.food) / MEAL,
      eaten = min(low, s.fish * 0.7);
    s.fish -= eaten;
    N.stock.food += eaten * MEAL;
    if (N.stock.food < 8 && s.kept > 0) {
      const m = min(s.kept, 20);
      s.kept -= m;
      N.stock.food += m * MEAL;
    }
    // ---- what is left of it is salted, as long as there are hands and salt
    const over = s.fish - (N.out ? 0 : 30), // a cart may go this morning
      can = min(max(0, over), SALTS * tables.length, s.salt / PINCH);
    if (can > 0) {
      s.fish -= can;
      s.kept = min(160, s.kept + can);
      s.salt -= can * PINCH;
    }
    const bad = s.fish * (N.out ? 0.45 : 0.15) * (1 - 0.5 * s.firm) * [1, 1.4, 1, 0.5][season];
    s.fish -= bad;
    if (bad > 5 && s.salt < 1.5) {
      s.bad.push(day);
      const last = s.noSalt && trade.ledger?.get(s.noSalt);
      if (!last || day - last.day > 20)
        s.noSalt = this.note('salt ran out', { n: round(bad), days: s.wet, w: 1 })?.id;
      s.why['salted fish'] = s.why.salt = s.noSalt;
    }
    s.bad = s.bad.filter(d => day - d < 24);
    // ---- the larders of the place have salt and salted fish like any other
    for (const [g, k] of [
      ['salted fish', 'kept'],
      ['salt', 'salt'],
    ]) {
      const n = min(s[k] * 0.3, max(0, N.folk * GOODS[g].use * 7 - needs.count(this.id, g)));
      s[k] -= n;
      needs.put(this.id, g, n);
    }
    // ---- nets that come up empty, a fortnight long
    if (day % 15 === 3 && this.shoals() < 0.62) s.why.fish = this.note('nets empty', { w: 0 })?.id;
    for (const p of Object.values(s.folk)) {
      if (p.slot?.[0] === 's' && this.fit(p)) this.#pays(s.houses[p.house], season === 3 ? 0.25 : 0.42);
      if (p.slot?.[0] === 'f') this.#pays(s.houses[p.house], 0.5);
    }
    for (const h of Object.values(s.houses)) this.#house(h, day);
    this.#years(day);
    this.#fills(day);
    for (const B of s.boats) if (B.done && day >= B.done) this.#launched(B);
    s.boats.forEach((B, k) => Object.values(s.houses).some(h => h.boat === k) || this.#adopts(k));
    for (const k of ['fish', 'kept', 'salt', 'firm']) s[k] = tidy(s[k]);
  }
  #pays(h, n) {
    if (h) h.coin += this.trade.purses.take(this.id, n);
  }
  // What a house lives on, and what it makes of it.
  #house(h, day) {
    const { s, trade } = this,
      { purses, needs } = trade,
      l = this.house(h.id),
      costs = EATS * l.length * needs.price(this.id, 'food'),
      paid = min(h.coin, costs);
    h.coin -= paid;
    purses.put(this.id, paid);
    if (paid < costs * 0.8) h.thin++;
    else h.thin = max(0, h.thin - 1);
    // what was lent for a boat is there for the boat, and not to be paid back out of itself
    const waits = s.boats[h.boat]?.gone && !s.boats[h.boat].done;
    if (h.owes && h.coin > 9 && !waits) this.#repays(h, min(h.owes.n, (h.coin - 9) * 0.18));
    if (h.coin > 24) {
      const m = (h.coin - 24) * 0.05;
      h.coin -= m;
      purses.put(this.id, m);
    }
    const head = l.find(p => p.slot?.endsWith('.0')) ?? l.find(p => this.age(p) >= 15),
      B = s.boats[h.boat];
    if (!head) return this.#settles(h.id, null);
    if (B?.gone && !B.done) this.#without(h, B, head, day);
    else if (B && !B.gone) this.#gear(h, B, head, day);
    // no boat, no work and no coin: they go where there is some
    if (h.thin > 9 && this.r() < 0.12 && this.s.houses[h.id]) {
      const e = this.note('left the sea', { who: this.name(head.id), name: head.name, n: l.length, why: because(B?.e, h.owes?.e), w: 1 }); // prettier-ignore
      this.#parts(head, 'no living', e, true);
    }
  }
  // A boat is gone. Another costs more than they have: somebody who has coin lends it, here or where the cart goes, and from then on it is their business too
  // how the fish comes in.
  #without(h, B, head, day) {
    const { trade, s } = this;
    if (day - B.gone < 6) return;
    if (h.coin < BOAT.coin && !h.owes) {
      const F = trade.needs.people,
        where = [...new Set([...Object.keys(s.buyers ?? {}), trade.set.sides[this.N.side].seat])].filter(id => trade.node[id]?.kind !== 'farm'), // prettier-ignore
        need = BOAT.coin - h.coin + 4,
        rich = where.flatMap(id => F.at(id)).filter(p => !(day - this.s.burnt?.[p.node] < YEAR) && p.coin > 0.5 * need && trade.owns.trust(this.name(head.id), p.id) > 0.3 && !String(p.id).startsWith('port:')).sort((a, b) => b.coin - a.coin)[0]; // prettier-ignore
      if (!rich || this.r() > 0.25) return;
      const n = floor(min(need, rich.coin * 0.8));
      rich.coin -= n;
      h.coin += n;
      const e = trade.note('lent for a boat', trade.node[rich.node], { node: rich.node, by: rich.id, name: rich.name, to: this.id, who: this.name(head.id), of: head.name, n, why: because(B.e), w: 2 }); // prettier-ignore
      h.owes = {
        by: this.name(head.id),
        to: rich.id,
        name: rich.name,
        node: rich.node,
        n: round(n * 1.2),
        e: e?.id,
        day,
      };
    }
    const K = this.N.stock;
    if (h.coin < BOAT.coin * 0.75 || K.wood < BOAT.wood) return;
    K.wood -= BOAT.wood;
    const paid = min(h.coin, BOAT.coin);
    h.coin -= paid;
    trade.purses.put(this.id, paid); // to whoever builds it
    B.done = day + BOAT.days;
    B.paid = paid;
  }
  #launched(B) {
    const k = this.s.boats.indexOf(B),
      h = Object.values(this.s.houses).find(h => h.boat === k),
      p = h && this.#skip(h);
    const e = this.note('new boat', { name: p?.name, n: k + 1, of: h?.owes?.name, why: because(B.e, h?.owes?.e), w: 1 }); // prettier-ignore
    // what the sea has taken belongs to nobody: the new one is theirs who had it built
    this.s.boats[k] = {
      gear: B.gear,
      got: B.got,
      e: e?.id,
      owner: p && !this.house(h.id).some(q => this.name(q.id) === B.owner) ? this.name(p.id) : B.owner,
      paid: B.paid,
    };
    (this.next ??= [])[k] = 0;
  }
  #repays(h, n) {
    const { trade } = this,
      o = h.owes,
      p = trade.needs.people.person(o.to);
    n = round(n * 10) / 10;
    if (n <= 0) return;
    h.coin -= n;
    o.n -= n;
    if (this.s.boats[h.boat])
      this.s.boats[h.boat].paid = round(((this.s.boats[h.boat].paid ?? 0) + n) * 10) / 10;
    if (p && !p.gone) p.coin += n;
    else trade.purses.put(o.node, n);
    if (o.n > 0.5) return;
    trade.note('paid back', trade.node[o.node], { node: o.node, to: this.id, mind: o.to, of: o.name, name: this.house(h.id)[0]?.name, why: because(o.why, o.e), w: 1 }); // prettier-ignore
    trade.owns.word(this.#head(h), true, o.to);
    delete h.owes;
  }
  #head(h) {
    const p = this.#skip(h);
    return p && this.name(p.id);
  }
  // Whoever lent it will not see it again.
  #defaults(h, e) {
    const o = h.owes;
    if (!o) return;
    delete h.owes;
    if (o.n < 3) return;
    // whoever borrowed it is alive somewhere, and still owes it
    const owns = this.trade.owns;
    if (owns.carries(o, 'coin', e?.id) || (o.was && owns.carries({ ...o, by: o.was }, 'coin', e?.id))) return;
    this.trade.owns.word(o.by, false, o.to);
    (this.s.burnt ??= {})[o.node] = floor(this.day); // nobody there lends to the sea again for a while
    this.trade.note('never paid back', this.trade.node[o.node], { node: o.node, to: this.id, mind: o.to, of: o.name, n: round(o.n), why: because(o.e, e?.id), w: 2 }); // prettier-ignore
  }
  // Nets bring more, and it has to be salted the same day. Who has seen it thrown back, for want of salt or because the cart did not get there in time, takes
  // the lines; and the nets again when that is forgotten.
  #gear(h, B, head, day) {
    const { s } = this;
    if (day - (B.turned ?? -99) < 24 || this.r() > 0.05) return;
    const lost = s.bad.length + (s.spoilt && day - s.spoilt[0] < 20 ? 5 : 0),
      e = s.spoilt && day - s.spoilt[0] < 20 ? s.spoilt[1] : s.noSalt;
    const to =
      B.gear === 'nets' && lost > 2 ? 'lines' : B.gear === 'lines' && !lost && s.salt > 12 ? 'nets' : null;
    if (!to) return;
    B.gear = to;
    B.turned = day;
    this.note('changed nets', { who: this.name(head.id), name: head.name, what: to, why: because(to === 'lines' ? e : null), w: 0 }); // prettier-ignore
  }
  // Children are born and grow up, and the old die.
  #years(day) {
    const { s } = this;
    for (const p of Object.values(s.folk)) {
      const age = this.age(p);
      if (age > 58 && this.r('years') < 0.00012 * (age - 56) ** 1.5) this.dies(p, 'age');
      else if (age > 18 && !p.slot && this.r('years') < 0.004 && this.house(p.house).length > 2)
        this.#parts(p, 'to find work'); // there is no place for all of them
    }
    for (const h of Object.values(s.houses)) {
      const l = this.house(h.id),
        two = l.filter(p => this.age(p) >= 18 && this.age(p) < 43);
      if (
        two.length > 1 &&
        two[0].sex !== two[1].sex &&
        l.length < 7 &&
        h.thin < 3 &&
        this.r('years') < 0.0035
      ) {
        this.#person(h.id, +(this.r('years') < 0.5), 0);
        this.N.folk++;
      }
    }
  }
  // Somebody has to take the empty place: one of their own who is old enough, whoever comes along the road, somebody from before the gates of the city who
  // has heard of it from the carter, or one of the town.
  #fills(day) {
    const { s, trade } = this;
    for (const slot in s.empty) {
      const [since, e] = s.empty[slot];
      if (slot[0] === 'b' && s.boats[+slot[1]].gone) continue;
      if (day - since < 5 || this.r() > 0.2) continue;
      const k = slot[0] === 'b' ? +slot[1] : -1,
        free = Object.values(s.folk).filter(p => !p.slot && this.age(p) >= 14 && this.age(p) < 66),
        own = free.find(p => s.houses[p.house]?.boat === k) ?? (this.r() < 0.5 ? free[0] : null);
      const takes = (p, from) => {
        p.slot = slot;
        if (from || e) this.note(slot[0] === 'b' ? 'took an oar' : 'took a place', { who: this.name(p.id), name: p.name, from, why: because(e), w: from ? 1 : 0 }); // prettier-ignore
        delete s.empty[slot];
      };
      if (own) {
        takes(own);
        continue;
      }
      const m = trade.residents.comes(this.id, {
        most: 5,
        fits: m => (trade.day - m.folk[0].born) / YEAR < 50,
      });
      if (m) {
        const h = this.#home(0);
        h.coin += m.coin;
        const l = m.folk.map(q => {
          const p = this.#person(h.id, q.sex ?? +(this.r() < 0.5), q.age, null, q.name);
          trade.residents.settles(q, this.name(p.id));
          return p;
        });
        this.N.folk += l.length;
        takes(l.find(p => this.age(p) >= 14) ?? l[0], m.from);
        s.called = null;
        continue;
      }
      // the carter says it before the gates, and somebody there who has nothing better takes the road
      const G = trade.gates[trade.set.sides[this.N.side].seat];
      if (G && !s.called && s.news > since) {
        const h = G.homes.filter(h => h.folk.length < 5 && ['hire', 'beg', 'carry', 'cheat'].includes(h.does) && G.grown(h).length).sort((a, b) => b.thin - a.thin)[0]; // prettier-ignore
        if (h && this.r() < 0.6) {
          const p = G.grown(h)[0];
          s.called = day;
          trade.note('went to the sea', trade.node[G.id], { node: G.id, to: this.id, who: G.mind(p), name: p.name, n: h.folk.length, why: because(e), w: 1 }); // prettier-ignore
          G.leaves(h, 'work', this.id);
          continue;
        }
      }
      if (s.called && day - s.called < 12) continue; // somebody is on the way
      s.called = null;
      if (day - since > 20) {
        const h = this.#home(4),
          p = this.#person(h.id, +(this.r() < 0.4), 16 + 20 * this.r()); // one of the town, who was only a number until now
        takes(p);
      }
    }
  }

  // ---------------------------------------------------------------- the road
  // What has become of the cart that is out.
  #carts(day) {
    const { s, trade } = this,
      c = s.cart;
    if (!c) return;
    const p = trade.s.parties.find(p => p.id === c.id);
    if (p && !p.ran) return;
    delete s.cart;
    if (!p && !this.N.missed?.e) return;
    if (this.N.missed && day - this.N.missed.day < 30)
      s.why.fish = s.why['salted fish'] = this.N.missed.e ?? s.why.fish;
  }
  // cart(to, load): trade.js sends one out, or does not, for reasons of its own.
  sends(cart) {
    const { s, N, trade } = this,
      { carried, needs, purses } = trade,
      fresh = s.fish >= 13 ? min(40, s.fish) : 0,
      kept = max(0, s.kept - 12),
      salt = max(0, s.salt - 14);
    const all = fresh + kept + salt * 1.5;
    if (N.out) return;
    if (all < 16) return this.#waits();
    let best = null;
    for (const n of trade.set.nodes) {
      if (n.kind === 'farm' || n.id === this.id || trade.s.nodes[n.id].folk < 7 || trade.atWar(trade.s.nodes[n.id].side, N.side)) continue; // prettier-ignore
      const days = carried.days(this.id, n.id, fresh ? 38 : 24, fresh ? 96 : 63);
      if (days > 8) continue;
      // what they have there, what they pay for it, and how much of it is still good by then
      const f = days > 2.5 ? 0 : fresh * Math.exp(-0.15 * days) * needs.price(n.id, 'fish'),
        v = min(f + min(40, kept) * 0.7 * needs.price(n.id, 'salted fish') + min(16, salt) * 0.7 * needs.price(n.id, 'salt'), purses.of(n.id) * 0.5) * (n.kind === 'city' ? 1.5 : 1) - 5 * days, // prettier-ignore
        each = v / (1 + days); // there is only the one cart, and a day on the road is a day without it
      if (v > 8 && each > (best?.each ?? 0)) best = { n, each, days };
    }
    if (!best) return;
    const p = cart(best.n.id, {});
    if (!p) return;
    const go = best.days > 2.5 ? 0 : fresh,
      room = 52 - go;
    carried.add(p, 'fish', go);
    carried.add(p, 'salted fish', min(kept, room));
    carried.add(p, 'salt', min(salt, 14));
    s.fish -= go;
    s.kept -= min(kept, room);
    s.salt -= min(salt, 14);
    // whoever has fresh fish on the cart does not sleep on the way
    if (go) Object.assign(p, { pace: 38, dark: true, firm: s.firm });
    s.cart = { id: p.id, to: best.n.id, day: this.day };
    s.sent = this.day;
  }
  // Nothing to send, and it has been so for a while: where they have always bought they will soon ask why.
  #waits() {
    const { s, trade } = this;
    if (this.day - (s.sent ?? this.day) < 4) return;
    for (const id in s.buyers ?? {})
      for (const g of ['fish', 'salted fish', 'salt']) trade.carried.lacks(id, g, s.why[g] ?? s.why.fish);
  }
  // Their cart has come to a place and sold there (trade.js, #arrive). With the coin they buy what they have not got at home.
  sold(p, id, n) {
    const { s, trade, N } = this,
      { needs, purses, carried } = trade,
      K = trade.s.nodes[id].stock;
    if (n >= 3) (s.buyers ??= {})[id] = floor(this.day);
    s.news = this.day; // what there is to say about home is said now
    for (const b in s.buyers) if (this.day - s.buyers[b] > 60) delete s.buyers[b];
    this.#says(id);
    if (p.bad > 9) {
      const e = trade.note('came spoilt', trade.node[id], { node: id, from: this.id, name: p.men[0]?.n, what: 'fish', bad: round(p.bad), why: because(p.stormed), w: 0 }); // prettier-ignore
      s.spoilt = [floor(this.day), e?.id];
      carried.lacks(id, 'fish', e?.id);
    }
    const D = carried.s.dear[id]?.fish;
    if (D) (s.asked ??= {})[id] = [floor(this.day), D[0]];
    for (const k in s.asked) if (this.day - s.asked[k][0] > 20) delete s.asked[k];
    for (const [g, want, spare] of [
      ['food', 46 - N.stock.food, 12],
      ['wood', 22 - N.stock.wood, 4],
    ]) {
      const price = needs.price(id, g),
        m = min(24, want, K[g] - spare, (p.coin ?? 0) / price);
      if (m < 2) continue;
      K[g] -= m;
      p.load[g] = (p.load[g] ?? 0) + m;
      p.coin -= m * price;
      purses.put(id, m * price);
    }
  }
  // What the carter tells there: of each boat once. Where somebody has died, and somebody of that place was their cousin, or grew up next door, it is not only a story.
  #says(id) {
    const { s, trade } = this,
      n = trade.node[id];
    s.word = (s.word ?? []).filter(w => this.day - w.day < 40);
    for (const w of s.word) {
      if (w.at.includes(id)) continue;
      w.at.push(id);
      const l = trade.needs.people.at(id).filter(p => !String(p.id).startsWith('port:')),
        p = w.dead && l.length && !w.kin && this.r('sea') < 0.7 ? l[floor(this.r('sea') * l.length)] : null;
      if (p) w.kin = p.id;
      trade.note('word came', n, { node: id, from: this.id, who: p?.id, of: p?.name, name: w.name, house: w.house, dead: w.dead, why: because(w.e), w: p ? 1 : 0 }); // prettier-ignore
    }
  }
  // Somebody inland who has heard of it sends what they can spare to the house that is left (follows.js).
  helped(e, p) {
    const h = this.s.houses[e.house],
      head = h && this.house(h.id).find(q => this.age(q) >= 15),
      n = floor(p.coin * (0.15 + 0.35 * p.care));
    if (!head || n < 2) return;
    p.coin -= n;
    h.coin += n;
    this.note('stood by them', { by: p.id, of: p.name, from: p.node, to: this.name(head.id), name: head.name, n, why: because(e.id), w: 1 }); // prettier-ignore
  }
  get coin() {
    return Object.values(this.s.houses).reduce((n, h) => n + h.coin, 0);
  }
}

export class Ports {
  constructor(trade) {
    this.all = new Map();
    for (const o of trade.set.ports ?? []) {
      const P = new Port(trade, o);
      this.all.set(o.node, P);
      trade.residents.add('port ' + o.node, P.residents);
    }
  }
  of(id) {
    return this.all.get(id) ?? null;
  }
  get owned() {
    const l = [...this.all.values()].map(P => P.owned),
      of = key => [this.of(key.slice(0, key.lastIndexOf('.')))?.owned, +key.slice(key.lastIndexOf('.') + 1)];
    return {
      all: () => l.flatMap(o => o.all()),
      gives: (key, to) => {
        const [o, k] = of(key);
        o?.gives(k, to);
      },
      node: key => this.of(key.slice(0, key.lastIndexOf('.')))?.id,
      renamed: (a, b) => l.forEach(o => o.renamed(a, b)),
    };
  }
  step() {
    for (const P of this.all.values()) P.step();
  }
  dawn() {
    for (const P of this.all.values()) P.dawn();
  }
}
