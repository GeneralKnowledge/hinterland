// One street of a city, and everybody who lives on it: about thirty households, each with a trade, coin, debts and a door that is theirs or somebody
// else's. What one sees there really happens: a sack that a porter brings is ground and baked the next night, a loaf that is sold is gone from the
// counter, what is thrown into the gutter stays there until it is raked or rained away, and whoever begs lost their door for a reason that is written down.
// Plain numbers, no picture, the same for the same seed. look.js draws it, said.js puts it in words, street.js joins it to the city.
//
// A day of the street begins in the dead of night, at BEGIN of the game's day: u is how much of it has gone by, 0 to 1. Dawn is at 0.14, noon at 0.46, sunset
// at 0.78. At its beginning everybody's day is laid out (`way`, and what is to happen when: `todo`); then it takes its course, and whatever
// goes wrong on the way (a porter knocked down) is simply not done.
//
// Places are [x, z], metres from the middle of the city; along the street they are also told as s, metres from its beginning, and across, metres to its left.
//
// set: { homes: [{ i, x, z, yaw, s, side, via, by, up }] the doors. yaw: which way one looks who comes out, x = sin, z = cos; s, side: where on the street and
//   how far across it lies; via: the corners on the way to one that does not lie on the street; by: a place to work beside it; up: it has an upper window,
//   see also `moved`,
//   along: { long, half: how wide it is to either side, at(s, across): [x, z], at(s, across, true): [x, z, dx, dz] with the way it goes there },
//   gate: [x, z, dx, dz] the last two the way out of the city, store: [x, z] the granary, secs: seconds in a day,
//   town(n), n 0 to 1: places where people stand about further in, hire: where one stands who looks for work, rest(i): where one can sleep out of the wind,
//   squares: [[x, z, yaw]] places for stalls, stands: [[x, z, r]] what is in the way of one,
//   names: [first parts, last parts], sun: 0 to 1, what people look like there (base/hues.js), from: [names of places people come from],
//   inside(n, u): n metres inside the gate and u to the side, where the way through it bends,
//   past: () => whether these are the years before the game, in which ordinary days are not followed (ordinary.js); grave, tavern(), post(): where those are, [x, z]; left out, out of the gate and
//   somewhere further in,
//   offices: () => the public houses of the city and who is in them (offices.js), null where there are none,
//   preacher: () => { name } whoever speaks for the faith in the city, or null,
//   stories: () => (e, name, id) whoever is told of what goes on between them (stories.js), null while nothing of it goes on,
//   far: (id, leg, [x, z]) how many metres somebody walks from one place to another; left out, it is reckoned as the crow walks }
// Money is counted in pence here, PENCE of them to a coin.
import { draw, hash } from 'base/random.js';
import { blood, hungry } from 'base/stature.js';
import { hues } from 'base/hues.js';
import { Memory } from 'base/memory.js';
import { dwells, marked, past, razed } from 'base/dwelt.js';
import { atWork } from 'base/trades.js';
import { Apprentices } from './apprentices.js';
import { Thefts } from './thefts.js';
import { Guild } from './guild.js';
import { Barber } from './barber.js';
import { Offices } from './offices.js';
import { Stories } from './stories.js';
import { Daily } from './ordinary.js';
import { Bawdy, TRADE as RED } from './bawdy.js';

export const BEGIN = 0.86,
  RECKON = 0.93, // of the street's day: what the day has brought is counted, thieves are thought about, and those who leave go
  DAWN = 0.14,
  SHUT = 0.8, // when the shutters go up
  BELL = 0.875, // when the evening bell rings and the watch goes out
  TOSS = 2.5, // seconds from lifting a bucket until what is in it flies: as long as in base/uses.js
  PENCE = 4,
  VERSION = 2, // of what is kept: 2 since places are metres and not rings
  SACK = 30, // loaves
  PIT = 45, // and how much goes into the pit of a house that has one
  FOUL = 260, // how much is in the gutter when it stands at the brim
  WEEK = 8,
  COUNT = 3, // the day of the week on which the wall-penny is counted
  YEAR = 96;
// Who one is follows from whose door it is. From the top down.
export const RANKS = ['seat', 'key', 'tenant', 'hand', 'doorless'];
export const CRAFTS = {
  weaver: { stuff: 'yarn', earns: 8 },
  cobbler: { stuff: 'leather', earns: 7.6 },
  potter: { stuff: 'clay', earns: 7 },
  chandler: { stuff: 'tallow', earns: 7.2 },
  cooper: { stuff: 'staves', earns: 7.8 },
};
// What those sell who have no craft and a pair of hands to spare: bought at the gate at dawn from whoever came in from the country, and sold again a little dearer.
export const RESOLD = ['greens', 'cheese', 'fish', 'eggs'];
const TRADES = ['landlord', 'reckoner', 'baker', 'guard', 'porter', 'hawker', 'weaver', 'porter', 'labourer', 'raker', 'spinner', 'cobbler', 'guard', 'potter', 'hawker', 'porter', 'labourer', 'chandler', 'spinner', 'labourer', 'weaver', 'cooper', 'porter', 'labourer', 'hawker']; // prettier-ignore
const HIRED = new Set(['porter', 'labourer', 'raker', 'hawker']),
  IDLE = new Set([...HIRED, 'spinner']), // there may be no work for these
  KEYS = new Set(['baker', 'cobbler', 'cooper']), // who has a door of their own at the beginning
  SEALED = 6, // days that what somebody left is kept for whoever may still come
  PRICE = 220, // what a door costs
  RENT = 7, // a week
  RENTDAY = 5;
const cap = (v, a, b) => Math.min(b, Math.max(a, v)),
  { hypot, sin, cos, sign } = Math,
  near2 = v => Math.round(v * 100) / 100;

export class Street {
  constructor(set, { seed = 1, state = null, day = 0, past = YEAR * 2 } = {}) {
    this.set = set;
    this.thefts = new Thefts(this);
    this.guild = new Guild(this);
    this.barber = new Barber(this);
    this.offices = new Offices(this);
    this.daily = new Daily(this);
    this.bawdy = new Bawdy(this);
    this.#homes(set.homes);
    if (state) {
      this.s = state;
      state.bare ??= {}; // a game kept before empty houses were noted down
      this.learn = new Apprentices(this);
      void this.stories;
    } else this.#begin(seed, day - past);
  }
  // What goes on between them (stories.js), from the day the city asks for it: not in the years before the game.
  get stories() {
    if (!this.told && (this.s.stories || this.set.stories?.())) this.told = new Stories(this);
    return this.told ?? null;
  }
  // How much larger than the first street this one is: what is baked, raked and sold goes by it.
  #homes(l) {
    this.set.homes = l;
    this.home = Object.fromEntries(l.map(h => [h.i, h]));
    this.k = Math.max(1, l.length / 27);
    this.kept = null;
  }
  // The doors there are now, where houses are built, burn and fall down. why(i) says what became of one that is gone. Whoever lived there is
  // out on the street; a new house belongs to whoever has most, and stands empty until somebody comes.
  moved(homes, why = () => null) {
    const { s } = this;
    this.#homes(homes);
    for (const i of Object.keys(s.doors)) {
      if (this.home[i]) continue;
      const h = this.houses.find(h => h.home === +i),
        own = s.doors[i],
        what = why(+i) ?? 'gone';
      // a better house on the same ground is not free, and those who build it live in the city too
      if (what === 'money' && s.houses[own]) {
        const n = Math.min(PRICE, Math.max(0, s.houses[own].coin));
        s.houses[own].coin -= n;
        this.set.purse?.put(n);
      }
      if (h) {
        h.was = this.rank(h);
        h.fell = this.tell('lost the house', {
          by: this.head(h).id,
          place: +i,
          what,
          to: s.houses[own] ? this.head(s.houses[own]).id : null,
          w: 3,
        });
        if (what === 'fire') this.set.burned?.(h.folk.map(i => s.people[i]).filter(p => this.age(p) >= 14));
        h.home = null;
        h.late = 0;
        const o = this.empty().find(o => s.doors[o.i]); // not one with a seal on it: that gets a household of its own when it is opened
        // two weeks in advance for another room, or the night in the open
        if (o && h.coin >= RENT * 2 && s.houses[s.doors[o.i]]) this.#lets(h, o);
      }
      delete s.doors[i];
      delete s.bare[i];
      razed(this.book, i);
    }
    const rich =
      this.houses.filter(h => h.home !== null).sort((x, y) => y.coin - x.coin)[0] ?? this.houses[0];
    for (const o of homes) s.doors[o.i] ??= rich.id;
  }
  // Somebody without a door has one again: two weeks in advance, since nobody trusts them for it.
  #lets(h, o) {
    const { s } = this;
    const n = RENT * (this.past(o.i).dread > 0.35 ? 1 : 2); // nobody else would have it
    h.home = o.i;
    h.coin -= n;
    s.houses[s.doors[o.i]].coin += n;
    if (h.trade === 'baker' || h.trade === RED || h.trade in CRAFTS) h.trade = 'labourer'; // the tools are gone
    this.tell('has a door again', { by: this.head(h).id, place: o.i, w: 3, why: h.fell ? [h.fell] : [] });
  }
  // Who lives behind a door, for whoever keeps the houses: { name, rich 0 to 1 (whoever the house belongs to pays for it), heads, trade, left }.
  tells(i) {
    const { s } = this,
      h = this.houses.find(h => h.home === i),
      own = s.houses[s.doors[i]];
    if (h)
      return {
        name: this.head(h).name,
        rich: cap((own?.coin ?? 0) / 1000, 0, 1),
        rank: this.rank(h), // of those who live there: RANKS
        heads: h.folk.length,
        trade: h.trade in CRAFTS || h.trade === 'baker' ? h.trade : null,
      };
    const e = s.bare[i];
    return e && s.d - e.day > 12 ? { name: e.name, rich: 0, heads: 0, trade: null, left: e.why } : null;
  }
  r(of) {
    return draw(this.s, of);
  }
  one(l, of) {
    return l[Math.floor(this.r(of) * l.length)];
  }
  // ---- asking
  get houses() {
    return (this.all ??= Object.values(this.s.houses)); // asked for all the time
  }
  get crafts() {
    return CRAFTS;
  }
  // Whose house it is: whoever has taken over what is done there, else the oldest of the family; not somebody who only learns there.
  head(h) {
    if (h.keeps !== undefined && this.s.people[h.keeps]?.home === h.id) return this.s.people[h.keeps];
    const l = h.folk.map(i => this.s.people[i]).sort((a, b) => a.born - b.born);
    return l.find(p => !p.learns) ?? l[0];
  }
  // Is there something to be learned in that house that takes years?
  teaches(h) {
    return h.trade in CRAFTS || h.trade === 'baker' || h.trade === 'reckoner';
  }
  get rent() {
    return RENT;
  }
  get RENTDAY() {
    return RENTDAY;
  }
  // What the houses remember, by door (base/dwelt.js): kept by those who live around them.
  get book() {
    return (this.s.past ??= {});
  }
  past(i) {
    return past(this.book, i, this.s.d);
  }
  // Who lives where this morning, and what is said of those who no longer do.
  #dwells() {
    const { s } = this,
      by = Object.fromEntries(this.houses.filter(h => h.home !== null).map(h => [h.home, h]));
    for (const { i } of this.set.homes) {
      const h = by[i],
        was = this.book[i]?.now?.id;
      let why = null;
      if (was && was !== h?.id) {
        const q = s.houses[was];
        why = q ? (q.home === null && this.event(q.fell)?.kind === 'put out' ? 'put out' : 'moved') : s.log.some(e => e.kind === 'went away' && e.place === i && s.d - e.day < 3) ? 'went away' : 'died'; // prettier-ignore
      }
      dwells(this.book, i, h && { id: h.id, name: this.head(h).name, trade: h.trade, kids: h.folk.filter(p => this.age(s.people[p]) < 14).length }, s.d, why); // prettier-ignore
    }
  }
  empty() {
    return this.set.homes.filter(o => !this.sealed(o.i) && !this.houses.some(h => h.home === o.i));
  }
  // What somebody left whom nobody follows is locked up behind their door, and the door is sealed: { i, trade, coin, stuff, name, why, until }.
  sealed(i) {
    return this.s.sealed?.find(q => q.i === i);
  }
  // The one book of what happened to whom, and under which name somebody is in it. A street by itself keeps its own.
  get lives() {
    return this.set.lives?.() ?? (this.own ??= new Memory((this.s.minds ??= {}), () => this.now));
  }
  mind(id) {
    return this.set.mind?.(id) ?? id;
  }
  // Now, as the rest of the world counts it, and where.
  get date() {
    return Math.round((this.set.date?.(this.now) ?? this.now) * 100) / 100;
  }
  get place() {
    return this.set.name;
  }
  age(p) {
    return Math.floor((this.s.d - p.born) / YEAR);
  }
  grown(h) {
    return h.folk.map(i => this.s.people[i]).filter(p => this.age(p) >= 14);
  }
  fit(h) {
    return this.grown(h).filter(p => p.ill <= 0 && !p.jail);
  }
  owns(h) {
    return this.set.homes.filter(o => this.s.doors[o.i] === h.id);
  }
  owes(h) {
    return this.s.debts.reduce((n, d) => n + (d.owes === h.id ? d.n : 0), 0);
  }
  rank(h) {
    if (h.home === null) return 'doorless';
    if (this.owns(h).length >= 4 || h.trade === 'reckoner') return 'seat';
    if (this.s.doors[h.home] === h.id) return 'key';
    return HIRED.has(h.trade) ? 'hand' : 'tenant';
  }
  // What somebody could afford when their clothes were made: a good coat lasts a year after the house is gone.
  wore(h) {
    return h.was && this.s.d - (this.event(h.fell)?.day ?? -YEAR) < YEAR ? h.was : this.rank(h);
  }
  of(p) {
    return this.s.houses[p.home];
  }
  event(id) {
    return this.s.log.find(e => e.id === id);
  }
  // From 0, clean, to 1, at the brim.
  get foul() {
    return cap(this.s.gutter / (FOUL * this.k), 0, 1);
  }
  get now() {
    return this.s.d + this.s.u;
  }

  // ---- writing down. The form of DECISIONS.md; w: 0 forgotten within days, 1 half a year, 2 two years, 3 never
  tell(kind, o = {}) {
    const e = { id: this.s.next++, day: Math.round(this.now * 1000) / 1000, kind, why: [], w: 1, ...o };
    this.s.log.push(e);
    this.set.news?.(e, id => this.s.people[id]?.name);
    return e.id;
  }
  #forget() {
    const { s } = this,
      kept = new Set(this.houses.flatMap(h => [h.fell, h.came, h.turned]).concat(s.debts.map(d => d.why), Object.values(s.people).map(p => p.learns?.why))), // prettier-ignore
      stays = e => kept.has(e.id) || e.w > 2 || s.d - e.day < [3, YEAR / 2 / this.k, YEAR * 2][e.w];
    // what is remembered at all is remembered with its reason
    for (const e of s.log.toReversed())
      if (kept.has(e.id) || (e.w > 1 && stays(e))) for (const i of e.why) kept.add(i);
    s.log = s.log.filter(stays);
  }

  // ---- the first of them
  #begin(seed, d) {
    const { set } = this;
    this.s = {
      v: VERSION,
      seed,
      luck: {},
      next: 1,
      d,
      u: 0,
      people: {},
      houses: {},
      doors: {}, // whose each house is
      bare: {}, // houses nobody lives in: since when, and why
      debts: [],
      log: [],
      orders: [], // what is to be fetched from the store, and for whom
      shop: { sacks: 5, wood: 3, loaves: 0, open: false, price: 1 },
      gutter: 40,
      chest: 20, // what the street has for its raker
      stalls: {},
      trays: {},
      loads: {},
      todo: [],
      way: {},
      shut: null,
      you: null,
    };
    this.learn = new Apprentices(this);
    const l = [...set.homes].sort((a, b) => hash(a.i, seed, 31) - hash(b.i, seed, 31)),
      bare = Math.max(1, Math.round(l.length * 0.1));
    // the third of them is the baker, who needs room for a board and a queue
    const on = l.findIndex((o, i) => i > 1 && !this.off(o));
    if (on > 2) [l[2], l[on]] = [l[on], l[2]];
    l.slice(0, l.length - bare).forEach((o, i) => this.#comes(i === 27 ? 'landlord' : TRADES[i % TRADES.length === i ? i : 3 + (i % (TRADES.length - 3))], o.i)); // prettier-ignore
    const lords = [
      ...this.houses.filter(h => h.trade === 'landlord'),
      ...this.houses.filter(h => h.trade === 'reckoner'),
    ];
    for (const o of set.homes) {
      const h = this.houses.find(h => h.home === o.i),
        v = hash(o.i, seed, 32);
      this.s.doors[o.i] = (
        h && (lords.includes(h) || KEYS.has(h.trade))
          ? h
          : lords.length < 3
            ? v < 0.72
              ? lords[0]
              : (lords[1] ?? lords[0])
            : lords[v < 0.45 ? 0 : v < 0.8 ? 1 : 2]
      ).id;
    }
    this.dawn();
  }
  name() {
    const [a, b] = this.set.names;
    return this.one(a, 'names') + this.one(b, 'names');
  }
  // had: the colours of whoever has come from somewhere else (base/hues.js); null where nobody knows whose child it is.
  #born(h, age, name = this.name(), had) {
    const p = { id: this.s.next++, name, home: h.id, born: this.s.d - Math.round(age * YEAR) - Math.floor(this.r('people') * YEAR), ill: 0, kind: Math.round(this.r('people') * 100) / 100, bold: Math.round(this.r('people') * 100) / 100 }; // prettier-ignore
    if (age < 14)
      p.grows = blood(p.id, this.grown(h).slice(0, 2).map(q => q.grows), 1); // prettier-ignore
    else p.grows = blood(p.id, [], 1);
    p.hues = had ?? hues(p.id, had === undefined && age < 14 ? this.grown(h).slice(0, 2).map(q => q.hues) : [], { sun: this.set.sun, folk: 'street', salt: 1 }); // prettier-ignore
    this.s.people[p.id] = p;
    this.daily.born(p, h);
    h.folk.push(p.id);
    return p;
  }
  // A household comes to live here, or somebody begins one.
  house(trade, home) {
    const { s } = this,
      id = 'h' + s.next++;
    this.all = null;
    return (s.houses[id] = { id, trade, home, coin: 0, stuff: 3, bread: 4, late: 0, hungry: 0, folk: [], likes: {}, fell: null, came: null }); // prettier-ignore
  }
  born(h, age, name, had) {
    return this.#born(h, age, name, had);
  }
  #comes(trade, home) {
    // one gutter is work for one raker
    if (trade === 'raker' && this.houses.some(h => h.trade === 'raker')) trade = 'labourer';
    const h = this.house(trade, home);
    h.coin = { landlord: 420, reckoner: 220, baker: 160 }[trade] ?? (KEYS.has(trade) ? 70 : trade in CRAFTS ? 34 : 12 + Math.floor(this.r('people') * 14)); // prettier-ignore
    // somebody who has left another place, if there is anybody; else nobody here knows where they were before
    const had = this.set.road?.comes(7);
    if (had) {
      h.coin += had.coin;
      for (const q of had.folk) {
        const p = this.#born(h, q.age, q.name, q.hues);
        p.kind = q.kind ?? p.kind;
        p.bold = q.bold ?? p.bold;
        q.settles(p.id);
      }
      // whoever has learned something goes on with that, if it can be done here
      const [knows, n] = Object.entries(this.lives.knows(this.mind(this.head(h).id))).sort((a, b) => b[1] - a[1])[0] ?? []; // prettier-ignore
      if (n > 0.7 && knows in CRAFTS) h.trade = trade = knows;
      h.came = this.tell('came', { by: this.head(h).id, what: trade, place: home, w: 3, from: had.from, because: { afraid: 'hunger', debts: 'work' }[had.why] ?? 'work', why: [] }); // prettier-ignore
      return h;
    }
    const old = 20 + Math.floor(this.r('people') * 26),
      p = this.#born(h, old);
    if (trade !== 'spinner' && this.r('people') < 0.75)
      this.#born(h, old - 4 + Math.floor(this.r('people') * 8));
    for (let i = Math.floor(this.r('people') * 3.4); i > 0 && old > 22; i--) this.#born(h, 1 + this.r('people') * Math.min(15, old - 20)); // prettier-ignore
    h.came = this.tell('came', { by: p.id, what: trade, place: home, w: 3, from: this.one(this.set.from, 'people'), because: this.one(['no land', 'work', 'hunger', 'kin'], 'people') }); // prettier-ignore
    return h;
  }

  // ---- places on the street, as [x, z]
  // s metres along it and so far to one side; nobody walks into the wall where it is narrow
  on(across, s) {
    const { along } = this.set,
      w = Math.max(0.4, along.half - 0.7);
    return along.at(cap(s, 0, along.long), cap(across, -w, w));
  }
  door(h, out = 0.5) {
    const o = this.home[typeof h === 'number' ? h : h.home] ?? this.gone;
    return this.off(o) ? [o.x, o.z] : [o.x + sin(o.yaw) * out, o.z + cos(o.yaw) * out];
  }
  // out: how far from the wall the place in front of a door is; aside: metres to the right of whoever comes out of it
  front(h, out, aside = 0) {
    const o = this.home[h.home] ?? this.gone;
    if (this.off(o))
      return out > 2.5 && o.via ? this.on(o.side, o.s + aside) : aside && o.by ? [...o.by] : [o.x, o.z];
    out = Math.min(out, Math.max(0.5, Math.abs(o.side) + this.set.along.half - 0.7)); // not into the wall over there
    return [o.x + sin(o.yaw) * out - cos(o.yaw) * aside, o.z + cos(o.yaw) * out + sin(o.yaw) * aside];
  }
  // Which way one looks who stands before a door, with their back to it or, in, towards it.
  face(h, inward = false) {
    return near2((this.home[h.home] ?? this.gone).yaw + (inward ? Math.PI : 0));
  }
  // A house in a yard or an alley: there is no room before its door for a queue or a bench, only for one at a time.
  off(o) {
    return !!o.via || !!o.h || Math.abs(o.side) > this.set.along.half + 3;
  }
  get gone() {
    const [x, z, dx, dz] = this.set.gate;
    return { x, z, yaw: Math.atan2(-dx, -dz), s: 0, side: 0 };
  }
  // So far inside the gate, and to one side of the way through it.
  within(inward, aside) {
    if (this.set.inside) return this.set.inside(inward, aside);
    const [x, z, dx, dz] = this.set.gate;
    return [x - dx * inward - dz * aside, z - dz * inward + dx * aside];
  }
  nook(h) {
    // where those without a door sleep: along the wall by the gate, out of the wind
    const i = Math.max(0, this.houses.filter(q => q.home === null).indexOf(h));
    return this.set.rest?.(i) ?? this.within(6.5, 15 + 1.8 * i);
  }
  // Somewhere further in, where people stand about.
  town(n) {
    return this.set.town?.(n) ?? this.set.store;
  }
  // Out through the gate, and out of sight.
  get beyond() {
    return this.within(-5, 0);
  }
  far([x, z], [u, v]) {
    return hypot(u - x, v - z);
  }

  // ---- laying out a day
  // Somebody sets out at u for a place and stays until they set out again. Gives back when they get there.
  // Each stretch: [when they leave, when they are there, x, z, what they do there, more]. more: { yaw: a number as of a door, or 'gutter', gear, load, in, light, slow }
  #go(p, u, at, act, more = null) {
    at = at.map(near2); // the way is reckoned from what is kept
    const l = this.s.way[p.id],
      last = l.at(-1),
      from = Math.max(u, last[1] + 0.002),
      v = from + this.#long(p.id, last, at) / ((more?.slow ?? 1.25) * this.set.secs);
    l.push([from, v, at[0], at[1], act, more].map((x, i) => (i < 2 ? Math.round(x * 1e5) / 1e5 : x))); // prettier-ignore
    return v;
  }
  // How many metres it is from the end of a stretch to a place.
  #long(id, last, at) {
    return this.set.far?.(id, last, at) ?? this.far([last[2], last[3]], at);
  }
  #in(p, u) {
    const h = this.of(p);
    return h.home === null
      ? this.#go(p, u, this.nook(h), 'sit-ground-idle')
      : this.#go(p, u, this.door(h), 'in', { in: true });
  }
  #at(u, kind, ...a) {
    this.s.todo.push([Math.round(u * 1e5) / 1e5, kind, ...a]);
  }
  free(p) {
    return p.ill <= 0 && !this.s.busy[p.id];
  }
  dawn() {
    const { s, set } = this,
      day = ((s.d % WEEK) + WEEK) % WEEK;
    this.#forget();
    this.#dwells();
    const ends = Object.fromEntries((s.watch ?? []).map(i => [i, s.way[i]?.at(-1)])); // the night goes on for those who are out in it
    s.todo = [];
    s.way = {};
    s.trays = {};
    s.hauls = {}; // who takes what to the city's houses of work: { l: [{ id, what, at: 0 not yet, 1 on the way, 2 done }], tie, from, to }
    s.loads = {};
    s.stalls = {};
    s.busy = {};
    s.shop.open = false;
    this.#bakes(s.shop.loaves);
    s.shop.loaves = 0;
    s.shop.price = cap(Math.round(4 * (1 + 0.9 * (set.dear?.() ?? 0))) / 4, 1, 2);
    if (set.rain?.()) s.gutter *= 0.35;
    s.market = s.d % 2 !== 0;
    s.count = day === COUNT;
    s.shut = set.closed?.() ?? null; // a whole day of it: a muster, a death at the top
    for (const p of Object.values(s.people)) {
      const h = this.of(p);
      s.way[p.id] = [[0, 0, ...(h.home === null ? this.nook(h) : this.door(h))  .map(near2), h.home === null ? 'sit-ground-idle' : 'in', h.home === null ? null : { in: true }]]; // prettier-ignore
      if (p.ill > 0) p.ill--;
      else if (
        this.r('ills') <
        0.0011 + 0.0045 * this.foul ** 2 + (h.hungry > 3 ? 0.006 : 0) + (h.due?.dirt > 12 ? 0.002 : 0)
      ) {
        this.falls(p.id, h.hungry > 3 ? [] : s.brim ? [s.brim] : []);
      }
    }
    this.#night();
    this.barber.day((...a) => this.#go(...a), (...a) => this.#in(...a), (...a) => this.#at(...a)); // prettier-ignore
    const b = this.baker;
    if (b && this.fit(b).length) this.#at(0.12, 'bake', b.id), this.#at(SHUT, 'shut'); // prettier-ignore
    this.#orders();
    for (const h of this.houses) this.#morning(h);
    this.#hiring();
    if (s.market || s.count) this.#market();
    if (s.count) this.#count();
    this.#lords();
    this.#watch(ends);
    this.plain = []; // who has a day that is theirs to fill
    for (const h of this.houses) this.#rest(h);
    this.daily.lay(this.plain, { go: (...a) => this.#go(...a), in: (...a) => this.#in(...a), at: (...a) => this.#at(...a), long: (...a) => this.#long(...a) }); // prettier-ignore
    this.#bell();
    this.bawdy.evening((...a) => this.#go(...a), (...a) => this.#in(...a), (...a) => this.#at(...a)); // prettier-ignore
    this.#evening();
    if (set.haul) this.#at(0.168, 'hauls');
    this.#at(RECKON, 'reckon');
    s.todo.sort((a, b) => a[0] - b[0]);
  }
  get baker() {
    return this.houses.find(h => h.trade === 'baker' && h.home !== null);
  }
  // How many sacks the baker puts into the oven: one less than yesterday if a whole one came to nothing, one more if everything was sold.
  #bakes(left) {
    const { shop } = this.s,
      most = Math.round(4 * this.k),
      much = shop.much ?? most;
    shop.much = cap(left > SACK ? much - 1 : left < 1 ? much + 1 : much, Math.ceil(this.k), most);
  }
  // What has run down is asked for, and waits until somebody carries it.
  #orders() {
    const { s } = this,
      want = (h, what, n) => {
        for (let i = s.orders.filter(o => o.to === h.id && o.what === what).length; i < n; i++)
          s.orders.push({ id: s.next++, to: h.id, what, day: s.d });
      };
    s.orders = s.orders.filter(o => s.houses[o.to] && s.houses[o.to].home !== null);
    const b = this.baker;
    if (b) {
      want(
        b,
        'grain',
        cap(Math.round(1.75 * (s.shop.much ?? 4 * this.k)) - s.shop.sacks, 0, Math.round(6 * this.k)),
      );
      want(b, 'wood', s.shop.wood < 3 * this.k ? Math.round(this.k) : 0);
    }
    for (const h of this.houses)
      if (h.trade in CRAFTS && h.home !== null && h.stuff < 2) want(h, CRAFTS[h.trade].stuff, 1);
  }
  // Whoever has money has a pit under the house, and somebody who empties it.
  pits(h) {
    const k = this.rank(h);
    return k === 'seat' || (k === 'key' && h.coin >= 40);
  }
  // Before anybody is up the raker goes round with a barrow and a lantern, and takes what is in the fullest pits out of the gate, a penny each.
  #night() {
    const full = this.houses.filter(h => h.pit > 0.4 * PIT && h.home !== null && h.coin >= 1).sort((a, b) => b.pit - a.pit).slice(0, 3), // prettier-ignore
      who =
        this.houses.find(h => h.trade === 'raker' && this.fit(h).length) ??
        this.houses.find(h => h.home === null && this.fit(h).length);
    if (!full.length || !who) return;
    const p = this.fit(who)[0],
      more = { night: true, slow: 0.95, task: 'empties', why: 'pits' };
    let u = 0.008;
    for (const h of full.sort(
      (a, b) => this.far(this.door(b), this.set.gate) - this.far(this.door(a), this.set.gate),
    )) {
      u = this.#go(p, u, this.front(h, 1.1, 1.2), 'pour', { yaw: this.face(h), ...more });
      this.#at(u + 0.008, 'emptied', h.id, p.id);
      u += 0.012;
    }
    u = this.#go(p, u, this.beyond, 'in', { in: true, ...more });
    this.#in(p, u + 0.02);
  }
  // A pot or a bucket, emptied with a swing: from an upper window if there is one, or from the step. The shout comes first.
  #toss(h, p, u, share) {
    const high = this.home[h.home].up && this.r('slops') < 0.75,
      { secs } = this.set;
    u = this.#go(p, u, high ? this.door(h) : this.front(h, 0.8), high ? 'tossdown' : 'toss', { yaw: this.face(h), toss: high ? 'window' : 'step', task: 'slops', why: 'morning' }); // prettier-ignore
    this.#at(u + TOSS / secs, 'slop', h.id, share);
    return this.#in(p, u + (2 * TOSS) / secs);
  }
  // The poorer and fuller a house, the less it waits for morning.
  #evening() {
    for (const h of this.houses) {
      if (h.home === null || h.folk.length < 3 || this.pits(h)) continue;
      const p = this.fit(h).find(p => {
        const w = this.s.way[p.id].at(-1);
        return w[5]?.in && w[1] < 0.85 && this.s.busy[p.id] !== 2;
      });
      if (p && this.r('slops') < (this.rank(h) === 'hand' ? 0.6 : 0.3))
        this.#toss(h, p, 0.79 + 0.08 * this.r('slops'), 0.4);
    }
  }
  // Slops into the gutter, and bread from the baker.
  #morning(h) {
    const { s } = this,
      l = this.fit(h).filter(p => this.free(p));
    if (h.home === null || !h.folk.length) return;
    const p = l.at(-1),
      pit = this.pits(h);
    if (pit) this.#fills(h);
    else delete h.pit;
    if (!p) return pit || this.#at(0.3, 'slop', h.id);
    let u = 0.112 + 0.07 * this.r('days');
    // some still carry it to the channel, as one should
    if (!pit && (this.off(this.home[h.home]) || this.r('slops') < (this.rank(h) === 'hand' ? 0.8 : 0.55)))
      u = this.#toss(h, p, u + 0.06 * this.r('slops'));
    else if (!pit) {
      const o = this.home[h.home];
      u = this.#go(p, u, this.on(sign(o.side) * 1.1, o.s), 'interact', {
        yaw: 'gutter',
        bucket: true,
        task: 'slops',
        why: 'morning',
      });
      this.#at(u + 0.003, 'slop', h.id);
      u = this.#in(p, u + 0.007);
    }
    this.#buys(h, p, Math.max(u + 0.01, 0.14 + 0.24 * this.r('days')));
  }
  // A pit that nobody has emptied runs over, into the street.
  #fills(h) {
    const { s } = this;
    h.pit = (h.pit ?? 0) + h.folk.length * 0.9;
    if (h.pit <= PIT) return;
    if (!h.over) h.over = this.tell('ran over', { by: this.head(h).id, w: 1 });
    s.gutter += h.pit - PIT;
    h.pit = PIT;
  }
  #buys(h, p, u, after = true) {
    const b = this.baker;
    if (!b || b === h) return;
    const n = (this.s.queue = ((this.s.queue ?? 0) + 1) % 5);
    u = this.#go(p, u, this.front(b, 2.5 + 0.8 * (n % 2), 1.9 + 0.8 * (n - 2)), 'idle-listening', {
      yaw: this.face(b, true),
      task: 'bread',
      why: 'none',
    });
    this.#at(u + 0.004, 'buy', h.id);
    if (after) this.#in(p, u + 0.007);
  }
  // Whoever lives from one day to the next stands by the gate in the morning, and is taken on or not.
  #hiring() {
    const { s, set } = this,
      hands = this.houses.filter(h => HIRED.has(h.trade) || (h.home === null && h.trade !== 'spinner')),
      free = h => this.fit(h).find(p => this.free(p) && this.age(p) < 60);
    // sellers of bread: a tray each, on trust
    const b = this.baker;
    for (const h of b ? hands.filter(h => h.trade === 'hawker' && h.home !== null) : []) {
      const p = free(h);
      if (!p) continue;
      s.busy[p.id] = 1;
      let u = this.#go(p, 0.165 + 0.01 * this.r('days'), this.front(b, 2.2, -1.2 + this.r('days')), 'idle-listening', { yaw: this.face(b, true) }); // prettier-ignore
      this.#at(u + 0.002, 'tray', p.id);
      let a = this.r('days') < 0.5 ? 0.06 : 0.94;
      const step = a < 0.5 ? 1 : -1;
      for (let i = 0; i < 9 && u < 0.5; i++) {
        u = this.#go(
          p,
          u + 0.006,
          this.on(i % 2 ? 1.9 : -1.9, set.along.long * cap(a, 0.04, 0.96)),
          'idle-talking',
          {
            yaw: 'gutter',
            tray: true,
            slow: 0.95,
            task: 'hawks',
            why: 'share',
          },
        );
        this.#at(u + 0.005, 'cry', p.id);
        a += step * (0.13 + 0.1 * this.r('days'));
        if (a > 1.02 || a < -0.02) a = step > 0 ? 0.1 : 0.9;
        u += 0.012;
      }
      u = this.#go(p, u, this.front(b, 2.2, -0.6), 'idle-talking', { yaw: this.face(b, true), tray: true });
      this.#at(u + 0.003, 'back', p.id);
      this.#in(p, u + 0.008);
    }
    // the raker, if there is anything to pay one with and anything to rake
    const rake =
      hands.find(h => h.trade === 'raker' && free(h)) ??
      (this.foul > 0.6 && hands.find(h => h.home === null && free(h)));
    if (rake && s.chest >= 4 && this.foul > 0.52) {
      const p = free(rake);
      s.busy[p.id] = 1;
      let u = 0.2;
      for (let i = 0; i < 9; i++) {
        u = this.#go(p, u, this.on(0.95, set.along.long * (0.95 - i * 0.1)), 'rake', { yaw: 'gutter', barrow: true, slow: 0.9, task: 'rakes', why: 'foul' }); // prettier-ignore
        this.#at(u + 0.012, 'rake', p.id);
        u += 0.026;
      }
      u = this.#go(p, u, this.beyond, 'in', { in: true, barrow: true, slow: 0.9 }); // out of the gate with it
      this.#at(u, 'paid', p.id);
      this.#in(p, u + 0.06);
    }
    // porters: the oldest orders first; three ways up and down in a day are as many as a back will stand
    const l = hands.filter(h => ['porter', 'labourer'].includes(h.trade) || h.home === null).sort((x, y) => (y.trade === 'porter') - (x.trade === 'porter') || this.#liked(y) - this.#liked(x)); // prettier-ignore
    const left = s.orders
      .filter(o => o.taken !== 'you' && !this.#light(o))
      .sort((x, y) => (y.what === 'grain') - (x.what === 'grain') || x.day - y.day);
    s.idle = []; // who would take any work
    for (const h of l) {
      const p = free(h);
      if (!p) continue;
      s.busy[p.id] = 1;
      let u = this.#go(p, 0.13 + 0.02 * this.r('days'), set.hire ? [set.hire[0] + 3 * this.r('days') - 1.5, set.hire[1] + 3 * this.r('days') - 1.5] : this.within(13 + 5 * this.r('days'), 2.5 + 7 * this.r('days')), 'idle-foldarms', { task: 'hopes', why: 'work' }); // prettier-ignore
      u = Math.max(u, 0.17);
      const some = left.splice(0, 3);
      if (some.length && h.home === null && this.r('days') < 0.35) left.unshift(...some.splice(0)); // who lets somebody from the gate carry their grain?
      for (const o of some) {
        if (u > 0.58) break; // it is there tomorrow too
        const to = s.houses[o.to];
        u = this.#go(p, u + 0.004, set.store, 'pick-up', { yaw: set.store[2] ?? 'gutter' });
        this.#at(u + 0.006, 'lift', p.id, o.id);
        u = this.#go(p, u + 0.008, this.front(to, 1.5, -1.6), 'interact', {
          yaw: this.face(to, true),
          load: o.what,
          slow: 1.05,
          task: 'carries',
          why: 'order',
          of: this.head(to)?.name,
        });
        this.#at(u + 0.003, 'bring', p.id, o.id);
        u += 0.01;
      }
      if (some.length) this.#in(p, u + 0.02 + 0.05 * this.r('days'));
      else if (this.r('days') < 0.72) {
        // the wall always needs somebody
        s.idle.push(p.id);
        u = this.#go(p, u, this.beyond, 'in', { in: true, ...(h.bread >= 1 ? { carries: 'dinner' } : {}), task: 'wall', why: 'hired' }); // prettier-ignore
        this.#at(0.6, 'hired', p.id);
        this.#in(p, 0.62 + 0.03 * this.r('days'));
      } else {
        this.#at(0.24, 'passed over', p.id);
        if (h.home === null) s.busy[p.id] = 0;
        else this.#in(p, 0.25 + 0.05 * this.r('days'));
      }
    }
  }
  // Early in the morning the city's tavern, smithy and stable send for what they lack. Whoever would have gone to the wall takes that instead, with a
  // donkey that waits where they stood and is brought back there. What nobody here takes, the city's own carriers bring.
  #hauls() {
    const { s, set } = this,
      l = set.haul?.wants() ?? [];
    for (const id of s.idle ?? []) {
      const p = s.people[id];
      if (!l.length) break;
      if (!p || !this.able(id)) continue;
      s.todo = s.todo.filter(t => !(t[1] === 'hired' && t[2] === id));
      const way = s.way[id];
      while (way.length > 1 && way.at(-1)[0] > s.u) way.pop();
      const tie = way.at(-1).slice(2, 4),
        d = (s.hauls[id] = { l: [], tie, from: s.u, to: 2 });
      let u = Math.max(s.u, way.at(-1)[1]);
      d.from = u;
      // from the far gate it is a long way: one is a day's work
      for (const q of l.splice(0, set.hire ? 1 : 2)) {
        set.haul.takes(q.id);
        d.l.push({ id: q.id, what: q.what, at: 0 });
        u = this.#go(p, u + 0.004, q.at, 'pick-up', { yaw: q.at[2] ?? 'gutter' });
        this.#at(u + 0.006, 'load', id, q.id);
        u = this.#go(p, u + 0.008, q.door, 'interact', { yaw: q.door[2] ?? 'gutter', slow: 1.05 });
        this.#at(u + 0.004, 'unload', id, q.id);
        u += 0.01;
      }
      d.to = u = this.#go(p, u, tie, 'idle-foldarms');
      this.#in(p, u + 0.01);
    }
    s.todo.sort((x, y) => x[0] - y[0]);
  }
  #liked(h) {
    return Object.values(h.likes).reduce((a, b) => a + b, 0);
  }
  // Stalls stand on the street every other day. While the wall-penny is counted none may, and on a day of the city's own none at all.
  spots() {
    if (this.kept) return this.kept;
    // each: [x, z, yaw], which way whoever sells there looks
    const { set } = this,
      { along } = set,
      l = [],
      put = q => l.push(q.map(near2));
    // where the street is narrow they stand in its open places
    if (set.squares) set.squares.forEach(put);
    else
      for (let i = 0; i < 40 * this.k && l.length < Math.round(12 * this.k); i++) {
        const s = along.long * (0.08 + 0.84 * ((i * 0.618) % 1)),
          side = i % 2 ? 1 : -1,
          [x, z, dx, dz] = along.at(s, side * Math.max(1.5, along.half - 1.6), true);
        if (set.homes.some(o => !this.off(o) && sign(o.side) === side && Math.abs(o.s - s) < 2.5)) continue;
        if (set.stands?.some(q => hypot(q[0] - x, q[1] - z) < (q[2] ?? 1) + 2.4)) continue;
        if (l.some(q => hypot(q[0] - x, q[1] - z) < 5)) continue;
        put([x, z, Math.atan2(-dz * side, dx * side)]);
      }
    return (this.kept = l);
  }
  #market() {
    const { s } = this,
      has = h => h.home !== null && this.fit(h).some(p => this.free(p)),
      l = [
        ...this.houses.filter(h => h.trade in CRAFTS && h.stuff > 0 && has(h)),
        ...this.houses.filter(h => (h.trade === 'spinner' || HIRED.has(h.trade)) && h.coin > 4 && has(h)),
      ];
    if (s.shut) return;
    this.spots().forEach(([x, z, yaw], i) => {
      const h = l[i],
        p = h && this.fit(h).find(p => this.free(p));
      if (!p || (s.count && !s.market)) return;
      const dares = s.count && h.coin < 5 && p.bold > 0.55,
        begin = s.count && !dares ? 0.47 : 0.165 + 0.02 * this.r('days');
      s.busy[p.id] = 1;
      const at = [near2(x - sin(yaw) * 1.25), near2(z - cos(yaw) * 1.25)],
        more = { yaw, sells: true, task: 'vends', why: 'market' };
      let u = this.#go(p, begin, at, 'pick-up', more);
      this.#at(
        u + 0.012,
        'up',
        h.id,
        i,
        [x, z, yaw],
        h.trade in CRAFTS ? h.trade : RESOLD[Math.floor(hash(h.folk[0], 1, 964) * RESOLD.length)],
      );
      u += 0.016;
      this.s.way[p.id].push([u, u, ...at, 'idle-talking', more]);
      for (let k = 0; k < 4; k++) this.#at(u + (0.62 - u) * ((k + 0.7) / 4), 'sells', h.id);
      this.#at(0.63, 'down', h.id);
      this.s.way[p.id].push([0.622, 0.622, ...at, 'pick-up', more]);
      this.#in(p, 0.64);
    });
  }
  // The reckoner goes from door to door with a guard on either side.
  #count() {
    const { s, set } = this,
      h = this.houses.find(h => h.trade === 'reckoner' && h.home !== null),
      p = h && this.fit(h).find(p => this.free(p));
    if (!p) return;
    const l = this.houses.filter(q => q.home !== null && q !== h).sort((x, y) => this.home[x.home].s - this.home[y.home].s)
        .filter((q, i, l) => (i + Math.floor(s.d / WEEK)) % Math.max(1, Math.ceil(l.length / 26)) === 0), // of many doors half of them one week, half the next
      men = this.houses.filter(q => q.trade === 'guard').map(q => this.fit(q).find(p => this.free(p))).filter(Boolean).slice(0, 2); // prettier-ignore
    for (const q of [p, ...men]) s.busy[q.id] = 1;
    let u = 0.19;
    s.party = [p.id, ...men.map(m => m.id)];
    for (const q of l) {
      const v = this.#go(p, u, this.front(q, 2.1), 'idle-talking', {
        yaw: this.face(q, true),
        task: 'collects',
        why: 'wall',
        of: this.head(q).name,
      });
      men.forEach((m, i) =>
        this.#go(m, u, this.front(q, 3.1, i ? 1.1 : -1.1), 'idle-a', {
          yaw: this.face(q, true),
          gear: 'spear',
          task: 'escorts',
          why: 'count',
          of: p.name,
        }),
      );
      this.#at(v + 0.004, 'count', q.id);
      u = v + 0.0065;
    }
    for (const q of [p, ...men]) this.#in(q, u);
    this.#at(u, 'counted');
  }
  // Whoever has houses to let goes before noon to those who owe the rent. What else there is to do about the houses is in ordinary.js.
  #lords() {
    const { s } = this;
    for (const h of this.houses) {
      const l = this.fit(h).filter(p => this.free(p));
      if (h.home === null || this.rank(h) !== 'seat' || !l.length) continue;
      const late = this.owns(h)
        .filter(q => q !== h && q.late > 0)
        .slice(0, 3);
      if (!late.length) continue;
      const p = l[0];
      s.busy[p.id] = 2;
      let u = 0.24 + 0.1 * this.r('days');
      for (const q of late) {
        u = this.#go(p, u, this.front(q, 1.9), 'idle-talking', { yaw: this.face(q, true), slow: 1, task: 'duns', why: 'rent', of: this.head(q).name }); // prettier-ignore
        this.#at(u + 0.006, 'asks', h.id, q.id);
        u += 0.014;
      }
      this.#in(p, u);
    }
  }
  // Two with a lantern from the bell until dawn, along the street and back: of more than two, whoever has slept the longest.
  // What is left of last night comes first, then their day (ordinary.js lays it out), and after it they go out again.
  #watch(ends) {
    const { s } = this,
      theirs = h => this.fit(h).find(p => !s.busy[p.id] || s.party?.includes(p.id)),
      l = this.houses
        .filter(h => h.trade === 'guard')
        .map(theirs)
        .filter(Boolean);
    this.nights = Object.keys(ends).map(i => s.people[i]).filter(p => p && s.way[p.id] && p.ill <= 0 && !p.held); // prettier-ignore
    this.nights.forEach((p, i) => {
      const w = s.way[p.id],
        day = w.splice(1),
        more = this.#rounds();
      w[0] = [0, 0, ...(ends[p.id]?.slice(2, 4) ?? this.#end(i)), 'idle-a', more];
      let u = 0.004;
      for (let k = i + 1; u < 0.1; k++) u = this.#go(p, u + 0.006, this.#end(i, k), 'idle-a', more);
      this.#in(p, u);
      // what they had to do by day comes after that
      for (const [j, e] of day.entries()) {
        const last = w.at(-1);
        if (e[0] <= last[1]) continue;
        // where some of it is left out they come from somewhere else, and set out in time
        if (w.length > 1 && last !== day[j - 1]) {
          const from = e[1] - this.#long(p.id, last, e.slice(2, 4)) / (1.25 * this.set.secs);
          if (from <= last[1]) continue;
          e[0] = Math.min(e[0], Math.round(from * 1e5) / 1e5);
        }
        w.push(e);
      }
    });
    const last = p => p.stood ?? -9;
    s.watch = l
      .sort((a, b) => last(a) - last(b) || a.id - b.id)
      .slice(0, 2)
      .map(p => p.id);
    this.#at(BELL + 0.02, 'moved on');
    s.party = null;
  }
  #end(i, k = i) {
    return this.on(i ? 1.7 : -1.7, k % 2 ? this.set.along.long - 5 : 5);
  }
  // What one sees of them, and why they look twice tonight.
  #rounds() {
    const e = this.s.log.findLast(e => e.kind === 'something is missing' && this.s.d - e.day < 4);
    return { light: true, gear: 'spear', slow: 1, task: 'watches', why: e ? 'theft' : 'night' };
  }
  #bell() {
    const { s } = this;
    s.watch = s.watch.filter(id => {
      const p = s.people[id],
        w = s.way[id],
        i = s.watch.indexOf(id),
        more = this.#rounds();
      let u = Math.max(BELL - 0.015, w.at(-1)[1]);
      if (u > 0.95) return false;
      p.stood = s.d;
      for (let k = i; u < 0.985; k++) {
        const v = this.#go(p, u + 0.006, this.#end(i, k), 'idle-a', more);
        if (v > 0.996) w.pop();
        u = v;
      }
      s.busy[id] = 1;
      return true;
    });
  }
  // What everybody does who has nothing in particular to do.
  #rest(h) {
    const { s, set } = this,
      r = () => this.r('days'),
      { long } = set.along,
      by = m => cap(this.home[h.home].s + m, 4, long - 4); // somewhere along the street from their door
    for (const i of h.folk) {
      const p = s.people[i],
        age = this.age(p);
      if (p.ill > 0 || age < 4) continue;
      if (s.busy[p.id]) {
        // whoever was sent somewhere and is back before evening has the rest of the day to themselves
        const w = s.way[p.id].at(-1);
        if (age >= 14 && h.home !== null && w[5]?.in && w[1] < 0.68) this.plain.push({ p, h, u: w[1] + 0.012, works: false }); // prettier-ignore
        continue;
      }
      const w = s.way[p.id];
      let u = Math.max(w.at(-1)[1] + 0.01, 0.17 + 0.08 * r());
      if (h.home === null) {
        // a place with people going by: the baker's, the gate, the foot of the ramp
        const k = this.houses.filter(q => q.home === null).indexOf(h),
          b = this.baker,
          child = h.folk.indexOf(i) * 0.9,
          seen = q => !this.spots().some(o => hypot(o[0] - q[0], o[1] - q[1]) < 3.6), // nobody sits behind a stall
          l = [b && this.front(b, 0.9, 5 + child), b && this.front(b, 0.9, -5 - child), this.on(3, 13 + child), this.on(-3, long - 13 - child)].filter(q => q && seen(q)), // prettier-ignore
          at = l[(k + (s.d >> 2)) % l.length] ?? this.on(3, 13 + child);
        u = this.#go(p, u, at, 'beg', {
          yaw: 'gutter',
          begs: true,
          slow: 0.8,
        });
        if (h.folk[0] === i) for (const t of [0.26, 0.35, 0.44, 0.53, 0.62, 0.7]) this.#at(t, 'begs', h.id);
        this.#in(p, 0.76);
        continue;
      }
      const bakes = h.trade === 'baker' && this.keeper(h) === p; // nobody sends for the baker while the loaves are warm
      if (p.shamed === s.d && !bakes) {
        // in the square until noon, where everybody can see them
        s.busy[p.id] = 1;
        this.#go(p, 0.26, this.town(0.31), 'idle-subtle', { yaw: 'any', slow: 0.9 });
        this.#in(p, 0.47);
        continue;
      }
      const c = this.offices.calls(p);
      if (c && !bakes) {
        // before the courthouse or the hall, and then home
        s.busy[p.id] = 1;
        const n = p.id * 2.4,
          v = 1.2 + 0.32 * (p.id % 8);
        this.#go(p, Math.max(u, c.from), [c.at[0] + v * cos(n), c.at[1] + v * sin(n)], c.act, { yaw: 'any' });
        this.#in(p, Math.max(c.till, w.at(-1)[1] + 0.02));
        continue;
      }
      if (p.learns && !p.learns.done) {
        this.#helps(h, p, u);
        continue;
      }
      if (age < 14) {
        for (let k = 0; k < 4 && u < 0.7; k++) {
          u = this.#go(p, u, this.on((r() < 0.5 ? -1 : 1) * (1 + 1.4 * r()), by((r() - 0.5) * 60)), r() < 0.3 ? 'sit-ground-idle' : r() < 0.4 ? 'dance-simple' : 'idle-subtle', { slow: 1.8, yaw: 'any' }); // prettier-ignore
          u += 0.05 + 0.08 * r();
        }
        this.#in(p, Math.min(0.77, Math.max(u, 0.66 + 0.1 * r())));
        continue;
      }
      this.plain.push({ p, h, u, works: this.keeper(h) === p });
    }
  }
  // Who stands in the workshop of a house today: the first who is well and is not sent anywhere else.
  keeper(h) {
    if (h.home === null || !(h.trade in CRAFTS || h.trade === 'baker')) return null;
    const free = p => p && p.ill <= 0 && !p.jail && !this.s.busy[p.id] && !(p.learns && !p.learns.done),
      head = this.head(h);
    return free(head) ? head : (this.fit(h).find(free) ?? null);
  }

  // A load that whoever learns in a house can carry.
  #light(o) {
    const h = this.s.houses[o.to];
    return o.what !== 'grain' && o.taken !== 'you' && !!h && this.learn.of(h).some(p => !p.learns.done && p.ill <= 0 && !p.held && this.age(p) > 12); // prettier-ignore
  }
  // Whoever learns is up first and in last: sweeps before the door, fetches, and for the rest of the day sits beside whoever knows how it is done.
  #helps(h, p, u) {
    const { s, set } = this,
      r = () => this.r('days'),
      yaw = this.face(h);
    s.busy[p.id] = 1;
    u = this.#go(p, Math.min(u, 0.15 + 0.02 * r()), this.front(h, 1.5, -0.6), 'rake', { yaw: 'gutter' });
    u += 0.02 + 0.02 * r();
    // what the house has asked for they fetch themselves, and that saves a porter
    const o = s.orders.find(o => this.#light(o) && o.to === h.id);
    if (o) {
      u = this.#go(p, u, set.store, 'pick-up', { yaw: set.store[2] ?? 'gutter' });
      this.#at(u + 0.006, 'lift', p.id, o.id);
      u = this.#go(p, u + 0.008, this.front(h, 1.5, -1.6), 'interact', { yaw, load: o.what, slow: 1.05 });
      this.#at(u + 0.003, 'bring', p.id, o.id);
      u += 0.01;
    }
    // beside a door in a yard there is room for one, and the other works indoors
    if (h.trade in CRAFTS && h.stuff > 0 && !this.off(this.home[h.home])) {
      const well = this.lives.knows(this.mind(p.id))[h.trade] > 0.4;
      u = this.#go(
        p,
        u,
        this.front(h, 1.3, -3.5),
        well ? atWork(h.trade, hash(p.id, s.d, 6031)) : 'sit-ground-idle',
        { yaw },
      );
      // an hour at noon belongs to nobody
      if (this.age(p) < 16) u = this.#go(p, 0.44 + 0.03 * r(), this.on(1.5 * (r() - 0.5), this.home[h.home].s + 24 * (r() - 0.5)), 'idle-subtle', { slow: 1.8, yaw: 'any' }); // prettier-ignore
      this.#go(p, Math.max(u, 0.49), this.front(h, 1.3, -3.5), atWork(h.trade, hash(p.id, s.d, 6031)), {
        yaw,
      });
    }
    this.#in(p, 0.67 + 0.07 * r());
  }

  // ---- the day takes its course
  // Up to `t`, in days of the street (this.now). all: how many days may be lived at once.
  advance(t, all = 1e9) {
    const { s } = this;
    while (this.now < t && all > 0) {
      const u = Math.floor(t) > s.d ? 1 : t - s.d;
      while (s.todo.length && s.todo[0][0] <= u) {
        const [v, kind, ...a] = s.todo.shift();
        s.u = Math.max(s.u, v);
        this.#does(kind, ...a);
      }
      s.u = u;
      if (u < 1) break;
      s.d++;
      s.u = 0;
      this.dawn();
      all--;
    }
    return this.now >= t;
  }
  able(id) {
    const p = this.s.people[id];
    return p && !p.held && p.ill <= 0;
  }
  #does(kind, x, y, z, w) {
    const { s } = this,
      { shop } = s,
      h = s.houses[x],
      p = s.people[x];
    switch (kind) {
      case 'bake': {
        const n = Math.min(shop.sacks, shop.much ?? Math.round(4 * this.k), shop.wood > 0 ? 99 : 0);
        shop.sacks -= n;
        if (n) shop.wood -= 0.5 * Math.round(this.k);
        shop.loaves = n * SACK;
        shop.open = true;
        if (!n && h)
          shop.none = this.tell('no bread', {
            by: this.head(h).id,
            what: shop.wood > 0 ? 'grain' : 'wood',
            why: s.lost ? [s.lost] : [],
          });
        return;
      }
      case 'shut': {
        // what is left goes to whoever sits outside, if the baker is that sort
        const b = this.baker;
        shop.open = false;
        if (!b || !this.grown(b).length) return;
        const poor = this.houses.filter(h => h.home === null);
        for (const q of poor)
          if (shop.loaves > 0 && this.head(b).kind > 0.35) {
            const n = Math.min(shop.loaves, q.folk.length);
            shop.loaves -= n;
            q.bread += n;
            this.tell('gave', { by: this.head(b).id, to: q.folk[0], what: 'bread', n, w: 0 });
          }
        return;
      }
      case 'slop':
        if (h) s.gutter += h.folk.length * 0.9 * (y ?? 1);
        return;
      case 'emptied':
        if (!h || !this.able(y) || h.coin < 1) return;
        h.coin -= 1;
        this.of(s.people[y]).coin += 1;
        h.pit = 0;
        delete h.over;
        this.tell('emptied', { by: y, to: this.head(h).id, w: 0 });
        return;
      case 'buy':
        if (h) this.#bread(h);
        return;
      case 'tray': {
        if (!this.able(x)) return;
        const n = Math.min(26, Math.floor(shop.loaves * 0.3));
        shop.loaves -= n;
        s.trays[x] = { had: n, n };
        return;
      }
      case 'cry': {
        const t = s.trays[x];
        if (t && this.able(x)) t.n -= Math.min(t.n, 1 + Math.floor(this.r('trade') * 4.5)); // to whoever is passing
        return;
      }
      case 'back': {
        const t = s.trays[x],
          b = this.baker;
        if (!t || !this.able(x)) return;
        const sold = t.had - t.n;
        shop.loaves += t.n;
        if (b) this.#earns(b, sold * shop.price * 0.75);
        this.#earns(this.of(p), sold * shop.price * 0.25);
        delete s.trays[x];
        return;
      }
      case 'rake':
        if (this.able(x)) s.gutter = Math.max(4, s.gutter - 13 * this.k);
        return;
      case 'paid':
        if (!this.able(x)) return;
        s.chest -= 4;
        this.of(p).coin += 4;
        this.tell('raked', { by: x, w: 0 });
        return;
      case 'lift': {
        const o = s.orders.find(o => o.id === y);
        if (!o || o.taken || !this.able(x)) return;
        o.taken = x;
        s.loads[x] = o.id;
        return;
      }
      case 'bring': {
        const o = s.orders.find(o => o.id === y);
        if (!o || s.loads[x] !== y || !this.able(x)) return;
        delete s.loads[x];
        this.brought(o, this.of(p));
        if (this.r('ills') < 0.006) {
          p.ill = 20 + Math.floor(this.r('ills') * 30);
          this.of(p).sick = this.tell('hurt', {
            by: x,
            what: o.what,
            to: s.houses[o.to] && this.head(s.houses[o.to])?.id, // they may have moved out this very day
            w: 2,
          });
        }
        return;
      }
      case 'sewn':
        this.barber.does(x);
        return;
      case 'calls':
      case 'not tonight':
      case 'goes in':
        this.bawdy.does(kind, x, y);
        return;
      case 'hauls':
        this.#hauls();
        return;
      case 'load': {
        const q = s.hauls[x]?.l.find(q => q.id === y);
        if (q && !q.at) q.at = this.able(x) && this.set.haul?.lift(y) ? 1 : 2;
        return;
      }
      case 'unload': {
        const q = s.hauls[x]?.l.find(q => q.id === y);
        if (q?.at !== 1) return;
        q.at = 2;
        this.set.haul?.bring(y, this.able(x));
        if (this.able(x)) this.#earns(this.of(p), 3);
        return;
      }
      case 'hired':
        if (this.able(x)) this.#earns(this.of(p), 5);
        return;
      case 'passed over':
        this.tell('passed over', { by: x, w: 0 });
        return;
      case 'up':
        if (h && this.fit(h).length) s.stalls[y] = { h: h.id, ware: w, n: 10, had: 10, u: s.u, at: z };
        return;
      case 'sells': {
        const t = Object.values(s.stalls).find(t => t.h === x);
        if (!h || !t) return;
        const n = Math.min(t.n, 1 + Math.floor(this.r('trade') * 3));
        t.n -= n;
        this.#earns(h, n * (t.ware in CRAFTS ? 0.9 : 0.25)); // the rest went to the gate this morning
        return;
      }
      case 'down':
        for (const i in s.stalls) if (s.stalls[i].h === x) delete s.stalls[i];
        return;
      case 'count': {
        if (!h || h.home === null) return;
        const due = (this.rank(h) === 'seat' ? 8 : 2) * Math.round(this.k);
        for (const i in s.stalls) {
          const t = s.stalls[i],
            q = s.houses[t.h],
            o = this.home[h.home];
          if (hypot(t.at[0] - o.x, t.at[1] - o.z) > 14) continue;
          const n = Math.min(3, q.coin);
          q.coin -= n;
          s.chest += n;
          delete s.stalls[i];
          this.tell('fined', { by: this.head(q).id, what: 'stall', n, w: 1 });
        }
        if (h.coin >= due) {
          h.coin -= due;
          const kept = (this.rank(h) === 'seat' ? 5 : 1) * Math.round(this.k);
          s.chest += kept;
          this.set.purse?.put(due - kept);
        } else this.tell('could not pay', { by: this.head(h).id, what: 'wall-penny', n: due, w: 0 });
        return;
      }
      case 'counted':
        this.tell('counted', { n: Math.round(s.chest), w: 0 });
        return;
      case 'asks':
        if (h && s.houses[y]?.late) this.tell('asked for rent', { by: this.head(h).id, to: this.head(s.houses[y]).id, n: s.houses[y].late * RENT, w: 0 }); // prettier-ignore
        return;
      case 'begs': {
        if (!h || h.home !== null) return;
        // whoever goes by gives or does not: those who are kind, and those who know what it is like
        const l = this.houses.filter(q => q.home !== null && q.coin > 12),
          q = l.length && this.one(l, 'alms'),
          g = q && this.head(q);
        h.coin += this.r('alms') < 0.5 ? 0.5 : 0;
        if (g && this.r('alms') < g.kind * 0.7 + (q.fell ? 0.3 : 0)) {
          q.coin -= 1;
          h.coin += 1;
          h.likes[q.id] = cap((h.likes[q.id] ?? 0) + 0.05, -1, 1);
          this.tell('gave', { by: g.id, to: h.folk[0], what: 'penny', n: 1, w: 0 });
        }
        return;
      }
      case 'moved on':
        for (const q of this.houses) if (q.home === null) this.tell('moved on', { by: s.watch?.[0] ?? null, to: q.folk[0], w: 0 }); // prettier-ignore
        return;
      case 'did':
        this.daily.did(x, y, z);
        return;
      case 'reckon':
        return this.#reckon();
    }
  }
  // What comes in from the rest of the city and goes back to it: out of the purse of the city and into it (set.purse, in pence), as far as it reaches.
  #earns(h, n) {
    h.coin += this.set.purse?.take(n) ?? n;
  }
  spends(h, n) {
    h.coin -= n;
    this.set.purse?.put(n);
  }
  earns(h, n) {
    this.#earns(h, n);
  }
  brought(o, by) {
    const { s } = this,
      h = s.houses[o.to];
    s.orders = s.orders.filter(q => q !== o);
    if (!h) return;
    const cost = { grain: 21 * (0.5 + 0.5 * s.shop.price), wood: 3 }[o.what] ?? 5;
    this.spends(h, cost);
    if (o.what === 'grain') s.shop.sacks++;
    else if (o.what === 'wood') s.shop.wood += 3;
    else h.stuff += 4;
    h.coin -= 2;
    if (by) {
      by.coin += 2;
      this.tell('brought', { by: this.head(by).id, to: this.head(h)?.id, what: o.what, n: 1, w: 0 });
    }
  }
  // A household buys for today and a little over, as far as its coin and the baker's loaves go.
  #bread(h, more = 0) {
    const { shop } = this.s,
      b = this.baker,
      n = Math.max(
        0,
        Math.min(
          Math.ceil(h.folk.length * 1.4 - h.bread) + more,
          shop.loaves,
          Math.floor(h.coin / shop.price),
        ),
      );
    shop.loaves -= n;
    h.bread += n;
    h.coin -= n * shop.price;
    if (b) b.coin += n * shop.price;
    return n;
  }

  // ---- at night everything is added up
  #reckon() {
    const { s } = this,
      day = ((s.d % WEEK) + WEEK) % WEEK;
    for (const h of this.houses) {
      const fit = this.fit(h).length;
      if (h.trade === 'baker') {
        h.bread = h.folk.length * 2;
        this.spends(h, 4); // salt, the oven, the boy who blows the fire
      } else if (h.home === null && h.bread < h.folk.length) this.#bread(h);
      if (fit && h.home !== null) {
        // what comes in from the rest of the city
        if (h.trade in CRAFTS) {
          if (h.stuff > 0) {
            h.stuff -= 0.5;
            this.#earns(h, CRAFTS[h.trade].earns * (0.45 + 0.4 * this.r('trade')) * (s.shut ? 0.5 : 1) * (this.learn.done(h) + this.learn.helps(h))); // prettier-ignore
          }
        } else this.#earns(h, { landlord: 4, reckoner: 8, guard: 5.5, spinner: 3, porter: 0.8, labourer: 0.6, hawker: 1.4, raker: 1.6 }[h.trade] ?? 0); // prettier-ignore
        // a second pair of hands
        if (fit > 1 && h.trade !== 'baker') this.#earns(h, 1.1 * Math.min(2, fit - 1));
      }
      const eat = h.folk.length;
      if (h.bread >= eat) {
        h.bread -= eat;
        h.hungry = Math.max(0, h.hungry - 1);
      } else {
        // something else in the pot, dearer than bread
        const n = eat - h.bread,
          pay = Math.min(n * 1.4, Math.max(0, h.coin));
        h.bread = 0;
        this.spends(h, pay);
        h.hungry += pay < n ? 1 : 0;
        if (pay < n) for (const i of h.folk) hungry(s.people[i], this.age(s.people[i]), 1, YEAR);
      }
      if (h.home !== null) this.spends(h, { seat: 6, key: 1.4, tenant: 0.7, hand: 0.2 }[this.rank(h)]); // what one of that kind is seen to spend
      if (h.coin > 60) this.spends(h, (h.coin - 60) * 0.012); // and whoever has more finds things to buy with it
      h.coin = Math.round(h.coin * 100) / 100;
    }
    if (this.foul > 0.85 && !(s.brim && this.event(s.brim) && s.d - this.event(s.brim).day < 20)) s.brim = this.tell('at the brim', { n: Math.round(s.gutter), w: 1 }); // prettier-ignore
    if (s.chest > 120) {
      const n = 1.5 + (s.chest - 120) * 0.1;
      s.chest -= n;
      this.set.purse?.put(n);
    } // the city borrows it, and does not say so
    if (day === RENTDAY) {
      this.#work();
      this.#rents();
    }
    this.#debts();
    this.#lives();
    this.learn.day();
    this.daily.night();
    this.thefts.day();
    this.offices.day();
    this.guild.day();
    this.bawdy.day();
    this.stories?.day();
    this.#moves();
    this.#bares();
    s.shop.open = false;
    s.lost = null;
    for (const o of s.orders) if (o.taken !== 'you') delete o.taken;
  }
  // Which houses stand empty, and why the last ones went.
  #bares() {
    const { s, set } = this,
      full = new Map(this.houses.map(h => [h.home, h]));
    s.lived ??= {};
    for (const o of set.homes) {
      const h = full.get(o.i);
      if (h) {
        s.lived[o.i] = this.head(h).name;
        delete s.bare[o.i];
      } else if (!s.bare[o.i]) {
        const e = [...s.log]
          .reverse()
          .find(e => e.place === o.i && (e.kind === 'put out' || e.kind === 'went away'));
        s.bare[o.i] = {
          day: s.d,
          name: s.lived[o.i] ?? null,
          why: !s.lived[o.i] ? 'nobody came' : e && s.d - e.day < 3 ? (e.kind === 'put out' ? 'the rent' : 'no work') : 'a death', // prettier-ignore
        };
      }
    }
    for (const i in s.lived) if (!this.home[i]) delete s.lived[i];
  }
  #rents() {
    const { s } = this;
    for (const h of this.houses) {
      const own = h.home !== null && s.houses[s.doors[h.home]];
      if (!own || own === h) continue;
      const due = RENT * (1 + h.late);
      if (h.coin >= due) {
        h.coin -= due;
        own.coin += due;
        h.late = 0;
        continue;
      }
      h.late++;
      // How long one is waited for: by whether they are liked, and by who is waiting.
      const p = this.head(own),
        wait = 3 + 4 * p.kind + 3 * (own.likes[h.id] ?? 0) + this.offices.mercy;
      if (h.late > wait) {
        h.was = this.rank(h);
        h.fell = this.tell('put out', { by: p.id, to: this.head(h).id, place: h.home, n: h.late * RENT, w: 3, why: [h.sick, h.owing].filter(i => i && this.event(i)) }); // prettier-ignore
        marked(this.book, h.home, 'put out', s.d, this.head(h).name);
        h.home = null;
        h.late = 0;
        for (const q of this.houses)
          if (q !== own && q !== h && this.head(q).kind > 0.6)
            q.likes[own.id] = cap((q.likes[own.id] ?? 0) - 0.15, -1, 1);
        h.likes[own.id] = -1;
        for (const q of this.grown(h))
          this.learn.between(p, q, { did: 'watched', wrong: 0.3, hurt: 0.4, loss: 0.7 });
      }
    }
  }
  #debts() {
    const { s } = this;
    for (const d of s.debts) {
      const a = s.houses[d.owes],
        b = s.houses[d.owed];
      if (!a || !b) {
        d.n = 0;
        continue;
      }
      if (a.coin > 22) {
        const n = Math.min(d.n, a.coin - 18);
        a.coin -= n;
        b.coin += n;
        d.n = Math.round((d.n - n) * 100) / 100;
        if (d.n < 0.1) {
          a.likes[b.id] = cap((a.likes[b.id] ?? 0) + 0.1, -1, 1);
          b.likes[a.id] = cap((b.likes[a.id] ?? 0) + 0.2, -1, 1);
          this.tell('paid back', { by: this.head(a).id, to: this.head(b).id, w: 0, why: [d.why] });
        }
      }
    }
    s.debts = s.debts.filter(d => d.n >= 0.1);
    for (const h of this.houses) {
      if (h.coin >= 3 || h.home === null) continue;
      const l = this.houses
        .filter(q => q !== h && q.coin > 45 && (q.likes[h.id] ?? 0) > -0.3 && s.debts.reduce((n, d) => n + (d.owes === h.id && d.owed === q.id ? d.n : 0), 0) < 24)
        .sort((x, y) => (y.likes[h.id] ?? 0) + this.head(y).kind - (x.likes[h.id] ?? 0) - this.head(x).kind)[0]; // prettier-ignore
      if (!l) continue;
      const n = 10,
        back = this.head(l).kind > 0.6 ? n : 13,
        e = this.tell('lent', {
          by: this.head(l).id,
          to: this.head(h).id,
          what: 'penny',
          n,
          w: 1,
          why: h.sick && this.event(h.sick) ? [h.sick] : [],
        });
      l.coin -= n;
      h.coin += n;
      h.owing = e;
      s.debts.push({ owes: h.id, owed: l.id, n: back, day: s.d, why: e });
      h.likes[l.id] = cap((h.likes[l.id] ?? 0) + (back > n ? 0.05 : 0.2), -1, 1);
    }
  }
  // Births, deaths, and children who are children no longer.
  #lives() {
    const { s } = this;
    for (const p of Object.values(s.people)) {
      const age = this.age(p),
        h = this.of(p);
      if (p.held) {
        p.held--;
        if (p.held <= 0) delete p.held;
      }
      if (this.r('lives') < (p.ill > 0 ? (age > 50 || age < 4 ? 0.006 : 0.0016) : 0) + (age > 60 ? 0.0011 * (age - 58) * 0.25 : 0.00002)) this.dies(p.id, p.ill > 0 ? 'illness' : 'age', h.sick ? [h.sick] : []); // prettier-ignore
    }
    for (const h of this.houses) {
      const l = this.learn.family(h).filter(p => this.age(p) >= 17 && this.age(p) < 44).sort((a, b) => a.born - b.born); // prettier-ignore
      // two of them, and not a parent with a grown child
      if (
        l.length > 1 &&
        l[0] === this.head(h) &&
        !l[1].guest &&
        l[1].born - l[0].born < 14 * YEAR &&
        h.folk.length < 6 &&
        h.trade !== RED && // no child is born behind that door
        this.r('lives') < 0.0028
      )
        this.tell('born', { who: this.#born(h, 0).id, by: l[0].id, w: 1 });
    }
  }
  falls(id, why = []) {
    const p = this.s.people[id];
    if (!p || p.ill > 0) return;
    p.ill = 4 + Math.floor(this.r('ills') * 14);
    this.of(p).sick = this.tell('fell ill', { by: id, w: 1, why });
  }
  dies(id, of = 'violence', why = []) {
    const { s } = this,
      p = s.people[id],
      h = p && this.of(p);
    if (!p) return null;
    if (h.home !== null) marked(this.book, h.home, of, s.d, p.name);
    const e = this.tell('died', {
        who: id,
        name: p.name,
        what: of,
        w: 3,
        why: why.filter(i => this.event(i)),
      }),
      o = s.orders.find(o => o.id === s.loads[id]);
    if (o) this.#spill(id, o, [e]);
    const was = this.learn.could(h, p);
    this.daily.died(p, h);
    this.#out(id);
    delete s.way[id];
    delete s.trays[id];
    this.#sheds(id);
    h.folk = h.folk.filter(i => i !== id);
    h.sick = e;
    this.learn.passes(h, was, e);
    this.without(h, e, id, p.name);
    return e;
  }
  // Whoever kept that house is not there any more, dead or gone for good (e: the event that says so). One who learned there goes on with it, or they all go
  // their way; and if nobody is left who could keep a house, there is none.
  without(h, e, id, name) {
    const { s } = this;
    if (this.learn.of(h).length && !this.learn.family(h).some(p => this.age(p) >= 14))
      this.learn.heir(h, e, id, name);
    if (!s.houses[h.id] || h.folk.some(i => this.age(s.people[i]) >= 12)) return;
    // children go to whoever takes them in, and what there was goes with them
    const kin = this.houses
      .filter(q => q !== h && q.home !== null && q.trade !== RED) // never to that house
      .sort((x, y) => this.head(y).kind - this.head(x).kind)[0];
    for (const i of h.folk) {
      s.people[i].home = kin.id;
      kin.folk.push(i);
      this.tell('taken in', { by: this.head(kin).id, who: i, w: 3, why: e ? [e] : [] });
    }
    this.#ends(h, h.folk.length ? kin : null, e, name);
  }
  // A household is no more, and nobody who learned there goes on with it (apprentices.js). First whoever it owed is paid; the rest goes to whoever took its
  // children, or, if there is nobody, stays under seal for whoever may still turn up, and then it is the ruler's.
  #ends(h, heir, why, name) {
    const { s } = this,
      owes = this.owes(h),
      pays = Math.min(owes, Math.max(0, h.coin));
    for (const d of s.debts) if (d.owes === h.id && s.houses[d.owed]) (s.houses[d.owed].coin += (pays * d.n) / owes), (h.coin -= (pays * d.n) / owes); // prettier-ignore
    // whoever has houses to let has these too now; of what nobody inherits, for a price
    const to = heir ?? this.houses.filter(q => q !== h).sort((a, b) => b.coin - a.coin)[0];
    for (const o of this.owns(h)) {
      s.doors[o.i] = to.id;
      const n = heir ? 0 : Math.min(PRICE / 2, Math.max(0, to.coin));
      to.coin -= n;
      this.set.purse?.put(n);
    }
    if (heir) heir.coin += Math.max(0, h.coin);
    else if (h.home === null) this.set.purse?.put(Math.max(0, h.coin));
    else {
      (s.sealed ??= []).push({ i: h.home, trade: h.trade === RED ? 'labourer' : h.trade, coin: Math.max(0, h.coin), stuff: h.stuff, name, why, until: s.d + (h.trade === 'baker' ? 1 : SEALED) }); // prettier-ignore
      this.tell('sealed', {
        by: s.watch?.[0] ?? null,
        place: h.home,
        name,
        what: h.trade,
        w: 2,
        why: why ? [why] : [],
      });
    }
    if (h.trade === 'baker' && this.houses.some(q => q !== h)) s.oven = h.home;
    delete s.houses[h.id];
    this.all = null;
    s.debts = s.debts.filter(d => d.owes !== h.id);
    for (const d of s.debts) if (d.owed === h.id) d.owed = to.id;
    s.debts = s.debts.filter(d => d.owed !== d.owes);
  }
  // They are on the road now, with so many pence, and may turn up somewhere else (set.road, ../residents.js).
  #sets(h, folk, coin, why) {
    if (!this.set.road) return;
    h.coin -= coin;
    this.set.road.goes(folk.map(p => ({ id: p.id, name: p.name, age: this.age(p), kind: p.kind, bold: p.bold })), coin, why); // prettier-ignore
  }
  // Somebody goes away for good by themselves; with the last grown one goes the household. why: a word for it; told: with so many pence, if that is a number
  goes(id, why, told = true) {
    const { s } = this,
      p = s.people[id],
      h = p && this.of(p);
    if (!h || this.houses.length < 3) return false;
    if (!this.grown(h).some(q => q !== p)) return this.#leaves(h, null, why, told ? null : id);
    const e = this.tell('went away', { by: id, name: p.name, place: h.home, what: why, w: 2 });
    if (told) this.#sets(h, [p], told === true ? h.coin / (2 * h.folk.length) : told, why);
    const o = s.orders.find(o => o.id === s.loads[id]);
    if (o) this.#spill(id, o, []);
    const was = this.learn.could(h, p);
    this.#out(id);
    delete s.way[id];
    delete s.trays[id];
    this.#sheds(id);
    h.folk = h.folk.filter(i => i !== id);
    this.learn.passes(h, was, e);
    this.without(h, e, id, p.name);
  }
  // Somebody goes to live with others of the street, for good. With the last of a household goes what it had.
  // learns: they come to learn what is made there (apprentices.js).
  joins(id, to, learns = false) {
    const { s } = this,
      p = s.people[id],
      h = p && this.of(p),
      q = s.houses[to];
    if (!h || !q || h === q) return;
    delete p.learns;
    h.folk = h.folk.filter(i => i !== id);
    if (learns && this.teaches(q) && this.age(p) < 20) this.learn.binds(p, q, { from: h.id });
    else {
      p.guest = true;
      p.home = to;
      q.folk.push(id);
    }
    if (!h.folk.length) this.#ends(h, q, null, p.name);
    else this.without(h, null, id, p.name);
  }
  // Somebody is brought here by whoever is playing (../along.js), today. q: as of residents.js takes(), with street: { how: 'hand': into the house h, to work there and to sleep; 'room': they
  // have a room of their own, o, and its first rent; 'street': neither; 'lantern': see bawdy.js }. Gives back their number, or null.
  settles(q) {
    const { s } = this,
      { how, h: into, o: room, sold } = q.street,
      to = how === 'hand' ? s.houses[into] : null;
    if (how === 'lantern') return this.bawdy.brought(q);
    if (how === 'hand' && !this.hires(q.age).includes(to)) return null;
    if (how === 'room' && !this.rooms().some(o => o.i === room)) return null;
    const h = to ?? this.house('labourer', how === 'room' ? room : null),
      p = this.#born(h, q.age, q.name, q.hues);
    p.born = s.d - Math.round(q.age * YEAR);
    p.kind = q.kind ?? p.kind;
    p.bold = q.bold ?? p.bold;
    if (q.sex !== undefined) p.sex = q.sex;
    if (to) p.guest = true;
    else Object.assign(h, { coin: q.coin * PENCE, bread: how === 'street' ? 0 : 4 });
    h.likes.you = cap((h.likes.you ?? 0) + (how === 'street' ? (sold ? -1 : -0.6) : to ? 0.1 : 0.6), -1, 1);
    const e = this.tell(sold ? 'walked out of there' : how === 'street' ? 'left here' : 'brought here', { by: p.id, to: to ? this.head(to).id : undefined, place: h.home, what: h.trade, w: how === 'street' ? 3 : 2 }); // prettier-ignore
    if (how === 'street') h.fell = e;
    else if (!to) h.came = e;
    this.#arrives(p, sold && s.houses[sold]);
    return p.id;
  }
  // The day has been laid out already: until tomorrow they are at home, or sit where those sleep who have none.
  // by: behind whose door they were first, for a while.
  #arrives(p, by) {
    const h = this.of(p),
      out = h.home === null;
    if (by) {
      this.s.way[p.id] = [[0, 0, ...this.door(by).map(near2), 'in', { in: true }]];
      return void this.#go(p, this.s.u + 0.012, this.nook(h), 'sit-ground-idle');
    }
    this.s.way[p.id] = [[0, 0, ...(out ? this.nook(h) : this.door(h)).map(near2), out ? 'sit-ground-idle' : 'in', out ? null : { in: true }]]; // prettier-ignore
  }
  // Who has work, bread and a corner to sleep in for one more, best first.
  hires(age) {
    return this.houses.filter(h => h.home !== null && !this.bawdy.is(h) && h.trade !== 'landlord' && h.trade !== 'guard' && h.folk.length < 6 && h.coin > 24 && !h.late && !h.hungry && (h.likes.you ?? 0) > -0.3 && age < 60).sort((a, b) => this.head(b).kind + b.coin / 200 - this.head(a).kind - a.coin / 200); // prettier-ignore
  }
  rooms() {
    return this.empty().filter(o => this.s.houses[this.s.doors[o.i]]);
  }
  // Nobody of this street any more. Their name stays with the stories they are in, from this hour on: whoever reads the game back tomorrow has nobody to ask.
  #out(id) {
    const { s } = this;
    if (s.stories && s.people[id]) this.stories.rest.gone['p' + id] = s.people[id].name;
    delete s.people[id];
  }
  // The seal comes off: somebody of the family has come from far away after all, or it is the ruler's, and whoever wants to go on with the trade gets the key.
  #opens() {
    const { s } = this;
    for (const q of [...(s.sealed ?? [])]) {
      if (this.home[q.i] && s.d < q.until) continue;
      s.sealed = s.sealed.filter(o => o !== q);
      const kin = this.home[q.i] && this.r('heirs') < 0.35;
      if (!kin) this.set.purse?.put(q.coin);
      if (!this.home[q.i]) continue; // the house has gone meanwhile
      const why = this.event(q.why) ? [q.why] : [];
      // an oven does not wait: somebody of the street has it already
      const h = this.#comes(q.trade === 'baker' && this.baker ? 'labourer' : q.trade, q.i),
        by = this.head(h).id;
      h.stuff = Math.max(h.stuff, q.stuff);
      if (kin) h.coin += q.coin;
      this.tell(kin ? 'inherited' : 'opened it again', { by, name: q.name, place: q.i, what: q.trade, n: Math.round(q.coin), w: 3, why }); // prettier-ignore
    }
  }
  // Doors change hands, and empty houses do not stay empty.
  // A whole household goes to look for something better somewhere else.
  // but: one of them whom something else has in its care by now, and who is not on the road with the rest.
  #leaves(h, why, what, but = null) {
    const { s } = this;
    this.learn.parts(h);
    this.tell('went away', { by: this.head(h).id, name: this.head(h).name, place: h.home, what, w: 2, why: why ? [why] : [] }); // prettier-ignore
    const l = h.folk.filter(i => i !== but).map(i => s.people[i]);
    if (l.length) this.#sets(h, l, Math.max(0, h.coin), what ?? (why ? 'debts' : null));
    else this.set.purse?.put(Math.max(0, h.coin));
    for (const i of h.folk) (this.#out(i), delete s.way[i]);
    h.folk = [];
    s.debts = s.debts.filter(d => d.owes !== h.id && d.owed !== h.id);
    for (const o of this.owns(h)) s.doors[o.i] = this.houses.find(q => q !== h && q.home !== null).id;
    delete s.houses[h.id];
    this.all = null;
  }
  // Once a week, before the rent: whoever is behind with it, though somebody there is fit to work, asks whether there is any work in what they do.
  // Those who can turn their hand to something else do so; if that was no help either they leave before they are put out, or stay and hope.
  #work() {
    const { s } = this;
    for (const h of this.houses) {
      if (h.home === null || !h.late || !IDLE.has(h.trade) || !this.fit(h).length) continue;
      if (s.doors[h.home] === h.id) continue;
      const since = s.d - (this.event(h.turned)?.day ?? -YEAR);
      const only = h.trade === 'raker' && this.houses.filter(q => q.trade === 'raker').length < 2;
      if (h.trade !== 'labourer' && h.trade !== 'porter' && !only && since > YEAR / 4) {
        // the wall and the gate take anybody who has a back
        h.turned = this.tell('took other work', { by: this.head(h).id, what: h.trade, w: 2 });
        h.trade = 'labourer';
      } else if (h.late > 2 && since > 21 && this.r('lives') < 0.15) this.#leaves(h, h.owing);
    }
  }
  #moves() {
    const { s, set } = this,
      empty = () => this.empty();
    this.#opens();
    for (const h of this.houses) {
      const own = h.home !== null && s.houses[s.doors[h.home]];
      if (h.home === null) {
        // whoever has lived here knows what each empty house is empty of
        const o = empty().sort((a, b) => this.past(a.i).dread - this.past(b.i).dread)[0];
        if (o && h.coin >= 24 && this.fit(h).length && s.houses[s.doors[o.i]]) {
          this.#lets(h, o);
        } else if (s.d - (this.event(h.fell)?.day ?? s.d) > YEAR * 0.3 && this.r('lives') < 0.02) {
          this.#leaves(h, h.fell);
        }
      } else if (
        own &&
        own !== h &&
        h.coin > PRICE + 30 &&
        !this.owes(h) &&
        (own.coin < 150 || this.r('trade') < 0.03)
      ) {
        h.coin -= PRICE;
        own.coin += PRICE;
        s.doors[h.home] = h.id;
        this.tell('bought their door', {
          by: this.head(h).id,
          to: this.head(own).id,
          place: h.home,
          n: PRICE,
          w: 3,
        });
      }
      // whoever is far under water sells the door over their head, and stays as a tenant
      if (h.home !== null && s.doors[h.home] === h.id && h.coin < 2 && this.owes(h) > 20) {
        const q = this.houses.filter(q => q !== h && q.coin > PRICE * 1.2).sort((x, y) => y.coin - x.coin)[0];
        if (!q) continue;
        q.coin -= PRICE * 0.7;
        h.coin += PRICE * 0.7;
        s.doors[h.home] = q.id;
        h.owing = this.tell('sold their door', { by: this.head(h).id, to: this.head(q).id, place: h.home, n: PRICE * 0.7, w: 3, why: [h.sick, h.owing].filter(i => i && this.event(i)) }); // prettier-ignore
      }
    }
    // the trades the street cannot do without come first
    for (const o of empty().slice(1)) {
      if (this.r('lives') > 0.05) continue;
      const have = t => this.houses.filter(h => h.trade === t && h.home !== null).length,
        t = TRADES.find((t, i) => (t === 'baker' ? !have(t) && !this.off(o) : have(t) < TRADES.slice(0, i + 1).filter(x => x === t).length * (t === 'reckoner' || t === 'raker' ? 1 : this.k)) && t !== 'landlord') ?? 'labourer'; // prettier-ignore
      this.#comes(t, o.i);
    }
    if (!this.baker) {
      // an oven does not stay cold: somebody who can takes it over
      const h = this.houses
        .filter(
          h =>
            h.home !== null &&
            !this.off(this.home[h.home]) &&
            !['reckoner', 'landlord', 'guard', RED].includes(h.trade),
        )
        .sort((x, y) => y.coin - x.coin)[0];
      if (h) {
        h.trade = 'baker';
        h.coin += 40;
        s.shop.sacks = Math.max(s.shop.sacks, 1);
        this.tell('took over the oven', { by: this.head(h).id, w: 3 });
      }
    }
    if (!this.houses.some(h => h.trade === 'raker')) {
      // nor does a rake
      const h = this.houses.filter(h => h.trade === 'labourer').sort((x, y) => x.coin - y.coin)[0];
      if (h) {
        h.turned = this.tell('took up the rake', { by: this.head(h).id, what: h.trade, w: 2 });
        h.trade = 'raker';
      }
    }
    if (!this.houses.some(h => h.trade === 'reckoner' && h.home !== null)) {
      const h = this.houses
        .filter(h => h.home !== null && h.trade !== 'baker' && h.trade !== RED)
        .sort((x, y) => y.coin - x.coin)[0];
      if (h) {
        h.trade = 'reckoner';
        this.tell('was made reckoner', { by: this.head(h).id, w: 3 });
      }
    }
  }

  // ---- what whoever is playing does to it
  #spill(id, o, why = []) {
    const { s } = this;
    delete s.loads[id];
    s.orders = s.orders.filter(q => q !== o); // it lies in the gutter; it has to be asked for again
    return (s.lost = this.tell('load lost', {
      by: id,
      to: s.houses[o.to] && this.head(s.houses[o.to]).id,
      what: o.what,
      n: 1,
      w: 1,
      why,
    }));
  }
  // Whatever they were taking to the city's houses of work does not come.
  #sheds(id) {
    for (const q of this.s.hauls?.[id]?.l ?? [])
      if (q.at < 2) {
        q.at = 2;
        this.set.haul?.bring(q.id, false);
      }
  }
  // Somebody was knocked down: they do nothing more today, nor for some days after, and what they carried is gone.
  struck(id, by = 'you') {
    const { s } = this,
      p = s.people[id];
    if (!p || p.held) return;
    p.held = 3;
    const e = this.tell('struck', { by, to: id, w: 2 }),
      o = s.orders.find(o => o.id === s.loads[id]);
    this.of(p).sick = e;
    if (o) this.#spill(id, o, [e]);
    this.#sheds(id);
    if (s.trays[id]) {
      s.trays[id].n = 0;
      delete s.trays[id];
    }
  }
  // Bread from the counter, or from somebody's tray: three loaves for a coin. False if there are none.
  sell(id = null) {
    const { s } = this,
      t = id ? s.trays[id] : s.shop,
      k = id ? 'n' : 'loaves';
    if (!t || t[k] < 3) return false;
    t[k] -= 3;
    if (!id && this.baker) this.baker.coin += PENCE;
    this.tell('sold', {
      by: id ?? (this.baker && this.head(this.baker).id),
      to: 'you',
      what: 'bread',
      n: 3,
      w: 0,
    });
    return true;
  }
  give(id, what, n) {
    const p = this.s.people[id],
      h = p && this.of(p);
    if (!h) return;
    if (what === 'bread') h.bread += n * 3;
    else h.coin += n * PENCE;
    h.likes.you = cap((h.likes.you ?? 0) + 0.25, -1, 1);
    return this.tell('gave', { by: 'you', to: id, what, n, w: 2 });
  }
  // The oldest load that nobody has taken yet, for somebody who offers a back.
  offers() {
    return this.s.you ? null : (this.s.orders.filter(o => !o.taken && !Object.values(this.s.loads).includes(o.id)).sort((x, y) => (y.what === 'grain') - (x.what === 'grain') || x.day - y.day)[0] ?? null); // prettier-ignore
  }
  takes() {
    const o = this.offers();
    if (o) {
      o.taken = 'you';
      this.s.you = { ...o };
    }
    return o;
  }
  drops() {
    const { you } = this.s;
    if (!you) return;
    this.s.you = null;
    this.s.orders = this.s.orders.filter(o => o.id !== you.id);
    this.s.lost = this.tell('load lost', {
      by: 'you',
      to: this.head(this.s.houses[you.to] ?? this.houses[0]).id,
      what: you.what,
      n: 1,
      w: 1,
    });
  }
  brings() {
    const { you } = this.s,
      h = you && this.s.houses[you.to];
    if (!you) return 0;
    this.s.you = null;
    this.brought(this.s.orders.find(o => o.id === you.id) ?? you, null);
    if (h) h.likes.you = cap((h.likes.you ?? 0) + 0.1, -1, 1);
    this.tell('brought', { by: 'you', to: h && this.head(h).id, what: you.what, n: 1, w: 1 });
    return 1; // coin
  }
}
