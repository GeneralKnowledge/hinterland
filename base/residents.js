// Who really lives in a place, for whatever deals with "somebody from there": base/folk.js, base/needs.js, base/troubles.js. A game that knows its people
// tells it where they are kept, and from then on it is one of them who loses a key, hides grain or goes to live in the wild, and what that costs them is taken
// out of their own house. Where nobody knows the people, folk.js goes on making up a few.
//
// Nothing is kept here. Somebody is a way of looking at a person who is written down elsewhere:
//   { id, name, node, house, coin, bread (days of food at home), care, post, real: true, gone }
// coin and bread are those of the whole household, and whatever is written into them goes there. gone = why sends them away for good, if they can go.
import { hash } from './random.js';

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
  get house() {
    return this.#now?.house ?? null;
  }
  get coin() {
    return this.#now?.coin ?? 0;
  }
  set coin(v) {
    const d = v - this.coin;
    if (d) this.#at.pay?.(this.id, d);
  }
  get bread() {
    return this.#now?.bread ?? 0;
  }
  set bread(v) {
    const d = v - this.bread;
    if (d) this.#at.feed?.(this.id, d);
  }
  // How much other people's troubles are theirs: born with it, unless the game knows better.
  get care() {
    return this.#now?.care ?? hash(num(this.id), 4, 2061);
  }
  set care(v) {
    if (v < this.care) this.#at.hurt?.(this.id, this.care - v);
  }
  get post() {
    return this.#now?.post ?? null;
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

export class Residents {
  constructor() {
    this.from = [];
    this.known = new Map();
  }
  // at: { at(node) => the ids of the grown people there, or null if it knows nothing of the place; of(id) => { name, node, house, coin, bread, care?, post? } or
  //   null; pay(id, n) and feed(id, n): into their house, or out of it; goes(id, why); free(id); hurt(id, how much): somebody has wronged them;
  //   tie(id, id): 0 to 1; own: true where the place has a life of its own, in which people hide things and steal by themselves }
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
