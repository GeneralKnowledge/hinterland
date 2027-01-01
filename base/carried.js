// Small goods that go from place to place on a cart: a barrel of fish, a sack of salt (everyday.js, `goes`). Part of trade.js. What is dear in one place
// and cheap in another is taken along by whoever drives there anyway; it is paid for out of the purses there are, it spoils on the way, and whoever robs
// the cart has it. Where something is missing because of a deed (a cart robbed, a boat lost), that deed is kept as the reason, so that whatever follows
// from the lack can name it: who pays more, who cooks something else, who walks to the next place for it.
//   p.small         { good: how many }, on a cart; p.stormed, p.late: the deed of the storm that holds it up, and for how many steps it has
//   trade.carried.short(node, good)   the deed it is short because of, or undefined
// Kept in trade.s.carried, plain data: { short: { node: { good: deed } }, dear: { node: { good: [deed, day] } } }
import { GOODS } from './everyday.js';
import { heaven } from './climate.js';
import { because } from './ledger.js';

const { min, max, floor, round } = Math,
  STEPS = 96,
  LOAD = 12, // what somebody takes along beside what they drive for
  DEAR = 2, // times what it is worth where there is enough: from there on people speak of it
  LONG = 45, // days after which nobody says any more that it is because of that
  APART = 16; // days between two times that a place says so of one good
export const GOES = () => Object.keys(GOODS).filter(g => GOODS[g].goes);

export class Carried {
  constructor(trade) {
    this.trade = trade;
  }
  get s() {
    return (this.trade.s.carried ??= { short: {}, dear: {} });
  }
  short(id, g) {
    const e = this.s.short[id]?.[g],
      c = e && this.trade.ledger?.get(e);
    return c && this.trade.day - c.day < LONG ? e : undefined;
  }
  // g does not come to a place, and this is why.
  lacks(id, g, e) {
    if (e) (this.s.short[id] ??= {})[g] = e;
  }
  add(p, g, n) {
    if (n > 0) (p.small ??= {})[g] = (p.small[g] ?? 0) + n;
  }
  // Days on the road between two places, for a cart.
  days(a, b, pace = 24, hours = 63) {
    const l = this.trade.route(a, b);
    return l ? l.reduce((n, [i]) => n + this.trade.ways[i].long, 0) / pace / hours : Infinity;
  }
  // Somebody sets out from `at` for `to` and has room: what is cheap here and dear there. They pay for it unless it is their own place that they set out from.
  packs(p, at, to, own = true) {
    const { needs, purses, node } = this.trade;
    if (!needs || p.small || node[to]?.kind === 'farm' || node[at]?.kind === 'farm') return;
    let room = LOAD;
    for (const g of GOES()) {
      const o = GOODS[g],
        there = needs.price(to, g),
        here = needs.price(at, g);
      if (there < here * 1.5 || (o.spoils > 0.1 && this.days(at, to) > 2)) continue;
      let n = floor(min(room, needs.count(at, g) - needs.folk(node[at]) * o.use * 7));
      if (!own) n = min(n, floor(p.coin / here));
      if (n < 3) continue;
      room -= n;
      needs.put(at, g, -n);
      if (!own) purses.put(at, this.#pays(p, n * here));
      this.add(p, g, n);
    }
  }
  #pays(p, n) {
    const had = min(p.coin ?? 0, n);
    p.coin = (p.coin ?? 0) - had;
    return had;
  }
  // They are where they wanted to go, and sell: one after the other, for less each time, as long as anybody there wants it and can pay.
  sells(p, id) {
    if (!p.small) return 0;
    const { trade } = this,
      { needs, purses, node } = trade;
    let all = 0;
    for (const g in p.small) {
      const o = GOODS[g],
        was = needs.price(id, g) / o.coin;
      let n = 0;
      while (p.small[g] >= 1) {
        const price = needs.price(id, g);
        if (price < 0.67 * o.coin && needs.full(id, g) > 2.5) break;
        if (purses.of(id) < price) break;
        purses.take(id, price);
        p.coin = (p.coin ?? 0) + price;
        needs.put(id, g, 1);
        p.small[g]--;
        n++;
      }
      all += n;
      if (n < 3) continue;
      delete this.s.short[id]?.[g];
      // they had gone without, and now there is some
      if (was >= DEAR * 0.9) trade.note('came again', node[id], { node: id, from: p.from, what: g, n, name: p.men[0]?.n, why: because(this.s.dear[id]?.[g]?.[0]), w: 0 }); // prettier-ignore
    }
    for (const g in p.small) if (p.small[g] < 1) delete p.small[g];
    return all;
  }
  // They are home: what they have bought, or could not sell, is for the place.
  home(p, id) {
    const { needs } = this.trade;
    for (const g in p.small ?? {}) {
      if (needs) needs.put(id, g, p.small[g]);
      if (p.small[g] >= 3) delete this.s.short[id]?.[g];
    }
    delete p.small;
  }
  // It is gone: a cart was robbed. Whoever waited for it goes without because of that.
  lost(p, e, by) {
    if (!p.small) return;
    const to = p.homeward ? p.from : p.to;
    for (const g in p.small) {
      this.lacks(to, g, e?.id);
      if (by) by.loot = (by.loot ?? 0) + 0.3 * p.small[g] * GOODS[g].coin; // eaten, or sold to somebody who asks nothing
    }
    delete p.small;
  }
  // ---- every quarter of an hour: fish does not keep, and nobody drives into a storm with it
  step() {
    const { trade } = this,
      { s } = trade;
    let sky = null;
    for (const p of s.parties) {
      if (!p.small || p.kind !== 'cart') continue;
      const warm = [1, 1.5, 1, 0.5][floor((trade.day % 96) / 24)];
      let n = 0;
      for (const g in p.small) {
        const k = GOODS[g].spoils * (g === 'fish' && p.firm ? 1 - 0.5 * p.firm : 1);
        if (k > 0.05) n += p.small[g] * (k / STEPS) * warm;
        p.small[g] *= 1 - (k / STEPS) * warm;
      }
      p.bad = (p.bad ?? 0) + n;
      if (p.fight) continue;
      sky ??= heaven(trade.day, s.seed);
      if (sky !== 'storm' || p.homeward) continue;
      p.wait = max(p.wait, 2);
      p.late = (p.late ?? 0) + 1;
      if (p.late === 16 && !p.stormed) {
        const at = trade.nearNode(p),
          to = trade.node[p.to];
        p.stormed = trade.note('held up', p, { node: at.id, from: p.from, to: to?.id, name: p.men[0]?.n, what: this.most(p), w: 0 })?.id; // prettier-ignore
      }
    }
  }
  most(p) {
    return Object.keys(p.small ?? {}).reduce((a, g) => ((p.small[a] ?? -1) >= p.small[g] ? a : g), undefined);
  }
  // ---- once a day: what has become dear, where it is known why
  dawn() {
    const { trade } = this,
      { needs, set } = trade;
    if (!needs) return;
    for (const n of set.nodes) {
      if (n.kind === 'farm' || trade.s.nodes[n.id].folk < 7) continue;
      for (const g of GOES()) {
        const why = this.short(n.id, g),
          D = this.s.dear[n.id]?.[g];
        if (D && trade.day - D[1] > APART) delete this.s.dear[n.id][g];
        if (D || !why || needs.price(n.id, g) < DEAR * GOODS[g].coin) continue;
        const e = trade.note('gone dear', n, { node: n.id, what: g, coin: round(needs.price(n.id, g)), why: because(why), w: 0 }); // prettier-ignore
        if (e) (this.s.dear[n.id] ??= {})[g] = [e.id, trade.day];
      }
    }
  }
  // Why somebody there pays more, or goes without: the last time it was said aloud, or else what it came of.
  cause(id, g) {
    const D = this.s.dear[id]?.[g];
    return D && this.trade.ledger?.get(D[0]) ? D[0] : this.short(id, g);
  }
}
