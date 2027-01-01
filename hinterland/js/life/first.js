// Whoever presses Begin is somebody at once. A few worlds are lived through for that while the title is still up, a little in every picture, and of all who
// live in the two villages the one is taken to whom most would come that morning with something of their own (business.js). It is the morning of a
// feast: everybody is at home, and by noon they all sit at one table.
//   new First({ village(seed) })   begins to look at once
//   best                           { seed, kept: the two villages as they stand, p: who, v, calls: how many would come, kinds } or null so far
//   done()                         looks on until somebody fits, and no longer than it has to; gives `best`
import { heaven } from 'base/climate.js';
import { callers } from './business.js';
import { stakes, worth } from './stakes.js';
import { free } from './villager.js';

export const ERA = 314, // the longest day of the fourth year
  ENOUGH = 15, // as good as it has to be for them to stop looking
  WILL = 11.5, // and as soon as somebody waits for it
  LEAST = 5, // so many people at least have to want something
  MOST = 8, // worlds
  LONG = 9; // seconds of work, all together
const TOLD = ['wed', 'born', 'died', 'theft', 'quarrel', 'madeup', 'eloped', 'affair', 'accused', 'punished', 'threw', 'refusedhand', 'hushed', 'leftthem', 'tookshop', 'undone', 'framed', 'cheated', 'dismissed', 'appointed', 'banished', 'strayed', 'lostcow']; // prettier-ignore
const DRY = [0.42, 0.5, 0.58, 0.67, 0.73];

// A world in which it does not rain on them while they eat, nor into the fire.
export function dry(seed, day = ERA) {
  return DRY.every(t => !['rain', 'storm'].includes(heaven(day + t, seed)));
}
// How good a beginning it is to be p.
export function begins(L, p, said) {
  const h = L.home(p),
    age = L.age(p),
    x = { said, t: 0.1, bag: { coin: Math.min(8, Math.floor(L.has(h, 'coin') / 2)), food: 0 }, kit: {}, s: {}, has: () => false, arm() {}, fish: 'there' }, // prettier-ignore
    l = callers(L, p, x),
    family = L.b.members(h).filter(q => q !== p);
  if (!l.some(o => o.kind === 'table') || L.lasts(h) < 2) return { v: 0, l };
  const v =
    l.reduce((a, o) => a + 1 + 0.5 * Math.min(2, o.v), 0) +
    Math.min(3, 0.6 * worth(stakes(L, p))) +
    (L.b.place(p) === L.at.town ? 1.2 : 0) + // where the lake is, and more people
    (family.some(q => L.age(q) >= 16) ? 0.8 : 0) +
    (age >= 17 && age < 45 ? 1 : 0);
  return { v, l };
}
export function choose(L, said) {
  let best = null;
  for (const p of free(L)) {
    const { v, l } = begins(L, p, said);
    if (v && (!best || v > best.v)) best = { p, v, calls: l.length, kinds: l.map(o => o.kind) };
  }
  return best;
}

export class First {
  // village: a Village of its own, in a game that has nothing in it but the days: lives(ms), ready, L, said, save(), clear(). st: what it reads the seed from.
  constructor({ village, st, seed = () => 1 + Math.floor(Math.random() * 1e6), slice = 9, rest = 20, on = null }) {
    Object.assign(this, { village, st, seed, slice, rest, best: null, seen: 0, spent: 0, on, off: false });
    this.ends = this.#look();
  }
  get enough() {
    const { best, seen, spent } = this;
    return (best && best.v >= (this.waited ? WILL : ENOUGH) && best.calls >= LEAST) || (best && (seen >= MOST || spent > LONG * 1000)) || seen >= 3 * MOST; // prettier-ignore
  }
  async #look() {
    const { village, st } = this,
      wait = () => new Promise(r => setTimeout(r, this.rest));
    await wait();
    while (!this.off && !this.enough) {
      let seed = this.seed();
      for (let k = 0; k < 400 && !dry(seed); k++) seed = this.seed();
      village.clear();
      Object.assign(st, { seed, era: ERA });
      for (let done = false; !done && !this.off;) {
        const t = performance.now();
        done = village.lives(this.slice);
        this.spent += performance.now() - t;
        await wait();
      }
      if (this.off) return;
      const t = performance.now(),
        o = choose(village.L, village.said);
      if (o && (!this.best || o.v > this.best.v)) this.best = { seed, kept: village.save(), ...o };
      this.spent += performance.now() - t;
      this.seen++;
      this.on?.(this);
      await wait();
    }
  }
  // What has just happened in the world that is being lived through, newest last, in whole sentences.
  news(n = 5) {
    const { L, b, said } = this.village;
    if (!L || !said) return [];
    const out = [],
      had = {};
    for (let i = b.w.events.length; i-- && out.length < n && b.w.events.length - i < 160;) {
      const e = b.w.events[i],
        text = TOLD.includes(e.kind) && !((had[e.kind] = (had[e.kind] ?? 0) + 1) > 1) && said.what(null, e);
      if (text && !out.includes(text)) out.unshift(text);
    }
    return out;
  }
  // Somebody waits for it now: with all there is, and only short breaths for the page.
  async done() {
    this.waited = true;
    this.slice = 60;
    this.rest = 0;
    await this.ends;
    return this.best;
  }
  stop() {
    this.off = true;
  }
}
