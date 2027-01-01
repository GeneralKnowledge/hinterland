// What is in the pot of every house where strangers eat: the inns beside the road and the tavern of each city. Whoever cooks there buys it where they
// buy everything, out of the coin of the house, and only as long as it is worth it; when it has gone dear it is something else, and the guests hear why.
// Kept in trade.s.kitchens: { inn or city: { cook: their name, pot: a good, 'game' or 'barley', day: since when, was, e: the deed it changed for } }
import { GOODS } from './everyday.js';
import { because } from './ledger.js';

const { floor, max } = Math,
  DISHES = ['fish', 'salted fish', 'cheese'],
  WORTH = 2, // times the ordinary price: nobody would pay more for a dinner
  DAY = 2; // pieces that go into it
export class Kitchens {
  constructor(trade) {
    this.trade = trade;
  }
  get s() {
    return (this.trade.s.kitchens ??= {});
  }
  // { id, node: where it buys, at: { x, z }, name of the house, purse: { coin }, cook }
  get list() {
    const { trade } = this,
      l = (trade.inns?.list ?? []).map(i => ({ id: i.id, node: i.purse, at: i.at, house: i.name, purse: i.w.store, cook: i.w.host.name })); // prettier-ignore
    for (const id in trade.works)
      l.push({ id, node: id, at: trade.node[id], house: null, purse: trade.works[id].store.tavern });
    return l;
  }
  of(id) {
    return this.s[id] ?? null;
  }
  dawn() {
    for (const H of this.list) {
      const K = (this.s[H.id] ??= { cook: null, pot: 'barley', day: floor(this.trade.day) });
      K.cook = H.cook ?? K.cook ?? this.trade.name('kitchens');
      this.#cooks(H, K);
    }
  }
  // Is there enough of it, and is it worth it?
  #can(H, g) {
    const { needs } = this.trade;
    return needs.count(H.node, g) >= DAY + 1 && needs.price(H.node, g) <= WORTH * GOODS[g].coin && H.purse.coin >= DAY * needs.price(H.node, g); // prettier-ignore
  }
  #cooks(H, K) {
    const { trade } = this,
      { needs, carried, purses } = trade,
      day = floor(trade.day);
    // the same as yesterday while it can be had, and something better not every day
    let pot = DISHES.includes(K.pot) && this.#can(H, K.pot) ? K.pot : null;
    if (!pot || (pot !== 'fish' && day - K.day > 5)) pot = DISHES.find(g => this.#can(H, g)) ?? (trade.land.game(trade.node[H.node]) > 0.4 && (day >> 3) % 2 ? 'game' : 'barley'); // prettier-ignore
    if (DISHES.includes(pot)) {
      const cost = DAY * needs.price(H.node, pot);
      needs.put(H.node, pot, -DAY);
      H.purse.coin -= cost;
      purses.put(H.node, cost);
    }
    if (pot === K.pot) return;
    const was = K.pot,
      why = GOODS[was]?.goes && carried.cause(H.node, was);
    Object.assign(K, { pot, was, day });
    delete K.e;
    if (why && day - (K.said ?? -99) > 12) {
      K.said = day;
      K.e = trade.note('changed the pot', H.at, { node: H.node, inn: H.house ? H.id : undefined, name: K.cook, house: H.house ?? undefined, of: was, what: pot, why: because(why), w: 0 })?.id; // prettier-ignore
    }
  }
  // How long it has been what it is.
  since(id) {
    return max(0, this.trade.day - (this.s[id]?.day ?? this.trade.day));
  }
}
