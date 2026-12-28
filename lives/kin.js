// What people are to each other by blood and marriage. Nothing of it is kept: it follows from father, mother and wed.
import { now } from '../record/form.js';

export class Kin {
  #kept = new Map();
  constructor(b) {
    this.b = b;
  }
  parents(p) {
    const r = this.b.get(p);
    return [r.father, r.mother].filter(Boolean);
  }
  #kids = new Map();
  #seen = 0;
  // Nobody is ever taken off the list of people, so only the new ones have to be looked at.
  children(p) {
    const l = this.b.w.people;
    for (; this.#seen < l.length; this.#seen++) {
      const { id, father, mother } = l[this.#seen];
      for (const x of [father, mother]) if (x) this.#kids.set(x, [...(this.#kids.get(x) ?? []), id]);
    }
    return this.#kids.get(p) ?? [];
  }
  wed(p) {
    return now(this.b.get(p).wed);
  }
  // What q is to p: { word, near }, near from 0 to 1. Blood does not change, so it is worked out once.
  blood(p, q) {
    const key = p + ' ' + q;
    if (!this.#kept.has(key)) this.#kept.set(key, this.#blood(p, q));
    return this.#kept.get(key);
  }
  #blood(p, q) {
    const she = this.b.get(q).sex === 1,
      P = this.parents(p),
      Q = this.parents(q),
      share = (a, b) => a.some(x => b.includes(x)),
      up = l => l.flatMap(x => this.parents(x)),
      is = (word, near) => ({ word, near });
    if (P.includes(q)) return is(she ? 'mother' : 'father', 0.7);
    if (Q.includes(p)) return is(she ? 'daughter' : 'son', 0.75);
    if (share(P, Q)) return is(she ? 'sister' : 'brother', 0.55);
    if (up(P).includes(q)) return is(she ? 'grandmother' : 'grandfather', 0.5);
    if (up(Q).includes(p)) return is(she ? 'granddaughter' : 'grandson', 0.5);
    if (P.some(x => x !== q && share(this.parents(x), Q))) return is(she ? 'aunt' : 'uncle', 0.35);
    if (Q.some(x => x !== p && share(this.parents(x), P))) return is(she ? 'niece' : 'nephew', 0.35);
    if (share(up(P), up(Q))) return is('cousin', 0.25);
    return null;
  }
  of(p, q) {
    if (this.wed(p) === q) return { word: this.b.get(q).sex === 1 ? 'wife' : 'husband', near: 0.7 };
    const blood = this.blood(p, q);
    if (blood) return blood;
    const she = this.b.get(q).sex === 1,
      close = (x, y) => x && y && this.blood(x, y)?.near >= 0.5 && this.blood(x, y).word;
    // by marriage: the family of whom one is married to, and whom the family is married to
    const there = close(this.wed(p), q) || close(p, this.wed(q));
    if (/father|mother/.test(there) && !/grand/.test(there))
      return { word: (she ? 'mother' : 'father') + '-in-law', near: 0.25 };
    if (/brother|sister/.test(there)) return { word: (she ? 'sister' : 'brother') + '-in-law', near: 0.25 };
    if (/^(son|daughter)$/.test(there)) return { word: (she ? 'daughter' : 'son') + '-in-law', near: 0.3 };
    return null;
  }
}
