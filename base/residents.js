// Who really lives in a place, for whatever deals with "somebody from there": base/folk.js, base/needs.js, base/troubles.js. A game that knows its people
// tells it where they are kept, and from then on it is one of them who loses a key, hides grain or goes to live in the wild, and what that costs them is taken
// out of their own house. Where nobody knows the people, folk.js goes on making up a few.
//
// Nothing is kept here. Somebody is a way of looking at a person who is written down elsewhere:
//   { id, name, node, house, coin, bread (days of food at home), care, post, real: true, gone }
// coin and bread are those of the whole household, and whatever is written into them goes there; whoever has gone or died has none, and is given none. gone = why sends them away for good, if they can go.
//
// Whoever leaves one place for good is on the road, and may be who comes to live in another: the same person, with what they have and what happened to them.
// Nobody becomes a number by going from one part of the game into another. Who lives out of every place's book (in the wild, with robbers, under arms) has
// a name there too, and the book of what happened to whom keeps whose they are and where they lived (memory.js past): sets() writes it when they leave,
// enters() takes them into a place, as the same one where they lived before, with whoever of theirs is still there. Whoever takes somebody in or
// lets them go counts them (`folk` of the place) themselves: whoever asks for it never does.
// Those on the road are kept, in trade.s.road, plain data: { id, day, from (node), why, e (a deed), coin, flock, folk: [{ name, sex, born, kind, bold, hues, mind }] }. A family goes together.
// flock: { id, day } of a family that had to leave its home at once: wherever they come to live, the place knows that they belong together, and tries to let them go on together.
import { hash } from './random.js';
import { YEAR } from './world.js';

export const num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);

class Somebody {
  #o;
  #at;
  #when;
  constructor(id, at, o, when) {
    this.id = id;
    this.#at = at;
    this.#o = o;
    this.#when = when;
  }
  // Whoever went away or died only just now can still be asked for by name; later nobody has them, as in a game that was put away and opened again.
  get had() {
    return !!this.#now || (this.left !== undefined && this.left === this.#when());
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
    this.left = this.#when();
    this.#at.goes?.(this.id, 'dead', how);
  }
  // Eighteen or older, as far as anybody knows. Who is not is never the one something brutal is done to.
  get adult() {
    return (this.#at.age?.(this.id) ?? 99) >= 18;
  }
  get years() {
    return this.#at.age?.(this.id) ?? 30;
  }
  // Can they leave without leaving small children behind?
  get free() {
    return !!this.#now && (this.#at.free?.(this.id) ?? true);
  }
  // Is there a husband or a wife in the same house?
  get tied() {
    return !!this.#now && (this.#at.tied?.(this.id) ?? false);
  }
  get gone() {
    return this.#now ? undefined : (this.why ?? 'gone');
  }
  set gone(why) {
    if (!this.#now) return;
    this.why = why;
    this.left = this.#when();
    this.#at.goes?.(this.id, why);
  }
}

const GONE = 90, // days on the road, and then they have gone further than anybody here knows
  MOST = 120,
  CLOSE = new Set(['wed', 'parent', 'child']);

export class Residents {
  constructor(trade) {
    this.trade = trade;
    this.from = [];
    this.known = new Map();
  }
  // at: { at(node) => the ids of the grown people there, or null if it knows nothing of the place; of(id) => { name, node, house, coin, bread, care?, post? } or
  //   null; pay(id, n) and feed(id, n): into their house, or out of it; goes(id, why); free(id); tied(id): somebody they are married to lives with them; hurt(id, how much): somebody has wronged them;
  //   tie(id, id): 0 to 1; kin(id) => the ids of their household; own: true where the place has a life of its own, in which people hide things and
  //   steal by themselves;
  //   self(id) => what goes with them: { age, sex, kind, bold, hues, kin: { id: 'wed' | 'parent' | 'child' | 'sibling' | 'house' }, names: { id: what those of kin are called, if person() does not know all of them (children) }, own: whatever only that
  //   place understands }; work, house, feels, felt, parted: what it says to whoever comes home (homeagain.js); takes(node, q) => the id of somebody who comes to live there, now, or null where it can't be: q: { id, name, age, sex, kind, bold,
  //   hues, coin, was: their id there if they lived there before, own, kin } }
  add(name, at) {
    this.from = [...this.from.filter(o => o.name !== name), { name, at }];
    this.known.clear();
  }
  #is(id, at, o) {
    let p = this.known.get(id);
    if (!p) this.known.set(id, (p = new Somebody(id, at, o, () => this.trade.s.t)));
    return p;
  }
  person(id) {
    const old = this.known.get(id);
    if (old?.had) return old;
    if (old) this.known.delete(id);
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
  // ---- from one part of the game into another
  #self(id) {
    for (const { at } of this.from) {
      const o = at.self?.(id);
      if (o) return o;
    }
    return null;
  }
  // Writes down who somebody is, and whose, before they leave a place: from: the node. Their own people there remember that they went.
  sets(id, from, why, o = {}) {
    const { trade } = this,
      { lives } = trade,
      self = this.#self(id),
      old = lives.past(id),
      name = o.name ?? this.person(id)?.name ?? old?.name;
    if (!self && !old && !name) return null;
    const kin = { ...old?.kin };
    for (const [k, is] of Object.entries({ ...self?.kin, ...o.kin })) kin[k] = [is, self?.names?.[k] ?? this.person(k)?.name ?? kin[k]?.[1] ?? o.names?.[k]]; // prettier-ignore
    // whoever nobody has written down yet is as old as they look
    const age = o.age ?? self?.age ?? (old?.born === undefined ? this.person(id)?.years : undefined),
      p = {
        home: from,
        was: id,
        left: Math.floor(trade.day),
        why: why ?? null,
        name,
        born: age === undefined ? old?.born : Math.round(trade.day - age * YEAR),
        sex: o.sex ?? self?.sex ?? old?.sex,
        kind: o.kind ?? self?.kind ?? old?.kind,
        bold: o.bold ?? self?.bold ?? old?.bold,
        hues: o.hues ?? self?.hues ?? old?.hues,
        kin,
        own: self?.own,
        // where they lived before that, the last two
        before: old?.home && old.home !== from ? [[old.home, old.was], ...(old.before ?? [])].slice(0, 2) : old?.before, // prettier-ignore
        // from the wild on to the road: where they lived is still where they lived
        ...(!self &&
          old && {
            home: old.home,
            was: old.was,
            own: old.own,
            before: old.before,
            left: old.left,
            why: old.why,
            with: old.with,
          }),
      };
    for (const k in p) if (p[k] === undefined) delete p[k];
    lives.hails(id, p);
    trade.annals?.left([[id, name, p.born]], from, why);
    const near = Object.keys(self?.kin ?? {}).filter(k => CLOSE.has(self.kin[k]) && !(k in (o.kin ?? {})) && !this.#own(k)); // prettier-ignore
    if (near.length) lives.happened({ who: near, thing: name, did: 'watched', loss: 0.35, place: trade.node[from]?.name, facts: { how: why ?? undefined } }); // prettier-ignore
    return p;
  }
  // Those of a place that keeps a book of its own hear it there.
  #own(id) {
    return this.from.some(({ at }) => at.own && at.of(id));
  }
  // p, one of those who live in a place, goes where no place keeps them. to: their name in the book from then on; why: one of KEPT.
  // Null where the place will not let them, as one that keeps a book of its own does with a child, or with whoever has small ones: nobody is in two places.
  lets(p, to, why) {
    if (!p.free && this.#own(p.id)) return null;
    const { id, node } = p;
    // one of a crowd has no day of birth in the book; from here on they need one
    this.sets(id, node, why, this.#self(id)?.age === undefined ? { age: p.years } : {});
    this.trade.lives.becomes(id, to);
    p.gone = why;
    return this.trade.lives.past(to);
  }
  // m, one of a band or a party, for a deed: who they were at home, and who they are in the book since. The same person, under both.
  soul(m) {
    const was = this.trade.lives.past(m.i)?.was;
    return was !== undefined && was !== m.i ? { soul: was, now: m.i } : { soul: m.i };
  }
  // Somebody whom no place keeps comes to live in one, now. id: their name in the book, o: { name, why, coin, from } and whatever else is known of them.
  // Gives back the one they are there, or null where nobody is known by name: then they are one of its number, as they were before.
  enters(id, node, o = {}) {
    const { trade } = this,
      { lives } = trade,
      N = trade.s.nodes[node],
      past = lives.past(id);
    if (!N) return (lives.forget(id), null);
    const called = o.name ?? past?.name;
    const was = past && [[past.home, past.was], ...(past.before ?? [])].find(([n]) => n === node)?.[1],
      age = past?.born !== undefined ? (trade.day - past.born) / YEAR : (o.age ?? 18 + 20 * hash(num(id), 5, 2061)), // prettier-ignore
      q = { kin: {}, ...past, ...o, id, age, was, own: past?.home === node ? past.own : undefined, coin: o.coin ?? 0 }; // prettier-ignore
    for (const { at } of this.from) {
      const to = at.takes?.(node, q);
      if (!to) continue;
      trade.annals?.into(id, node, called, past?.born, o.why);
      lives.becomes(id, to);
      trade.mail?.settled(id, to);
      this.known.delete(to);
      const now = lives.past(to);
      if (now) now.at = Math.floor(trade.day);
      this.#meets(to, node, now, was === to);
      if (was === to) trade.homeagain.comes(to, now, o.e);
      trade.follows?.home(to);
      return this.person(to);
    }
    // they know their people there, and there is no room: they wait for some on the road, or go on where a place takes nobody in
    // (and where everybody has gone since, they stand before empty houses and go on as well)
    const there = this.at(node);
    if (there) {
      this.leaves({ from: past?.home ?? o.from ?? node, ...(there.length && !this.own(node) && { to: node }), why: o.why, coin: q.coin, folk: [{ name: q.name, sex: q.sex, age, kind: q.kind, bold: q.bold, hues: q.hues, mind: id }] }); // prettier-ignore
      return null;
    }
    if (q.coin) trade.purses.put(node, q.coin);
    if (called) trade.annals?.into(id, node, called, trade.day - q.age * YEAR, o.why);
    N.folk += 1;
    lives.forget(id);
    return null;
  }
  // Everybody of a place has to go at once, house by house: to another place, now, or wherever they are wanted. False where nobody is known by name.
  flee(node, to, why, e) {
    // where everybody has gone there is nobody to take them in, and they go on, each house together
    if (to && this.at(to)?.length === 0) to = undefined;
    for (const { at } of this.from) {
      const houses = at.houses?.(node);
      if (!houses) continue;
      for (const h of houses) {
        if (!to) {
          this.leaves({ from: node, why, e, flock: this.#flock(h), ...h });
          continue;
        }
        this.trade.purses.put(to, h.coin);
        this.#together(h.folk, node, why);
        const flock = this.#flock(h);
        for (const p of h.folk) this.enters(p.mind, to, { name: p.name, why, ...(flock && { flock }) });
      }
      at.clears(node);
      return houses.length > 0;
    }
    return false;
  }
  #flock(h) {
    return h.folk.length > 1 ? { id: this.trade.s.next++, day: Math.floor(this.trade.day) } : undefined;
  }
  // Whoever goes together belongs together.
  #together(folk, from, why) {
    const all = folk.filter(p => p.mind !== undefined),
      names = Object.fromEntries(all.map(q => [q.mind, q.name]));
    for (const p of all) {
      const self = this.#self(p.mind)?.kin ?? {};
      this.sets(p.mind, from, why, { ...p, names, kin: Object.fromEntries(all.filter(q => q !== p).map(q => [q.mind, self[q.mind] ?? 'house'])) }); // prettier-ignore
    }
  }
  // Who of theirs is there when somebody comes: each of the two remembers it.
  #meets(id, node, past, again) {
    const { lives } = this.trade,
      place = this.trade.node[node]?.name,
      here = Object.keys(past?.kin ?? {}).filter(k => k !== id && this.person(k)?.node === node && !this.person(k).gone); // prettier-ignore
    if (here.length) {
      const near = here.filter(k => CLOSE.has(past.kin[k][0]));
      for (const k of near.slice(0, 4)) if (!this.#own(k)) lives.happened({ who: [k], thing: past.name, did: 'held', came: 1, relief: 0.5, good: 0.4, place }); // prettier-ignore
      if (!this.#own(id)) lives.happened({ who: [id], thing: past.kin[near[0] ?? here[0]][1] ?? 'home', did: 'held', relief: 0.5, good: 0.4, place }); // prettier-ignore
    } else if (again && Object.keys(past.kin ?? {}).length) lives.happened({ who: [id], thing: 'home', did: 'stood', loss: 0.5, alone: 1, place }); // prettier-ignore
  }
  // Somebody whom no place keeps is dead, and those at home hear of it.
  mourns(id, how) {
    const { lives } = this.trade,
      past = lives.past(id),
      near = Object.keys(past?.kin ?? {}).filter(k => CLOSE.has(past.kin[k][0]) && this.person(k) && !this.person(k).gone); // prettier-ignore
    if (near.length) lives.happened({ who: near, thing: past.name, did: 'buried', loss: 0.8, facts: { how }, place: this.trade.node[past.home]?.name }); // prettier-ignore
    lives.forget(id);
    return past;
  }
  // What is left of somebody's people: [{ id, is, name, p }], p: undefined where they are dead, or gone further than anybody knows.
  whose(id) {
    return Object.entries(this.trade.lives.past(id)?.kin ?? {}).map(([k, [is, name]]) => {
      const p = this.person(k);
      return { id: k, is, name, p: p?.gone ? undefined : p };
    });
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
    this.#together(o.folk, o.from, o.why);
    const m = {
      id,
      day,
      from: o.from,
      why: o.why ?? null,
      ...(o.to && { to: o.to }), // they know where they are going
      ...(o.e && { e: o.e }), // the deed they left because of
      ...(o.flock && o.folk.length > 1 && { flock: o.flock }),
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
    trade.annals?.left(
      m.folk.map(p => [p.mind, p.name, p.born]),
      o.from,
      o.why,
      o.e,
      o.to,
    );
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
  // whole: a family that keeps together (flock) may be as many as this, for whoever wants one of them has room for theirs, and counts them all.
  comes(node, { most = 9, whole = most, fits = () => true, out = false, bound = false } = {}) {
    const { trade, road } = this,
      i = road.findIndex(
        m =>
          m.no !== node && // somebody at its gate has sent them on
          !m.home && // they are on their way to their own people (homeagain.js)
          (bound
            ? m.to === node
            : (m.to ? m.to === node && !out : m.from !== node) && trade.day - m.day >= 2) &&
          m.folk.length <= (m.flock ? Math.max(most, whole) : most) &&
          fits(m),
      );
    if (i < 0) return null;
    const [m] = road.splice(i, 1);
    for (const p of m.folk) trade.annals?.into(p.mind, node, p.name, p.born);
    // wherever they end up, it is known what brought them there
    const n = trade.node[node];
    if (m.e && n) trade.note('came to live', n, { node, from: m.from, name: m.folk[0].name, soul: m.folk[0].mind, n: m.folk.length, why: [m.e], w: 1 }); // prettier-ignore
    return { ...m, folk: m.folk.map(p => ({ ...p, age: (trade.day - p.born) / YEAR })) };
  }
  settles(p, mind) {
    this.trade.lives.becomes(p.mind, mind);
    this.trade.mail?.settled(p.mind, mind);
    const past = this.trade.lives.past(mind);
    if (past) past.at = Math.floor(this.trade.day);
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
    // a place that only says what each is to the others
    const me = this.person(id),
      all = (me && !this.#own(id) && this.#self(id)?.kin) || {};
    return Object.keys(all).filter(k => CLOSE.has(all[k]) || all[k] === 'house').map(k => this.person(k)).filter(p => p && !p.gone && p.node === me.node); // prettier-ignore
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
