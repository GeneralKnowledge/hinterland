// The land of a village can belong to a great house in the city (base/bound.js says whether it does, and to whom; here nobody decides it). Then every house pays for
// what it stands on and what it ploughs, every eighth day, and somebody of the place is asked to fetch it: the steward, who pays nothing and keeps a tenth. That is a neighbour,
// with a temper and with friends, and so it matters who it is: one looks away, another does not. A house that cannot pay goes on owing, and after the third
// time it gives its hands: what it earns and reaps above its bread is the lord's, and bread comes from the lord where there is none. That bread is
// written down as well. Where there is no law about it they can work it off; where there is, they are born to it. They may be bought free, they may run, and they are let go
// when the city lets its people go. Nobody here ever sees the lord.
//   at    { place: { house, name, word, faith, law, care, wants, hue, since, rate, steward, soft, e } }     whose land it is; care: 0..1, how well that house keeps its people;
//         wants: how much those up there want it, about -0.4 .. 0.4; rate: how many times what was asked at first, which a greedy house puts up a little every season
//   hands { household: { since, owes, how } }   the bound                      miss { household: how often in a row they could not pay }
//   sent  { house: { coin, grain } }   what has been fetched and is not yet counted in the city   let { household: the day they were last let off }
// Kept in rest.lords, only after begin(). set(place, lord) is told every morning how things stand in the city.
import { restless } from '../base/bonds.js';
import { now } from '../record/form.js';

export const WEEK = 8,
  KEEP = 8, // coins a head that are left to those who are bound; and of what is above it a part is taken each time
  PART = 0.25,
  STORE = 14; // days of food that they may have in the house
const THRICE = 3,
  SEASON = 24,
  PRICE = 0.25, // what a measure of grain counts for, in coin
  TENTH = 0.1,
  cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  id = (x, y) => +x.slice(1) - +y.slice(1);

export class Lords {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get r() {
    return this.L.rest?.lords;
  }
  begin() {
    this.L.rest.lords ??= { at: {}, hands: {}, miss: {}, sent: {}, let: {} };
  }
  c() {
    return this.L.chance('lords');
  }
  #tell(kind, o, ...hears) {
    const e = this.b.tell(kind, { w: 1, ...o });
    for (const p of new Set(hears.flat())) if (p && this.b.is(p) && this.L.age(p) > 6) this.L.hear(p, e);
    return e;
  }
  #all(place) {
    return this.L.people().filter(p => this.b.place(p) === place);
  }

  // ---- asking
  // Whose land a place is, or that a household or a person lives on, or null.
  of(x) {
    return (this.r && x && this.r.at[x[0] === 's' ? x : this.b.place(x)]) || null;
  }
  steward(place) {
    const p = this.r?.at[place]?.steward;
    return p && this.b.is(p) && this.b.place(p) === place ? p : null;
  }
  // Does a household, or the one somebody lives in, belong to the lord? { since, owes, how } or null.
  bound(x) {
    const h = x?.[0] === 'p' ? this.L.home(x) : x;
    return (this.r && h && this.of(h) && this.r.hands[h]) || null;
  }
  // What it costs to buy a household out.
  price(h) {
    return Math.ceil(Math.max(this.r.hands[h]?.owes ?? 0, 10 + 5 * this.b.members(h).length));
  }
  // What a house has to pay, in coin.
  due(h) {
    return Math.round((3 + 1.5 * this.L.hands(h) + 0.03 * this.L.has(h, 'coin')) * (this.of(h)?.rate ?? 1));
  }
  houses(place) {
    const { L, b } = this;
    return L.rest.homes.filter(h => b.is(h) && b.place(h) === place && b.members(h).length && !L.poor.is(h));
  }

  // ---- what is settled in the city
  // lord: { house, name, word, faith, law, care, wants, hue, old }, or null: the land is nobody's but theirs. old: it was always so, as far as anybody knows.
  set(place, lord) {
    const { r, L } = this;
    if (!r) return;
    const was = r.at[place];
    if (!lord) {
      if (was) this.#free(place, was);
      return;
    }
    const { old, ...o } = lord,
      A = (r.at[place] = { since: this.b.day, rate: 1, steward: null, soft: 0, e: null, ...was, ...o });
    if (!was && old) return this.#always(place, A);
    if (!was || was.house !== o.house) A.e = this.#tell('landlost', { place, w: 2, more: { house: o.name, other: !!was } }, this.#all(place)); // prettier-ignore
    if (!A.law) for (const h of this.houses(place)) if (r.hands[h]) r.hands[h].owes = Math.min(r.hands[h].owes, 40 + 10 * L.b.members(h).length); // prettier-ignore
  }
  // Nobody tells of it, because nobody knows it otherwise: all but a few belong to the lord.
  #always(place, A) {
    const { r, L, b } = this,
      l = this.houses(place).sort((x, y) => L.wealth(y) - L.wealth(x) || id(x, y));
    A.since = b.day - 4000;
    this.#chooses(place, A, true);
    for (const h of l.filter(h => this.#mine(h, A)).slice(l.length > 5 ? 1 : 0)) r.hands[h] = { since: A.since, owes: 0, how: 'born' }; // prettier-ignore
  }
  // Can this household be asked like the others? The steward's is not, nor one that speaks for the place.
  #mine(h, A) {
    const { L } = this;
    return (
      !(A.steward && L.home(A.steward) === h) && !this.b.members(h).some(p => L.job(p)?.what === 'leader')
    );
  }
  #free(place, was) {
    const { r, b } = this,
      l = Object.keys(r.hands).filter(h => b.is(h) && b.place(h) === place);
    delete r.at[place];
    for (const h of l) delete r.hands[h];
    this.#tell('landfree', { place, n: l.length, w: 3, more: { house: was.name, word: was.word } }, this.#all(place)); // prettier-ignore
  }

  // ---- who fetches it
  #chooses(place, A, quiet = false) {
    const { L, b } = this,
      fits = p => {
        const age = L.age(p),
          h = L.home(p);
        return p !== L.rest.you && age >= 20 && age < 60 && !b.get(p).ill && !L.job(p) && !L.poor.is(p) && !this.r.hands[h] && L.learning.of?.(p) == null; // prettier-ignore
      },
      want = p => {
        const t = L.temper(p);
        return 0.5 * t.greedy + 0.4 * t.bold + 0.3 * t.dutiful - 0.5 * t.kind + 0.3 * this.c();
      },
      p = this.#all(place).filter(fits).map(p => [want(p), p]).sort((x, y) => y[0] - x[0] || id(x[1], y[1]))[0]?.[1] ?? null, // prettier-ignore
      old = A.steward;
    A.steward = p;
    A.soft = 0;
    if (!p) return;
    delete this.r.miss[L.home(p)];
    if (!quiet) this.#tell('madesteward', { to: p, place, w: 2, why: [A.e].filter(Boolean), more: { house: A.name, ...(old && b.is(old) && { old }) } }, this.#all(place)); // prettier-ignore
  }

  // ---- every day
  step() {
    const { r, b } = this;
    if (!r) return;
    for (const place in r.at) {
      const A = r.at[place];
      this.#bread(place, A);
      if (b.day % SEASON === 0) A.rate = Math.round(100 * cap(A.rate * (1 + 0.8 * (A.wants ?? 0) + (A.law ? 0.1 : 0)), 0.6, 5)) / 100; // prettier-ignore
      if (b.day % WEEK === 0) this.#fetches(place, A);
    }
    if (b.day % WEEK) return;
    for (const k of ['hands', 'miss', 'let']) for (const h in r[k]) if (!b.is(h) || !r.at[b.place(h)] || !b.members(h).length) delete r[k][h]; // prettier-ignore
  }
  #send(A, coin, grain = 0) {
    const o = (this.r.sent[A.house] ??= { coin: 0, grain: 0 });
    o.coin += coin;
    o.grain += grain;
  }
  // What goes to the city since somebody last counted it there.
  taken() {
    const { sent } = this.r;
    this.r.sent = {};
    return sent;
  }
  // Out of a house: n coins, a tenth of it to whoever fetches it.
  #coin(h, n, A) {
    const { L, b } = this,
      to = A.steward && L.home(A.steward),
      part = to && to !== h ? Math.floor(n * TENTH) : 0;
    if (part) b.take(h, to, 'coin', part);
    L.leaves(h, 'coin', n - part);
    this.#send(A, n - part);
  }
  #grain(h, n, A) {
    this.L.leaves(h, 'grain', n);
    this.#send(A, 0, n);
  }
  #fetches(place, A) {
    const { r, L, b } = this;
    if (!this.steward(place) || A.soft > 3 || r.hands[L.home(A.steward)]) this.#chooses(place, A);
    const s = A.steward;
    if (!s || b.get(s).ill) return; // nobody comes, and nobody says a word about it
    for (const h of this.houses(place)) {
      const p = L.head(h);
      // whoever gave their hands and speaks for the place since then goes on working it off
      if (!(this.#mine(h, A) || r.hands[h]) || L.age(p) < 14) continue;
      if (A.law && !r.hands[h] && this.#born(h)) r.hands[h] = { since: b.day, owes: 0, how: 'born' };
      if (r.hands[h]) this.#takes(h, p, A);
      else this.#asks(h, p, A);
    }
    this.#runs(place, A);
  }
  // By the law: two who come from houses that are the lord's have a house that is the lord's.
  #born(h) {
    const l = this.b.members(h).filter(p => this.L.age(p) >= 14);
    return l.length > 0 && l.every(p => { const was = this.b.get(p).homes.at(-2)?.who; return was && this.r.hands[was]; }); // prettier-ignore
  }
  // A house that is its own master.
  #asks(h, p, A) {
    const { r, L } = this,
      s = A.steward,
      n = this.due(h),
      coin = Math.min(n, L.has(h, 'coin')),
      // what is not there in coin is paid in grain, as long as there is enough to eat
      short = n - coin,
      grain = L.lasts(h) > STORE ? Math.min(L.has(h, 'grain'), Math.ceil(short / PRICE)) : 0;
    if (coin) this.#coin(h, coin, A);
    if (grain) this.#grain(h, grain, A);
    if (coin + grain * PRICE >= n) {
      if (r.miss[h]) r.miss[h]--;
      if (!r.miss[h]) delete r.miss[h];
      return;
    }
    const t = L.temper(s);
    if (this.c() < cap(0.9 * t.kind - 0.5 * t.greedy + 0.6 * L.feel(s, p), 0, 0.85)) {
      A.soft++;
      if (this.b.day - (r.let[h] ?? -99) < 24) return;
      r.let[h] = this.b.day;
      this.#tell('letoffdues', { by: s, to: p, place: this.b.place(h) }, s, this.b.members(h));
      return;
    }
    L.shift(p, s, -0.05, A.e);
    r.miss[h] = (r.miss[h] ?? 0) + 1;
    if (r.miss[h] >= (A.law ? THRICE - 1 : THRICE)) this.binds(h, 'debt');
  }
  // They give their hands. how: 'debt', 'hunger'. Returns the event, or null.
  binds(h, how = 'debt') {
    const { r, L, b } = this,
      A = this.of(h);
    if (!A || r.hands[h]) return null;
    const p = L.head(h),
      place = b.place(h);
    r.hands[h] = {
      since: b.day,
      owes: Math.round((15 + 5 * b.members(h).length) * Math.max(1, A.rate)),
      how,
    };
    delete r.miss[h];
    return this.#tell('gavehands', { by: A.steward, to: p, who: b.members(h).filter(q => q !== p), place, what: how, w: 3, more: { house: A.name, word: A.word } }, this.#all(place)); // prettier-ignore
  }
  // A house that is the lord's: all but what they need.
  #takes(h, p, A) {
    const { r, L, b } = this,
      o = r.hands[h],
      n = b.members(h).length,
      coin = Math.ceil(PART * Math.max(0, L.has(h, 'coin') - KEEP * n)),
      grain = Math.floor(Math.min(L.has(h, 'grain'), (Math.max(0, L.lasts(h) - STORE) * L.mouths(h)) / 2));
    if (coin) this.#coin(h, coin, A);
    if (grain) this.#grain(h, grain, A);
    L.shift(p, A.steward, -0.02, A.e);
    if (A.law) return;
    o.owes = Math.max(0, Math.round(10 * (o.owes - coin - grain * PRICE - 0.5 * L.hands(h))) / 10);
    if (o.owes > 0) return;
    delete r.hands[h];
    this.#tell(
      'workedoff',
      { by: p, place: b.place(h), w: 2, more: { house: A.name } },
      this.#all(b.place(h)),
    );
  }
  // Bread from the lord for those who belong there, when there is none left. Without the law it goes on what they owe; a hard house counts it twice.
  #bread(place, A) {
    const { r, L, b } = this;
    for (const h of this.houses(place)) {
      const o = r.hands[h];
      if (!o || L.lasts(h) >= 2) continue;
      const n = Math.ceil(b.members(h).length * (A.care < 0.35 ? 2 : 4));
      L.brings(h, 'bread', n);
      this.#send(A, 0, -n);
      if (!A.law) o.owes += n * PRICE * (A.care < 0.35 ? 2 : 1);
    }
  }
  // Whoever is young and bold and has nobody small to feed may go by night. They turn up somewhere else, and do not say where they are from.
  #runs(place, A) {
    const { r, L, b } = this;
    for (const p of this.#all(place)) {
      const age = L.age(p);
      if (!r.hands[L.home(p)] || age < 16 || age > 40 || now(b.get(p).wed) || b.get(p).ill) continue;
      if (this.c() > 0.012 * restless(A.faith) * (1.2 - A.care) * L.temper(p).bold) continue;
      if (L.goesOff(p, 'their lord', A.e ? [A.e] : [])) return;
    }
  }
  // They are let go, for nothing. by: whoever saw to it, an id.
  frees(h, by) {
    const A = this.of(h);
    if (!A || !this.r.hands[h]) return null;
    delete this.r.hands[h];
    delete this.r.miss[h];
    return this.#tell('boughtfree', { by, to: this.L.head(h), place: this.b.place(h), n: 0, w: 3, more: { house: A.name } }, this.#all(this.b.place(h))); // prettier-ignore
  }
  // Somebody pays for them: the coin goes to the lord. by: an id. Returns the event, or null.
  buys(h, by, coin) {
    const { r, L, b } = this,
      A = this.of(h);
    if (!A || !r.hands[h] || coin < this.price(h)) return null;
    this.#send(A, coin);
    delete r.hands[h];
    delete r.miss[h];
    return this.#tell('boughtfree', { by, to: L.head(h), place: b.place(h), n: coin, w: 3, more: { house: A.name } }, this.#all(b.place(h))); // prettier-ignore
  }
}
