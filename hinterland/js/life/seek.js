// Looking for a world in which something is already going on round whoever one is going to be. Every world is really lived through: the trade of
// the whole map (base/trade.js), as the game itself would begin it from that seed. The kind of life says how good a story it finds there.
import { Trade } from 'base/trade.js';
import { Ledger } from 'base/ledger.js';

const BEFORE = 60; // as long as wayfarers.js lets the roads run before somebody comes to them
const lived = (set, date, seed) => {
  const book = new Ledger();
  return { seed, book, trade: new Trade(set, book, seed, null, Math.max(0, date - BEFORE)) };
};
// set: the map's towns and roads; date: the day it is to begin on; score(trade, ledger): how much is going on, 0 or less for nothing, and then it goes on looking. most: worlds, for: seconds.
// known: worlds already looked at, [{ seed, score }]. Gives { seed, score, seen } of the best. on(n, most) after each.
export async function seek({
  set,
  date,
  score,
  seed,
  most = 24,
  long = 6,
  known = [],
  on,
  wait = () => new Promise(r => setTimeout(r)),
}) {
  let best = known.reduce((a, b) => (a && a.score >= b.score ? a : b), null),
    n = known.length;
  const end = Date.now() + long * 1000;
  while (n < most && (n < 3 || best.score <= 0 || Date.now() < end)) {
    const w = lived(set, date, Math.floor(seed()));
    w.trade.advance(date);
    const v = score(w.trade, w.book);
    n++;
    if (!best || v > best.score) best = { seed: w.seed, score: v };
    on?.(n, most);
    await wait();
  }
  return { ...best, seen: n };
}
// The same while somebody still reads who they could be: a few steps at a time, so that nothing on the page waits for it, and every world is
// judged for every kind of life. scores: { id: score }. on = null stops it; for(id) stops it and gives what seek() wants as `known` and `long`.
export class Ahead {
  constructor({
    set,
    date,
    scores,
    seed,
    most = 24,
    long = 6,
    slice = 12,
    wait = () => new Promise(r => setTimeout(r, 16)),
  }) {
    Object.assign(this, { long, seen: [], spent: 0, on: true });
    this.done = this.#look({ set, date, scores, seed, most, slice, wait });
  }
  async #look({ set, date, scores, seed, most, slice, wait }) {
    await wait();
    while (this.on && this.seen.length < most && this.spent < this.long * 1000) {
      const w = lived(set, date, Math.floor(seed()));
      for (let done = false; !done;) {
        const t = performance.now();
        while (!(done = w.trade.advance(date, 1)) && performance.now() - t < slice);
        this.spent += performance.now() - t;
        if (done) break;
        if (this.on) await wait();
        if (this.on === null) return; // nobody wants to know any more
        if (!this.on) done = w.trade.advance(date); // somebody has chosen: what is left of this world at once
      }
      const of = {};
      for (const id in scores) of[id] = scores[id](w.trade, w.book);
      this.seen.push({ seed: w.seed, of });
    }
  }
  async for(id) {
    this.on = false;
    await this.done;
    return {
      known: this.seen.map(w => ({ seed: w.seed, score: w.of[id] })),
      long: Math.max(0, this.long - this.spent / 1000),
    };
  }
}
