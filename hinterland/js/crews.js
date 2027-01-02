// The gangs of a city. In the code they are crews, because the gangs of base/trade.js are those who lie in wait along the roads, and these two know each other. Nobody is in one by lot:
// there are always some who have no work, no house and nobody who waits with the soup, and where three of them stand at the same corner for long enough they have a name.
// What they live on is real. Coin comes out of somebody's purse: the shops of their quarter pay so that nothing happens to them, a great house pays so that something happens to another,
// and the grain that was robbed off a cart on the road comes in by night and is sold where there is none. What keeps them is their quarter. Whoever gives out bread there in a bad winter,
// and pays for the music, is not seen by anybody when the guard asks.
// They know each other by what they wear. Two lots of them who meet in the street need no other reason, and the next time they have one.
//   thousand.crews           one Crews for each city; crews.list: those there are, of(p): the one somebody is in, mark(i): what whoever has that place wears, or null
//   today                    who runs into whom today, and who goes out to do what, each with its hour. It is settled at midnight, unless somebody was there and it has been settled
//                            as it was seen (crewlife.js): settles(x, { won, down, dead })
//   fires                    houses that were set on fire and have not burnt in the plan of the city yet (quarter.js)
// Kept in trade.s.thousand[city].crews: { next, list: [crew], today: [meeting], fires: [{ day, by, n }], lies: [what was done under another's mark], laid: { who: the day they are about again } }
//   crew: { id, name, how: what they wear, hue, q: their quarter, head, men: [who], coin, grain, since, e: the deed it began with, dear and fear: what the quarter thinks of them, 0 to 1,
//     heat: how much the guard has heard of them, beef: { the id of another: { n: 0 to 1, e } }, band: { id, n } the people on the road they deal with, job, feast, thin, you: { n: trust, in } }
//   meeting: { id, how: 'words', 'fight' or 'job', a, b, A, B: [who], h: the hour, done }
import { because } from 'base/ledger.js';
import { hash } from 'base/random.js';
import { quarter, QUARTERS } from './lodgings.js';
import { jobOf } from './thousand.js';
import { shopAt } from './shops.js';

const { floor, max, min, hypot, round, ceil } = Math,
  WEEK = 8,
  FULL = 14,
  NEAR = 5200, // metres from the city, as far as one goes at night with a cart
  tidy = v => round(v * 1000) / 1000,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  // what they quarrel over the first time
  OVER = ['a shoulder', 'a look', 'the dry side of the street', 'a hat', 'a song', 'a place by the well', 'a laugh', 'somebody’s sister'], // prettier-ignore
  NAMES = { sleeve: 'Sleeves', wrist: 'Wrists', brow: 'Brows', neck: 'Scarves' };
export const SIDES = ['north-west side', 'north side', 'north-east side', 'south-east side', 'south side', 'south-west side'], // prettier-ignore
  // where the cloth is worn; the shader knows them by their number and one (base/glsl-folk.js)
  HOW = ['sleeve', 'wrist', 'brow', 'neck'],
  HUES = [
    ['Red', 0xb3261e],
    ['Blue', 0x27509a],
    ['Yellow', 0xd9a521],
    ['Green', 0x2f7d3b],
    ['White', 0xe9e4d6],
    ['Black', 0x16161a],
  ],
  // what a great house gives for it, or whoever else has a reason
  WAYS = { beat: 7, burn: 16, riot: 11 };

export class Crews {
  // city: a Thousand (thousand.js)
  constructor(city) {
    this.city = city;
  }
  get s() {
    return (this.city.s.crews ??= { next: 1, list: [], today: [], fires: [], lies: [], laid: {} });
  }
  get list() {
    return this.s.list;
  }
  get H() {
    return this.city.houses;
  }
  get T() {
    return this.city.tradeOf();
  }
  get day() {
    return floor(this.city.day);
  }
  get court() {
    const { T, city } = this;
    return T.courts[T.node[city.name].side];
  }
  // Dice of their own, so that nobody else's fall differently because of them.
  r() {
    return this.T?.r('crews') ?? 0.5;
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  find(id) {
    return this.list.find(c => c.id === id) ?? null;
  }
  of(p) {
    return this.list.find(c => c.men.includes(p)) ?? null;
  }
  // What whoever has that place in the streets wears: { how, hue, crew }, or null. Under another's mark for a night, if that is what they were paid for.
  mark(i) {
    const p = this.list.length ? this.city.who(i) : null,
      own = p && this.of(p),
      as = own?.job?.as && this.city.day % 1 > 0.5 && this.s.today.some(x => x.how === 'job' && x.a === own.id && x.A.includes(p)), // prettier-ignore
      c = (as && this.find(own.job.as)) || own;
    return c ? { ...this.cloth(c), crew: c } : null;
  }
  cloth(c) {
    return { how: HOW.indexOf(c.how), hue: HUES[c.hue][1] };
  }
  // The part of the city somebody lives in: 0 to QUARTERS - 1.
  where(p) {
    const id = this.H.of.get(p),
      h = this.H.homes[id];
    return h ? quarter(h.k === 'street' ? id : h.at, this.city.look) : 0;
  }
  name(p) {
    return this.H.person(p).name;
  }
  nature(p) {
    return this.city.astray.nature(p);
  }
  about(p) {
    return !(this.s.laid[p] > this.day);
  }
  fit(c) {
    return c.men.filter(p => this.about(p));
  }
  #note(kind, c, o = {}, ...why) {
    const { T, city } = this,
      n = T.node[city.name],
      p = o.p ?? c.head;
    delete o.p;
    return T.note(kind, n, { node: n.id, by: city.id(p), name: this.name(p), crew: c.name, w: 0, ...o, why: because(...why) }); // prettier-ignore
  }
  #felt(l, o) {
    const ids = l.filter(p => this.H.has(p)).map(p => this.city.id(p));
    if (ids.length) this.T.lives.happened({ who: ids, place: this.city.name, ...o });
  }
  #loved(c, by) {
    c.dear = tidy(clamp(c.dear + by));
  }

  // ---------------------------------------------------------------- who is in one
  // How much draws somebody to a corner where others stand who have nothing to do either. 0 and less: nothing at all.
  #pull(p) {
    const { city, H } = this,
      age = H.age(p),
      i = city.place(p),
      h = H.house(p);
    if (age < 15 || age > 34 || h.k === 'office' || city.shops.learns(p) || (i >= 0 && (shopAt(i) || city.office?.(i) || !['townsman', 'carrier', 'child'].includes(jobOf(i))))) return 0; // prettier-ignore
    const { bold, kind } = this.nature(p),
      idle = i < 0 || city.small(i);
    return (
      (city.astray.s.grown.includes(p) ? 0.55 : 0) +
      (idle ? 0.35 : 0) +
      0.25 * min(1, city.N?.hunger ?? 0) +
      0.2 * (1 - (h.rich ?? 0.5)) +
      0.4 * bold -
      0.3 * kind -
      (H.wed(p) ? 0.35 : 0) +
      (age < 24 ? 0.12 : 0)
    );
  }
  #leads(p) {
    return 0.6 * this.nature(p).bold + 0.25 * this.city.astray.s.grown.includes(p) + min(0.3, this.H.age(p) / 100); // prettier-ignore
  }
  #free(q) {
    return [...this.H.of.keys()].filter(p => !this.of(p) && this.where(p) === q).map(p => [p, this.#pull(p)]).filter(([, v]) => v > 0.42).sort((a, b) => b[1] - a[1]).map(([p]) => p); // prettier-ignore
  }
  #forms(q) {
    const { s, city } = this,
      hunger = min(1, city.N?.hunger ?? 0);
    if (this.list.some(c => c.q === q)) return;
    const l = this.#free(q).slice(0, 5);
    if (l.length < 3) return;
    // where others go about with a cloth on their arm, one is glad not to be alone
    if (this.r() > 0.05 + 0.25 * hunger + 0.03 * l.length + (this.list.length ? 0.06 : 0)) return;
    const head = [...l].sort((a, b) => this.#leads(b) - this.#leads(a))[0],
      taken = f => new Set(this.list.map(f)),
      hues = taken(c => c.hue),
      hows = taken(c => c.how),
      free = HUES.map((_, i) => i).filter(i => !hues.has(i)),
      kinds = HOW.filter(h => !hows.has(h)),
      hue = this.one(free),
      // black on black hair is no mark at all
      seen = (kinds.length ? kinds : HOW).filter(h => h !== 'brow' || HUES[hue][0] !== 'Black'),
      how = this.one(seen.length ? seen : ['sleeve']),
      c = { id: `${city.name}:c${s.next++}`, name: `the ${HUES[hue][0]} ${NAMES[how]}`, how, hue, q, head, men: l, coin: 0, grain: 0, since: this.day, e: null, dear: 0.2, fear: 0.1, heat: 0, beef: {} }; // prettier-ignore
    for (const p of l) {
      const o = city.real(p),
        n = min(1, o.coin);
      o.coin -= n;
      c.coin += n;
    }
    s.list.push(c);
    c.e = this.#note('wore the same cloth', c, { what: SIDES[q], cloth: how, n: l.length, w: 1 }, hunger > 0.3 ? city.N.hungry : null)?.id ?? null; // prettier-ignore
    this.#felt(l, { did: 'joined in', thing: c.name, good: 0.5, relief: 0.6 });
  }
  // Somebody more, or somebody less.
  #folk(c) {
    const { H, s } = this;
    c.men = c.men.filter(p => H.has(p));
    for (const p of [...c.men]) {
      const age = H.age(p);
      // there comes a day on which one has somebody at home, and one's knees hurt
      if (p !== c.head && this.r() < (age > 34 ? 0.04 : H.wed(p) ? 0.012 : 0.002)) this.#leaves(c, p);
    }
    if (c.men.length < 2) return this.#ends(c);
    if (!c.men.includes(c.head)) this.#follows(c);
    else if (H.age(c.head) > 46 && this.r() < 0.03) {
      this.#leaves(c, c.head);
      if (c.men.length < 2) return this.#ends(c);
      this.#follows(c);
    }
    if (c.men.length < FULL && c.coin > 1.5 * c.men.length && this.r() < 0.2 + 0.3 * c.dear) {
      const [p] = this.#free(c.q);
      if (p) {
        c.men.push(p);
        this.#felt([p], { did: 'joined in', thing: c.name, good: 0.4, relief: 0.5 });
      }
    }
    for (const p in s.laid) if (s.laid[p] <= this.day || !H.has(p)) delete s.laid[p];
  }
  #leaves(c, p) {
    c.men = c.men.filter(k => k !== p);
  }
  #follows(c) {
    const was = c.head;
    c.head = [...c.men].sort((a, b) => this.#leads(b) - this.#leads(a))[0];
    c.was = was;
    this.#note('speaks for them now', c, { what: SIDES[c.q], n: c.men.length }, c.e);
  }
  #ends(c, to = null) {
    const { s, T, city } = this;
    if (!this.find(c.id)) return;
    const p = c.men[0];
    c.coin += c.you?.owed ?? 0;
    if (to) to.coin += c.coin;
    else if (p) city.real(p).coin += c.coin;
    else T.purses.put(city.name, c.coin);
    city.N.stock.food += to ? 0 : c.grain;
    if (to) to.grain += c.grain;
    else if (p) this.#note('took off the cloth', c, { p, what: SIDES[c.q], years: floor((this.day - c.since) / 96), w: 1 }, c.e); // prettier-ignore
    s.list = s.list.filter(o => o !== c);
    for (const o of s.list) delete o.beef[c.id];
    s.today = s.today.filter(x => x.done || (x.a !== c.id && x.b !== c.id));
  }

  // ---------------------------------------------------------------- what they live on
  #shares(c) {
    const { city } = this,
      l = c.men,
      n = min(c.coin, 0.16 * l.length);
    for (const p of l) city.real(p).coin += n / l.length;
    c.coin -= n;
    if (c.you?.in && c.coin > 1) ((c.coin -= 0.16), (c.you.owed = tidy((c.you.owed ?? 0) + 0.16)));
    c.thin = n < 0.08 * l.length ? (c.thin ?? 0) + 1 : max(0, (c.thin ?? 0) - 1);
    if (c.thin > 24 && this.r() < 0.06) this.#leaves(c, l.at(-1) === c.head ? l[0] : l.at(-1));
  }
  // Their own street gives because it is glad that they stand there. Everybody else's pays so that nothing happens to the shop; and if it is a street where others stand already,
  // these hear of it the same evening.
  #doors(c) {
    const { city, H } = this,
      home = this.r() < 0.35,
      l = Object.keys(city.shops.s).map(Number).filter(i => city.shops.craft(i)).map(i => [i, city.who(i)]).filter(([, p]) => p && H.has(p) && !this.of(p) && (this.where(p) === c.q) === home); // prettier-ignore
    if (!l.length) return;
    const [i, p] = this.one(l),
      o = city.real(p),
      { bold } = this.nature(p);
    if (home) {
      const n = min(1.5, 0.06 * o.coin);
      if (this.r() > 0.25 + c.dear) return;
      o.coin -= n;
      c.coin += n;
      return;
    }
    const n = min(5, 0.16 * o.coin),
      theirs = this.list.find(k => k !== c && k.q === this.where(p));
    if (n < 0.4) return;
    if (theirs && this.r() < 0.12) this.#sours(c, theirs, 0.16, this.beef(c, theirs) > 0 ? null : this.#note('took from their street', c, { to: city.id(theirs.head), of: this.name(theirs.head), other: theirs.name, what: SIDES[theirs.q], w: 1 }, c.e)?.id); // prettier-ignore
    if (this.r() < 0.35 + 0.6 * c.fear + 0.4 * (1 - bold)) {
      o.coin -= n;
      c.coin += n;
      return;
    }
    // what they are paid for not happening has to happen once in a while
    if (this.r() > 0.5) return;
    const by = this.one(this.fit(c).length ? this.fit(c) : c.men),
      e = this.#note('broke the shutters', c, { p: by, to: city.id(p), of: this.name(p), what: city.shops.craft(i) }, c.e); // prettier-ignore
    c.fear = tidy(clamp(c.fear + 0.14));
    c.heat += 0.2;
    this.#felt([p], { to: city.id(by), did: 'stood', back: 'struck', hurt: 0.4, danger: 0.6, loss: 0.3, wrong: 0.1, living: 1 }); // prettier-ignore
    this.T.cases[city.name].done({ kind: 'squeezed', day: this.day, by: city.id(by), to: city.id(p), what: 'coin', worth: n, saw: this.r() < 0.5 - 0.5 * c.fear ? [city.id(p)] : [], place: city.name, why: e?.id }); // prettier-ignore
  }
  // How little anybody of the quarter has seen when somebody asks, 0 to 1.
  silent(c) {
    return clamp(0.75 * c.dear + 0.5 * c.fear);
  }
  // ---- the people on the road
  // Carts are robbed out there whoever lives in the city (trade.js). What they can't eat they can't sell either, for everybody at a market knows whose sacks those were. Somebody
  // in the city can, by night.
  #road(c, week) {
    const { T, city } = this,
      at = T.node[city.name],
      g = c.band && T.gang(c.band.id);
    if (!g) {
      const near = T.s.gangs.filter(g => hypot(g.x - at.x, g.z - at.z) < NEAR && g.men.length > 1).sort((a, b) => hypot(a.x - at.x, a.z - at.z) - hypot(b.x - at.x, b.z - at.z))[0]; // prettier-ignore
      if (!week || !near || c.men.length < 4 || this.r() > 0.2 + 0.4 * (near.hoard?.food > 4)) return;
      const again = c.band;
      c.band = { id: near.id, n: again ? tidy(0.6 * again.n) : 0.2, e: again?.e ?? null };
      // the way out there by night is known by now, and so is what one says
      if (!again) c.band.e = this.#note('came to an understanding', c, { to: near.id, of: near.name, w: 1 }, c.e, near.why)?.id ?? null; // prettier-ignore
      return;
    }
    // somebody stands at the gate all day, and hears what is to come in, and when. Of bread for a hungry city too
    const relief = T.s.parties.some(p => p.relief && p.to === city.name);
    if (
      !g.tip &&
      this.nature(c.head).kind < (relief ? 0.55 : 0.9) &&
      this.r() < (relief ? 0.3 : 0.03) * (0.4 + c.band.n)
    ) {
      // prettier-ignore
      g.tip = { to: city.name, until: T.day + 4, food: true };
      this.#note('told them which cart', c, { to: g.id, of: g.name, ...(relief && { what: 'relief', w: 1 }) }, c.band.e); // prettier-ignore
    }
    const has = g.hoard?.food ?? 0,
      k = floor(min(has, c.coin / 0.3, 24));
    if (k < 3 || this.r() > 0.35 + 0.4 * c.band.n) return;
    g.hoard.food -= k;
    g.coin = (g.coin ?? 0) + 0.3 * k;
    c.coin -= 0.3 * k;
    c.grain += k;
    c.band.n = tidy(clamp(c.band.n + 0.1));
    const cart = T.ledger.deeds({ kind: 'robbed', by: g.id, since: T.day - 40 }, 1)[0];
    c.sacks = this.#note('sacks by night', c, { to: g.id, of: g.name, n: k, w: 1 }, cart?.id, c.band.e)?.id ?? null; // prettier-ignore
  }
  // What lies under somebody's stair is worth most when there is nothing else. Some of them sell all of it. Some have a grandmother in the quarter, and some can count.
  #sells(c) {
    const { T, city } = this,
      { N } = city,
      hunger = min(1, N.hunger ?? 0);
    if (!(c.grain > 0) || (hunger < 0.15 && this.r() > 0.05)) return;
    const { kind } = this.nature(c.head),
      wants = 0.5 * kind + 0.5 * (1 - c.dear) + 0.1 * (c.coin > 20),
      k = min(c.grain, 8 + floor(8 * this.r()));
    c.grain -= k;
    N.stock.food += k;
    if (wants > (hunger > 0.15 ? 0.3 : 0.4) + 0.45 * this.r()) {
      this.#loved(c, 0.18);
      c.gave = this.#note('bread in the quarter', c, { what: SIDES[c.q], n: k, w: hunger > 0.3 ? 2 : 1 }, c.sacks, N.hungry)?.id ?? null; // prettier-ignore
      for (const [id, o] of Object.entries(city.s.homes)) {
        const h = this.H.homes[id];
        if (h?.f[0] && this.where(h.f[0]) === c.q) o.bread = min(12, o.bread + 2);
      }
      const l = this.#folks(c, 3);
      this.#felt(l, { to: city.id(c.head), did: 'was given', thing: 'bread', good: 0.8, relief: 0.7, living: 1 }); // prettier-ignore
      return;
    }
    c.coin += T.purses.take(city.name, k * (0.8 + 2 * hunger));
    if (hunger > 0.15) {
      this.#note('sold it dear', c, { n: k, w: 1 }, c.sacks, N.hungry);
      this.#loved(c, -0.03);
    }
  }
  // Some people of their quarter who are not of them.
  #folks(c, n) {
    const l = [];
    for (let k = 0; k < 40 && l.length < n; k++) {
      const id = this.city.any(this.r()),
        p = id && this.city.ref(id);
      if (p && this.H.age(p) >= 16 && !this.of(p) && this.where(p) === c.q && !l.includes(p)) l.push(p);
    }
    return l;
  }
  // What is over goes back to where it came from, and with music.
  #gives(c) {
    const { city, T, H } = this;
    if (c.coin < 6) return;
    for (const [id, o] of Object.entries(city.s.homes)) {
      const h = H.homes[id];
      if (o.coin > 0.8 || !h?.f.length || h.k === 'office' || this.where(h.f[0]) !== c.q || this.r() > 0.2 + 0.5 * this.nature(c.head).kind) continue; // prettier-ignore
      c.coin -= 2;
      o.coin += 2;
      this.#loved(c, 0.02);
      if (c.coin < 6) return;
    }
    if (c.coin < 9 + c.men.length || this.day - (c.feast ?? -99) < 50 || this.r() > 0.15) return;
    const n = round(5 + 0.25 * c.coin);
    c.coin -= n;
    T.purses.put(city.name, n); // the brewer, the baker and the man with the pipes
    c.feast = this.day + 1;
    this.#loved(c, 0.2);
    this.#note('paid for the music', c, { what: SIDES[c.q], n, w: 1 }, c.won ?? c.e);
    delete c.won;
    this.#felt(this.#folks(c, 4), { did: 'danced', thing: 'the music', good: 0.7, wonder: 0.3, common: 0.4 });
  }

  // ---------------------------------------------------------------- two lots of them in one street
  beef(a, b) {
    return a.beef[b.id]?.n ?? 0;
  }
  #sours(a, b, n, e) {
    for (const [x, y] of [[a, b], [b, a]]) { const o = (x.beef[y.id] ??= { n: 0, e: null }); o.n = tidy(clamp(o.n + n)); if (e) o.e = e; } // prettier-ignore
  }
  // Who runs into whom today. Most days nobody does; and most who do cross the street.
  #meets() {
    const { s, list } = this;
    for (const [n, a] of list.entries())
      for (const b of list.slice(n + 1)) {
        const A = this.fit(a),
          B = this.fit(b);
        if (A.length < 2 || B.length < 2) continue;
        const beef = this.beef(a, b),
          gap = abs6(a.q - b.q);
        if (this.r() > ((0.03 + 0.05 * beef) * Math.sqrt(A.length * B.length)) / (3 + gap)) continue;
        const hot = (this.nature(a.head).bold + this.nature(b.head).bold) / 2,
          fight = beef > 0.15 && this.r() < 0.25 + 0.5 * beef + 0.3 * (hot - 0.5),
          at = this.r() < 0.5 ? a : b,
          some = l => l.sort((p, q) => this.#leads(q) - this.#leads(p)).slice(0, 2 + floor(this.r() * min(5, l.length - 1))); // prettier-ignore
        s.today.push({ id: s.next++, how: fight ? 'fight' : 'words', a: a.id, b: b.id, A: some(A), B: some(B), q: at.q, h: tidy(12.5 + 6.5 * this.r()) }); // prettier-ignore
      }
  }
  // It is over. o: as it was seen, { won: 'a', 'b' or null, down: [who], dead: [who] }; without it, as such things go.
  settles(x, o = null) {
    if (x.done) return;
    x.done = 1;
    const a = this.find(x.a),
      b = x.b ? this.find(x.b) : null;
    if (!a) return;
    if (x.how === 'job') return this.#does(a, x);
    if (!b) return;
    if (x.how === 'words') return this.#words(a, b, x);
    this.#fought(a, b, x, o ?? this.#guess(a, b, x));
  }
  #words(a, b, x) {
    const was = this.beef(a, b);
    if (was > 0) return this.#sours(a, b, 0.05);
    const over = this.one(OVER),
      e = this.#note('would not step aside', a, { p: this.one(x.A), to: this.city.id(x.B[0]), of: this.name(x.B[0]), other: b.name, what: over, w: 1 }); // prettier-ignore
    this.#sours(a, b, 0.25, e?.id);
  }
  // Without anybody there to look: who is more, who is bolder, and on whose ground it was. People come out of their doors for somebody they like.
  #guess(a, b, x) {
    const has = (c, l) => l.reduce((n, p) => n + 0.6 + 0.6 * this.nature(p).bold, 0) + (x.q === c.q ? 2.5 * c.dear : 0) + (c.knows?.id === (c === a ? b : a).id && this.day - c.knows.day < 12 ? 1.5 : 0), // prettier-ignore
      [u, v] = [has(a, x.A) * (0.6 + 0.8 * this.r()), has(b, x.B) * (0.6 + 0.8 * this.r())],
      won = u > v ? 'a' : 'b',
      lost = won === 'a' ? x.B : x.A,
      down = lost.filter(() => this.r() < 0.45);
    if (!down.length) down.push(lost[0]);
    return { won, down, dead: this.r() < 0.05 * (1 + this.beef(a, b)) ? [down[0]] : [] };
  }
  #fought(a, b, x, { won, down = [], dead = [] }) {
    const { city, H, T } = this,
      [W, L] = won === 'b' ? [b, a] : [a, b],
      [w, l] = won === 'b' ? [x.B, x.A] : [x.A, x.B],
      is = p => H.has(p),
      by = w.find(is) ?? W.head,
      to = dead.find(is) ?? l.find(is) ?? L.head,
      cause = a.beef[b.id]?.e,
      e = this.#note('fought in the street', W, { p: by, to: city.id(to), of: this.name(to), other: L.name, what: SIDES[x.q], n: x.A.length + x.B.length, down: down.length, ...(dead.length && { dead: dead.length }), ...(won === null && { even: 1 }), w: dead.length ? 2 : 1 }, cause); // prettier-ignore
    for (const p of down) if (!dead.includes(p)) this.s.laid[p] = this.day + 2 + floor(7 * this.r());
    this.#felt(down.filter(is), { to: city.id(by), did: 'fell', back: 'struck', hurt: 0.5, danger: 0.6, wrong: 0.2, living: 1 }); // prettier-ignore
    this.#sours(a, b, dead.length ? 0.4 : 0.12, e?.id);
    W.won = e?.id;
    W.fear = tidy(clamp(W.fear + 0.06));
    for (const c of [a, b]) {
      c.heat += 0.15 + 0.6 * dead.length;
      if (x.q === c.q) this.#loved(c, c === W ? 0.02 : -0.03);
    }
    for (const p of dead.filter(is)) {
      T.cases[city.name].done({ kind: 'killed', day: this.day, by: city.id(by), to: city.id(p), what: 'a life', saw: [], place: city.name, why: e?.id }); // prettier-ignore
      city.dies(p, 'violence', city.id(by));
    }
    a.men = a.men.filter(is);
    b.men = b.men.filter(is);
    // those who are left have seen enough of it, and the others have room
    if (won && L.men.length && L.men.length < 5 && this.beef(a, b) > 0.6 && this.r() < 0.3) {
      this.#note('went over to them', W, { to: city.id(L.men[0]), of: this.name(L.men[0]), other: L.name, n: L.men.length, w: 1 }, e?.id); // prettier-ignore
      W.men.push(...L.men.splice(0));
      this.#ends(L, W);
    }
  }
  // What small ears hear (smallears.js): children get in everywhere, and one of them costs less than a mug. What they bring is a deed of its own; where the other lot drink, and when, is
  // worth a good deal to whoever means to be there first.
  #listens(c) {
    const { city } = this,
      foe = this.list.filter(o => this.beef(c, o) > 0.2).sort((a, b) => this.beef(c, b) - this.beef(c, a))[0];
    if (!foe || c.coin < 10 || this.r() > 0.25) return;
    city.ears?.employs?.({ by: c.id, purse: c, what: 'follow', of: city.id(foe.head) });
  }
  // One of them has come back.
  heard(e) {
    const c = e.kind === 'a child came back' && this.find(e.to),
      foe =
        c && e.k === 'life' && this.list.find(o => o !== c && o.men.some(p => this.city.id(p) === e.about));
    if (foe) c.knows = { id: foe.id, day: this.day, e: e.id };
  }
  #cools() {
    const { list } = this;
    for (const [n, a] of list.entries())
      for (const b of list.slice(n + 1)) {
        const o = a.beef[b.id];
        if (!o) continue;
        a.beef[b.id].n = b.beef[a.id].n = tidy(o.n * 0.996);
        if (o.n > 0.1) {
          // two who have both been carried home often enough, and somebody who knows both their mothers
          const calm = this.nature(a.head).kind * this.nature(b.head).kind;
          if (this.r() > 0.006 * calm) continue;
          this.#note('shook hands on it', a, { to: this.city.id(b.head), of: this.name(b.head), other: b.name, w: 1 }, o.e); // prettier-ignore
        }
        delete a.beef[b.id];
        delete b.beef[a.id];
      }
  }

  // ---------------------------------------------------------------- what they are paid for
  // Two great houses who can't stand each other, and one that would rather not be seen doing anything about it. Whoever is paid may be paid to look like somebody else.
  #asked(c) {
    const { court } = this;
    if (c.job || c.men.length < 4 || c.rest > this.day || this.r() > 0.3) return;
    const l = [];
    for (const h of court.houses) {
      const p = court.head(h);
      if (!p || p.you || h.coin < 12) continue;
      for (const k of court.houses) {
        const t = k === h ? 1 : court.tie(h.id, k.id);
        if (t < -0.2 && court.head(k)) l.push([h, k, p, -t + 0.5 * p.bold - 0.7 * p.just - 0.35]);
      }
    }
    const best = l.sort((a, b) => b[3] - a[3])[0];
    if (!best || best[3] < this.r()) return;
    const [h, k, p] = best,
      hunger = min(1, this.city.N.hunger ?? 0),
      way =
        hunger > 0.2 && this.r() < 0.5
          ? 'riot'
          : p.just < 0.4 && p.bold > 0.5 && this.r() < 0.4
            ? 'burn'
            : 'beat';
    this.hires(c, { from: h, by: { id: court.soul(p), name: p.name, house: h.id }, to: k.id, way });
  }
  // Somebody pays for it. from: { coin }, whose purse; by: { id, name, house }; to: the id of a great house; way: one of WAYS; as: the id of the crew it is to be blamed on.
  hires(c, { from, by, to, way, as }) {
    const n = WAYS[way];
    if (c.job || from.coin < n || !this.court.c.houses[to]) return null;
    from.coin -= n;
    c.coin += n;
    const foe = this.list.filter(o => o !== c).sort((a, b) => this.beef(c, b) - this.beef(c, a))[0];
    as ??= by.id !== 'you' && foe && this.r() < 0.35 + 0.4 * this.beef(c, foe) ? foe.id : undefined;
    const e = this.#note('took the coin', c, { to: by.id, of: by.name, what: way, n, ...(as && { as: this.find(as)?.name }), w: 1 }, c.e); // prettier-ignore
    c.job = { by, to, way, day: this.day + 1 + floor(3 * this.r()), e: e?.id ?? null, ...(as && { as }) };
    return c.job;
  }
  #goes(c) {
    const J = c.job;
    if (!J || J.day > this.day) return;
    const l = this.fit(c);
    if (l.length < 2) return;
    this.s.today.push({ id: this.s.next++, how: 'job', a: c.id, A: l.slice(0, 7), q: c.q, h: J.way === 'riot' ? 14 : 21.5 }); // prettier-ignore
  }
  #does(c, x) {
    const { court, city, s } = this,
      J = c.job;
    if (!J) return;
    delete c.job;
    c.rest = this.day + 20 + floor(20 * this.r());
    const k = court.c.houses[J.to],
      v = k && this.one(court.members(k).filter(p => court.age(p) >= 16 && !p.you));
    if (!v) return;
    const as = J.as && this.find(J.as),
      seen = as || this.r() > this.silent(c) ? (as ?? c) : null,
      o = { p: x.A.find(p => this.H.has(p)) ?? c.head, to: court.soul(v), of: v.name, house: k.name, for: J.by.name, ...(seen && { seen: seen.name }), ...(as && { as: as.name }), n: x.A.length }; // prettier-ignore
    let e;
    if (J.way === 'riot') {
      const hunger = min(1, city.N.hunger ?? 0);
      // those who were given bread by them come too, and a good many who only heard the noise
      e = this.#note('stirred the street', c, { ...o, w: 1 }, J.e);
      court.soft.unrest({ over: hunger > 0.1 ? 'bread' : 'the house', name: v.name, heat: 0.1 + 0.02 * c.men.length + 0.25 * c.dear + 0.3 * hunger, why: e?.id }); // prettier-ignore
      court.angers(k, 0.1, e?.id);
    } else if (J.way === 'burn') {
      const lost = round(0.25 * k.coin);
      k.coin -= lost;
      this.T.purses.put(city.name, lost); // whoever builds it up again lives here
      e = this.#note('set it on fire', c, { ...o, w: 2 }, J.e);
      s.fires = [...s.fires, { day: this.day, by: seen?.name ?? 'nobody knows who', e: e?.id ?? null }].slice(-3); // prettier-ignore
      c.heat += 0.7;
    } else {
      e = this.#note('waited in the dark', c, { ...o, w: 1 }, J.e);
      c.heat += 0.25;
    }
    if (seen) seen.heat += 0.4;
    // the house that was hit has its own thoughts about who pays for such things, and is not always right
    const think = [...court.houses].filter(h => h !== k).sort((a, b) => court.tie(k.id, a.id) - court.tie(k.id, b.id))[0]; // prettier-ignore
    if (think) court.binds(k.id, think.id, -0.08);
    if (as) {
      s.lies = [...s.lies, { day: this.day, e: e?.id ?? null, by: c.id, as: as.id, house: J.by.house ?? null, to: k.id, what: J.way, n: x.A.length }].slice(-6); // prettier-ignore
      this.#felt(as.men.slice(0, 6), { did: 'was accused', thing: 'what others did', wrong: 0.2, hurt: 0.4, danger: 0.4 }); // prettier-ignore
    }
  }
  // Seven people were there, and each of them drinks. It comes out, or it does not.
  #truth() {
    const { s, court, city } = this;
    for (const o of [...s.lies]) {
      const c = this.find(o.by),
        as = this.find(o.as);
      if (!c || !as || this.day - o.day > 192) {
        s.lies = s.lies.filter(q => q !== o);
        continue;
      }
      if (this.r() > 0.0012 * o.n) continue;
      s.lies = s.lies.filter(q => q !== o);
      const p = this.one(c.men),
        h = court.c.houses[o.house];
      const e = this.#note('it had been the others', c, { p, to: city.id(as.head), of: this.name(as.head), other: as.name, what: o.what, ...(h && { house: h.name }), w: 2 }, o.e); // prettier-ignore
      this.#sours(c, as, 0.5, e?.id);
      if (h && court.c.houses[o.to]) {
        court.binds(o.to, o.house, -0.3);
        court.angers(court.c.houses[o.to], 0.1, e?.id);
      }
    }
  }

  // ---------------------------------------------------------------- the guard
  // Too much has been heard of them. The guard goes from door to door, and either somebody has seen something or nobody has.
  #guard(c) {
    const { T, city, court } = this;
    c.heat = tidy(c.heat * 0.985);
    const G = court.holder('guard');
    if (c.heat < 1 || !G || this.r() > 0.1 + 0.15 * G.bold) return;
    const why = c.won ?? c.e;
    c.heat = tidy(c.heat * 0.35);
    if (this.r() < this.silent(c)) {
      this.#note('nobody had seen them', c, { to: court.soul(G), of: G.name, what: SIDES[c.q], w: 1 }, c.gave ?? why); // prettier-ignore
      return;
    }
    const l = this.fit(c).filter(p => this.H.age(p) >= 15).slice(0, 1 + floor(2.5 * this.r())), // prettier-ignore
      [first] = l;
    if (!first) return;
    const e = this.#note('fetched from their beds', c, { p: first, to: court.soul(G), of: G.name, what: SIDES[c.q], n: l.length, w: 1 }, why); // prettier-ignore
    for (const p of l) {
      // somebody who knows people out there is not out there alone
      this.#leaves(c, p);
      const g = c.band && T.gang(c.band.id);
      if (g) c.band.n = tidy(clamp(c.band.n + 0.2));
      this.#felt([p], { did: 'was sent away', thing: 'the gate', loss: 0.7, hurt: 0.5, danger: 0.4 });
      city.goes(city.id(p), 'banished');
    }
    c.fear = tidy(c.fear * 0.6);
    return e;
  }

  // ---------------------------------------------------------------- a day
  step(day) {
    if (!this.T || !this.court) return;
    this.T.ledger.hears(`crews of ${this.city.name}`, e => this.heard(e));
    const { s } = this;
    for (const x of s.today) this.settles(x);
    s.today = [];
    this.#truth();
    for (let q = 0; q < QUARTERS; q++) if ((day + q) % WEEK === 0) this.#forms(q);
    for (const [n, c] of [...this.list].entries()) {
      if (!this.find(c.id)) continue;
      this.#folk(c);
      if (!this.find(c.id)) continue;
      // as long as they stand there nobody else comes and asks
      c.dear = tidy(c.dear + 0.003 * (0.4 - c.dear));
      c.fear = tidy(c.fear * 0.99);
      if ((day + n) % 2 === 0) this.#doors(c);
      this.#shares(c);
      if ((day + n) % WEEK === 0) {
        this.#gives(c);
        this.#asked(c);
        this.#listens(c);
      }
      this.#road(c, (day + n) % WEEK === 0);
      this.#sells(c);
      this.#guard(c);
      if (c.men.length) this.#goes(c);
    }
    this.#cools();
    this.#meets();
  }
  // ---------------------------------------------------------------- whoever plays
  // Kept with the crew: you: { n: what they think of whoever plays, -1 to 1, in: 1 if the cloth has been given to them too, since, owed: coin put aside for them }
  you(c) {
    return (c.you ??= { n: 0 });
  }
  trusts(c, by) {
    if (!c) return;
    const o = this.you(c);
    o.n = tidy(clamp(o.n + by, -1, 1));
    if (o.in && o.n < -0.2) this.leaves(c, 1);
  }
  get yours() {
    return this.list.find(c => c.you?.in) ?? null;
  }
  joins(c) {
    if (this.yours) return null;
    Object.assign(this.you(c), { in: 1, since: this.day, owed: 0 });
    return this.#note('put on the cloth', c, { by: 'you', name: 'Somebody on foot', to: this.city.id(c.head), of: this.name(c.head), w: 1 }, c.e); // prettier-ignore
  }
  leaves(c, thrown = 0) {
    const o = this.you(c);
    delete o.in;
    delete o.owed;
    return this.#note('gave back the cloth', c, { by: 'you', name: 'Somebody on foot', to: this.city.id(c.head), of: this.name(c.head), ...(thrown && { thrown }), w: 1 }, c.e); // prettier-ignore
  }
  // What has been put aside for them goes into their bag.
  pays(c, bag) {
    const n = floor(c.you?.owed ?? 0);
    if (!n) return 0;
    c.you.owed = tidy(c.you.owed - n);
    bag.coin += n;
    return n;
  }
  // Sacks that are not asked about: cheaper than on the market as long as there is enough, and dearer when there is not.
  get price() {
    return 1 + round(4 * min(1, this.city.N?.hunger ?? 0));
  }
  // n sacks from them to the bag, or from the bag to them if n is below 0. False if somebody has not got it.
  deals(c, bag, n) {
    const coin = Math.abs(n) * this.price - (n < 0 ? Math.abs(n) * ceil(this.price / 3) : 0),
      [from, to] = n > 0 ? [c, bag] : [bag, c],
      k = Math.abs(n),
      has = n > 0 ? c.grain : bag.food;
    if (has < k || to.coin < coin) return false;
    if (n > 0) ((c.grain -= k), (bag.food += k));
    else ((bag.food -= k), (c.grain += k));
    to.coin -= coin;
    from.coin += coin;
    this.trusts(c, 0.06);
    return coin;
  }
  // Coin for bread in the quarter, given by whoever plays: bought here, and carried up the stairs by them.
  treats(c, bag, n) {
    if (bag.coin < n) return false;
    bag.coin -= n;
    this.T.purses.put(this.city.name, n);
    for (const [id, o] of Object.entries(this.city.s.homes)) {
      const h = this.H.homes[id];
      if (h?.f[0] && this.where(h.f[0]) === c.q) o.bread = min(12, o.bread + 1);
    }
    this.#loved(c, 0.03 * n);
    this.trusts(c, 0.03 * n);
    c.gave = this.#note('bread in the quarter', c, { what: SIDES[c.q], n, w: 1 }, c.e)?.id ?? null;
    return true;
  }
  // ---- for whoever looks
  // How somebody of the city would say where that is.
  side(q) {
    return SIDES[q];
  }
  dice(c, n) {
    return hash(parseInt(c.id.split(':c')[1]), n, 2297);
  }
}
// How far two quarters are from each other, going round.
function abs6(d) {
  const k = Math.abs(d) % QUARTERS;
  return min(k, QUARTERS - k);
}
