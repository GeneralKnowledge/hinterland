// Somebody who learns in one of a city's houses of work (workshops.js): behind the counter of the tavern, or at the smith's fire. It is a real child, one of
// those who are on the road by themselves (residents.js), so that they come from somewhere, and take their name, their past and what they have learned along when
// they go. The same as on the streets (hinterland/js/street/apprentices.js) and in the villages (lives/learning.js), with one master and one place each: sweeps,
// spoils things, is shown again or beaten, runs away or knows the trade in the end. What they feel is in the one book of everybody (memory.js).
//   w.pupils = { tavern: { name, sex, age, born, from, since, done: the day they knew it } or null, smithy }; under which name they are in the book: mind(kind)
import { hash } from './random.js';
import { sits } from './households.js';

const YEAR = 96,
  LONG = 2.6 * YEAR, // days until somebody knows a trade, more or less
  YOUNG = 12,
  LATE = 17,
  STAYS = 0.5 * YEAR; // afterwards, before they go where it is wanted
// Whose body it is, by their number among the city's thousand, and whose the master's.
export const PUPILS = {
  tavern: { is: 638, master: 700, trade: 'innkeeper' },
  smithy: { is: 639, master: 702, trade: 'smith' },
};

export class Pupils {
  constructor(works) {
    this.works = works;
  }
  get all() {
    return (this.works.w.pupils ??= {});
  }
  get lives() {
    return this.works.trade.lives;
  }
  mind(kind) {
    return `${this.works.node}:${PUPILS[kind].is + 1}`;
  }
  master(kind) {
    return sits(this.works.trade, this.works.node, PUPILS[kind].master);
  }
  // The one who learns there: { name, ... , age in years, skill 0 to 1 }, or null.
  of(kind) {
    const p = this.all[kind];
    return p ? { ...p, age: (this.works.trade.day - p.born) / YEAR, skill: this.skill(kind) } : null;
  }
  skill(kind) {
    return this.all[kind] ? (this.lives.knows(this.mind(kind))[PUPILS[kind].trade] ?? 0) : 0;
  }
  r() {
    return this.works.trade.r('pupils');
  }
  #between(kind, back, o) {
    const l = [this.mind(kind), this.master(kind)];
    if (!back) l.reverse();
    this.lives.happened({ who: [l[0]], to: l[1], living: 1, place: `the ${kind}`, keep: 9, ...o });
  }
  dawn() {
    for (const kind in PUPILS) if (this.all[kind]) this.#day(kind, this.all[kind]); else this.#comes(kind); // prettier-ignore
  }
  #comes(kind) {
    const { trade, node } = this.works,
      { residents: R } = trade,
      old = m => (trade.day - m.folk[0].born) / YEAR;
    if (!R || this.r() > 0.25) return;
    // the workshops of the streets ask first: they can take whoever they like
    const m = R.comes(node, {
      most: 1,
      fits: m => trade.day - m.day >= 6 && old(m) >= YOUNG && old(m) < LATE,
    });
    if (!m) return;
    const [p] = m.folk;
    this.lives.forget(this.mind(kind));
    R.settles(p, this.mind(kind));
    trade.purses.put(node, m.coin);
    this.all[kind] = { name: p.name, sex: p.sex, born: p.born, from: m.from, since: Math.floor(trade.day), done: null }; // prettier-ignore
  }
  #day(kind, p) {
    const { day } = this.works.trade,
      { is, master, trade } = PUPILS[kind],
      me = this.mind(kind),
      feels = this.lives.feels(me, this.master(kind)),
      kindly = 0.25 + 0.6 * hash(master, this.works.node.length + is, 2091);
    if (p.done) {
      if (day - p.done > STAYS * (1 + feels) && this.r() < 0.05) this.#goes(kind, 'a trade');
      return;
    }
    const now = this.lives.learns(
      me,
      trade,
      ((0.7 + 0.6 * hash(p.born, 11, 971)) * (0.8 + 0.4 * kindly)) / LONG,
    );
    if (now >= 1) {
      p.done = Math.floor(day);
      this.lives.happened({ who: [me], thing: trade, did: 'held', good: 0.6, seen: 0.6, well: 0.8, facts: { trade } }); // prettier-ignore
      return;
    }
    if (this.r() < 0.035 * (1.15 - now)) {
      const anger = 0.95 * (1 - kindly) - 0.5 * this.lives.feels(this.master(kind), me) - 0.15 + (this.lives.low(this.master(kind)) ? 0.4 : 0); // prettier-ignore
      if (this.r() < anger) this.lives.struck({ by: this.master(kind), to: me, name: p.name, hurt: Math.min(0.5, 0.15 + 0.35 * anger), place: `the ${kind}`, facts: { trade } }); // prettier-ignore
      else if (kindly > 0.5) this.#between(kind, false, { did: 'shared', good: 0.35, relief: 0.5, facts: { trade } }); // prettier-ignore
    }
    if (feels < -0.12 && this.r() < -0.12 * feels * (0.4 + this.lives.temper(me).bold)) this.#goes(kind, 'ran away'); // prettier-ignore
  }
  #goes(kind, why) {
    const { trade, node } = this.works,
      { name, sex, born } = this.all[kind];
    trade.residents.leaves({ from: node, why, coin: 0, folk: [{ name, sex, age: (trade.day - born) / YEAR, mind: this.mind(kind) }] }); // prettier-ignore
    this.all[kind] = null;
  }
}
