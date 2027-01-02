// Everybody who belongs to somebody else, whoever that is: the breadfolk and the bound of a great house in a city (bound.js), and those who work the strips of sworn brothers (serfs.js).
// It is one and the same thing to those it happens to: bread and a roof for their work, no coin, and they may not leave. So there is one door to it for whoever asks, pays or hands
// somebody over, and nobody else needs to know which of the two it is. Nothing is kept here: who belongs to a house is written with their household, who to an order in its seat.
//   add(name, at)  whoever else keeps such people: at.of(id) => { id, side, name, node, word, faith, hue, price, pay(n) } or null. pay: coin for them, into the chest of whoever they belong to
//   lords()        everybody who has people: [{ kind: 'house' | 'order', id, side, name, node, coin, word, faith, hue }]: what they are called, believe and wear: bonds.js
//   of(id)         whom somebody belongs to, by their name in the book: such a lord, and price: what it costs to let them go; or null
//   leads(id, how) they walk out with whoever is playing (brought.js), 'bought': for that price, which is the caller's to take out of the purse; 'ran': without asking
//   pays(m, L), sells(m, L)   what L would give for one who walks with them, and it is done. Nobody under GROWN (brought.js), whoever asks
import { YEAR } from './world.js';
import { SEAT } from './serfs.js';
import { because } from './ledger.js';
import { WORDS, hue } from './bonds.js';

const { floor, min } = Math;
export class Belongs {
  constructor(trade) {
    this.trade = trade;
    this.more = new Map();
  }
  add(name, at) {
    this.more.set(name, at);
  }
  #order(o) {
    const h = this.trade.sworn.serfs.house(o);
    return h && { kind: 'order', id: o.id, side: null, name: o.name, node: o.seat.node, coin: h.coin, word: o.seat.word ?? WORDS[+(o.seat.hard > 0.5)], faith: o.seat.faith ?? 0.2, hue: hue(o.id), price: SEAT.price }; // prettier-ignore
  }
  #house(side, h) {
    const C = this.trade.courts[side];
    return { kind: 'house', id: h.id, side, name: `the house of ${h.name}`, node: C.seat, coin: h.coin, word: C.bound.s.word, faith: C.bound.s.faith ?? 0.2, hue: hue(h.id) }; // prettier-ignore
  }
  lords() {
    const { trade } = this;
    return [
      ...trade.sworn.serfs.seats.map(o => this.#order(o)).filter(Boolean),
      ...trade.sides.flatMap(side => (trade.courts[side]?.bound.crowd ? trade.courts[side].houses.map(h => this.#house(side, h)) : [])), // prettier-ignore
    ];
  }
  #at(id) {
    for (const side of this.trade.sides) {
      const B = this.trade.courts[side]?.bound,
        h = B?.crowd && B.lord(id);
      if (h) return { B, side, h };
    }
    return null;
  }
  of(id) {
    const q = this.trade.sworn.serfs.who(id);
    if (q) return this.#order(q[0]) || null;
    for (const at of this.more.values()) {
      const L = at.of(id);
      if (L) return { kind: 'house', ...L };
    }
    const o = this.#at(id);
    return o && { ...this.#house(o.side, o.h), price: o.B.alone(id), pay: n => (o.h.coin += n) };
  }
  // Somebody of a city leaves those they live with there, and nobody else of them is let go.
  leads(id, how) {
    const { trade } = this,
      { brought } = trade,
      q = trade.sworn.serfs.who(id);
    if (!brought.room) return null;
    if (q) return trade.sworn.serfs.leads(...q, how);
    const L = this.of(id),
      p = L && trade.residents.person(id);
    if (!p || p.gone || p.years < 14 || !L.price) return null;
    const { years, name, node } = p,
      man = trade.man(1, { n: name }),
      ran = how === 'ran';
    if (!trade.residents.lets(p, man.i, 'along')) return null;
    if (!ran) L.pay(L.price);
    const e = ran
      ? trade.note('ran from their lord', trade.node[node], { by: man.i, name, ...trade.residents.soul(man), to: L.side, of: L.name.replace(/^the house of /, ''), n: 1, helped: 'you', w: 1 }) // prettier-ignore
      : trade.note('was bought free', trade.node[node], { by: 'you', to: man.i, name, ...trade.residents.soul(man), of: L.name, node, n: L.price, how: 'along', w: 2 }); // prettier-ignore
    trade.lives.happened({ who: [man.i], thing: 'you', living: 1, did: ran ? 'led away by' : 'bought free by', good: 0.7, relief: 0.6, place: trade.node[node].name }); // prettier-ignore
    return brought.takes({ i: man.i, n: man.n, born: floor(trade.day - years * YEAR), from: node, how, e: e?.id }); // prettier-ignore
  }
  pays(m, L) {
    const { trade } = this;
    if (!L || !trade.brought.grown(m)) return 0;
    if (L.kind === 'house') return min(SEAT.pays[0], floor(L.coin / 2));
    const o = trade.sworn.of(L.id);
    return o?.seat && o.seat.serfs.length < SEAT.most ? min(trade.sworn.serfs.pays(o, m), floor(L.coin)) : 0;
  }
  sells(m, L) {
    const { trade } = this,
      n = this.pays(m, L);
    if (n < 1) return null;
    if (L.kind === 'order') return trade.brought.sells(m, trade.sworn.of(L.id), n) && n;
    const B = trade.courts[L.side].bound,
      h = B.court.c.houses[L.id],
      knew = m.said === 'bound';
    if (!h || !B.crowd) return null;
    const q = trade.brought.enters(m, L.node, 'bound', { street: { how: 'bound', lord: L.id } });
    if (!q) return null;
    h.coin -= n;
    trade.note('was sold to them', trade.node[L.node], { by: 'you', to: q.id, name: m.n, soul: q.id, what: L.name, node: L.node, how: knew ? 'knew' : 'did not know', n, w: knew ? 1 : 2, why: because(m.e) }); // prettier-ignore
    trade.brought.sold(q.id, knew, m.n, L.node);
    return n;
  }
}
