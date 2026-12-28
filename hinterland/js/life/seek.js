// Looking for a world in which something is already going on round whoever one is going to be. Every world is really lived through: the trade of
// the whole map (base/trade.js), as the game itself would begin it from that seed. The kind of life says how good a story it finds there.
import { Trade } from 'base/trade.js';
import { Ledger } from 'base/ledger.js';

const BEFORE = 60; // as long as wayfarers.js lets the roads run before somebody comes to them
// set: the map's towns and roads; date: the day it is to begin on; score(trade, ledger): how much is going on, 0 or less for nothing, and then it goes on looking. most: worlds, for: seconds.
// Gives { seed, score, seen } of the best. on(n, most) after each.
export async function seek({
  set,
  date,
  score,
  seed,
  most = 24,
  long = 6,
  on,
  wait = () => new Promise(r => setTimeout(r)),
}) {
  let best = null,
    n = 0;
  const end = Date.now() + long * 1000;
  while (n < most && (n < 3 || best.score <= 0 || Date.now() < end)) {
    const s = Math.floor(seed()),
      book = new Ledger(),
      t = new Trade(set, book, s, null, Math.max(0, date - BEFORE));
    t.advance(date);
    const v = score(t, book);
    n++;
    if (!best || v > best.score) best = { seed: s, score: v };
    on?.(n, most);
    await wait();
  }
  return { ...best, seen: n };
}
