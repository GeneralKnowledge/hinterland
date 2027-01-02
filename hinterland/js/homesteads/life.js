// The families on the homesteads: who they are, what they sow and pick, eat, sell and buy, day by day, whether or not anybody looks. How many people
// a place has, and its grain, is trade's (base/trade.js: folk, stock.food); here that number has names, houses and gardens. Whoever is born, moves
// in, leaves or is killed there is somebody here. Nothing here is drawn, and everything it remembers is plain data in `s`.
//
// s: { day, seed, luck, next, job: what the traveller has said they would do, at: { [site id]: { name, purse, lord, homes: [home], you } } }
// home: { i: which plot, line, since, built 0..1, coin, store: { crop: n }, has: [], thin, regard, milk, cheese: dairy.js, folk: [{ id, name, sex, born }], beds: [{ c, g }], seen }
//   mine: this is the home of whoever is played (holding.js), and mine.who which of its folk they are; worn: { thing of has: the day it is used up }, owes: dues not paid
// you: { i, since, till, built, wood, beds, name }: a plot the traveller rents
import { kinds, penOf, gone } from '../pens.js';
import { draw, hash } from 'base/random.js';
import { YEAR } from 'base/world.js';
import { hues } from 'base/hues.js';
import { CROPS } from 'base/garden.js';
import { dwells, marked, past, razed } from 'base/dwelt.js';
import { BEDS } from '../steading.js';
import { dairy } from './dairy.js';
import { daily } from './holding.js';

export const RENT = 8, // coin a year for a plot
  WAGE = 1, // coin a day for a grown worker on an estate
  FULL = 5.2, // people in a house before the young want one of their own
  BUILD = 14, // days a family takes to put up a house
  HOUSE = 12; // wood in a house, for somebody who builds it alone
const FIRST = [
    'Ald',
    'Bren',
    'Cor',
    'Dag',
    'Edda',
    'Fenn',
    'Gar',
    'Hild',
    'Isk',
    'Jor',
    'Kett',
    'Lorn',
    'Mard',
    'Nev',
    'Orr',
    'Pell',
    'Rusk',
    'Sig',
    'Tor',
    'Wen',
  ],
  LAST = [
    ['ek', 'en', 'ic', 'in', 'o', 'ric', 'ow'],
    ['a', 'an', 'eth', 'ild', 'is', 'ra', 'wen'],
  ],
  LINES = [
    'Ashdown',
    'Barley',
    'Birch',
    'Brook',
    'Cobb',
    'Dell',
    'Fallow',
    'Furrow',
    'Gale',
    'Garth',
    'Hale',
    'Hay',
    'Heath',
    'Hollin',
    'Kell',
    'Lea',
    'Marl',
    'Mead',
    'Oake',
    'Penn',
    'Quill',
    'Reed',
    'Rook',
    'Sorrel',
    'Tarn',
    'Thatcher',
    'Thistle',
    'Wick',
    'Wold',
    'Yarrow',
  ],
  STEAD = ['stead', 'garth', 'croft', 'ley', 'worthy', 'ton'];
// What coin turns into, in the order they want it, and what it changes; for how many years, more or less; and what of it a town has to have.
export const WANTS = [
  { id: 'plough', name: 'a plough', cost: 18, lasts: 4, of: 'iron', by: ['smith', 3] }, // more from every bed: the strips take less of the day
  { id: 'clothes', name: 'new clothes', cost: 12, lasts: 3, of: 'wares', by: ['weaver', 1.5] },
  { id: 'loom', name: 'a loom', cost: 26, lasts: 14, of: 'wood', by: ['carpenter', 4] },
  { id: 'cart', name: 'a cart', cost: 34, lasts: 7, of: 'wood', by: ['carpenter', 5] }, // more gets to market
]; // prettier-ignore
// What every house on its own ground gives, four times a year, to whoever rules there; and how much of it can be owed before something is taken for it.
export const DUE = 2,
  OWED = 6,
  LIVES = 0.07; // coin a day for each of a house: salt, shoes, a candle
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const count = store => Object.values(store).reduce((a, n) => a + n, 0);
export const season = day => (((day % YEAR) + YEAR) % YEAR) / YEAR;
const sows = (crop, day) => {
  const f = season(day),
    [a, b] = CROPS[crop].sow;
  return f >= a && f <= b;
};
// One day of one bed. b: { c: crop or null, g: how far along, 1 is ripe, w: watered or weeded today }
export function grow(b, day, sky = 1) {
  if (!b.c) return;
  const C = CROPS[b.c],
    cold = season(day) > 0.76;
  if (b.g < 1) {
    if (!cold || C.again)
      b.g = Math.min(1, b.g + (((b.w ? 1.35 : 1) * clamp(sky, 0.5, 1.15)) / C.days) * (cold ? 0.15 : 1));
    b.old = 0;
  } else {
    b.old = (b.old ?? 0) + 1;
    if (b.old > C.keeps && !C.again) Object.assign(b, { c: null, g: 0, old: 0 }); // nobody came for it
  }
  b.w = 0;
}
// Everything that is on it, or nothing. good: how well it was looked after.
export function pick(b, good = 1) {
  if (!b.c || b.g < 1) return null;
  const C = CROPS[b.c],
    what = b.c,
    n = Math.max(1, Math.round(C.gives * good));
  if (C.again) Object.assign(b, { g: C.again, old: 0 });
  else Object.assign(b, { c: null, g: 0, old: 0 });
  return { what, n };
}

export class Farms {
  // sites: steading.js; trade(): the Trade there is now.
  constructor(sites, trade) {
    Object.assign(this, { sites, trade });
    this.site = Object.fromEntries(sites.map(o => [o.id, o]));
    gone.lacks = pen => this.trade()?.driven?.lacks(pen) ?? [];
    gone.extra = ids => this.trade()?.driven?.extra(ids) ?? [];
  }
  // What stands in the pens of a place, and whose it is: for whoever drives it off (base/driven.js).
  herds(node) {
    const o = this.site[node];
    return (this.s?.at[node]?.homes ?? [])
      .filter(h => h.built >= 1 && h.folk.some(p => this.age(p) >= 14))
      .map(h => ({ pen: penOf(o, h), owner: 'farm:' + h.folk.find(p => this.age(p) >= 14).id, kinds: kinds(penOf(o, h)) })); // prettier-ignore
  }
  r(of) {
    return draw(this.s, of);
  }
  // People out of the wood have walked in and put stakes round the farm (base/bands.js `rings`): while they are there nobody who lives here is seen out of doors.
  held(o) {
    return !!this.trade()?.bands?.s.rings?.some(g => g.id === o.id && !g.left);
  }
  one(of, l) {
    return l[Math.floor(this.r(of) * l.length)];
  }
  // ---- beginning
  begin(seed, day, state) {
    const today = Math.floor(day);
    if (state) {
      this.s = state;
      for (const o of this.sites) state.at[o.id] ??= this.#found(o, today);
    } else {
      this.s = { seed, luck: {}, next: 1, day: today - 40, at: {} };
      for (const o of this.sites) this.s.at[o.id] = this.#found(o, today - 40);
    }
    this.advance(today);
  }
  #name(sex) {
    return this.one('names', FIRST) + this.one('names', LAST[sex]);
  }
  #line(A) {
    const free = LINES.filter(l => !A.homes.some(h => h.line === l));
    return this.one('names', free.length ? free : LINES);
  }
  // of: those of their family whose blood they have, two at most (base/hues.js). o: the place.
  #person(o, sex, age, day, of = []) {
    const id = this.s.next++;
    return { id, name: this.#name(sex), sex, born: Math.round(day - age * YEAR), hues: hues(id, of.map(p => p?.hues), { sun: +!!o.dry, folk: 'farms', salt: 5 }) }; // prettier-ignore
  }
  // Whose child one is who is born in a house: a woman's of that age, and her husband's.
  #pair(h) {
    const she = h.folk.find(p => p.sex === 1 && this.age(p) > 18 && this.age(p) < 42);
    return [
      she,
      h.folk.find(p => p.sex === 0 && this.age(p) > 18 && she && Math.abs(this.age(p) - this.age(she)) < 16),
    ];
  }
  age(p) {
    return (this.s.day - p.born) / YEAR;
  }
  #found(o, day) {
    const A = { name: null, purse: o.estate ? 60 : 0, lord: null, homes: [], you: null };
    if (o.estate) A.lord = { name: this.#name(+(this.r('names') < 0.35)), line: this.one('names', LINES) };
    let n = this.#folk(o);
    // Whole families to begin with: two grown and their children, now and then a parent.
    while (n > 0 && this.#room(o, A)) {
      const k = Math.min(n, 3 + Math.floor(3 * this.r('families')));
      A.homes.push(
        this.#home(
          o,
          A,
          day - Math.floor(9 * YEAR * this.r('families')),
          Math.max(1, n - k < 2 ? n : k),
          day,
          1,
        ),
      );
      n -= Math.max(1, n - k < 2 ? n : k);
    }
    return A;
  }
  #folk(o) {
    return Math.max(0, Math.round(this.trade()?.s.nodes[o.id]?.folk ?? 0));
  }
  // How far a house has fallen in since they left it: 0 to 1, when there is nothing to take over any more.
  fell(A, i) {
    const e = A.empty?.[i];
    return e ? Math.min(1, (this.s.day - e.day) / (2 * YEAR)) : 1;
  }
  past(o, i) {
    return past(this.s.at[o.id].past, i, this.s.day);
  }
  // Who lives in which house today, for the book of what they remember (base/dwelt.js); what stands empty long enough is a heap, and then a wood again.
  #dwells(A, day) {
    const book = (A.past ??= {});
    for (const i in A.empty) if (this.fell(A, i) >= 1) (delete A.empty[i], razed(book, i)); // prettier-ignore
    for (const h of A.homes)
      if (h.built >= 1) dwells(book, h.i, { id: h.line + h.since, name: h.folk[0].name, trade: 'farmer', kids: h.folk.filter(p => this.age(p) < 14).length }, day); // prettier-ignore
    for (const i in A.empty) dwells(book, i, null, day, A.empty[i].why);
  }
  // The next plot that nobody has: rather a house that still stands than bare ground, and rather bare ground than a house nobody wants. The landlord's own house stands whatever happens, and has nobody in it who works.
  #room(o, A, bare = false) {
    const free = o.plots.filter(p => !p.hall && !A.homes.some(h => h.i === p.i) && A.you?.i !== p.i),
      like = p => (!A.empty?.[p.i] ? 1 : bare || past(A.past, p.i, this.s.day).dread > 0.35 ? 2 : 0);
    return free.sort((p, q) => like(p) - like(q))[0] ?? null;
  }
  #home(o, A, since, n, day, built) {
    const p = this.#room(o, A),
      line = this.#line(A),
      a = 22 + 22 * this.r('families'),
      folk = [this.#person(o, 0, a, day)];
    if (n > 1) folk.push(this.#person(o, 1, a - 3 + 5 * this.r('families'), day));
    for (let k = 2; k < n; k++) folk.push(k === 4 && a < 34 ? this.#person(o, +(this.r('families') < 0.6), a + 27, day, folk.slice(0, 1)) : this.#person(o, +(this.r('families') < 0.5), Math.max(1, (a - 21) * this.r('families')), day, folk.slice(0, 2))); // prettier-ignore
    const h = { i: p.i, line, since, built, coin: Math.round(3 + 9 * this.r('families')), store: {}, has: [], thin: 0, regard: 0, folk, beds: BEDS.map(() => ({ c: null, g: 0 })) }; // prettier-ignore
    // What this family has always grown, tea only where it rains, and only some.
    const all = Object.keys(CROPS).filter(c => c !== 'tea' && (!o.dry || CROPS[c].dry));
    h.likes = [];
    if (A.empty?.[p.i]) {
      // they mend what is there
      const n = 1 - 0.9 * this.fell(A, p.i);
      h.built = n > 0.9 ? 1 : n;
      h.stood = A.empty[p.i].line;
      delete A.empty[p.i];
    }
    while (h.likes.length < Math.min(4, all.length))
      h.likes.push(...all.splice(Math.floor(this.r('families') * all.length), 1));
    if (!o.dry && (p.i % 3 === 1 || this.r('families') < 0.15)) h.likes.unshift('tea');
    return h;
  }

  // ---- days
  advance(day) {
    const to = Math.floor(day);
    if (this.s.job && this.s.job.day < to - 2) delete this.s.job;
    if (to - this.s.day > 400) this.s.day = to - 400;
    while (this.s.day < to) this.#step();
  }
  #step() {
    const { s } = this,
      day = ++s.day,
      trade = this.trade(),
      sky = trade?.s.sky ?? 1;
    for (const o of this.sites) {
      const A = s.at[o.id],
        N = trade?.s.nodes[o.id];
      if (!N) continue;
      this.#people(o, A, N, day);
      this.#learns(o, A, N);
      this.#dwells(A, day);
      // What the cart brought home for the grain of the big fields: the landlord's, or shared by those whose fields they are.
      const own = A.homes.filter(h => h.built >= 1),
        paid = o.estate || own.length ? trade.purses.take(o.id, trade.purses.of(o.id)) : 0;
      // the part that somebody who is played leaves to themselves (holding.js) is not in what the others sent
      const part = h => (h.mine ? (0.5 * this.hands(h)) / (this.hands(h) + 1) : 1),
        parts = own.reduce((n, h) => n + part(h), 0);
      if (!o.estate) for (const h of own) h.coin += parts ? (paid * part(h)) / parts : 0;
      else A.purse += paid;
      if (A.purse > 40) {
        const n = (A.purse - 40) * 0.08; // a landlord spends it in the city
        A.purse -= n;
        trade.purses.put(trade.set.sides[N.side].seat, n);
      }
      for (const h of A.homes) this.#household(o, A, h, day, sky);
      if (!o.estate && day % (YEAR / 4) === 0) for (const h of own) this.#due(o, N, h);
      const mine = A.homes.find(h => h.mine);
      // whoever is played is one of the folk there, but what they do is not done by itself, nor what somebody does who works for them
      if (mine) Object.assign(N, { slack: 1 + +!!mine.mine.help, yours: true });
      else if (N.yours) (delete N.yours, delete N.slack);
      if (mine) for (const line of daily(this, o, A, mine, day, sky)) this.onSaid?.(line);
      if (A.you) this.#yours(A, day, sky);
      if (!A.name && A.homes.filter(h => h.built >= 1).length > 4) {
        A.name = (A.homes[0].line + STEAD[Math.floor(hash(o.k, 3, 1631) * STEAD.length)]).replace(
          'lll',
          'll',
        );
        this.note?.('became a hamlet', o, { to: o.id, name: A.name, w: 3 });
      }
    }
  }
  // Trade says how many there are. Whoever is too many or too few here comes or goes, one after another, for a reason.
  #people(o, A, N, day) {
    let want = this.#folk(o);
    const all = () => A.homes.reduce((n, h) => n + h.folk.length, 0);
    let now = all();
    if (want === 0 && A.homes.some(h => h.mine)) {
      N.folk = 1; // whoever is played stays until they go themselves; a farm that is burnt has been cleared already
      want = 1;
    }
    if (want === 0) {
      // it has come to nothing, and each house goes somewhere
      if (A.homes.length && !this.trade()?.residents.flee(o.id, null, 'empty')) this.clears(o.id);
      return;
    }
    while (now > want) {
      // whoever is oldest, or else a grown child who goes to look for something else
      const h = [...A.homes].sort((x, y) => y.folk.length - +!!y.mine - x.folk.length + +!!x.mine)[0],
        may = h.folk.filter(p => p.id !== h.mine?.who),
        old = may.find(p => this.age(p) > 62),
        p = old ?? may.find(p => this.age(p) > 16 && p !== h.folk[0]) ?? may.at(-1);
      if (!p) {
        N.folk = now; // whoever is played stays until they go themselves
        break;
      }
      if (!old && this.age(p) > 16) this.#sets(o, h, p, want < now - 1 ? 'hunger' : null);
      if (old) marked((A.past ??= {}), h.i, 'age', day, p.name);
      if (old) this.trade()?.annals?.died('farm:' + p.id, 'age');
      else if (this.age(p) <= 16) this.trade()?.annals?.left([['farm:' + p.id, p.name, p.born]], o.id, 'one too many'); // prettier-ignore
      this.#gone(o, A, h, p, old ? 'died' : 'went away');
      now--;
    }
    while (now < want) {
      const homes = A.homes.filter(h => h.built >= 1),
        young = homes.filter(h => h.folk.length < FULL && h.folk.some(p => p.sex === 1 && this.age(p) > 18 && this.age(p) < 42) && !h.folk.some(p => this.age(p) < 0.9)), // prettier-ignore
        going = A.homes.find(h => h.built < 1 && h.folk.length < 4);
      if (going) {
        going.folk.push(this.#person(o, +(going.folk.length === 1), going.folk.length < 2 ? 20 + 8 * this.r('families') : 1 + 6 * this.r('families'), day, going.folk.length < 2 ? [] : going.folk.slice(0, 2))); // prettier-ignore
      } else if (want - now > 1 && this.#room(o, A)) {
        // more than one at once: somebody has come with a family, and begins with a peg and a string
        const h = this.#home(o, A, day, Math.min(3, want - now), day, 0);
        h.coin = this.#paid(o, h.coin); // saved in the town they come from
        const m = this.trade()?.residents.comes(o.id, { most: 3, whole: 6, fits: m => m.folk.some(p => (day - p.born) / YEAR > 17) && m.why !== 'to learn' }); // prettier-ignore
        // a family that is on the road already, before one nobody has heard of
        if (m) {
          h.coin += m.coin;
          h.folk = m.folk.map(q => this.#settles(o, q, day));
          // a family that keeps together may be more than there was room for
          const more = Math.max(0, now + h.folk.length - want);
          N.folk += more;
          want += more;
        }
        A.homes.push(h);
        now += h.folk.length - 1;
        this.note?.('new homestead', o, { to: o.id, name: `the ${h.line}s`, w: 2 });
      } else if (young.length) {
        const h = young[Math.floor(this.r('families') * young.length)],
          p = this.#person(o, +(this.r('families') < 0.5), 0, day, this.#pair(h));
        h.folk.push(p);
        h.born = { name: p.name, day };
      } else if (this.#room(o, A) && homes.some(h => h.folk.length > 4)) {
        // the eldest child of a full house builds next door; the one who is counted now is whoever they married
        const from = homes.filter(h => h.folk.length > 4).sort((x, y) => y.folk.length - x.folk.length)[0],
          e = from.folk.slice(2).filter(p => this.age(p) > 17 && this.age(p) < 45)[0],
          h = this.#home(o, A, day, 2, day, 0);
        if (e) {
          from.folk = from.folk.filter(p => p !== e);
          h.folk = [e, this.#person(o, 1 - e.sex, this.age(e), day)];
          h.line = from.line;
          h.of = from.i;
          h.coin = Math.floor(from.coin / 3);
          from.coin -= h.coin;
        } else {
          h.coin = this.#paid(o, h.coin);
          now++;
        }
        A.homes.push(h);
        this.note?.('new homestead', o, { to: o.id, name: `${h.folk[0].name} ${h.line}`, w: 2 });
      } else {
        const h = [...A.homes].sort((x, y) => x.folk.length - y.folk.length)[0];
        if (h && !this.#arrives(o, h, day)) h.folk.push(this.#person(o, +(this.r('families') < 0.5), 16 + 20 * this.r('families'), day)); // prettier-ignore
      }
      if (!A.homes.length) break;
      now++;
    }
  }
  // One of them goes to look for something else, with their share, and may be found again where they went (base/residents.js).
  #sets(o, h, p, why, to) {
    const coin = Math.floor(h.coin / (h.folk.length + 1));
    h.coin -= coin;
    this.trade()?.residents.leaves({ from: o.id, to, why, coin, folk: [{ name: p.name, sex: p.sex, age: this.age(p), mind: 'farm:' + p.id }] }); // prettier-ignore
  }
  // A child of a full house, old enough to be of use somewhere else, is sent to a city to learn something: there is land for one of them.
  #learns(o, A, N) {
    const T = this.trade();
    if (!T || N.folk < 10 || N.hunger > 0.05) return; // where hands are short nobody can be spared
    for (const h of A.homes) {
      if (h.folk.length < 4) continue;
      const p = h.folk.slice(2).find(p => this.age(p) >= 12 && this.age(p) < 15);
      if (!p || h.folk.slice(2).filter(q => this.age(q) >= 12).length < 2 || this.r('learning') > 0.01) continue; // prettier-ignore
      const to = T.set.nodes.filter(n => n.kind === 'city').sort((a, b) => Math.hypot(a.x - o.x, a.z - o.z) - Math.hypot(b.x - o.x, b.z - o.z))[0]; // prettier-ignore
      if (!to) return;
      this.#sets(o, h, p, 'to learn', to.id);
      this.#gone(o, A, h, p);
      N.folk = Math.max(0, N.folk - 1);
      h.sent = { name: p.name, to: to.id };
    }
  }
  // And one of those has come here, and is taken in.
  #arrives(o, h, day) {
    const R = this.trade()?.residents,
      m = R?.comes(o.id, { most: 1, fits: m => m.day > day - 60 && (day - m.folk[0].born) / YEAR < 50 });
    if (!m) return false;
    const p = this.#settles(o, m.folk[0], day);
    h.folk.push(p);
    h.coin += m.coin;
    h.took = { name: p.name, from: m.from, day };
    return true;
  }
  #settles(o, q, day) {
    const p = { ...this.#person(o, q.sex ?? 0, q.age, day), name: q.name, ...(q.hues !== undefined && { hues: q.hues }) }; // prettier-ignore
    if (q.sex === undefined) p.sex = +(hash(p.id, 1, 1637) < 0.5);
    this.trade().residents.settles(q, 'farm:' + p.id);
    return p;
  }
  // Somebody who lived here before, or is sent here, comes into a house: of their own people, or else of whoever has most room. q: base/residents.js takes.
  takes(node, q) {
    const o = this.site[node],
      A = this.s.at[node],
      day = this.s.day;
    if (!A?.homes.length || this.somebody(q.was?.slice(5))) return null;
    const kin = Object.keys(q.kin)
        .map(k => /^farm:/.test(k) && this.somebody(+k.slice(5)))
        .find(k => k?.node === node),
      h = kin?.h ?? A.homes.find(h => h.line === q.own?.line) ?? [...A.homes].sort((x, y) => x.folk.length - y.folk.length)[0], // prettier-ignore
      p = this.#person(o, q.sex ?? 0, q.age, day);
    if (q.was) p.id = +q.was.slice(5);
    if (q.name) p.name = q.was ? (q.own?.name ?? q.name) : q.name;
    if (q.hues !== undefined) p.hues = q.hues;
    if (q.sex === undefined) p.sex = +(hash(p.id, 1, 1637) < 0.5);
    h.folk.push(p);
    h.coin += q.coin;
    return 'farm:' + p.id;
  }
  // Who somebody is, for wherever they go. In a house the first two are its couple, and the others mostly theirs.
  self(id) {
    const o = this.somebody(id);
    if (!o) return null;
    const { p, h } = o,
      old = q => h.folk.indexOf(q) < 2,
      is = q => (old(p) && old(q) ? 'wed' : old(q) && this.age(q) > this.age(p) + 14 ? 'parent' : old(p) && this.age(p) > this.age(q) + 14 ? 'child' : 'sibling'); // prettier-ignore
    return { age: this.age(p), sex: p.sex, hues: p.hues, kin: Object.fromEntries(h.folk.filter(q => q !== p).map(q => ['farm:' + q.id, is(q)])), own: { line: h.line, name: p.name, i: h.i } }; // prettier-ignore
  }
  houses(node) {
    return this.s.at[node]?.homes.map(h => ({ coin: h.coin, folk: h.folk.filter(p => p.id !== h.mine?.who).map(p => ({ name: p.name, sex: p.sex, age: this.age(p), hues: p.hues, mind: 'farm:' + p.id })) })) ?? null; // prettier-ignore
  }
  // Nobody is left there; what they had they have with them, or it has been put into the purse of the place.
  clears(node) {
    const o = this.site[node],
      A = this.s.at[node];
    for (const h of A.homes) {
      this.#left(o, h);
      this.#stands(A, h, 'went away');
    }
    A.homes = [];
  }
  // Somebody of a house goes to live in the wild: whoever could go without leaving it empty.
  mayGo(id) {
    const o = this.somebody(id);
    return (
      !!o && o.p.id !== o.h.mine?.who && o.h.folk.length > 1 && o.p !== o.h.folk[0] && this.age(o.p) > 16
    );
  }
  // why: by the road, and for that; else something else has them already.
  goes(id, why) {
    const o = this.somebody(id);
    if (!o) return;
    if (why) this.#sets(this.site[o.node], o.h, o.p, why);
    this.#gone(this.site[o.node], this.s.at[o.node], o.h, o.p);
  }
  // What a house leaves behind when nobody is in it any more goes to the others there.
  #left(o, h) {
    this.trade()?.purses.put(o.id, h.coin);
    h.coin = 0;
  }
  // The house stays where it is, with whatever they could not carry.
  #stands(A, h, why) {
    if (h.built >= 1) (A.empty ??= {})[h.i] = { line: h.line, since: h.since, day: this.s.day, why };
  }
  #gone(o, A, h, p, why = 'went away') {
    h.folk = h.folk.filter(q => q !== p);
    if (h.folk.length) return;
    this.#left(o, h);
    A.homes = A.homes.filter(q => q !== h);
    this.#stands(A, h, why);
  }
  // The grown people of a homestead, and one of them by number, for whoever deals with them from outside (../residents.js).
  grown(node) {
    return this.s.at[node]?.homes.flatMap(h => h.folk.filter(p => this.age(p) >= 14 && p.id !== h.mine?.who).map(p => 'farm:' + p.id)) ?? null; // prettier-ignore
  }
  somebody(id) {
    const { at } = this.s;
    let o = (this.who ??= new Map()).get(id);
    if (!o || !at[o.node]?.homes.includes(o.h) || !o.h.folk.includes(o.p)) {
      this.who.clear();
      for (const node in at)
        for (const h of at[node].homes) for (const p of h.folk) this.who.set(p.id, { p, h, node });
      o = this.who.get(id);
    }
    return o ?? null;
  }
  hands(h) {
    return h.folk.filter(p => this.age(p) > 12 && this.age(p) < 68 && p.id !== h.mine?.who).length;
  }
  #household(o, A, h, day, sky) {
    if (h.built < 1) {
      h.built = Math.min(1, h.built + 1 / BUILD);
      if (h.built > 0.995) {
        h.built = 1;
        h.since = day;
      }
    }
    const hands = this.hands(h),
      beds = o.estate ? h.beds.slice(0, 3) : h.beds, // whoever works for somebody else has less ground of their own
      good = (h.has.includes('plough') ? 1.15 : 1) * clamp(0.6 + 0.2 * hands, 0.6, 1.1);
    let work = hands;
    for (const [i, b] of beds.entries()) {
      grow(b, day, sky);
      if (work > 0 && b.c && b.g >= 1 && ((b.old ?? 0) > 1 + (i % 3) || CROPS[b.c].again)) {
        const got = pick(b, good);
        h.store[got.what] = (h.store[got.what] ?? 0) + got.n;
        work--;
      } else if (work > 0 && !b.c && h.built > 0.6 && this.r('sowing') < 0.4) {
        const can = h.likes.filter(c => sows(c, day)),
          tea = can.includes('tea') && !h.beds.some(q => q.c === 'tea');
        if (can.length) {
          b.c = tea ? 'tea' : can.filter(c => c !== 'tea').sort((x, y) => beds.filter(q => q.c === x).length - beds.filter(q => q.c === y).length)[0] ?? can[0]; // prettier-ignore
          b.g = 0;
          work--;
        }
      }
    }
    // They eat bread every day, which is trade's; beside it whatever there is most of. A day without only makes them thin.
    let hunger = h.folk.length * 0.35;
    for (const c of Object.keys(h.store)
      .filter(c => CROPS[c].feeds)
      .sort((x, y) => h.store[y] - h.store[x])) {
      const n = Math.min(h.store[c], Math.ceil(hunger / CROPS[c].feeds));
      if (hunger <= 0) break;
      h.store[c] -= n;
      hunger -= n * CROPS[c].feeds;
      if (!h.store[c]) delete h.store[c];
    }
    h.thin = clamp(h.thin + (hunger > 0 ? 0.03 : -0.15), 0, 1);
    if (o.estate) {
      const pay = Math.min(A.purse, WAGE * 0.5 * hands);
      A.purse -= pay;
      h.coin += pay;
    }
    const market = this.sells(h, day),
      cheeses = dairy(o, h, day, market, n => this.#paid(o, n));
    if (cheeses) this.onCheese?.(o.node.to, cheeses);
    if (market) this.#market(o, h);
    const lacks = WANTS.filter(w => !h.has.includes(w.id)),
      want = lacks.find(w => this.#stocks(o, w)) ?? lacks[0];
    for (const w of WANTS) {
      if (!h.has.includes(w.id)) continue;
      // nothing lasts for ever: it is used every day, and then a town has to have another
      h.worn ??= {};
      h.worn[w.id] ??=
        day + Math.round(w.lasts * YEAR * (0.75 + 0.5 * hash(h.i + h.since, WANTS.indexOf(w), 1641)));
      if (day < h.worn[w.id]) continue;
      h.has = h.has.filter(id => id !== w.id);
      delete h.worn[w.id];
      h.broke = { what: w.name, day };
      if (h.mine) this.onSaid?.(`We are without ${w.name} now. The old one is done for.`);
    }
    // what else becomes of it is for them to say; but what lies in a chest finds somebody who needs shoes
    if (h.mine) this.#spend(o, h, Math.min(h.coin, LIVES * h.folk.length + Math.max(0, h.coin - 20) * 0.05));
    else if (want && h.coin >= want.cost + 4 && this.#stocks(o, want)) this.buys(o, h, want);
    else if (market && h.coin > 12) this.#spend(o, h, (h.coin - 12) * (want ? 0.12 : 0.3)); // whoever has everything lives a little better
    if (h.coin > 20 && !h.mine) this.#spend(o, h, (h.coin - 20) * 0.08); // tithe and tax, salt and shoes, all year round
    // to the hundredth, and what is left over stays in the land: rounded up it was coin that nobody had
    const whole = Math.floor(h.coin * 100) / 100;
    this.trade()?.purses.put(o.id, h.coin - whole);
    h.coin = whole;
  }
  // Where there is one to be had: in the town they go to, or ordered from the city. Whoever makes it needs what it is made of. True where nobody keeps count.
  #stocks(o, want) {
    const T = this.trade();
    if (!T) return true;
    return [o.node.to, T.set.sides[T.s.nodes[o.id].side]?.seat].map(id => T.s.nodes[id]).find(N => N?.stock[want.of] >= 1) ?? null; // prettier-ignore
  }
  buys(o, h, want) {
    if (h.coin < want.cost || h.has.includes(want.id)) return false;
    // it comes from somebody of their city who makes such things and has one standing there, or else from wherever there is what it is made of
    const T = this.trade(),
      made = T?.crafts?.[T.set.sides[T.s.nodes[o.id].side]?.seat]?.sells(...want.by, want.cost, { name: `${h.folk[0].name} ${h.line}`, of: o.id, c: 'farm', what: want.name }); // prettier-ignore
    if (made) h.coin -= want.cost;
    else {
      const N = this.#stocks(o, want);
      if (!N) return false;
      if (N.stock) N.stock[want.of] -= 1;
      this.#spend(o, h, want.cost);
    }
    h.has.push(want.id);
    h.bought = { what: want.name, day: this.s.day };
    return true;
  }
  // Quarter day. Whoever cannot pay owes it, and who owes for too long loses something for it, the newest first.
  #due(o, N, h) {
    const seat = this.trade().set.sides[N.side]?.seat;
    h.owes = (h.owes ?? 0) + DUE;
    const n = Math.min(h.owes, Math.max(0, h.coin));
    h.coin -= n;
    h.owes -= n;
    this.trade().purses.put(seat, n);
    if (h.mine && n) this.onPaid?.(n);
    if (h.mine && h.owes > 0.5) this.onSaid?.(`They were here for the dues, and we owe ${Math.ceil(h.owes)} of it. They wrote it down.`); // prettier-ignore
    if (h.owes <= OWED || !h.has.length) return;
    const what = h.has.pop();
    delete h.worn?.[what];
    h.owes = 0;
    const name = WANTS.find(w => w.id === what).name;
    h.broke = { what: name, day: this.s.day, taken: true };
    if (h.mine) this.onSaid?.(`They have taken ${name} out of the house for the dues. We owe nothing now.`);
  }
  // ---- whoever is played (holding.js)
  // One of a house becomes them, and nobody notices: they have always lived there. Gives { o, h, p }, or null.
  becomes(o, h) {
    const p = h.folk.slice(0, 2).sort((a, b) => Math.abs(this.age(a) - 27) - Math.abs(this.age(b) - 27))[0];
    if (!p || this.age(p) < 16) return null;
    h.mine = { who: p.id, since: this.s.day, grain: 9, wood: 3, beasts: [], strips: {}, help: null };
    return { o, h, p };
  }
  // Somebody from outside takes over a house that stands empty, or ground nobody has. A farm that was given up is one again from that day.
  settlesAt(o, name) {
    const A = this.s.at[o.id],
      N = this.trade()?.s.nodes[o.id],
      day = this.s.day;
    if (o.estate || !N || !this.#room(o, A) || A.homes.some(h => h.mine)) return null;
    const h = this.#home(o, A, day, 1, day, 0),
      [p] = h.folk;
    [p.name] = name.split(' ');
    if (name.includes(' ')) h.line = name.split(' ').slice(1).join(' ');
    h.coin = 0;
    h.regard = 0.2;
    h.mine = { who: p.id, since: day, grain: 0, wood: 0, beasts: [], strips: {}, help: null };
    A.homes.push(h);
    N.folk += 1;
    N.yours = true;
    N.slack = 1;
    if (N.folk < 2) N.side = this.trade().s.nodes[o.node.to].side;
    this.note?.('new homestead', o, { to: o.id, name: `${p.name} ${h.line}`, w: 2 });
    return { o, h, p };
  }
  // Can the traveller have ground there? What it would be: the name of those who left the house, or bare ground.
  freeAt(o) {
    const A = this.s.at[o.id],
      p = !o.estate && !A.homes.some(h => h.mine) && this.#room(o, A);
    return p ? { i: p.i, line: A.empty?.[p.i]?.line ?? null, built: A.empty?.[p.i] ? 1 - 0.9 * this.fell(A, p.i) : 0 } : null; // prettier-ignore
  }
  // They leave it. Whoever is at home goes on with it; when nobody is, the house stands there for whoever comes. Gives who has it now, or null.
  leaves(o, h) {
    const A = this.s.at[o.id],
      N = this.trade()?.s.nodes[o.id],
      p = h.folk.find(q => q.id === h.mine.who);
    if (N) {
      N.stock.food = Math.min(60, (N.stock.food ?? 0) + h.mine.grain);
      N.folk = Math.max(0, N.folk - 1);
      delete N.slack;
      delete N.yours;
    }
    delete h.mine;
    this.#gone(o, A, h, p);
    const next = h.folk.filter(q => this.age(q) > 15).sort((a, b) => Math.abs(this.age(a) - 32) - Math.abs(this.age(b) - 32))[0]; // prettier-ignore
    if (next) h.folk = [next, ...h.folk.filter(q => q !== next)];
    return next ?? null;
  }
  // Somebody of another house comes to help for some days. Gives their name, or null where nobody can be spared.
  helps(o, h, days, pay) {
    const from = this.s.at[o.id].homes.filter(q => q !== h && q.built >= 1 && this.hands(q) > 1).sort((a, b) => this.hands(b) - this.hands(a) || a.coin - b.coin)[0], // prettier-ignore
      p = from?.folk.filter(q => this.age(q) > 13 && this.age(q) < 60).at(-1);
    if (!p || from.regard < -0.3) return null;
    h.mine.help = { i: from.i, name: p.name, till: this.s.day + days, pay };
    return p.name;
  }
  #paid(o, n) {
    return this.trade()?.purses.take(o.node.to, n) ?? n;
  }
  // It is spent in the town they sell in, and whoever sold them something has it now (base/purses.js).
  #spend(o, h, n) {
    const T = this.trade();
    h.coin -= n;
    if (!T) return;
    // what no town makes, and what a ruler wants, goes on to the city
    const seat = T.set.sides[T.s.nodes[o.id].side]?.seat ?? o.node.to;
    T.purses.put(seat, n * 0.4);
    T.purses.put(o.node.to, n * 0.6);
  }
  // Every fifth day somebody of each house walks to town with a basket.
  sells(h, day) {
    return h.built >= 1 && (Math.floor(day) + h.i * 2) % 5 === 0 && (!h.mine || this.hands(h) > 0);
  }
  spare(h, c) {
    const keep = CROPS[c].feeds ? Math.ceil((h.folk.length * 1.2) / CROPS[c].feeds) : 1;
    return Math.max(0, Math.floor((h.store[c] ?? 0) - keep));
  }
  #market(o, h) {
    let room = h.has.includes('cart') ? 40 : 16;
    h.sold = {};
    for (const c in h.store) {
      const each = CROPS[c].coin * 0.8,
        can = this.trade()?.purses.of(o.node.to) ?? Infinity, // nobody buys with coin they do not have
        n = Math.min(room, this.spare(h, c), Math.floor(can / each));
      if (n < 1) continue;
      room -= n;
      this.#take(h, c, n);
      h.sold[c] = n;
      h.coin += this.#paid(o, n * each);
      this.onSold?.(o.node.to, c, n);
    }
  }
  #take(h, c, n) {
    h.store[c] -= n;
    if (h.store[c] <= 0) delete h.store[c];
  }
  #yours(A, day, sky) {
    const { you } = A;
    for (const b of you.beds) grow(b, day, sky);
    if (day >= you.till) {
      A.you = null;
      this.onEnd?.(you);
    }
  }

  // ---- for anybody else
  home(o, i) {
    return this.s.at[o.id]?.homes.find(h => h.i === i) ?? null;
  }
  // Somebody was killed. Trade has already counted one less.
  killed(o, id, how = 'violence') {
    const A = this.s.at[o.id];
    for (const h of A.homes) {
      const p = h.folk.find(q => q.id === id);
      if (!p) continue;
      for (const q of A.homes) q.regard = -1;
      marked((A.past ??= {}), h.i, how, this.s.day, p.name);
      this.#gone(o, A, h, p, 'died');
      return p;
    }
    return null;
  }
  // Homesteads with something in store, the nearest first: { id, name, x, z, n, cost }.
  has(what, near) {
    const l = [];
    for (const o of this.sites)
      for (const h of this.s.at[o.id].homes) {
        const n = this.spare(h, what);
        if (n < 1) continue;
        const p = o.plots[h.i];
        l.push({ id: `${o.id}/${h.i}`, name: `the ${h.line}s`, x: p.x, z: p.z, n, cost: CROPS[what].coin, d: near ? Math.hypot(p.x - near.x, p.z - near.z) : 0 }); // prettier-ignore
      }
    return l.sort((a, b) => a.d - b.d);
  }
  #of(id) {
    const [, site, i] = /^(.*)\/(\d+)$/.exec(id) ?? [];
    return this.s.at[site]?.homes.find(h => h.i === +i) ?? null;
  }
  take(id, what, n = 1) {
    const h = this.#of(id);
    n = Math.min(n, Math.floor(h?.store[what] ?? 0));
    if (n > 0) this.#take(h, what, n);
    return n;
  }
  give(id, what, n = 1) {
    const h = this.#of(id);
    if (!h) return 0;
    if (what === 'coin') h.coin += n;
    else h.store[what] = (h.store[what] ?? 0) + n;
    return n;
  }
  // How many of each a place brings to market in a day, about: for trade.needs.
  makes(node) {
    const A = this.s.at[node.id];
    if (!A) return null;
    const l = {};
    for (const h of A.homes)
      for (const b of h.beds) if (b.c) l[b.c] = (l[b.c] ?? 0) + CROPS[b.c].gives / CROPS[b.c].days;
    return l;
  }
  rent(o) {
    const A = this.s.at[o.id],
      p = this.#room(o, A, true);
    if (!p || A.you) return null;
    if (A.empty?.[p.i]) (delete A.empty[p.i], razed(A.past, p.i)); // pulled down for whoever has asked for the ground
    return (A.you = {
      i: p.i,
      since: this.s.day,
      till: this.s.day + YEAR,
      built: 0,
      wood: 0,
      beds: BEDS.map(() => ({ c: null, g: 0 })),
    });
  }
}
