// The shops of a city's thousand (thousand.js): benches, stalls on the market, and the three houses everybody needs, the tavern, the smithy and the stable. Each belongs to a place
// in the city and outlives whoever works there. When they die, leave or are too old, it goes to somebody who works with them as an equal, a child, one who learned there, whoever they
// were married to, somebody else of the family, or whoever pays for it (base/succession.js); and when nobody wants it, or nobody who wants it can do the work, it closes. Then
// after a while somebody begins there with whatever the city has too little of. So the trades of a city change, and no shop is there for ever.
// Kept in trade.s.thousand[city].shops: { place: { c: what is made there, since, from: [[who had it before, how it went on from them, day]], p: a partner, ap: [[who learns there, since, the day they
//   knew it or null, the house they come from]], shut: the day it closed, was: who had it then, k: how good whoever has it is, where that is not
//   yet all there is to know, called: [whose name has stuck to it, for how many years they had it] } }
import { FIT, LONG, custom, does, follows, lacks } from 'base/succession.js';
import { TRADES, USUAL, book, costs, draws, fills, gets, makes, share, works } from 'base/counter.js';
import { HOUSEHOLD, RECIPES } from 'base/workshops.js';
import { because } from 'base/ledger.js';
import { hash } from 'base/random.js';

const { floor, max, min } = Math,
  YEAR = 96,
  WEEK = 8,
  BEFORE = 4, // how many of those who had it are remembered
  STICKS = 8, // years somebody has to have had it until the place is called after them, whoever works there by then
  NEEDS = {
    carpenter: 'wood',
    cooper: 'wood',
    fletcher: 'wood',
    smith: 'iron',
    cobbler: 'hides',
    potter: 'clay',
    mason: 'stone',
    mercer: 'wares',
  }, // what cannot be made out of nothing
  USED = { smith: 'smithed', carpenter: 'hewn' }, // where it is written down how much of the city's iron and wood they have had
  DUG = { clay: 0.0007, stone: 0.0009 }, // a day for everybody who lives there, out of the ground before the gates, and nothing while it is frozen
  HEAP = 25,
  // What comes to a house with what happens there: [of which craft, what, how many pieces that is, for how many days they wait until they do without, how many of ten want it]
  NEEDED = {
    died: [
      ['carpenter', 'a coffin', 2, 4, 10],
      ['cook', 'supper for afterwards', 4, 5, 6],
      ['mason', 'a stone with a name on it', 2, 40, 3],
    ],
    wed: [
      ['carpenter', 'a chest', 3, 24, 10],
      ['butcher', 'a pig', 4, 6, 7],
      ['potter', 'bowls for two', 4, 20, 10],
      ['mercer', 'ribbons', 3, 8, 7],
      ['cobbler', 'shoes to be married in', 1, 12, 8],
    ],
    born: [
      ['carpenter', 'a cradle', 1, 16, 10],
      ['spinner', 'wool for a shawl', 1, 16, 7],
    ],
  },
  // What is worn out by somebody's work: for whom, after how many days, how many pieces. Until they have it they get less done.
  WORN = {
    smith: {
      for: ['carpenter', 'cooper', 'mason', 'cobbler', 'butcher', 'cook', 'fletcher'],
      days: 48,
      n: 1,
    },
    cooper: { for: ['butcher', 'baker', 'cobbler', 'potter'], days: 60, n: 1 },
    potter: { for: ['cook', 'baker', 'butcher'], days: 32, n: 3 },
    mason: { for: ['baker', 'potter', 'smith'], days: 96, n: 2 },
    spinner: { for: ['weaver'], days: 8, n: 2 }, // or they have to spin it themselves, in the evening
    cobbler: { for: ['guard', 'carrier'], days: 192, n: 1 }, // who walks for a living
  },
  WALL = { days: 4, n: 1, war: 3, arms: 1 }, // sheaves of arrows for the city's own, and how much an armoury is the better for one
  // what a city makes, and how many of each it wants for a hundred people
  KINDS = { carpenter: 1.3, cooper: 0.9, baker: 1, weaver: 0.7, potter: 0.9, mason: 1, cobbler: 1.5, fletcher: 0.5, smith: 1, butcher: 1.1, spinner: 1, cook: 1.3, mercer: 0.9 }, // prettier-ignore
  STALL = { stall: 9.6 },
  // whose work the city cannot do without: if nobody follows, somebody comes
  HOUSES = { 700: 'innkeeper', 702: 'smith', 704: 'ostler' },
  PUPIL = { 700: 'tavern', 702: 'smithy' };
export const MAKERS = Object.keys(KINDS);
export const shopAt = i => (i >= 104 && i < 330) || i in HOUSES;
const made = i => i >= 200 && i < 330,
  need = q => NEEDED[q.k].find(n => n[0] === q.c);

export class Shops {
  constructor(city) {
    this.city = city;
  }
  get s() {
    void this.city.hold;
    return this.city.s.shops;
  }
  get houses() {
    return this.city.houses;
  }
  get day() {
    return floor(this.city.day);
  }
  r() {
    return this.city.r();
  }
  begin() {
    const { city } = this;
    city.s.shops = {};
    for (let i = 104; i < 705; i++) if (shopAt(i)) city.s.shops[i] = { c: HOUSES[i] ?? (made(i) ? MAKERS[floor(city.dice(i)(13) * MAKERS.length)] : 'stall') }; // prettier-ignore
    // the years before count too: some have been learning for a while
    const { houses } = this,
      fits = p => houses.lives(houses.house(p)) && houses.house(p).f.length > 2,
      young = [...houses.of.keys()].filter(p => houses.age(p) >= 14 && houses.age(p) < 19 && !houses.wed(p) && fits(p) && !shopAt(city.place(p))); // prettier-ignore
    for (let i = 200; i < 330 && young.length; i++) {
      if (this.r() > 0.25 || !this.#room(i)) continue;
      const [p] = young.splice(floor(this.r() * young.length), 1);
      this.#binds(i, p, this.day - floor(this.r() * LONG));
    }
  }
  // What is made or sold there, or null where it is shut.
  craft(i) {
    const o = this.s?.[i];
    return o && o.shut === undefined ? o.c : null;
  }
  // How many there are of each, those that are open.
  get count() {
    const n = {};
    for (const i in this.s) if (this.s[i].shut === undefined) n[this.s[i].c] = (n[this.s[i].c] ?? 0) + 1;
    return n;
  }
  get folk() {
    return this.houses.of.size;
  }
  // How much there is to do in such a shop, 0 to 1: fewer of them, and a city with coin and bread.
  custom(c, more = 0) {
    const { city } = this,
      T = city.tradeOf(),
      has = this.count;
    if (has[c]) has[c] += more - 1;
    return custom(c, { ...KINDS, ...STALL }, has, this.folk) * (0.55 + 0.6 * min(1, T?.purses.ease({ id: city.name, kind: 'city' }) ?? 0.6)) * (1 - 0.6 * min(1, city.N?.hunger ?? 0)); // prettier-ignore
  }
  price(c) {
    return c === 'stall' ? 6 : 10;
  }
  // And how much of it gets done by whoever has it now, with what there is to make it of: [0 to 1, what is missing].
  busy(i) {
    const o = this.s[i],
      g = NEEDS[o.c],
      has = g ? (this.city.N?.stock?.[g] ?? USUAL[g]) : 99, // the city's own, from which its workshops live (trade.js)
      got = min(1, 0.2 + has / (0.5 * (USUAL[g] ?? 24)));
    return [this.custom(o.c) * does(o.k ?? 1) * got * this.#hindered(o), got < 0.6 ? g : null];
  }
  // How much less gets done with something worn out.
  #hindered(o) {
    for (const c in o.lacks) if (this.day - o.lacks[c] > 2) return 0.8;
    return 1;
  }
  // Whose name the place has, if that is not whoever works there: somebody who had it for a good part of their life. It takes somebody who has it for longer to change that.
  #named(i, was) {
    const o = this.s[i],
      years = floor((this.day - (o.since ?? 300)) / YEAR);
    if (years >= STICKS && years >= (o.called?.[1] ?? 0)) o.called = [was, years];
  }

  // ---- who learns
  // Where somebody learns or works for somebody else: [the place, their entry], or null.
  #with(p) {
    for (const i in this.s) {
      const o = this.s[i].ap?.find(o => o[0] === p);
      if (o) return [+i, o];
    }
    return null;
  }
  learns(p) {
    return !!this.#with(p);
  }
  done(p) {
    return this.#with(p)?.[1][2] != null;
  }
  // How well somebody knows what is done there. A child of the house picks it up; who is married to it knows some of it; the others have to have learned it.
  skill(p, i) {
    const { c } = this.s[i],
      knows = this.city.tradeOf()?.lives.knows(this.city.id(p))[c] ?? 0;
    if (c === 'stall' || c === 'ostler') return max(knows, 0.6);
    const a = this.s[i].ap?.find(o => o[0] === p),
      age = this.houses.age(p),
      master = this.city.who(i),
      quick = 0.7 + 0.6 * hash(+p.replace(/\D/g, ''), 11, 971);
    return min(1, max(knows, a ? (quick * (this.day - a[1])) / LONG : 0, master && this.houses.of.get(p) === this.houses.of.get(master) && !a ? min(0.9, (quick * 0.55 * max(0, age - 12) * YEAR) / LONG) * (this.houses.wed(p) === master ? 0.6 : 1) : 0)); // prettier-ignore
  }
  #room(i) {
    const o = this.s[i],
      m = this.city.who(i),
      h = m && this.houses.house(m);
    return made(i) && o.shut === undefined && h && this.houses.age(m) < 66 && h.f.length < 8 && (o.ap ?? []).filter(a => a[2] === null).length < 1 && this.custom(o.c) > 0.15; // prettier-ignore
  }
  // Somebody of fourteen or so looks for something to learn. True: they have it, and want no other work.
  seeks(p, h, age) {
    // at home there is a shop already, and not too many of them for it
    const own = h.f.map(k => this.city.place(k)).find(i => i >= 0 && shopAt(i));
    if (own !== undefined) {
      const l = h.f.filter(k => k !== p && this.houses.age(k) >= 14 && this.houses.age(k) < this.houses.age(p) && this.houses.person(k).parents?.length); // prettier-ignore
      if (age < 30 && !l.length && made(own)) return true;
    }
    if (age >= 18 || this.r() > 0.35) return false;
    const l = Object.keys(this.s).map(Number).filter(i => this.#room(i)); // prettier-ignore
    if (!l.length) return false;
    this.#binds(l[floor(this.r() * l.length)], p, this.day);
    return true;
  }
  // One that would have somebody to teach, or null. Somebody puts p there.
  place(r) {
    const l = Object.keys(this.s).map(Number).filter(i => this.#room(i)); // prettier-ignore
    return l.length ? l[floor(r() * l.length)] : null;
  }
  binds(i, p) {
    this.#binds(i, p, this.day);
  }
  #binds(i, p, since) {
    const o = this.s[i],
      m = this.city.who(i),
      from = this.houses.of.get(p);
    (o.ap ??= []).push([p, since, null, from]);
    this.houses.joins(p, this.houses.of.get(m));
    this.houses.notes(this.houses.house(m), 'apprentice', this.houses.person(p).name, o.c);
  }
  // What they have learned goes along, wherever they go.
  takes(p) {
    const w = this.#with(p),
      i = w?.[0] ?? this.city.place(p),
      c = i >= 0 && this.s[i]?.c,
      T = this.city.tradeOf();
    if (!T || !c || c === 'stall') return;
    const now = T.lives.knows(this.city.id(p))[c] ?? 0,
      n = (w ? this.skill(p, i) : 1) - now;
    if (n > 0.1) T.lives.learns(this.city.id(p), c, n);
  }
  forgets(p) {
    for (const i in this.s) {
      const o = this.s[i];
      if (o.p === p) delete o.p;
      if (o.ap?.some(a => a[0] === p)) o.ap = o.ap.filter(a => a[0] !== p);
      if (o.ap && !o.ap.length) delete o.ap;
    }
  }

  // ---- who follows
  // Everybody who could go on there, while whoever has it can still be asked what they think of them.
  #could(i, p, kin) {
    const { city, houses } = this,
      T = city.tradeOf(),
      o = this.s[i],
      feels = q => T?.lives.feels(city.id(p), city.id(q)) ?? 0,
      l = [],
      add = (as, q, more = {}) => {
        if (q === p || l.some(c => c.p === q) || !houses.has(q)) return;
        const at = city.place(q);
        if (at >= 0 && shopAt(at)) return; // has one
        l.push({ as, p: q, age: houses.age(q), skill: this.skill(q, i), feels: feels(q), wants: at < 0 ? 0.3 : -0.1, ...more }); // prettier-ignore
      },
      hand = (o.ap ?? []).some(a => a[2] !== null) || (o.p && houses.has(o.p));
    if (o.p) add('partner', o.p);
    for (const q in kin) if (kin[q] === 'child') add('child', q);
    for (const a of o.ap ?? []) add('apprentice', a[0]);
    for (const q in kin) if (kin[q] === 'wed') add('spouse', q, { hand, wants: 0.2 });
    for (const q in kin) if (kin[q] === 'sibling' || kin[q] === 'house') add('kin', q);
    return l;
  }
  // Called before they are gone: how: 'died', 'gone', 'retired'.
  left(i, p, how, kin) {
    if (!this.s || this.s[i].shut !== undefined) return null;
    return { p, how, name: this.houses.person(p).name, house: this.houses.of.get(p), list: this.#could(i, p, kin) }; // prettier-ignore
  }
  // And after.
  follows(i, was) {
    const o = this.s[i];
    if (!was || o.shut !== undefined) return;
    const c = this.#chosen(i, was);
    if (c) return void this.#has(i, c, was);
    this.#shuts(i, was, was.list.length ? 'nobody could' : 'nobody');
  }
  #chosen(i, was, buyers = true) {
    const o = this.s[i],
      price = this.price(o.c),
      list = was.list.filter(c => this.houses.has(c.p));
    // of those who know the work and have no bench of their own, one may have heard of it
    if (buyers)
      for (const c of this.#hands(o.c, i).slice(0, 2)) if (!list.some(q => q.p === c.p)) list.push(c);
    const pupil = this.#pupil(i);
    if (pupil) list.push(pupil);
    return follows(list, {
      custom: HOUSES[i] ? 1 : this.custom(o.c, 0),
      price,
      old: was.how === 'retired',
      r: () => this.r(),
    });
  }
  // Who has learned something and waits for a bench.
  #hands(c, not) {
    const l = [];
    for (const i in this.s)
      if (+i !== not && this.s[i].c === c)
        for (const a of this.s[i].ap ?? [])
          if (a[2] !== null && this.houses.has(a[0])) l.push({ as: 'buyer', p: a[0], from: +i, age: this.houses.age(a[0]), skill: 1, coin: this.city.of(this.city.id(a[0]))?.coin ?? 0, wants: 0.4 }); // prettier-ignore
    return l;
  }
  // Who has learned behind the counter or at the fire of the city's own houses (base/pupils.js).
  #pupil(i) {
    const P = this.city.tradeOf()?.works?.[this.city.name]?.pupils,
      kind = PUPIL[i],
      q = kind && P?.of(kind);
    return q && (q.done || q.skill > 0.6) ? { as: 'apprentice', pupil: kind, age: q.age, skill: q.skill, wants: 0.5 } : null; // prettier-ignore
  }
  #has(i, c, was) {
    const { city, houses } = this,
      T = city.tradeOf(),
      o = this.s[i];
    if (c.pupil) {
      const P = T.works[city.name].pupils,
        q = P.of(c.pupil),
        p = houses.comes({ name: q.name, age: q.age, sex: q.sex, hues: T.residents.person(P.mind(c.pupil))?.hues }); // prettier-ignore
      houses.found([p]);
      T.lives.becomes(P.mind(c.pupil), city.id(p));
      P.all[c.pupil] = null;
      city.N.folk += 1;
      c = { ...c, p };
    }
    const { p } = c,
      { name } = houses.person(p),
      home = houses.homes[was.house],
      // whoever is left of the old house is paid: now, or in the years to come
      left = home && c.as !== 'child' && c.as !== 'spouse' && c.as !== 'kin' ? houses.grown(home).filter(q => q !== p)[0] : null; // prettier-ignore
    this.#named(i, was.name);
    if (was.how === 'retired') this.city.moves(was.p, -1);
    this.forgets(p);
    city.moves(p, i);
    o.from = [...(o.from ?? []), [was.name, c.as, this.day]].slice(-BEFORE);
    o.since = this.day;
    if (c.skill < 1 && !c.hand) o.k = Math.round(100 * c.skill) / 100;
    else delete o.k;
    for (const a of o.ap ?? []) if (houses.has(a[0]) && houses.of.get(a[0]) !== houses.of.get(p) && c.as === 'buyer') houses.joins(a[0], houses.of.get(p)); // prettier-ignore
    houses.notes(houses.house(p), 'shop', name, o.c);
    const e = this.#note('took over the shop', { by: city.id(p), name, what: o.c, as: c.as, of: was.name, how: was.how, ...(c.skill < FIT && c.as !== 'spouse' && { early: 1 }), w: made(i) ? 1 : 2 }); // prettier-ignore
    if (left && T) {
      const n = this.price(o.c);
      if (c.as === 'buyer') {
        const a = city.real(p),
          b = city.real(left),
          k = min(n, max(0, a.coin));
        a.coin -= k;
        b.coin += k;
      } else T.owns?.promises(T.residents.person(city.id(p)), T.residents.person(city.id(left)), { what: 'coin', n: floor(n / 2), days: YEAR, why: because(e) }); // prettier-ignore
    }
    return p;
  }
  #shuts(i, was, why) {
    const { houses } = this,
      o = this.s[i],
      learn = o.ap ?? [];
    this.#named(i, was.name);
    o.shut = this.day;
    o.was = was.name;
    if (o.b) this.#purse.put(o.b.till);
    delete o.b;
    delete o.lacks;
    delete o.k;
    delete o.p;
    delete o.ap;
    for (const [p, , , from] of learn) if (houses.has(p) && houses.homes[from]?.f.length && houses.of.get(p) !== from) houses.joins(p, from); // prettier-ignore
    if (HOUSES[i]) return; // there is somebody there again within days, and nobody makes anything of it
    this.#note('closed the shop', {
      name: was.name,
      soul: this.city.id(was.p),
      what: o.c,
      how: was.how,
      for: why,
      w: 1,
    });
  }
  // Too old for it.
  retires(i, p) {
    if (this.s?.[i]?.b?.yours) return; // that is up to them
    const was = this.left(i, p, 'retired', this.houses.kin(p, true));
    if (!was) return void this.city.moves(p, -1);
    const age = this.houses.age(p),
      c = this.#chosen(i, was, age > 66);
    if (c) return void this.#has(i, c, was);
    if (age < 72) return; // they go on, for who else would
    this.city.moves(p, -1);
    this.#shuts(i, was, was.list.length ? 'nobody could' : 'nobody');
  }
  #note(kind, o) {
    const T = this.city.tradeOf(),
      n = T?.node[this.city.name];
    return n ? T.note(kind, n, { node: n.id, ...o }) : null;
  }

  // ---- what goes over the counter (base/counter.js), for those crafts that have books of their own
  get #purse() {
    const { city } = this,
      T = city.tradeOf();
    return { take: n => T.purses.take(city.name, n), put: n => T.purses.put(city.name, n) };
  }
  // The book of one shop, or null where none is kept.
  book(i) {
    const o = this.s?.[i];
    if (!o || o.shut !== undefined || !TRADES[o.c] || !(i >= 200 && i < 330)) return null;
    if (!o.b) ((o.b = book()), (o.b.till = this.#purse.take(8)), (o.b.fame = 0.4 + 0.3 * does(o.k ?? 1)));
    return o.b;
  }
  #books(day) {
    const { city } = this,
      T = city.tradeOf(),
      N = city.N;
    if (!T || !N) return;
    (T.crafts ??= {})[city.name] = this; // whom a farm asks for a plough or a cart
    const purse = this.#purse,
      ease = T.purses.ease({ id: city.name, kind: 'city' });
    let eaten = 0;
    if ((day % YEAR) / YEAR < 0.78)
      for (const k in DUG) N.stock[k] = min(HEAP, (N.stock[k] ?? USUAL[k]) + DUG[k] * N.folk);
    N.stock.hides ??= USUAL.hides;
    this.#wears(day);
    for (const c in TRADES) {
      const l = [];
      let more = this.waiting(c).reduce((n, o) => n + (day - o.q.day > 1 ? o.n : 0), 0); // whoever can do it makes it
      for (const k in this.s) {
        const b = this.s[k].c === c && this.book(+k);
        if (!b) continue;
        const o = this.s[k],
          p = city.who(+k);
        if (b.yours) {
          // whoever learns there goes on with it on a day when somebody has opened
          const n = b.there >= day - 1 ? (o.ap?.length ?? 0) : 0,
            of = TRADES[c].per * TRADES[c].a_day * 0.3 * n;
          if (n) makes(b, c, of / TRADES[c].per, max(0.3, b.fame - 0.1));
        } else if (p) {
          const got = works(b, c, { hands: this.#hindered(o) * does(o.k ?? 1) * (1 + 0.3 * (o.ap?.length ?? 0) + (o.p ? 0.5 : 0)), good: 0.3 + 0.3 * does(o.k ?? 1) + 0.4 * city.dice(+k)(17), more: o.k === undefined ? more : 0, stock: N.stock, purse });
          if (o.k === undefined) more = 0;
          if (TRADES[c].of === 'food') eaten += got;
          if (USED[c]) N[USED[c]] = (N[USED[c]] ?? 0) + got;
        } // prettier-ignore
        if (b.side) {
          // somebody fetches the skins, and pays for them
          const [k] = TRADES[c].gives,
            coin = purse.take(b.side * costs('cobbler', N.stock[k], USUAL[k]) * 0.7);
          N.stock[k] = min(HEAP, N.stock[k] + b.side);
          b.till += coin;
          b.side = 0;
        }
        l.push({ b, open: b.yours ? b.there >= day - 1 : !!p });
      }
      this.#fits(c, l, day, purse);
      if (WORN[c]) this.#mends(c, l, day, purse);
      if (c === 'fletcher') this.#arms(l, day, T);
      const house = c === 'smith' && this.#house(); // the smithy has the same customers as the benches
      if (house) l.push(house);
      const { sold, want } = share(l, c, N.folk, { purse, ease, stock: N.stock });
      if (house) this.#sold(house.b);
      // who finds no bread boils the grain, and needs more of it for that
      if (c === 'baker') eaten -= 0.06 * TRADES.baker.per * max(0, want - sold);
      for (const k in this.s) {
        const b = this.s[k].c === c && this.s[k].b,
          p = b && !b.yours && city.who(+k);
        if (!p) continue;
        const n = draws(b),
          home = city.purse(p);
        if (home) home.coin += n;
        else purse.put(n);
      }
    }
    N.baked = eaten + (this.fetched ?? 0);
    this.fetched = 0;
  }
  // ---- who needs what, and why
  // Those who sell it today: the benches, as #books has them.
  #open(craft) {
    return Object.keys(this.s).flatMap(k => {
      const b = this.s[k].c === craft && this.book(+k);
      return b && this.city.who(+k) ? [{ b, open: !b.yours || b.there >= this.day - 1 }] : [];
    });
  }
  // Something has happened in a house (base/households.js), and something has to be made for it. Kept in the city's `wants`: [{ k: what happened, c: whose work, of: whose house, name, day }].
  needs(h, k, name) {
    if (!NEEDED[k] || !this.city.s.shops || h.k === 'office') return;
    const of = k === 'died' ? h.f.find(p => this.houses.person(p).name !== name && this.houses.age(p) > 14) : h.f[0]; // prettier-ignore
    if (of === undefined) return;
    for (const [c, , , , part] of NEEDED[k]) if (hash(of.replace(/\D/g, '') | 0, this.day, c.length * 7 + c.charCodeAt(0)) * 10 < part) (this.city.s.wants ??= []).push({ k, c, of, name, day: this.day }); // prettier-ignore
  }
  // They go to whoever has one standing there, the day after, or wait, and after a while they do without.
  #fits(c, l, day, purse) {
    this.city.s.wants = (this.city.s.wants ?? []).filter(q => {
      if (q.c !== c || day - q.day < 2) return true;
      const [, what, n, waits] = need(q),
        coin = n * TRADES[c].price,
        got = purse.take(coin),
        b = got >= coin && this.houses.has(q.of) ? gets(l, n, got, this.r()) : null;
      if (b) this.#came(b, { name: this.houses.person(q.of).name, c: q.k, who: q.name, what, n, coin });
      else purse.put(got);
      return !b && day - q.day < waits && this.houses.has(q.of);
    });
  }
  // Those who still wait for something of that craft: [{ q, k, id, name: who asks, who: for whom, what, n, left: days }], whoever has least time first.
  waiting(c) {
    return (this.city.s.wants ?? []).filter(q => q.c === c && this.houses.has(q.of)).map(q => ({ q, k: q.k, id: this.city.id(q.of), name: this.houses.person(q.of).name, who: q.name, what: need(q)[1], n: need(q)[2], left: q.day + need(q)[3] - this.day })).filter(o => o.left > 0).sort((a, b) => a.left - b.left); // prettier-ignore
  }
  // Somebody has said that they will make it.
  promised(q) {
    this.city.s.wants = this.city.s.wants.filter(o => o !== q);
  }
  // What each place works with wears out, and it is written down there since when: `lacks` of a shop, and for those who have none `bare` of the city, { place: { craft: day } }.
  #wears(day) {
    const { city } = this,
      bare = (city.s.bare ??= {});
    for (const c in WORN) {
      const { for: l, days } = WORN[c];
      for (const k in this.s) {
        const o = this.s[k];
        if (l.includes(o.c) && made(+k) && o.shut === undefined && !((+k * 7 + day) % days)) (o.lacks ??= {})[c] ??= day; // prettier-ignore
      }
      if (c !== 'cobbler') continue;
      for (const [i, as] of this.walkers)
        if (!((i * 7 + day) % days) && city.who(i)) (bare[i] ??= {})[c] ??= day;
      for (const i in bare) if (!city.who(+i) || day - bare[i][c] > days / 2) delete bare[i]; // they have tied something round them
    }
  }
  get walkers() {
    return (this.walks ??= this.city.working(WORN.cobbler.for));
  }
  // Those who have to have something new of that craft: [{ i, c: what they do, id, name, since }], whoever has waited longest first.
  lacking(c) {
    const l = [];
    for (const k in this.s) if (this.s[k].lacks?.[c] !== undefined && this.s[k].shut === undefined) l.push([+k, this.s[k].c, this.s[k].lacks[c]]); // prettier-ignore
    if (c === 'cobbler')
      for (const i in this.city.s.bare) l.push([+i, this.walkers.get(+i), this.city.s.bare[i][c]]);
    return l.filter(([i]) => this.city.who(i)).map(([i, as, since]) => ({ i, c: as, id: this.city.id(this.city.who(i)), name: this.city.nameOf(i), n: WORN[c].n, since })).sort((a, b) => a.since - b.since); // prettier-ignore
  }
  fitted(i, c) {
    const o = this.s[i]?.lacks ?? this.city.s.bare?.[i];
    if (o) delete o[c];
    if (this.city.s.bare?.[i]) delete this.city.s.bare[i];
  }
  // And they come for it themselves, and pay out of their own till, if they have one. Who finds nobody that has any goes on with what there is.
  #mends(c, l, day, purse) {
    for (const o of this.lacking(c)) {
      if (o.since >= day) continue; // they go tomorrow, or ask somebody today
      const till = this.book(o.i),
        coin = WORN[c].n * TRADES[c].price,
        got = till ? (till.till >= coin ? coin : 0) : purse.take(coin),
        b = got >= coin && gets(l, WORN[c].n, got, this.r());
      if (!b) {
        if (!till) purse.put(got);
        continue;
      }
      this.#came(b, { name: o.name, c: o.c, n: WORN[c].n, coin });
      if (till) till.till -= got;
      if (till?.yours) till.bought = [...(till.bought ?? []), { c, n: WORN[c].n, coin }].slice(-3);
      if (c === 'spinner' && till) till.mat += WORN[c].n * TRADES.spinner.per;
      this.fitted(o.i, c);
    }
  }
  // The wall needs arrows, and more of them in a war. Whoever rules there pays.
  get arrows() {
    const T = this.city.tradeOf(),
      { side } = this.city.N;
    return T.s.war && T.sides.some(o => o !== side && T.atWar(side, o)) ? WALL.war : WALL.n;
  }
  #arms(l, day, T) {
    if (day % WALL.days) return;
    const n = this.arrows,
      coin = n * TRADES.fletcher.price,
      { side } = this.city.N,
      { c } = T.courts[side],
      b = c.chest >= coin && gets(l, n, coin, this.r());
    if (!b) return;
    c.chest -= coin;
    this.#came(b, { name: 'Somebody from the wall', c: 'wall', n, coin });
    this.armed(n);
  }
  armed(n) {
    const S = this.city.tradeOf().s.sides[this.city.N.side];
    S.arms = min(170, S.arms + n * WALL.arms);
  }
  // Somebody from a farm wants a plough, a cart or a loom: n pieces of such a craft. Whether there was one; they pay whoever made it.
  sells(craft, n, coin, who) {
    const b = gets(this.#open(craft), n, coin, this.r());
    if (b) this.#came(b, { ...who, n, coin });
    return !!b;
  }
  // Whoever plays hears who it was.
  #came(b, o) {
    if (b.yours) b.came = [...(b.came ?? []), o].slice(-4);
  }
  // The great smithy's tools for the house and the field (base/workshops.js), as one more counter among the others.
  #house() {
    const M = this.city.tradeOf().works[this.city.name]?.store.smithy;
    if (!M || this.s[702]?.shut !== undefined) return null;
    const shelf = HOUSEHOLD.reduce((n, k) => n + ((M.shelf[k] ?? 0) * RECIPES[k].coin) / TRADES.smith.price, 0); // prettier-ignore
    return { b: { shelf, till: 0, owes: 0, fame: 0.7, M, yours: true }, open: true };
  }
  #sold({ till, M }) {
    M.coin += till;
    M.due = (M.due ?? 0) + till;
    for (let i = 0; i < 6; i++) {
      const k = HOUSEHOLD.filter(k => M.shelf[k] > 0 && RECIPES[k].coin <= M.due).sort((a, b) => M.shelf[b] - M.shelf[a])[0]; // prettier-ignore
      if (!k) break;
      M.shelf[k]--;
      M.due -= RECIPES[k].coin;
    }
  }
  // Somebody begins at a bench that stands empty, with a craft they have chosen.
  opens(i, c, p) {
    const o = this.s[i];
    if (!o || o.shut === undefined) return null;
    o.c = c;
    o.from = [...(o.from ?? []), [o.was, 'shut', o.shut]].slice(-BEFORE);
    o.since = this.day;
    delete o.shut;
    delete o.was;
    this.city.moves(p, i);
    return o;
  }
  // Whoever plays fetches material for theirs: so much, or what there is and can be paid. Gives how much.
  fetches(i, n) {
    const o = this.s[i],
      got = fills(this.book(i), o.c, n, { stock: this.city.N.stock, purse: this.#purse });
    if (TRADES[o.c].of === 'food') this.fetched = (this.fetched ?? 0) + got;
    const used = USED[o.c];
    if (used) this.city.N[used] = (this.city.N[used] ?? 0) + got;
    return got;
  }
  // ---- a day
  step(day) {
    this.#books(day);
    for (const k of Object.keys(this.s)) {
      const i = +k;
      if (HOUSES[i] && this.s[i].shut !== undefined) this.#again(i, day);
      else if ((i + day) % WEEK === 0)
        this.s[i].shut !== undefined ? this.#again(i, day) : this.#week(i, day);
    }
  }
  #week(i, day) {
    const { city, houses } = this,
      o = this.s[i],
      m = city.who(i),
      part = WEEK / YEAR;
    if (!m || !houses.has(m)) return void (o.shut = day);
    for (const a of [...(o.ap ?? [])]) {
      if (!houses.has(a[0])) this.forgets(a[0]);
      else if (a[2] === null) {
        if (this.skill(a[0], i) >= 1) {
          a[2] = day;
          this.takes(a[0]);
        } else if (this.r() < 0.05 * part) this.#home(a); // it was not for them
      } else if (!o.p && day - a[2] > YEAR && this.r() < 0.4 * part * (0.3 + this.custom(o.c))) {
        o.p = a[0]; // as good as the one who taught them
        houses.notes(houses.house(m), 'partner', houses.person(a[0]).name, o.c);
      } else if (day - a[2] > YEAR && o.p !== a[0] && this.r() < 0.35 * part) city.goes(city.id(a[0]), 'a trade'); // prettier-ignore
    }
    // there is not enough to do for all of them
    if (o.k !== undefined && (o.k = Math.round(100 * (o.k + (0.8 * WEEK) / LONG)) / 100) >= 1) delete o.k; // one learns it by doing it, too
    const [c, none] = this.busy(i);
    if (HOUSES[i] || o.b?.yours || day - (o.since ?? -YEAR) < YEAR / 2) return;
    if (this.r() > (0.01 + 0.5 * max(0, 0.22 - c)) * part) return;
    const was = { p: m, how: 'no custom', name: houses.person(m).name, house: houses.of.get(m), list: [] };
    city.moves(m, -1);
    this.#shuts(i, was, none ? 'nothing to work with' : 'no custom');
  }
  #home([p, , , from]) {
    this.forgets(p);
    if (this.houses.homes[from]?.f.length) this.houses.joins(p, from);
  }
  // It has been shut for a while, and somebody begins there: one who has learned something and has no bench, somebody from a road who knows something, or whoever has heard that there is need.
  #again(i, day) {
    const { city, houses } = this,
      T = city.tradeOf(),
      o = this.s[i],
      shut = day - o.shut,
      want = c => this.custom(c, 1);
    if (shut < (HOUSES[i] ? 3 : 20)) return;
    const part = HOUSES[i] ? 1 : WEEK / YEAR;
    if (this.r() > 2.2 * part) return;
    const begins = (p, c) => {
        const old = o.c;
        o.c = c;
        o.from = [...(o.from ?? []), [o.was, 'shut', o.shut]].slice(-BEFORE);
        o.since = day;
        delete o.k;
        delete o.shut;
        delete o.was;
        this.forgets(p);
        city.moves(p, i);
        houses.notes(houses.house(p), 'shop', houses.person(p).name, c);
        if (!HOUSES[i]) this.#note('opened a shop', { by: city.id(p), name: houses.person(p).name, what: c, ...(o.called && { called: o.called[0] }), ...(c !== old && { was: old }), ...(shut > YEAR && { years: floor(shut / YEAR) }), w: 1 }); // prettier-ignore
      },
      kinds = i in HOUSES ? [HOUSES[i]] : made(i) ? MAKERS : ['stall'];
    const q = this.#pupil(i);
    if (q) {
      const c = o.c;
      delete o.shut;
      return void (this.#has(i, q, { name: o.was, how: 'gone', house: null, list: [] }), (o.c = c));
    }
    // somebody of the city
    const all = made(i) ? kinds.flatMap(c => this.#hands(c, i).map(q => [q.p, c, want(c)])).filter(q => q[2] > 0.2) : []; // prettier-ignore
    if (all.length) {
      const [p, c] = all.sort((x, y) => y[2] - x[2])[0];
      return begins(p, c);
    }
    if (kinds[0] === 'stall') {
      // a stall is for anybody with something to sell, and no other work
      const l = [...houses.of.keys()].filter(p => city.place(p) < 0 && houses.age(p) >= 18 && houses.age(p) < 50 && !this.learns(p) && houses.lives(houses.house(p))); // prettier-ignore
      if (l.length) return begins(l[floor(this.r() * l.length)], 'stall');
    }
    const knows = m => kinds.find(c => (T.lives.knows(m.folk[0].mind)[c] ?? 0) > 0.55 && want(c) > 0.15),
      c = lacks(Object.fromEntries(kinds.map(c => [c, KINDS[c] ?? 9.6])), this.count, this.folk, () => this.r()); // prettier-ignore
    let found = null;
    const p =
      city.comes(null, { knows: m => !!(found = knows(m)), stranger: false }) ??
      (HOUSES[i] || want(c) > 0.2 ? city.comes(null) : null);
    if (p && !shopAt(city.place(p))) begins(p, found ?? c);
  }
  // [[the shop, whose it is]], of those that are open (base/owns.js).
  owned() {
    const { city } = this,
      l = [];
    for (const i in this.s) {
      const p = this.s[i].shut === undefined && city.who(+i);
      if (p) l.push([`${city.name}:${i}`, city.id(p)]);
    }
    return l;
  }
  // What whoever works there says of it, if there is something to say. m: { i, name }, n: how often they were spoken to.
  says({ i }, n) {
    const o = n % 3 === 0 && this.craft(i) && this.tells(i);
    if (!o?.of || hash(i, o.since ?? 0, 2411) > 0.75) return null;
    const any = l => l[floor(hash(i, o.since ?? 0, 2413) * l.length)],
      was = o.of,
      years = floor((this.day - (o.from.at(-1)[2] ?? this.day)) / YEAR),
      ago = years < 1 ? 'this year' : years === 1 ? 'a year ago' : `${years} years ago`,
      before = o.from.at(-2)?.[0],
      pupil = o.ap?.find(a => this.houses.has(a[0]));
    if (n % 6 === 3 && pupil) return `That is ${this.houses.person(pupil[0]).name}, who learns here. ${pupil[2] !== null ? 'Knows it all by now, and knows that too.' : 'Sweeps well. We will see about the rest.'}`; // prettier-ignore
    if (n % 6 === 3 && o.called && o.called[0] !== was && o.called[0] !== this.houses.person(this.city.who(i))?.name) return any([`Everybody says: at ${o.called[0]}’s. ${o.called[0]} had it for ${o.called[1]} years, and that is that.`, `They will tell you to go to ${o.called[0]}’s. That is here. ${o.called[0]} has not been here since before ${was}.`]); // prettier-ignore
    if (n % 6 === 3 && before && before !== was) return `Before ${was} it was ${before}. I don’t know who was before that. Nobody does.`; // prettier-ignore
    if (n % 6) return null;
    return {
      child: any([`This was ${was}’s. My parent, yes. People still ask for ${was}.`, `I have had it since ${ago}. Before me it was ${was}, and I sat under this table.`]), // prettier-ignore
      spouse: any([`${was} and I were married. Now it is me and the shop. The shop talks less.`, `It was ${was}’s. I had watched for so long that my hands knew it already.`]), // prettier-ignore
      kin: `It was ${was}’s. We are family, a little. It was enough.`,
      apprentice: any([`I came here to sweep for ${was}. That was before ${ago === 'this year' ? 'this year' : 'all this'}.`, `${was} taught me. I still put the tools back where ${was} wants them.`]), // prettier-ignore
      partner: `${was} and I worked here side by side. I have not moved the other stool.`,
      buyer: any([`I bought it, ${ago}. They still call it ${was}’s place.`, `It was ${was}’s. I paid for it, and everybody tells me how ${was} did it.`]), // prettier-ignore
      shut: `It stood shut for a good while. Before that ${was} was here. I found a shoe.`,
      gone: `${was} went away one day, and somebody had to open the shutters.`,
    }[o.as]; // prettier-ignore
  }
  // For whoever asks: { c, since, from, name }.
  tells(i) {
    const o = this.s?.[i];
    return o ? { ...o, as: o.from?.at(-1)?.[1] ?? null, of: o.from?.at(-1)?.[0] ?? null } : null;
  }
}
