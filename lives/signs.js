// The sun or the moon goes dark. It comes from the sky itself (base/moon.js, eclipses) and from nobody's deeds, on days that keep to a round, so that it is
// the one thing that can really be known beforehand. Some know: whoever cuts a notch for every time, for years. Some guess and are lucky, and some say
// afterwards that they had known. For a few days everybody is afraid, and listens sooner to whoever has something to say. What it means, nobody here is told.
// Only after begin().
import { MOON, ROUND, eclipses } from '../base/moon.js';

export const DAYS = MOON * ROUND; // until the same comes again
const AFRAID = { sun: 9, moon: 4 }, // days
  MOST = 1, // who keep count, at any one time
  EVENT = { sun: 'darksun', moon: 'redmoon' };
const id = (x, y) => +x.slice(1) - +y.slice(1);

export class Signs {
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get s() {
    return this.L.rest.signs;
  }
  get on() {
    return !!this.L.rest?.signs;
  }
  chance() {
    return this.L.chance('signs');
  }
  get sky() {
    return (this.cycle ??= eclipses(this.s.seed));
  }
  // seed: of the sky that is over them. After faith.begin(), which says what day it is up there.
  begin(seed) {
    const { L, b } = this;
    if (this.on) return;
    // books: who has written down what, [{ p, home, l: [{ day, of, full }] }]. yours: what the traveller has seen or been shown.
    L.rest.signs = { seed, until: 0, books: [], yours: [] };
    // Somebody old may have begun long before this. Some have been at it for long enough to see how it goes, others not yet.
    const old = L.grown().filter(p => L.age(p) > 40 && b.place(p) === L.at.town).sort((p, q) => this.#apt(q) - this.#apt(p) || id(p, q)); // prettier-ignore
    if (!old.length || this.chance() > 0.4) return;
    const back = Math.round(DAYS * (0.4 + 1.8 * this.chance())),
      l = [];
    for (let day = b.day - back; day < b.day; day++) {
      const o = this.aloft(day);
      if (o) l.push({ day, ...o });
    }
    this.s.books.push({ p: old[0], home: L.home(old[0]), l });
  }
  #apt(p) {
    const t = this.L.temper(p);
    return t.open + t.dutiful;
  }
  // What happens up there on a day of this book.
  aloft(day) {
    return this.sky.on(day + this.L.faith.s.moon);
  }
  get afraid() {
    return this.on && this.b.day < this.s.until;
  }
  book(p) {
    return this.on ? (this.s.books.find(o => o.p === p) ?? null) : null;
  }

  // What p makes of what they have written down: { of, day, sure }, the next that covers all of it, or null. Whoever is careful waits until they have seen it
  // come round; whoever is not takes the time between the last two for a rule, and is wrong.
  next(p, of) {
    const { b, L } = this,
      l = this.book(p)?.l.filter(o => o.of === of) ?? [],
      full = l.filter(o => o.full === 1),
      last = full.at(-1);
    if (last && full.some(o => last.day - o.day === DAYS)) {
      let day = last.day + DAYS;
      while (day < b.day) day += DAYS;
      return { of, day, sure: true };
    }
    if (l.length < 2 || L.temper(p).dutiful > 0.5) return null;
    const day = 2 * l.at(-1).day - l.at(-2).day;
    return day >= b.day ? { of, day, sure: false } : null;
  }
  // They show the traveller what they have. Says what they know, or null: they would rather not.
  shows(p) {
    const { L, s } = this,
      o = this.book(p);
    if (!o || L.feel(p, L.you) < 0.05) return null;
    for (const x of o.l) this.#marks(s.yours, x);
    return { l: o.l, sun: this.next(p, 'sun'), moon: this.next(p, 'moon') };
  }
  #marks(l, o) {
    if (l.some(x => x.day === o.day)) return;
    l.push({ ...o });
    l.sort((x, y) => x.day - y.day);
    if (l.length > 24) l.shift();
  }

  // It is told on the morning after, before what was foretold is looked at (omens.js).
  step() {
    if (!this.on || !this.L.faith.on) return;
    const { b } = this,
      o = this.aloft(b.day - 1);
    this.#heirs();
    if (o) this.#seen(b.day - 1, o);
    for (const x of this.s.books) this.#says(x.p);
  }
  // A book is worth nothing without somebody to keep it.
  #heirs() {
    const { b, L, s } = this;
    s.books = s.books.filter(o => {
      if (b.is(o.p) && L.home(o.p)) {
        o.home = L.home(o.p);
        return true;
      }
      if (this.chance() < 0.4) return false; // nobody knows what the notches were for
      const l = b.is(o.home) ? b.members(o.home).filter(p => L.age(p) >= 14 && !this.book(p)) : [];
      o.p = l.sort((p, q) => this.#apt(q) - this.#apt(p) || id(p, q))[0];
      return !!o.p;
    });
  }
  #seen(day, o) {
    const { b, L, s } = this,
      { faith } = L,
      grown = L.grown();
    for (const x of s.books) if (!b.get(x.p).ill) this.#marks(x.l, { day, ...o });
    if (L.rest.you) this.#marks(s.yours, { day, ...o });
    if (o.full < 1) return; // only those who look for it notice
    s.until = b.day + AFRAID[o.of];
    if (s.books.length < MOST && this.chance() < 0.15) {
      const p = grown.filter(q => !this.book(q) && !b.get(q).ill && !L.poor.is(q)).sort((x, y) => this.#apt(y) - this.#apt(x) || id(x, y))[0]; // prettier-ignore
      if (p) s.books.push({ p, home: L.home(p), l: [{ day, ...o }] });
    }
    for (const place of [L.at.town, L.at.village]) {
      const here = grown.filter(q => b.place(q) === place);
      if (!here.length) continue;
      const e = b.tell(EVENT[o.of], { place, w: 2 });
      for (const q of here) L.hear(q, e);
      // Some say now that they had known. Whoever did foretell it has no need to.
      for (const x of faith.beliefs) {
        const p = faith.head(x);
        if (p && !faith.yours(p) && b.place(p) === place && L.omens.open(p)?.what !== o.of && this.chance() < 0.25 * L.temper(p).bold) this.#afterwards(p, x, here, e); // prettier-ignore
      }
    }
  }
  #afterwards(p, x, here, why) {
    const { b, L } = this,
      { faith } = L,
      e = b.tell('saidso', { by: p, place: b.place(p), why: [why], w: 1, more: { belief: x.id } });
    L.hear(p, e);
    for (const q of here) {
      if (q === p || this.chance() > 0.6) continue;
      L.hear(q, e);
      const prone = faith.prone(q),
        c = faith.mind(x, q);
      if (c) x.minds[q] = Math.round(100 * (c + 0.15 * prone * (1 - c))) / 100;
      else if (prone > 0.6) faith.hears(q, p, x, 0.12);
      else L.shift(q, p, -0.04, e, -0.08); // nobody had heard them say it
    }
  }
  // Whoever thinks they know says it a few days before; if they are shy, whoever leads what they believe in says it for them.
  #says(p) {
    const { b, L } = this,
      { faith, omens } = L;
    if (b.get(p).ill || !b.place(p) || L.apart(p)) return;
    for (const of of ['sun', 'moon']) {
      const n = this.next(p, of),
        days = n ? n.day - b.day : -1;
      if (days < 1 || days > 7 || this.book(p).said === n.day) continue;
      const lead = faith.holds(p) && faith.head(faith.holds(p)),
        by = L.temper(p).bold < 0.4 && lead && b.is(lead) && !faith.yours(lead) && b.place(lead) === b.place(p) ? lead : p; // prettier-ignore
      if (omens.open(by)) continue;
      omens.says(by, of, 9);
      this.book(p).said = n.day;
      return;
    }
  }
}
