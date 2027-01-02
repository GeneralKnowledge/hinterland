// What goes on between the people of one street (rules.js), by the same rules as in the villages (lives/): things that change hands (slots.js), one small thing
// that leads to another (ripples.js), somebody young who is not at home (missing.js), and who hears of it, believes it, or thinks of the wrong one (days.js).
// Nobody is kept here a second time. `StreetBook` is a book (record/book.js) in which the people, the houses, their coin and their bread are those of the street,
// read and changed where they are; only what has happened, who knows of it, small likings and the things that go from hand to hand are written down in it.
// What somebody holds against somebody for good is written where all of that is (base/memory.js), so thieves, masters and the judge go by it too.
// The judge is the city's own (base/cases.js): whoever is wronged goes there, and whoever has to stand in the square is looked at by everybody who has time.
//
// street.s.stories: a world of record/form.js without the people in it. rest: { lives: as lives/ keeps it, and
//   gone: { p: name } those who are no longer here and are still told of, has: { h: 1 } who has been given things, told: the last event that was passed on,
//   trials: { of a case in cases.js: [the event it is about, the day, the event that it was brought] } } }
import { now, fresh } from 'record/form.js';
import { Book } from 'record/book.js';
import { hash } from 'base/random.js';
import { CRIMES } from 'base/law.js';
import { Lives, REPORT, WRONG } from 'lives/days.js';
import { OFTEN } from 'lives/more.js';
import { Said } from '../village/said.js';
import { PENCE } from './rules.js';
import { TRADE as RED } from './bawdy.js';

const YEAR = 96,
  HARVEST = YEAR / 2, // a book's year begins with the harvest, the street's in spring
  CITY = 's1',
  JUDGE = 'p0', // nobody on the street has that number
  WHERE = ['the roofs', 'the old cellars', 'the huts before the gate'],
  // what no street has, and what only a street has
  LESS = ['garden gate', 'garden wall', 'ditch', 'the footbridge', 'the milestone', 'hive', 'the ferry', 'the signpost', 'the boundary stone'], // prettier-ignore
  EXTRA = {
    shutter: { of: 'house', is: ['wood', 'loose', 'old'], lets: 'noise', hand: 'carpentry' },
    'outside stair': { of: 'some', is: ['wood', 'old', 'high'], lets: 'a fall', hand: 'carpentry' },
    'the lantern at the corner': { of: 'all', instead: 'a candle in a window', is: ['high', 'loose'], lets: 'delay', hand: 'building' }, // prettier-ignore
  },
  CHARGES = new Set([...REPORT, 'shutup', 'struck']), // what one goes to the judge with
  STRONG = 0.25, // from here on it stays with them for good
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y),
  cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  part = v => Math.round(v * 1000) / 1000 + 0,
  still = who => (who ? [{ who, until: null }] : []);
CRIMES.shutup ??= 1.6;

// Somebody of the street, as a book has them.
class Person {
  constructor(book, id) {
    Object.assign(this, { book, id, n: num(id) });
  }
  get p() {
    return this.book.street.s.people[this.n];
  }
  get name() {
    return this.p?.name ?? this.book.w.rest.lives.gone[this.id] ?? 'somebody who has gone';
  }
  get born() {
    return (this.p?.born ?? 0) + HARVEST;
  }
  get dead() {
    return this.p ? null : 0;
  }
  get ill() {
    return this.p?.ill > 0 ? 'ill' : null;
  }
  get homes() {
    return still(this.p?.home);
  }
  get wed() {
    return still(this.book.mate(this.id));
  }
  // Two of it the street knows; the rest they were born with as well.
  get temper() {
    const c = n => Math.round(100 * hash(this.n, n, 4401)) / 100;
    return (this.t ??= { bold: this.p?.bold ?? 0.5, kind: this.p?.kind ?? 0.5, greedy: c(1), dutiful: c(2), open: c(3) }); // prettier-ignore
  }
  get more() {
    return this.p?.more;
  }
  set more(v) {
    if (this.p) this.p.more = v;
  }
}
class House {
  constructor(book, id) {
    Object.assign(this, { book, id });
  }
  get h() {
    return this.book.street.s.houses[this.id];
  }
  get end() {
    return this.h ? null : 0;
  }
  get trade() {
    return this.h?.trade ?? null;
  }
  get doorless() {
    return !this.h || this.h.home === null;
  }
  get places() {
    return still(this.h && CITY);
  }
  get holds() {
    return { coin: Math.max(0, Math.floor((this.h?.coin ?? 0) / PENCE)), bread: Math.max(0, Math.floor(this.h?.bread ?? 0)) }; // prettier-ignore
  }
}
class StreetBook extends Book {
  constructor(world, street) {
    const own = (k, get) => Object.defineProperty(world, k, { get, set() {}, enumerable: false, configurable: true }); // prettier-ignore
    for (const k of ['people', 'households']) own(k, () => []);
    super(world);
    this.street = street;
    this.seen = new Map();
    this.pairs = new Map(); // who belongs to whom, until somebody comes or goes
    own('people', () => Object.keys(street.s.people).map(i => this.get('p' + i)));
    own('households', () => street.houses.map(h => this.get(h.id)));
  }
  get(x) {
    let r = this.seen.get(x);
    if (r) return r;
    if (x?.[0] === 'p') r = x === JUDGE ? this.#judge() : new Person(this, x);
    else if (x?.[0] === 'h') r = new House(this, x);
    else if (x?.[0] === 's') r = { id: x, name: this.street.place, at: [0, 0], end: null, holds: {} };
    else return super.get(x);
    this.seen.set(x, r);
    return r;
  }
  // Whoever has that post at court is nobody of the street, and the same one for as long as they have it.
  get court() {
    return this.street.thefts.cases?.judge ?? null;
  }
  #judge() {
    const book = this;
    return {
      id: JUDGE,
      get name() {
        return book.court?.name ?? 'the judge';
      },
      born: -45 * YEAR,
      dead: null,
      ill: null,
      homes: [],
      wed: [],
      get temper() {
        const { just = 0.5, bold = 0.5, greed = 0.5, name = '' } = book.court ?? {};
        return { bold, dutiful: just, greedy: greed, kind: hash(name.length, name.charCodeAt(0) || 0, 4402), open: 0.4 }; // prettier-ignore
      },
    };
  }
  is(x) {
    return x[0] === 'p' ? x === JUDGE || !!this.street.s.people[num(x)] : x[0] === 'h' ? !!this.street.s.houses[x] : super.is(x); // prettier-ignore
  }
  members(x) {
    if (x?.[0] !== 'h') return x === CITY ? this.street.houses.map(h => h.id).sort(id) : [];
    return (this.street.s.houses[x]?.folk ?? []).map(i => 'p' + i).sort(id);
  }
  home(p) {
    return this.street.s.people[num(p)]?.home ?? null;
  }
  place(x) {
    return x === JUDGE || x === CITY || (x && this.is(x)) ? CITY : null;
  }
  // The two a household was made by: the oldest of the family, if neither could be the other's child. Not whoever has only moved in with them (guest).
  couple(h) {
    if (!this.pairs.has(h)) {
      const o = this.street.s.houses[h],
        [a, b] = o ? this.street.learn.family(o).filter(p => !p.guest && this.street.age(p) >= 17).sort((x, y) => x.born - y.born) : []; // prettier-ignore
      this.pairs.set(h, b && b.born - a.born < 14 * YEAR ? ['p' + a.id, 'p' + b.id] : null);
    }
    return this.pairs.get(h);
  }
  mate(p) {
    const l = p !== JUDGE && this.home(p) && this.couple(this.home(p));
    return l?.includes(p) ? l.find(q => q !== p) : null;
  }

  // ---- what changes hands is the street's own
  take(from, to, what, n) {
    const { s, set } = this.street,
      k = what === 'coin' ? 'coin' : what === 'bread' ? 'bread' : null,
      m = k === 'coin' ? n * PENCE : n;
    if (!k || from === to || !(n > 0)) return;
    if (this.get(from).holds[k] < n) throw Error(`${from} has no ${n} of ${what}`);
    s.houses[from][k] -= m;
    if (s.houses[to]) s.houses[to][k] += m;
    else if (k === 'coin') set.purse?.put(m);
  }
  settle(p, h, why, how) {
    void why;
    this.pairs.clear();
    this.street.joins(num(p), h, how === 'learns');
  }
  part() {}
}

export class Stories extends Lives {
  constructor(street) {
    const world = (street.s.stories ??= first(street));
    super(new StreetBook(world, street));
    this.street = street;
    this.never = h => street.s.houses[h]?.trade === RED; // nobody young is ever kept or hidden in that house
    Object.defineProperty(this.rest, 'homes', {
      get: () => this.b.members(CITY),
      set() {},
      enumerable: false,
    });
    this.kin = {
      of: (p, q) => this.#kin(p, q),
      blood: (p, q) => this.#kin(p, q),
      wed: p => this.b.mate(p),
      parents: p => this.#parents(p),
      children: p => this.people().filter(q => this.#parents(q).includes(p)),
    };
    this.court = 'the judge'; // as they call whoever one goes to
    this.words = new Said(this);
    this.was = this.#names();
    if (!this.rest.slots) for (const h of this.rest.homes) this.rest.has[h] = 1;
    // more of it than in a village, for so many live wall to wall; what only breaks, no oftener
    if (!this.missing.r) this.missing.begin({ often: 3 * OFTEN, where: WHERE });
    if (!this.slots.r) this.slots.begin({ often: 3 * OFTEN, off: ['brothers'] }); // no hill, no brothers on it
    if (!this.ripples.r) this.ripples.begin({ often: OFTEN, less: LESS, extra: EXTRA });
  }
  #names() {
    return new Map(Object.values(this.street.s.people).map(p => ['p' + p.id, p.name]));
  }

  // ---- who is who, where the street has its own answer
  mind(p) {
    return this.street.mind(num(p));
  }
  local(who) {
    const i = this.street.thefts.local(who);
    return i !== null && this.street.s.people[i] ? 'p' + i : null;
  }
  people() {
    return this.b.members(CITY).flatMap(h => this.b.members(h));
  }
  age(p) {
    return (this.b.day - this.b.get(p).born) / YEAR;
  }
  head(h) {
    const o = this.street.s.houses[h],
      p = o && this.street.head(o);
    return p ? 'p' + p.id : null;
  }
  apart(p) {
    return p !== JUDGE && this.street.of(this.street.s.people[num(p)] ?? {})?.home === null;
  }
  judge() {
    return this.b.court ? JUDGE : null;
  }
  posts() {
    return [];
  }
  job(p) {
    return this.home(p) && this.b.get(this.home(p)).trade === 'guard' ? { what: 'guard of the gate' } : null;
  }
  holder(what) {
    return what === 'guard of the gate'
      ? this.rest.homes.filter(h => this.b.get(h).trade === 'guard').map(h => this.head(h))
      : [];
  }
  lasts(h) {
    const o = this.street.s.houses[h];
    return o?.hungry > 0 ? Math.max(0, 2 - o.hungry) : o?.coin < 3 ? 3 : 6;
  }
  lose(h, what, n) {
    if (what === 'bread') this.street.s.houses[h].bread -= n;
  }
  brings(h, what, n) {
    if (what === 'bread') this.street.s.houses[h].bread += n;
  }
  get sky() {
    return { rain: !!this.street.set.rain?.() };
  }
  // Those who live there because they learn there have their own people elsewhere.
  #parents(p) {
    const q = p !== JUDGE && this.street.s.people[num(p)];
    if (!q || q.guest) return [];
    const { pairs } = this.b;
    if (!pairs.has(p)) pairs.set(p, this.#born(p, q));
    return pairs.get(p);
  }
  #born(p, q) {
    const h = q.learns ? q.learns.from : q.home,
      o = this.street.s.houses[h],
      a = o && this.head(h);
    if (!a || a === p || q.born - this.b.get(a).born + HARVEST < 14 * YEAR) return [];
    return this.b.couple(h) ?? [a];
  }
  #kin(p, q) {
    if (p === JUDGE || q === JUDGE) return null;
    if (this.b.mate(p) === q) return { word: 'partner', near: 0.7 };
    const P = this.#parents(p),
      Q = this.#parents(q);
    if (P.includes(q)) return { word: 'parent', near: 0.7 };
    if (Q.includes(p)) return { word: 'child', near: 0.75 };
    return P.some(x => Q.includes(x)) ? { word: 'sibling', near: 0.55 } : null;
  }

  // ---- what they feel. What weighs on them is in the one book of what happened to whom, the small change of every day here.
  feel(p, q) {
    let f = super.feel(p, q);
    if (!p || !q || p === q || p === JUDGE || q === JUDGE) return f;
    const { street } = this,
      h = street.s.houses[this.home(p)];
    f += street.lives.feels(this.mind(p), this.mind(q), street.date) + 0.3 * (h?.likes[this.home(q)] ?? 0);
    return cap(f, -1, 1);
  }
  shift(p, q, v, why = null, trust = 0) {
    if (Math.abs(v) < STRONG || [p, q].includes(JUDGE) || !this.b.is(p) || !this.b.is(q)) return super.shift(p, q, v, why, trust); // prettier-ignore
    super.shift(p, q, 0, why, trust);
    const o = { day: this.street.date, who: [this.mind(q)], to: this.mind(p), living: 1, place: this.street.place, keep: 9 }, // prettier-ignore
      n = Math.min(1, Math.abs(v) * 1.6);
    this.street.lives.happened(v < 0 ? { ...o, did: 'kept quiet', wrong: n, hurt: n } : { ...o, did: 'shared', good: n, relief: 0.5 * n }); // prettier-ignore
  }
  hear(p, e, how) {
    return p === JUDGE && !this.judge() ? null : super.hear(p, e, how);
  }

  // ---- what the street does itself
  // Bread and coin that somebody takes go the way of every theft in the city.
  takes(p, from, { what, n, seen = 0.4 }) {
    const { b, street } = this;
    n = Math.min(n, this.has(from, what));
    if (!(n > 0) || !street.thefts.cases || !this.home(p)) return null;
    b.take(from, this.home(p), what, n);
    const saw = b.members(from).filter(q => this.age(q) > 6 && this.chance('eyes') < seen / 2),
      c = street.thefts.cases.done({ day: street.date, by: this.mind(p), to: this.mind(this.head(from)), what, worth: what === 'coin' ? n : n / PENCE, saw: saw.map(q => this.mind(q)), place: street.place }); // prettier-ignore
    c.n = what === 'coin' ? n * PENCE : n;
    return null;
  }
  falls(p, why = []) {
    void why;
    this.street.falls(num(p));
  }
  die(p, what, why = []) {
    const { b } = this,
      home = b.members(this.home(p)).filter(q => q !== p),
      e = b.tell('died', { to: p, what, why, place: CITY, w: 3 });
    for (const q of new Set([...home, ...this.people().filter(q => q !== p && this.feel(q, p) > 0.3)])) this.hear(q, e); // prettier-ignore
    this.rest.gone[p] = b.get(p).name;
    this.street.dies(num(p), 'violence');
    b.pairs.clear();
    return e;
  }
  unhouse() {}
  emptied() {}

  // From the hall and the record house (offices.js): somebody has done something in secret to somebody. knows: how sure the one it was done to is that it was them.
  wrongs(kind, by, to, { who = [], what = null, n = 0, knows = 0 }) {
    const { b } = this,
      [p, q] = ['p' + by, 'p' + to];
    this.#here();
    if (!b.is(p) || !b.is(q)) return;
    const e = b.tell(kind, { by: p, to: q, who: who.map(i => 'p' + i), what, n, place: CITY, w: 2, more: { quiet: true, grave: kind === 'forged' ? 0.75 : 0.5 } }); // prettier-ignore
    for (const x of [p, ...who.map(i => 'p' + i)]) this.hear(x, e);
    for (const x of b.members(this.home(p))) if (x !== p && this.age(x) > 11 && this.chance('eyes') < 0.4) this.hear(x, e, { sure: 0.8 }); // prettier-ignore
    if (knows) this.hear(q, e, { how: 'worked out', sure: knows });
  }
  // Two have had words in front of the others.
  quarrels(by, to, over) {
    const { b } = this,
      l = ['p' + by, 'p' + to];
    this.#here();
    if (!l.every(p => b.is(p))) return;
    const e = b.tell('quarrel', { by: l[0], to: l[1], place: CITY, w: 1, more: { over } });
    for (const p of l) this.hear(p, e);
  }

  // ---- one evening
  day() {
    const { street, b, rest } = this;
    this.#here();
    this.trips = [];
    this.talks();
    const out = rest.missing.open.map(x => x.p);
    for (const k of ['missing', 'slots', 'ripples']) this[k].step();
    // whoever is not at home is nowhere to be seen
    for (const p of out) if (b.is(p)) delete street.s.people[num(p)].held;
    for (const x of rest.missing.open) if (b.is(x.p)) street.s.people[num(x.p)].held = 2;
    for (const p of this.grown()) if (b.is(p) && !b.get(p).ill && !this.apart(p)) this.#justice(p);
    for (const e of b.w.events.filter(e => num(e.id) > rest.told)) this.#follows(e);
    rest.told = (b.w.next.events ?? 1) - 1;
    if (street.s.d % 8 === 0) this.#clean();
  }
  // Who has come and who has gone since yesterday, and what they had.
  #here() {
    const { b, rest, street } = this,
      { w } = b,
      is = this.#names();
    w.clock.day = street.s.d + HARVEST;
    b.pairs.clear();
    for (const [p, name] of this.was) if (!is.has(p)) ((rest.gone[p] = name), b.seen.delete(p));
    this.was = is;
    for (const t of w.things) {
      const o = t.end === null && now(t.own);
      if (o && !b.is(o)) (b.pass(t.id, 'own', null), (t.end = b.day));
    }
    for (const h of rest.homes) if (!rest.has[h]) ((rest.has[h] = 1), this.slots.furnish(h));
    for (const h in rest.has) if (!b.is(h)) delete rest.has[h];
    const { name = null } = b.court ?? {};
    if (rest.judge !== name) {
      rest.judge = name;
      for (const r of w.ties)
        if (r.a === JUDGE || r.b === JUDGE) Object.assign(r, { v: 0, trust: 0.45, why: [] });
      this.forgets(k => k.who === JUDGE);
    }
  }
  // What the street and the city make of it.
  #follows(e) {
    const { street, b, rest } = this;
    if (e.kind === 'struck' && b.is(e.to) && e.to !== JUDGE && (e.more?.grave ?? 1) > 0.6) this.falls(e.to);
    // the truth, said aloud in the square: the judge hears of it as well
    if (['confessed', 'spokeup', 'brokeseal'].includes(e.kind)) {
      const c = Object.keys(rest.trials).find(c => rest.trials[c][0] === e.why[1]);
      if (c) street.thefts.cases.truth(+c, street.date);
    }
    street.set.stories?.()?.(e, p => p && b.get(p).name, p => this.mind(p)); // prettier-ignore
  }
  // What somebody knows, and will not leave at that.
  #justice(p) {
    const { b, rest } = this,
      { cases } = this.street.thefts;
    if (b.day - (rest.asked[p] ?? -99) < 6) return;
    for (const k of this.known(p)) {
      const ev = b.get(k.of),
        d = this.believed(k),
        who = d.by,
        root = this.root(k.of);
      if (!who || who === p || who === JUDGE || b.day - k.day > 60 || !b.is(who) || !(WRONG.includes(d.kind) || CHARGES.has(d.kind))) continue; // prettier-ignore
      if (rest.tried[root + ' ' + who] || rest.settled[p + ' ' + root]) continue;
      const own = this.hurt(p, d),
        f = this.feel(p, who),
        t = this.temper(p);
      if (own * k.sure < 0.42 || this.home(who) === this.home(p) || this.chance('justice') > 0.3) continue;
      rest.asked[p] = b.day;
      const can = cases && this.judge() && CHARGES.has(d.kind) && ev.kind === d.kind && ev.by && b.is(ev.by) && ev.day > b.day - YEAR, // prettier-ignore
        [, way] = [
          [0.45 * t.kind + 0.6 * f + 0.1, 'lets it be'],
          [can ? 0.35 * t.dutiful + 0.25 * k.sure + 0.35 * own - 0.05 + (this.grave(d) - 0.6) : -1, 'judge'],
          [0.5 * t.bold + 0.15 * t.open + 0.15 * k.sure - 0.1, 'says so'],
        ]
          .map(([v, w]) => [v + 0.15 * this.chance('justice'), w])
          .sort((x, y) => y[0] - x[0])[0];
      if (way === 'judge') return this.#charges(p, k, who, root);
      rest.settled[p + ' ' + root] = b.day;
      if (way === 'lets it be') return;
      const e = b.tell('quarrel', { by: p, to: who, place: CITY, why: [k.of], w: 1, ...(who !== ev.by && { more: { mistaken: true } }) }); // prettier-ignore
      for (const q of [p, who]) this.hear(q, e);
      return this.shift(who, p, who === ev.by ? -0.12 : -0.25, e);
    }
  }
  #charges(p, k, who, root) {
    const { b, rest, street } = this,
      { cases } = street.thefts,
      ev = b.get(k.of),
      e = b.tell('accused', { by: p, to: who, place: CITY, why: [k.of], w: 2 });
    rest.tried[root + ' ' + who] = b.day;
    for (const q of [p, who]) this.hear(q, e);
    this.tellTo(p, k, JUDGE);
    // A thing goes back by itself to whose it is, so it is not paid for as well.
    const c = cases.done({ kind: ev.kind, by: this.mind(ev.by), to: this.mind(p), what: ev.what ?? ev.kind, worth: ev.more?.thing ? 0 : (ev.more?.worth ?? 0), place: street.place, day: street.date }); // prettier-ignore
    Object.assign(c, { thinks: this.mind(who), sure: k.sure });
    rest.trials[c.id] = [k.of, b.day, e];
    cases.brings(c.id, street.date);
  }
  // The judge has heard somebody (thefts.js). Of what was no matter of theirs until now they learn here what it was.
  judged(c, who, end) {
    const { b, rest, street } = this,
      to = this.local(who),
      by = this.local(c.by),
      from = this.local(c.to);
    this.#here();
    if (!to || !from || !this.judge()) return;
    let of = rest.trials[c.id];
    if (!of) {
      if (end !== 'shamed' || !by) return;
      const what = b.tell('theft', { by, to: this.home(from), what: c.what, n: Math.ceil(c.worth), place: CITY, w: 2, more: { worth: c.worth } }); // prettier-ignore
      for (const i of Object.keys(c.knows)) if (this.local(i)) this.hear(this.local(i), what);
      this.hear(by, what);
      this.hear(from, what, {
        how: 'worked out',
        sure: Math.max(0.5, c.sure),
        as: to === by ? null : { by: to },
      });
      const e = b.tell('accused', { by: from, to, place: CITY, why: [what], w: 2 });
      for (const q of [from, to]) this.hear(q, e);
      of = rest.trials[c.id] = [what, b.day, e];
    }
    const e = b.tell(end === 'cleared' ? 'cleared' : 'punished', { by: JUDGE, to, place: CITY, why: [of[2]], w: end === 'shamed' ? 3 : 2, more: { sentence: end } }); // prettier-ignore
    for (const p of this.grown())
      if (p === from || p === to || street.r('stories') < (end === 'shamed' ? 0.8 : 0.3))
        this.hear(p, e, { sure: 0.95 });
  }

  // What nobody knows of any more, and nothing hangs on, is let go of. Otherwise every street would carry every broken shutter for good.
  #clean() {
    const { b, rest, street } = this,
      { w } = b,
      old = (o, days, at = v => v) => { for (const k in o) if (b.day - at(o[k]) > days) delete o[k]; }; // prettier-ignore
    this.forgets(k => {
      const e = b.get(k.of),
        mine = [e.by, e.to, ...e.who].includes(k.who);
      return (k.who !== JUDGE && !b.is(k.who)) || b.day - k.day > (e.w > 2 ? (mine ? 4 * YEAR : YEAR / 2) : e.w > 1 ? (mine ? YEAR : YEAR / 3) : mine ? 24 : 8) || (!mine && k.sure < 0.25); // prettier-ignore
    });
    for (const o of [rest.asked, rest.settled, rest.tried]) old(o, YEAR);
    old(rest.trials, YEAR, v => v[1]);
    old(rest.slots.met, YEAR);
    old(rest.slots.threw, YEAR);
    // small likings and small grudges have to be fed
    if (street.s.d % 24 === 0) for (const r of w.ties) (r.v = part(r.v * 0.85)), (r.trust = part(0.45 + (r.trust - 0.45) * 0.9)); // prettier-ignore
    w.ties = w.ties.filter(
      r => b.is(r.a) && b.is(r.b) && (Math.abs(r.v) > 0.05 || Math.abs(r.trust - 0.45) > 0.08),
    );
    this.ties(w.ties);
    const names = v => JSON.stringify(v).match(/\be\d+\b/g) ?? [],
      kept = new Set(names([rest, w.knows.map(k => k.of), w.debts, w.things.filter(t => t.end === null)]));
    for (const e of w.events.toReversed())
      if (kept.has(e.id) || b.day - e.day < 10) for (const x of [e.id, ...e.why]) kept.add(x);
    const seen = w.events.slice(0, rest.slots.seen).filter(e => !kept.has(e.id)).length;
    b.drop('events', e => !kept.has(e.id));
    rest.slots.seen -= seen;
    b.drop('things', t => t.end !== null && !w.events.some(e => e.more?.thing === t.id));
    for (const r of w.ties) r.why = r.why.filter(e => kept.has(e));
    const told = new Set(w.events.flatMap(e => [e.by, e.to, ...e.who, ...(JSON.stringify(e.more ?? 0).match(/\bp\d+\b/g) ?? [])])); // prettier-ignore
    for (const p in rest.gone) if (!told.has(p)) delete rest.gone[p];
  }
  // What somebody would say of all this to a stranger: sentences, the weightiest first.
  says(p, most = 2) {
    return this.words.news('p' + p, most).map(x => x.text);
  }
}
function first(street) {
  const w = fresh({ made: { seed: street.s.seed }, day: street.s.d + HARVEST });
  for (const k of ['people', 'households']) delete w[k];
  w.next.events = 1;
  w.rest = {
    lives: {
      at: { town: CITY, village: null, seat: null },
      hungry: {},
      cases: [],
      settled: {},
      tried: {},
      asked: {},
      gone: {},
      has: {},
      trials: {},
      told: 0,
      judge: null,
      deal: { off: ['want', 'swap', 'later', 'cover', 'slip', 'mark', 'among'], jobs: [], lame: {}, asked: {}, done: {}, alike: {} }, // prettier-ignore
    },
  };
  return w;
}
