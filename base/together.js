// People, or animals, who are at the same task in the same place know that they are: each has a part of it that is theirs, so that nobody stands where somebody
// else already does, and they don't all go to the same corner of the same heap. Nobody gives orders: who has which part follows from who is there.
//   shares(list, key)                         Map: id => [i, n], the how many-th of how many each is among those in the list with the same key(o). Keep it for as
//                                             long as they are at it: worked out anew, somebody else may have their place
//   round(i, n, o)                            [sin, cos, a] of their own place in a ring round something; o: { turn: where it begins, 0..1, luck: 0..1 }
//   lane(i, n, luck)                          -1..1, the middle of their own lane beside the others', as reapers go through a field
//   apart(spots, taken, luck)                 out of some places the one that is farthest from where others are, or are going; not always the very best
const { sin, cos, min, hypot } = Math;
export function shares(list, key = o => o.job) {
  const by = new Map(),
    all = new Map();
  for (const o of list) by.set(key(o), [...(by.get(key(o)) ?? []), o.id]);
  for (const l of by.values()) l.sort((a, b) => a - b).forEach((id, i) => all.set(id, [i, l.length]));
  return all;
}
export function round(i, n, { turn = 0, luck = 0.5 } = {}) {
  const a = (turn + (i + 0.5 + 0.5 * (luck - 0.5)) / n) * 6.283;
  return [sin(a), cos(a), a];
}
export const lane = (i, n, luck = 0.5) => ((i + 0.5 + 0.6 * (luck - 0.5)) / n) * 2 - 1;
export function apart(spots, taken, luck = Math.random) {
  let best = spots[0],
    far = -1;
  for (const s of spots) {
    const d = taken.reduce((v, o) => min(v, hypot(o.x - s.x, o.z - s.z)), 9) * (0.7 + 0.3 * luck());
    if (d > far) ((far = d), (best = s));
  }
  return best;
}
