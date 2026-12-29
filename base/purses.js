// Coin that goes round. It is not made by selling something, nor gone once it is spent: somebody hands it over and somebody has it, and what is in the
// land at the start is what there is. Every place of trade.js has a purse, s.nodes[id].coin: what those have between them whom nobody knows one by one.
// A cart that has sold takes the pay home in p.coin, and whoever robs it has that too, not only the goods. A game that knows its people pays them out of the
// purse of the place they sell in (take), and what they spend goes back into one (put). So a town nobody buys from has nothing left to buy with.
export const WORTH = { food: 1, wood: 1, iron: 1.5, wares: 3 }; // in coin, of what a cart carries
const HEAD = { farm: 3, town: 5, city: 3 }, // how much there is for each of them at the start
  DUES = 0.035, // of what a town has, a day, to whoever rules it, and more to somebody greedy; it goes with the next cart to the city
  OUT = { farm: 0.05, city: 0.01 }, // of what a place has, a day, spent in the town its food goes to, or in all the towns that bring something to the city
  STOLEN = 0.1; // of what a gang has, a day: spent in the nearest town, on whoever asks no questions

export class Purses {
  constructor(trade) {
    this.trade = trade;
  }
  begin() {
    const { set, s } = this.trade;
    for (const n of set.nodes) s.nodes[n.id].coin = Math.round(HEAD[n.kind] * s.nodes[n.id].folk);
  }
  of(id) {
    return this.trade.s.nodes[id]?.coin ?? 0;
  }
  // Out of the purse of a place, as much as there is. Says how much that was.
  take(id, n) {
    const N = this.trade.s.nodes[id],
      had = Math.max(0, Math.min(n, N?.coin ?? 0));
    if (N) N.coin -= had;
    return had;
  }
  put(id, n) {
    const N = this.trade.s.nodes[id];
    if (N && n > 0) N.coin = (N.coin ?? 0) + n;
  }
  pay(from, to, n) {
    const had = this.take(from, n);
    this.put(to, had);
    return had;
  }
  // How well off a place is: coin for each of them, where 1 is what they had when the world began.
  ease(n) {
    const N = this.trade.s.nodes[n.id];
    return N?.folk > 1 ? (N.coin ?? 0) / (HEAD[n.kind] * N.folk) : 0;
  }
  // ---- carts
  // What a town owes to its city since it last sent something goes along.
  sets(p) {
    const { trade } = this,
      { s, node } = trade,
      N = s.nodes[p.from];
    if (node[p.from].kind !== 'town' || node[p.to].kind !== 'city') return;
    const days = Math.min(20, trade.day - (N.paid ?? trade.day - 8));
    N.paid = trade.day;
    p.coin = this.take(p.from, N.coin * Math.min(0.5, DUES * days * (0.6 + 0.8 * this.#greed(N.side))));
  }
  #greed(side) {
    return this.trade.courts[side]?.will('coin')?.greed ?? 0.5;
  }
  // got: what they have been brought; wares: what goes home on the cart instead. Nobody is paid with coin that is not there.
  sold(p, got, wares) {
    if (p.coin) this.put(p.to, p.coin);
    const worth = Object.keys(got).reduce((n, k) => n + got[k] * WORTH[k], 0) - wares * WORTH.wares;
    p.coin = worth > 0 ? this.take(p.to, worth) : 0;
    if (worth < 0) this.pay(p.from, p.to, -worth);
  }
  home(p, id) {
    if (p.coin) this.put(id, p.coin);
    p.coin = 0;
  }
  won(won, lost) {
    if (lost.coin) won.coin = (won.coin ?? 0) + lost.coin;
    lost.coin = 0;
  }
  // ---- every day
  dawn() {
    const { s, set } = this.trade;
    for (const n of set.nodes) if (n.kind === 'farm' && n.to) this.pay(n.id, n.to, this.of(n.id) * OUT.farm);
    for (const id in set.sides) {
      const { seat } = set.sides[id],
        towns = set.nodes.filter(
          n => n.kind === 'town' && s.nodes[n.id].side === id && s.nodes[n.id].folk > 5,
        ),
        spent = (this.of(seat) * OUT.city) / Math.max(1, towns.length);
      for (const n of towns) this.pay(seat, n.id, spent);
    }
    for (const g of s.gangs) {
      if (!(g.coin > 0)) continue;
      const n = g.coin * STOLEN,
        near = this.trade.nearNode(g, q => q.kind === 'town' && s.nodes[q.id].folk > 5);
      if (!near) continue;
      g.coin -= n;
      g.loot += n * 0.3; // bread for half of it, and the rest for keeping quiet
      this.put(near.id, n);
    }
  }
  // Everything there is, wherever it is: for tests. What the people of a game have at home it does not know.
  get all() {
    const { s } = this.trade,
      sum = l => l.reduce((n, o) => n + (o.coin ?? 0), 0);
    return sum(Object.values(s.nodes)) + sum(s.parties) + sum(s.gangs) + sum(Object.values(s.nodes).flatMap(N => N.edge?.homes ?? [])) + sum(s.pedlars?.list ?? []); // prettier-ignore
  }
}
