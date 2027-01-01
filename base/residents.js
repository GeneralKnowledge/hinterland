// Who really lives in a place, for whatever deals with "somebody from there": base/folk.js, base/needs.js, base/troubles.js. A game that knows its people
// tells it where they are kept, and from then on it is one of them who loses a key, hides grain or goes to live in the wild, and what that costs them is taken
// out of their own house. Where nobody knows the people, folk.js goes on making up a few.
//
// Nothing is kept here. Somebody is a way of looking at a person who is written down elsewhere:
//   { id, name, node, house, coin, bread (days of food at home), care, post, real: true, gone }
// coin and bread are those of the whole household, and whatever is written into them goes there; whoever has gone or died has none, and is given none. gone = why sends them away for good, if they can go.
//
// Whoever leaves one place for good is on the road, and may be who comes to live in another: the same person, with what they have and what happened to them.
// Those are kept, in trade.s.road, plain data: { id, day, from (node), why, e (a deed), coin, folk: [{ name, sex, born, kind, bold, hues, mind }] }. A family goes together.
import { hash } from './random.js';
import { YEAR } from './world.js';

const num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);

class Somebody {
  #o;
  #at;
  constructor(id, at, o) {
    this.id = id;
    this.#at = at;
    this.#o = o;
  }
  get real() {
    return true;
  }
  get #now() {
    return this.#at.of(this.id) ?? null;
  }
  get name() {
    return (this.#o = this.#now ?? this.#o).name;
  }
  get node() {
    return (this.#o = this.#now ?? this.#o).node;
  }
  // What their blood gave them (hues.js), where it is known.
  get hues() {
    return (this.#now ?? this.#o).hues;
  }
  get house() {
    return this.#now?.house ?? null;
  }
  get coin() {
    return this.#now?.coin ?? 0;
  }
  set coin(v) {
    const d = v - this.coin;
    if (d && this.#now) this.#at.pay?.(this.id, d);
  }
  get bread() {
    return this.#now?.bread ?? 0;
  }
  set bread(v) {
    const d = v - this.bread;
    if (d && this.#now) this.#at.feed?.(this.id, d);
  }
  // How much other people's troubles are theirs: born with it, unless the game knows better.
  get care() {
    return this.#now?.care ?? hash(num(this.id), 4, 2061);
  }
  set care(v) {
    if (v < this.care && this.#now) this.#at.hurt?.(this.id, this.care - v);
  }
  get post() {
    return this.#now?.post ?? null;
  }
  // how: 'illness', 'war', 'hunger', 'cold'. Nobody's fault, or at least nobody's here.
  dies(how) {
    if (!this.#now) return;
    this.why = 'dead';
    this.#at.goes?.(this.id, 'dead', how);
  }
  // Eighteen or older, as far as anybody knows. Who is not is never the one something brutal is done to.
  get adult() {
    return (this.#at.age?.(this.id) ?? 99) >= 18;
  }
  // Can they leave without leaving small children behind?
  get free() {
    return !!this.#now && (this.#at.free?.(this.id) ?? true);
  }
  get gone() {
    return this.#now ? undefined : (this.why ?? 'gone');
  }
  set gone(why) {
    if (!this.#now) return;
    this.why = why;
    this.#at.goes?.(this.id, why);
  }
}

const GONE = 90, // days on the road, and then they have gone further than anybody here knows
  MOST = 40;

export class Residents {
  constructor(trade) {
    this.trade = trade;
    this.from = [];
    this.known = new Map();
  }
  // at: { at(node) => the ids of the grown people there, or null if it knows nothing of the place; of(id) => { name, node, house, coin, bread, care?, post? } or
  //   null; pay(id, n) and feed(id, n): into their house, or out of it; goes(id, why); free(id); hurt(id, how much): somebody has wronged them;
  //   tie(id, id): 0 to 1; kin(id) => the ids of their household; own: true where the place has a life of its own, in which people hide things and
  //   steal by themselves }
  add(name, at) {
    this.from = [...this.from.filter(o => o.name !== name), { name, at }];
    this.known.clear();
  }
  #is(id, at, o) {
    let p = this.known.get(id);
    if (!p) this.known.set(id, (p = new Somebody(id, at, o)));
    return p;
  }
  person(id) {
    if (this.known.has(id)) return this.known.get(id);
    for (const { at } of this.from) {
      const o = at.of(id);
      if (o) return this.#is(id, at, o);
    }
    return undefined;
  }
  // Everybody grown who lives there, or null.
  at(node) {
    for (const { at } of this.from) {
      const l = at.at(node);
      if (l) return l.map(id => this.#is(id, at, at.of(id))).filter(p => !p.gone);
    }
    return null;
  }
  // The children of a place who go about by themselves, where the game that keeps them says so (young(node) => ids).
  young(node) {
    for (const { at } of this.from) {
      const l = at.young?.(node);
      if (l) return l.map(id => this.#is(id, at, at.of(id))).filter(p => !p.gone);
    }
    return [];
  }
  // Any one of them, also of those who are too many for a list: u: 0 to 1, whom chance has picked. Undefined where nobody is known.
  // how: what they die of, for in war it is the guards.
  any(node, u, how) {
    for (const { at } of this.from) {
      const id = at.any?.(node, u, how);
      if (id) return this.person(id);
      if (id === false) return undefined; // one of those nobody knows
    }
    const l = this.at(node);
    return l?.[Math.floor(u * l.length)];
  }
  // Which share of a place lies ill, where it keeps a book of that itself; null where sickness.js does. catches: so many more of them have it now, or, for a
  // place without a book of its own, that share of those one can meet.
  ails(node) {
    for (const { at } of this.from) {
      const n = at.ails?.(node);
      if (typeof n === 'number') return n;
    }
    return null;
  }
  catches(node, n, from) {
    return this.from.some(({ at }) => at.catches?.(node, n, from));
  }
  get road() {
    return (this.trade.s.road ??= []);
  }
  // o: { from, why, coin, folk: [{ name, sex, age, kind, bold, mind: under which name they are in the book (memory.js) }] }
  leaves(o) {
    const { trade, road } = this,
      day = Math.floor(trade.day),
      id = trade.s.next++;
    if (!o.folk.length) return null;
    const m = {
      id,
      day,
      from: o.from,
      why: o.why ?? null,
      ...(o.to && { to: o.to }), // they know where they are going
      ...(o.e && { e: o.e }), // the deed they left because of
      coin: o.coin ?? 0,
      folk: o.folk.map(({ age, mind, ...p }, i) => {
        const to = `road:${id}:${i}`,
          hues = p.hues ?? (mind === undefined ? undefined : this.person(mind)?.hues);
        if (mind !== undefined) trade.lives.becomes(mind, to);
        if (age >= 14) trade.mail?.left(to, p.name, o.from);
        // they had a home there, however it ended
        if (age >= 10) trade.lives.happened({ who: [to], thing: 'home', did: 'left', loss: 0.3, place: trade.node[o.from]?.name, alone: +(o.folk.length === 1) }); // prettier-ignore
        return { ...p, ...(hues !== undefined && { hues }), born: Math.round(day - age * YEAR), mind: to };
      }),
    };
    road.push(m);
    while (road.length > MOST || (road.length && day - road[0].day > GONE)) {
      const o = road.shift();
      trade.purses.put(o.to ?? o.from, o.coin); // they are one of many where they wanted to be; the others have spent it on the way
      for (const p of o.folk) trade.lives.forget(p.mind);
    }
    return m;
  }
  // Somebody new is wanted in a place: whoever has been on the road longest, and fits. Null if there is nobody. most: how many there is room for.
  // Ages are in years; whoever takes them in tells settles() under which name each is in the book from now on.
  // bound: only whoever has set out for that very place, and they are there already.
  comes(node, { most = 9, fits = () => true, out = false, bound = false } = {}) {
    const { trade, road } = this,
      i = road.findIndex(
        m =>
          (bound
            ? m.to === node
            : (m.to ? m.to === node && !out : m.from !== node) && trade.day - m.day >= 2) &&
          m.folk.length <= most &&
          fits(m),
      );
    if (i < 0) return null;
    const [m] = road.splice(i, 1);
    // wherever they end up, it is known what brought them there
    const n = trade.node[node];
    if (m.e && n) trade.note('came to live', n, { node, from: m.from, name: m.folk[0].name, n: m.folk.length, why: [m.e], w: 1 }); // prettier-ignore
    return { ...m, folk: m.folk.map(p => ({ ...p, age: (trade.day - p.born) / YEAR })) };
  }
  settles(p, mind) {
    this.trade.lives.becomes(p.mind, mind);
    this.trade.mail?.settled(p.mind, mind);
  }
  // Their family, those who are alive, where the game that keeps them knows it (kin(id) => ids); else nobody.
  kin(id) {
    for (const { at } of this.from)
      if (at.kin && at.of(id))
        return at
          .kin(id)
          .filter(k => k !== id)
          .map(k => this.person(k))
          .filter(p => p && !p.gone);
    return [];
  }
  // Does the place see to its own thieves?
  own(node) {
    return this.from.some(({ at }) => at.own && at.at(node));
  }
  tie(p, q) {
    if (p.house !== null && p.house === q.house) return 1;
    for (const { at } of this.from) if (at.tie && at.of(p.id) && at.of(q.id)) return at.tie(p.id, q.id);
    return p.node === q.node ? hash(Math.min(num(p.id), num(q.id)), Math.max(num(p.id), num(q.id)), 1611) ** 2 : 0; // prettier-ignore
  }
}
