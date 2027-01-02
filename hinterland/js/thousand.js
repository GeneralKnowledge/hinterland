// The city's thousand: those who are neither of its street (street/rules.js) nor at court. Nobody lives their days one by one, there are too many of them for that. What goes
// on is their households (base/households.js): who belongs to which, who is married, whose children they are, which rooms they have. People are born there, grow up, learn
// something, have a shop for a time, grow old and die, and it is always the same person, under one name in the book of everybody from the first day to the last.
// Who was there at the beginning follows from a number: name, trade, the door they live behind, and with whom. What a household has in its purse is only written down when something
// happens to one of them; from then on what is given or taken stays given or taken, they earn, eat and go hungry with the city. A purse nobody thinks of any more is let go again.
// A place is a body in the streets and what is done there: one of PEOPLE numbers, each with its job for good (jobOf). Who has it changes. Those who have none are at home: the small
// children, the old, and whoever waits for work. The shops are shops.js.
//   new Thousand({ name, trade(): a Trade, called(dice): a name })
//   mind(i)   under which name whoever has that place is in the book of what happened to whom (base/memory.js); at(id): which place they have, or -1;
//   of(id): as base/residents.js wants it; pay, feed, dies
// Kept in trade.s.thousand[city]: { dead: { i: the day since when that place is empty }, at: { i: who has it now, if not who had it at the beginning; 0 nobody }, hold: the households,
//   homes: { the number of a household: { coin, bread, day } }, shops }
import { KEPT } from 'base/memory.js';
import { hash } from 'base/random.js';
import { hues } from 'base/hues.js';
import { sexOf } from 'base/clothes.js';
import { KEEPER } from 'base/pigeons.js';
import { PUPILS } from 'base/pupils.js';
import { Households, GROWN } from 'base/households.js';
import { DESKS } from './desks.js';
import { YIELD } from 'base/bound.js';
import { Shops, shopAt } from './shops.js';
import { Astray } from './astray.js';
import { Crews } from './crews.js';
import { SmallEars } from './smallears.js';
import { households, lodge } from './lodgings.js';

export const PEOPLE = 1000,
  AGAIN = 25, // days until somebody from elsewhere has their place
  GUARD = 0.8; // and that of a guard
const { floor, max, min } = Math,
  YEAR = 96,
  RICH = { guard: 5, trader: 14, maker: 9, faithful: 3, carrier: 3, child: 0, townsman: 4 }, // coin in the house, for each of them who works
  EARNS = { guard: 0.6, trader: 0.8, maker: 0.7, faithful: 0.35, carrier: 0.45, child: 0, townsman: 0.5 }, // a day
  LONG = 60, // days until a purse nobody thinks of is one of many again
  LEARN = new Set(Object.values(PUPILS).map(q => q.is)),
  KIDS = [520, 640];
export const jobOf = i =>
  i < 104 || i >= 990
    ? 'guard'
    : i < 200
      ? 'trader'
      : i < 330
        ? 'maker'
        : i < 420
          ? 'faithful'
          : i < 520
            ? 'carrier'
            : i < 640
              ? 'child'
              : 'townsman';
// Who lived with whom at the beginning (lodgings.js), and behind which of the doors.
export const homes = look => households(look, jobOf, PEOPLE);
export const lodgings = (doors, look, taken, fits) => lodge(doors, look, homes(look), { taken, fits, jobOf });
export const beds = (doors, look) => lodgings(doors, look).beds;
const plays = (T, p) => !!T.s.shops?.[T.place(p)]?.b?.yours; // the shop somebody who plays lives off (life/maker.js)
export class Thousand {
  constructor({ name, trade, called, look = 0, sand = false }) {
    Object.assign(this, { name, tradeOf: trade, called, look, sand });
    this.away = {}; // before there is a trade
    this.office = () => false; // whose place is somebody else's business (court.js)
    this.houses = new Households({
      s: () => this.hold,
      r: () => this.r(),
      day: () => this.day,
      made: p => this.#made(p),
      called: () => this.#called(),
      sex: name => sexOf({ name }),
      blood: (p, parents) => this.#blood(p, parents),
      hunger: () => min(1, this.N?.hunger ?? 0),
      dies: (p, how) => this.dies(p, how),
      grows: (p, h) => this.#grows(p, h),
      works: (p, h, age) => this.#works(p, h, age),
      rests: (p, h) => this.#rests(p, h),
      room: (h, was) => this.#room(h, was),
      roof: () => this.#roof(),
      crowd: () => max(0, min(1, (this.houses.of.size / PEOPLE - 1.05) / 0.6)),
      earns: p => this.place(p) >= 0 && jobOf(this.place(p)) !== 'child',
      orphans: id => (this.orphanage === null ? null : this.astray.takes(this.orphanage, id)),
      ends: (id, h, to) => this.#ends(id, h, to),
      bound: p => this.shops.learns(p) && !this.shops.done(p),
      keeps: p => shopAt(this.place(p)),
      suits: (p, q) => this.bonds?.suits(this.houses.house(p), this.houses.house(q)) ?? true,
      wedded: (p, q, id, was) => {
        this.#wedded(p, q);
        this.bonds?.weds(this.houses.homes[id], was);
      },
      born: () => this.N && (this.N.folk += 1),
      noted: (h, what, name) => this.shops?.needs(h, what, name),
    });
    this.shops = new Shops(this);
    this.astray = new Astray(this); // the children who have no door to go in by
    this.crews = new Crews(this); // and those who go about together with the same cloth on their arms
    this.ears = new SmallEars(this); // and who pays them to look and listen
  }
  get s() {
    const T = this.tradeOf(),
      s = T ? ((T.s.thousand ??= {})[this.name] ??= {}) : this.away;
    s.dead ??= {};
    s.homes ??= {};
    s.at ??= {};
    return s;
  }
  // The households, from the day somebody first asks for them.
  get hold() {
    const { s } = this;
    if (!s.hold) {
      s.hold = { day: floor(this.day) };
      const { list } = homes(this.look),
        out = i => this.office(i) || LEARN.has(i);
      this.houses.begin(
        list.flatMap(({ id, kind, folk, rich }) => [
          ...(folk.some(i => !out(i)) ? [{ at: id, kind, rich, folk: folk.filter(i => !out(i)).map(i => this.#first(i)) }] : []), // prettier-ignore
          ...folk.filter(out).map(i => ({ at: id, kind: 'office', rich, folk: [this.#first(i)] })),
        ]),
      );
      this.shops.begin();
    }
    return s.hold;
  }
  get N() {
    return this.tradeOf()?.s.nodes[this.name] ?? null;
  }
  get day() {
    return this.tradeOf()?.day ?? 300;
  }
  // Who of them belongs to one of the great houses (base/bound.js), and what it has to know of a household.
  get bonds() {
    const T = this.tradeOf(),
      B = T?.courts[this.N?.side]?.bound;
    if (B) B.crowd = this;
    return B ?? null;
  }
  get homes() {
    return this.hold.homes;
  }
  // 0 to 1: how well such a house is thought of. Somebody with a shop is somebody.
  standing(h) {
    return min(1, 0.75 * h.rich + (h.f.some(p => shopAt(this.place(p))) ? 0.25 : 0));
  }
  guards(h) {
    return h.f.some(p => this.place(p) >= 0 && jobOf(this.place(p)) === 'guard');
  }
  works(h) {
    return h.f.filter(p => this.place(p) >= 0 && jobOf(this.place(p)) !== 'child').length;
  }
  // What is known of their purse, or null.
  coin(h) {
    return this.purse(h.f[0])?.coin ?? null;
  }
  flees(h) {
    this.#off([...h.f], 'fled');
  }
  r() {
    const T = this.tradeOf();
    return T ? T.r('thousand') : 0.5;
  }
  // Counts up when somebody lives or works elsewhere than before: for whoever draws them.
  get changes() {
    return this.turn ?? 0;
  }
  #turns() {
    this.turn = this.changes + 1;
  }

  // ---- who somebody is. p: what they are called here, without the city: '701' for who had the 700th place at the beginning, 'h12' for whoever came or was born later
  #first(i) {
    return String(i + 1);
  }
  #made(p) {
    const i = parseInt(p) - 1,
      q = this.#dice(p),
      name = this.called(q),
      child = jobOf(i) === 'child';
    return {
      name,
      sex: sexOf({ name }),
      born: floor(
        (this.s.hold?.day ?? this.day) -
          (child ? 5 + 9 * q(8) : 17 + (jobOf(i) === 'guard' ? 30 : 50) * q(8) ** 1.4) * YEAR,
      ),
      hues: this.#hued(i),
      parents: [],
      from: homes(this.look).of[i],
    };
  }
  // The colours of their skin, hair and eyes (base/hues.js): a child's are those of the two it lives with.
  #hued(i) {
    const o = { sun: +!!this.sand, folk: this.name, salt: 4 },
      { list, of } = homes(this.look),
      h = list[of[i]],
      pair = h.kind === 'orphans' || jobOf(i) !== 'child' ? [] : h.folk.slice(0, 2);
    return hues(
      i + 1,
      pair.map(k => hues(k + 1, [], o)),
      o,
    );
  }
  #blood(p, parents = []) {
    return hues(PEOPLE + this.#num(p), parents.map(k => this.houses.person(k).hues), { sun: +!!this.sand, folk: this.name, salt: 4 }); // prettier-ignore
  }
  #num(p) {
    return p[0] === 'h' ? 7001 + +p.slice(1) : parseInt(p) - 1;
  }
  #dice(p) {
    const at = this.#num(p) + this.look;
    return n => hash(at, n, 946);
  }
  #called() {
    const k = floor(this.r() * 1e6);
    return this.called(n => hash(k, n, 946));
  }
  // Who has that place, or null.
  who(i) {
    const { at, dead } = this.s;
    if (i in dead || at[i] === 0) return null;
    return at[i] ?? this.#first(i);
  }
  // Which place somebody has; -1: none, or nobody by that name.
  place(p) {
    if (!this.houses.has(p)) return -1;
    const i = this.hold.people[p]?.at ?? (p[0] === 'h' ? -1 : parseInt(p) - 1);
    return i >= 0 && this.who(i) === p ? i : -1;
  }
  // Somebody has another place, or none (-1).
  #moves(p, i) {
    const { s } = this,
      was = this.place(p);
    if (was === i) return;
    if (was >= 0) {
      s.at[was] = 0;
      s.dead[was] = this.day;
    }
    this.houses.entry(p).at = i;
    if (i >= 0) {
      s.at[i] = p;
      delete s.dead[i];
    }
    this.#turns();
    if (was >= 0) this.onDead?.(was);
    if (i >= 0) this.onNew?.(i);
  }
  moves(p, i) {
    this.#moves(p, i);
  }
  // ---- by the number of a place, for whoever draws them
  // The dice a body was made with: q(n), 0 to 1.
  dice(i) {
    return this.#dice(this.who(i) ?? this.#first(i));
  }
  // Is it still who was there at the beginning?
  first(i) {
    return !this.s.at[i];
  }
  person(i) {
    return this.houses.person(this.who(i) ?? this.#first(i));
  }
  nameOf(i) {
    return this.person(i).name;
  }
  hues(i) {
    return this.person(i).hues;
  }
  // In years.
  age(i) {
    return max(1, (this.day - this.person(i).born) / YEAR);
  }
  // Which family a body takes after (base/stature.js).
  stock(i) {
    return this.person(i).from;
  }
  mind(i) {
    return `${this.name}:${this.who(i) ?? this.s.at[i] ?? this.#first(i)}`;
  }
  id(p) {
    return `${this.name}:${p}`;
  }
  // Who that is here, if they are alive and live here, or null.
  ref(id) {
    const [name, p] = String(id).split(':');
    return name === this.name && p && (this.hold, this.houses.has(p)) ? p : null;
  }
  // The place of whoever goes by that name, or -1: they may have died since, or be at home, or somebody else be there.
  at(id) {
    const [name, p] = String(id).split(':'),
      i = name !== this.name || !p ? -1 : p[0] === 'h' ? this.place(p) : parseInt(p) - 1;
    return i >= 0 && i < PEOPLE && this.who(i) === p ? i : p && name === this.name ? this.place(p) : -1;
  }
  // The others of their household and themselves, as places: those who have one.
  family(i) {
    const p = this.who(i),
      h = p && this.houses.house(p);
    return h ? h.f.map(k => this.place(k)).filter(k => k >= 0) : [i];
  }
  // All of them, under their names in the book.
  kin(id) {
    const p = this.ref(id),
      h = p && this.houses.house(p);
    return h ? h.f.filter(k => this.houses.age(k) >= 6).map(k => this.id(k)) : [];
  }

  // ---- what a household has
  #worth(h) {
    const r = h.f.reduce((n, p) => {
      const i = this.place(p);
      return i < 0 ? n : n + RICH[jobOf(i)] * (0.3 + 1.4 * this.#dice(p)(41));
    }, 0);
    return {
      coin: floor(r * 10) / 10,
      bread: 1 + floor(5 * hash(this.#num(h.f[0] ?? '1') + this.look, 42, 946)),
    };
  }
  // No more than the city could really give them (real()): in a poor year nobody has what they would have.
  #has(h) {
    const w = this.#worth(h),
      T = this.tradeOf();
    return T ? { ...w, coin: min(w.coin, max(0, T.purses.of(this.name))) } : w;
  }
  purse(p) {
    return this.s.homes[this.houses.of.get(p)] ?? null;
  }
  of(id) {
    const p = this.ref(id);
    if (!p) return null;
    const i = this.place(p),
      h = this.houses.house(p);
    if (i < 0 && this.houses.age(p) < 5) return null; // somebody's little one, and no business of anybody else's
    if (h.k === 'office' && parseInt(p) - 1 in this.s.dead) return null;
    const o = this.purse(p) ?? this.#has(h),
      { name, hues, sex } = this.houses.person(p);
    return { name, hues, sex, node: this.name, house: `${this.name}/${this.houses.of.get(p)}`, coin: o.coin, bread: o.bread, post: i >= 0 && jobOf(i) === 'guard' ? 'guard' : null }; // prettier-ignore
  }
  // From now on what that household has is written down. It was in the purse of the city until then, for that is what those have whom nobody knows one by one.
  real(p) {
    const { s } = this,
      T = this.tradeOf(),
      id = this.houses.of.get(p);
    if (id === undefined) return null;
    if (!s.homes[id]) {
      const { coin, bread } = this.#worth(this.houses.homes[id]);
      s.homes[id] = { coin: T ? T.purses.take(this.name, coin) : coin, bread, day: floor(T?.day ?? 0) };
    }
    return s.homes[id];
  }
  pay(id, n) {
    const p = this.ref(id),
      h = p && this.real(p);
    if (h) h.coin = max(0, h.coin + n);
  }
  feed(id, n) {
    const p = this.ref(id),
      h = p && this.real(p);
    if (h) h.bread = max(0, h.bread + n);
  }

  // ---- who goes
  // p: a place, or what somebody is called here. how: as one would say it, by: 'you' or who it was, if anybody.
  dies(p, how, by) {
    const { s, houses } = this,
      T = this.tradeOf();
    if (typeof p === 'number') p = this.who(p);
    if (!p || (this.hold, !houses.has(p)) || plays(this, p)) return; // whoever plays is not dead
    const i = this.place(p),
      id = this.id(p),
      { name } = houses.person(p),
      h = houses.house(p);
    if (h.k === 'office') return void (s.dead[i] = this.day); // who follows them is not decided here
    const kin = houses.kin(p, true),
      near = Object.keys(kin).filter(k => houses.age(k) >= 6),
      shop = shopAt(i) && this.shops.left(i, p, 'died', kin);
    houses.notes(h, 'died', name, how);
    T?.annals?.died(id, how, null, name, houses.person(p).born);
    if (houses.age(p) >= 5 || i >= 0) {
      if (T && near.length) {
        if (by || how === 'violence') this.real(near[0]);
        T.lives.happened({ who: near.slice(0, 6).map(k => this.id(k)), thing: name, did: 'buried', loss: how === 'age' ? 0.45 : 0.8, wrong: by ? 0.5 : 0, facts: { how, by }, place: this.name }); // prettier-ignore
      }
    }
    if (T) {
      const { N } = this;
      N.folk = max(0, N.folk - 1);
      T.lives.forget(id);
    }
    this.shops.forgets(p);
    this.#empties(i);
    houses.gone(p);
    if (shop) this.shops.follows(i, shop);
  }
  // Nobody has that place now.
  #empties(i) {
    if (i < 0) return;
    this.s.at[i] = 0;
    this.s.dead[i] = this.day;
    this.#turns();
    this.onDead?.(i);
  }
  // Which places have such work: { place: what it is }, shops aside.
  working(jobs) {
    const l = new Map();
    for (let i = 0; i < PEOPLE; i++) if (jobs.includes(jobOf(i)) && !shopAt(i)) l.set(i, jobOf(i));
    return l;
  }
  // Any of them, for whatever does not choose: u: 0 to 1. Those with an office are somebody's business of their own. Of the guards alone, in a war.
  any(u, guards, office = this.office) {
    const n = guards ? 104 : 990;
    for (let k = 0, i = floor(u * n); k < 60; k++, i = (i + 37) % n)
      if (!(i in this.s.dead) && !office(i) && !LEARN.has(i)) return this.mind(i);
    return null;
  }
  // They have gone away for good. Whoever goes by the road is the same person where they come to live next. Small children go along with whoever had nobody else.
  goes(id, why, how = 'violence') {
    const p = this.ref(id),
      T = this.tradeOf();
    if (!p || !T || plays(this, p)) return;
    if (why === 'dead') return this.dies(p, how);
    const { houses } = this,
      h = houses.house(p),
      alone = !h.f.some(k => k !== p && houses.age(k) >= GROWN),
      with_ = KEPT.has(why) ? [p] : [p, ...h.f.filter(k => alone && k !== p)];
    return this.#off(with_, why);
  }
  #off(l, why) {
    const { houses } = this,
      T = this.tradeOf(),
      h = houses.house(l[0]),
      o = this.real(l[0]),
      coin = (o.coin * l.length) / max(1, h.f.length),
      folk = l.map(p => {
        const q = this.#dice(p),
          { name, sex, hues } = houses.person(p);
        return { name, sex, age: houses.age(p), kind: q(43), bold: q(44), hues, mind: this.id(p) };
      }),
      shops = l
        .map(p => [this.place(p), p])
        .filter(([i]) => shopAt(i))
        .map(([i, p]) => [i, this.shops.left(i, p, 'gone', houses.kin(p, true))]);
    o.coin -= coin;
    for (const p of l) this.shops.takes(p); // what they have learned here goes with them
    if (!KEPT.has(why)) T.residents.leaves({ from: this.name, why, coin, folk });
    else T.purses.put(this.name, coin); // what they had stays in the city: where they go nobody asks for it
    for (const p of l) {
      this.shops.forgets(p);
      this.#empties(this.place(p));
      houses.gone(p);
      this.N.folk = max(0, this.N.folk - 1);
    }
    for (const [i, was] of shops) this.shops.follows(i, was);
  }
  // Who somebody of them is, for wherever they go.
  self(id) {
    const p = this.ref(id);
    if (!p) return null;
    const q = this.#dice(p),
      { houses } = this,
      { sex, hues } = houses.person(p),
      kin = Object.entries(houses.kin(p, true)).slice(0, 9);
    return {
      age: houses.age(p),
      sex,
      kind: q(43),
      bold: q(44),
      hues,
      kin: Object.fromEntries(kin.map(([k, is]) => [this.id(k), is])),
      names: Object.fromEntries(kin.map(([k]) => [this.id(k), houses.person(k).name])),
    };
  }
  // Somebody who lived here comes home: to their people, if any of them are here still. Their work may be somebody else's by now.
  takes({ was, coin, name, age, sex, hues }) {
    const [city, p] = String(was).split(':'),
      { houses } = this;
    if (city !== this.name || !/^(h\d+|\d{1,3}|1000)(\.\d+)?$/.test(p ?? '') || (this.hold, houses.has(p))) return null; // prettier-ignore
    const past = this.tradeOf().lives.past(was) ?? {},
      own = Object.keys(past.kin ?? {}).map(k => this.ref(k)).filter(k => k && houses.lives(houses.house(k))), // prettier-ignore
      near = own.find(k => past.kin[this.id(k)][0] === 'wed') ?? own.find(k => houses.house(k).f.length < 9);
    houses.comes({ ref: p, name, age: age ?? 30, sex: sex ?? sexOf({ name }), hues });
    if (near) {
      const id = houses.of.get(near),
        h = houses.homes[id];
      houses.joins(p, id);
      if (past.kin[this.id(near)][0] === 'wed' && !h.w) h.w = [near, p];
      houses.notes(h, 'came home', name);
    } else houses.found([p]);
    const i = p[0] === 'h' ? -1 : parseInt(p) - 1;
    if (i >= 0 && i in this.s.dead && !shopAt(i) && !this.office(i)) this.#moves(p, i);
    else this.#works(p, houses.house(p), age ?? 30);
    this.N.folk += 1;
    this.real(p).coin += coin;
    return was;
  }

  // Somebody is brought here by whoever is playing, and belongs to a great house from now on (base/belongs.js). Gives back their name in the book.
  handed({ name, age, sex, hues, coin, street: { lord } }) {
    const { houses } = this,
      p = (this.hold, houses.comes({ name, age, sex: sex ?? sexOf({ name }) ?? 0, hues }));
    houses.found([p]);
    this.#works(p, houses.house(p), age);
    this.N.folk += 1;
    this.real(p).coin += coin;
    this.bonds.binds(this.id(p), lord, 'taken');
    return this.id(p);
  }

  // ---- what becomes of them, as base/households.js asks it
  // Places nobody has, of a kind, in their order.
  #free(fits) {
    return Object.keys(this.s.dead).map(Number).filter(i => fits(i) && !this.office(i) && !LEARN.has(i)); // prettier-ignore
  }
  // Those of the faithful who are here.
  get faithful() {
    return Array.from({ length: 90 }, (_, k) => this.who(330 + k)).filter(p => p && this.houses.has(p));
  }
  // Is that one of the places children have?
  small(i) {
    return jobOf(i) === 'child';
  }
  seats(p) {
    this.#grows(p);
  }
  // Rooms for a house that has none yet.
  rooms(h) {
    return this.#room(h, h.of ?? []);
  }
  #grows(p) {
    if (this.place(p) >= 0) return;
    const [i] = this.#free(i => i >= KIDS[0] && i < KIDS[1]);
    if (i !== undefined) this.#moves(p, i);
  }
  // Somebody is old enough to work. What their people do comes first; a shop is another matter.
  #works(p, h, age) {
    const i = this.place(p);
    if (i >= 0 && jobOf(i) !== 'child') return;
    if (this.shops.learns(p)) return void (i >= 0 && age >= GROWN + 1 && this.#moves(p, -1));
    if (this.shops.seeks(p, h, age)) return;
    const jobs = new Set(
        h.f
          .map(k => this.place(k))
          .filter(k => k >= 0)
          .map(jobOf),
      ),
      l = this.#free(k => jobOf(k) !== 'child' && !shopAt(k) && (age >= 17 || jobOf(k) !== 'guard')),
      to = l.find(k => jobs.has(jobOf(k))) ?? l[floor(this.r() * l.length)];
    if (to !== undefined) return this.#moves(p, to);
    if (i >= 0 && age >= GROWN + 1) this.#moves(p, -1);
    // for a year they wait; then they go where hands are wanted
    if (age > 18 && age < 45 && !this.houses.wed(p) && this.r() < 0.8 / 12) this.#off([p], 'work');
  }
  // Too old for it: somebody else has the place, and they sit by the door.
  #rests(p) {
    const i = this.place(p);
    if (i < 0) return;
    if (shopAt(i)) return void this.shops.retires(i, p);
    this.#moves(p, -1);
  }
  // Rooms nobody has any more, or else those of the people one of them comes from.
  #room(h, was) {
    const { list } = homes(this.look),
      used = new Set(
        Object.values(this.hold.homes)
          .filter(o => o !== h)
          .map(o => o.at),
      ),
      free = list.filter(o => (o.kind === 'family' || o.kind === 'poor') && !used.has(o.id));
    if (free.length) return free[floor(this.r() * free.length)].id;
    return this.hold.homes[was[0]]?.at ?? list.find(o => o.kind === 'poor').id;
  }
  // How easily two who marry find rooms: there are only so many, and in the end people live two houses to a door.
  #roof() {
    const { list } = homes(this.look);
    return max(0.1, min(1, 3.2 - (2.2 * Object.keys(this.hold.homes).length) / list.length));
  }
  // The number of the house for children who have nobody, or null.
  get orphanage() {
    const { homes: l } = this.hold;
    return Object.keys(l).map(Number).find(k => l[k].k === 'orphans') ?? null; // prettier-ignore
  }
  // A household has come to an end. What it had goes to its people, or it is the city's.
  #ends(id, h, to) {
    const { s } = this,
      o = s.homes[id],
      T = this.tradeOf();
    delete s.homes[id];
    this.#turns();
    if (!o) return;
    if (to !== null && this.hold.homes[to]?.f.length) this.real(this.hold.homes[to].f[0]).coin += o.coin;
    else T?.purses.put(this.name, o.coin);
  }
  #wedded(p, q) {
    this.#turns();
    const T = this.tradeOf();
    if (!T) return;
    for (const [a, b] of [[p, q], [q, p]]) if (T.lives.s.of[this.id(a)]) T.lives.happened({ who: [this.id(a)], thing: this.houses.person(b).name, did: 'held', good: 0.6, place: this.name }); // prettier-ignore
  }

  // ---- who comes
  // Somebody from a road has that place now, with their people; or else people nobody here has seen before. l: what other places they could have. Returns whether anybody has come.
  comes(i, { knows = null, stranger = true } = {}) {
    const T = this.tradeOf(),
      { houses } = this,
      old = q => (T.day - q.born) / YEAR,
      m = T.residents.comes(this.name, {
        most: 6,
        whole: 9,
        fits: m =>
          m.why !== 'to learn' && m.folk.some(q => old(q) > 16 && old(q) < 60) && (!knows || knows(m)),
      });
    let folk;
    if (m) folk = m.folk.map(q => ({ name: q.name, age: old(q), sex: q.sex ?? sexOf(q), hues: q.hues, q }));
    else if (stranger) {
      const name = this.#called(),
        age = 17 + 16 * this.r();
      folk = [{ name, age, sex: sexOf({ name }) }];
      if (this.r() < 0.35) {
        let other;
        for (let n = 0; n < 9 && !other; n++) {
          const k = this.#called();
          if (sexOf({ name: k }) !== folk[0].sex) other = k;
        }
        if (other) folk.push({ name: other, age: max(17, age - 4 + 8 * this.r()), sex: 1 - folk[0].sex });
        if (other && age > 21) for (let n = floor(3 * this.r()); n > 0; n--) { const k = this.#called(); folk.push({ name: k, age: this.r() * (age - 19), sex: sexOf({ name: k }), of: [0, 1] }); } // prettier-ignore
      }
    } else return null;
    const l = folk.map(o => {
      const p = houses.comes({ ...o, hues: o.hues });
      this.hold.people[p].h ??= this.#blood(p);
      return p;
    });
    const grown = l.filter((_, k) => folk[k].age > 16),
      kin = (a, b) => m && T.lives.past(folk[a].q.mind)?.kin?.[folk[b].q.mind]?.[0];
    for (const [a, p] of l.entries()) {
      const up = folk[a].of ?? [...folk.keys()].filter(b => kin(a, b) === 'parent');
      if (up.length) this.hold.people[p].p = up.map(k => l[k]);
    }
    const [x, y] = folk.keys(),
      w = l.length > 1 && grown.length > 1 && (m ? kin(x, y) === 'wed' : true) ? [l[x], l[y]] : undefined,
      id = houses.found(l, { w });
    if (m) for (const [k, p] of l.entries()) T.residents.settles(folk[k].q, this.id(p));
    for (const p of l) this.hold.people[p].o = id;
    houses.notes(houses.homes[id], 'came', folk[0].name, m ? (T.node[m.from]?.name ?? null) : null);
    this.N.folk += l.length;
    const first = grown.sort((a, b) => houses.person(a).born - houses.person(b).born)[0] ?? l[0];
    if (i !== null) this.#moves(first, i);
    for (const p of grown) if (p !== first) this.#works(p, houses.homes[id], houses.age(p));
    if (m) this.real(first).coin += m.coin;
    return first;
  }
  // How long a place stays empty.
  #soon(i) {
    return jobOf(i) === 'guard' ? GUARD : i === KEEPER || i in DESKS || (i >= 700 && i < 705) ? 4 : AGAIN;
  }
  // Before anybody's first hour, and not only once their own day comes: whom a farm asks for a plough or a cart, and whose households the great houses look at.
  // Else the day after a game is opened goes another way than it would have.
  known() {
    const T = this.tradeOf();
    if (!T) return;
    (T.crafts ??= {})[this.name] = this.shops;
    void this.bonds;
  }
  // Every midnight (living.js). office(i): somebody who is appointed, and not simply followed by the next.
  goesOn(day, office = this.office) {
    const { s } = this,
      T = this.tradeOf();
    if (!T) return;
    this.office = office;
    this.known();
    void this.hold;
    this.houses.step(floor(day));
    this.shops.step(floor(day));
    this.astray.step(floor(day));
    this.crews.step(floor(day));
    this.ears.step(floor(day));
    this.bonds?.goes(this, floor(day));
    const hunger = min(1, this.N.hunger ?? 0);
    for (const i of this.#free(i => !shopAt(i) && day - s.dead[i] > this.#soon(i))) {
      if (!(i in s.dead)) continue;
      if (jobOf(i) === 'child') continue; // the small ones of the houses grow into these
      const soon = this.#soon(i) < AGAIN;
      this.comes(i, { stranger: soon || this.r() < 0.06 * (1 - hunger) });
    }
    this.#eats(day);
  }
  #eats(day) {
    const { s, N } = this,
      T = this.tradeOf();
    for (const d of Object.keys(s.homes)) {
      const o = s.homes[d],
        h = this.hold.homes[d];
      if (!h) {
        T.purses.put(this.name, o.coin);
        delete s.homes[d];
        continue;
      }
      const l = h.f,
        known = l.some(p => T.lives.s.of[this.id(p)]);
      if (!known && day - o.day > LONG && o.coin > l.length && o.bread > 1) {
        T.purses.put(this.name, o.coin);
        delete s.homes[d];
        continue;
      }
      const jobs = l.map(p => this.place(p)),
        lord = h.lord && this.bonds?.of(h); // they have bread from there, and no coin
      if (!lord) o.coin += T.purses.take(this.name, jobs.reduce((n, i) => n + (i < 0 || s.shops?.[i]?.b ? 0 : EARNS[jobOf(i)]), 0)); // prettier-ignore
      // what they eat, dearer when there is little
      const price = 0.3 * (1 + 2 * min(1, N.hunger ?? 0)),
        eat = l.reduce((n, p) => n + (this.houses.age(p) < GROWN ? 0.5 : 1), 0);
      // the city pays for the children who have nobody, as long as it has anything
      if (h.k === 'orphans') o.coin += T.purses.take(this.name, max(0, eat * price - o.coin));
      if (lord) {
        // what their work brings pays for what they eat, and the little that is left over is the house's
        o.coin += T.purses.take(this.name, max(0, eat * price * min(1, 0.7 + 0.5 * this.bonds.s.care)));
        lord.coin += T.purses.take(this.name, YIELD * this.works(h));
      }
      const buys = min(eat, o.coin / price);
      o.coin = max(0, o.coin - buys * price);
      T.purses.put(this.name, buys * price);
      // and of what is more than such people have, some is spent again. Otherwise everybody who is written down only ever saves, until the city has nothing left
      const more =
        0.1 *
        max(0, o.coin - this.#worth(h).coin * min(1, 0.1 + T.purses.ease({ id: this.name, kind: 'city' }))); // the less, the less there is
      o.coin -= more;
      T.purses.put(this.name, more);
      o.bread = min(12, max(0, o.bread + buys / eat - 1 + (o.bread < 4 && o.coin > 2 ? 0.2 : 0)));
    }
  }

  // ---- where they sleep: behind which door each place has its bed, out of what lodgings.js says of the houses (made: lodgings() of the doors there are)
  // { beds, nth, use, shops, offices } as there, for those who live there now.
  lodges(made) {
    void this.hold;
    const { list } = homes(this.look),
      r = { ...made, beds: [...made.beds], nth: new Int16Array(made.nth), use: new Map() },
      doors = new Map([...made.use].map(([d, o]) => [d, { kind: o.kind, folk: [], homes: 0 }]));
    if (!made.beds.length) return made;
    for (const h of Object.values(this.hold.homes)) {
      if (h.k === 'street') continue; // behind none of them
      const d = made.beds[list[h.at].folk[0]],
        o = doors.get(d.i);
      o.homes++;
      if (o.homes > 1 && o.kind === 'family') o.kind = 'shared';
      for (const p of h.f) {
        const i = h.k === 'office' ? parseInt(p) - 1 : this.place(p);
        if (i < 0) continue;
        r.beds[i] = d;
        r.nth[i] = o.folk.length;
        o.folk.push(i);
      }
    }
    // where nobody lives for now it stands as it was
    for (const [d, o] of doors) r.use.set(d, o.homes ? o : { ...made.use.get(d), folk: [], homes: 0 });
    return r;
  }
}
