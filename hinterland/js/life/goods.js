// What a cartload is worth, and where. A price is what the place itself has too little or too much of (base/trade.js, s.nodes[id].stock), so whoever
// buys makes it dearer and whoever sells makes it cheaper, for everybody. Works without a picture.
export const GOODS = { food: 1.2, wood: 1.5, iron: 2.3, wares: 3.5 }, // in coin, where there is just enough of it
  NAMES = { food: 'food', wood: 'timber', iron: 'iron', wares: 'cloth and pots' };
const ENOUGH = {
    city: { food: 500, wood: 300, iron: 300, wares: 3 },
    town: { food: 60, wood: 11, iron: 11, wares: 7 },
    farm: { food: 5, wood: 4, iron: 3, wares: 14 },
  },
  CUT = 0.08; // what the one across the counter keeps
const KINDS = Object.keys(GOODS);

// One measure of k at node n, when it has `more` than it has.
export function price(n, N, k, more = 0) {
  const enough = ENOUGH[n.kind][k] * (k === 'food' && n.kind === 'town' ? N.folk / 38 : 1),
    v = Math.max(0.45, Math.min(2, 1.9 - (0.9 * (N.stock[k] + more)) / (enough || 1)));
  return GOODS[k] * (v + (k === 'food' ? 1.2 * N.hunger : 0));
}
// What n of it cost to buy, and bring when they are sold, in whole coin.
export function buying(n, N, k, much) {
  let v = 0;
  for (let i = 0; i < much; i++) v += price(n, N, k, -i);
  return Math.ceil(v * (1 + CUT));
}
export function selling(n, N, k, much) {
  let v = 0;
  for (let i = 0; i < much; i++) v += price(n, N, k, i + 1);
  return Math.floor(v * (1 - CUT));
}
// How many can be bought: a place keeps some of what it eats.
export const spare = (n, N, k) =>
  Math.max(0, Math.floor(N.stock[k] - (k === 'food' ? (n.kind === 'farm' ? 1 : 8) : 0)));
export const count = load => KINDS.reduce((v, k) => v + Math.floor(load[k] ?? 0), 0);
export function named(load) {
  const l = KINDS.filter(k => load[k] >= 1).map(k => `${Math.floor(load[k])} of ${NAMES[k]}`);
  return l.length ? l.join(', ').replace(/, ([^,]*)$/, ' and $1') : 'nothing';
}
// In a word, what a place is like for k.
export function word(n, N, k) {
  const v = price(n, N, k) / GOODS[k];
  return v < 0.7 ? 'cheap' : v < 1.25 ? 'fair' : v < 1.75 ? 'dear' : 'very dear';
}
