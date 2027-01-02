// What is prayed to in this world, for an order that grows out of it (base/sworn.js). The faith of Hartholm is that of its cathedral (monuments.js), made from the seed; Meridian has
// the sun (indoors.js). In the villages people think of faiths of their own (lives/faith.js), and those who have a name by now count as well: they are added by residents.js.
import { hash } from 'base/random.js';
import { ACTS } from 'base/rites.js';
import { minster } from './monuments.js';

const acts = Object.keys(ACTS).filter(k => ACTS[k].odd < 0.31), // in a city nobody howls
  known = new Map();
export function faiths(trade) {
  const { seed } = trade.s;
  if (!known.has(seed)) {
    const act = i => acts[Math.floor(hash(Math.floor(seed * 9973), i, 2111) * acts.length)];
    known.clear();
    known.set(seed, [
      { to: minster(seed, [1, 0], trade.set.names).faiths.at(-1).to, act: act(1), node: 'hartholm' },
      { to: 'sun', act: act(2), node: 'meridian' },
    ]);
  }
  return known.get(seed);
}
// Followings of a village that have a name, with those who hold to them, surest first.
export function followings(village, nodes) {
  const F = village?.ready && village.L.faith;
  if (!F?.on) return [];
  return F.beliefs.flatMap(x => {
    const g = F.group(x),
      node = g && !g.more.wild && nodes[F.whereof(x)];
    return node ? [{ name: g.name, to: x.rite.to, act: x.rite.act, node, who: F.believers(x, 0.3) }] : [];
  });
}
