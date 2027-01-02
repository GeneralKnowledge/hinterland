// Those who walk with whoever is playing because they have nowhere else to be: one who has run from sworn brothers, or was bought free of them (serfs.js), or somebody from the streets who
// was told of a better place. No place keeps them while they are on the way; where they end up is for whoever leads them, and what that was they remember for good.
//   home(m)            they go back to where they are from
//   settles(m, node, how, o)   they live in a place from now on. how: 'place': somebody has found them a roof and work; 'street': they were left standing there; 'sold': for
//                      coin, at a door which is none for them (hinterland/js/street/bawdy.js)
//   sells(m, o, n)     an order has them, for so many coin. Nobody under GROWN is ever sold or left behind: it is asked here, and not only where it is offered
//   asks(p, said)      one of those who live somewhere comes along. said: 'place': they were promised a roof and work; 'bound': they know whose they will be
// Whoever is led about for too long goes home by themselves, and so does everybody whose leader has not been seen for that long.
// Kept in trade.s.brought: [{ i: their number in the book, n: name, born: a day, from: a node, day: since when, how: 'ran' | 'bought' | 'asked', of: the order they ran from, back, why, said, does, e: the deed }]
import { YEAR } from './world.js';
import { because } from './ledger.js';

const { floor } = Math;
export const GROWN = 20, // years
  MOST = 3, // who would follow one stranger at once
  LONG = 12; // days
export class Brought {
  constructor(trade) {
    this.trade = trade;
    trade.ledger?.waits?.('brought', () => this.list.map(m => m.e).filter(e => e != null));
  }
  get list() {
    return this.trade.s.brought ?? [];
  }
  get room() {
    return this.list.length < MOST;
  }
  age(m) {
    return (this.trade.day - m.born) / YEAR;
  }
  grown(m) {
    return this.age(m) >= GROWN;
  }
  takes(m) {
    (this.trade.s.brought ??= []).push({ day: floor(this.trade.day), ...m });
    return this.list.at(-1);
  }
  #parts(m) {
    this.trade.s.brought = this.list.filter(q => q !== m);
  }
  #note(kind, m, at, more) {
    const { trade } = this;
    return trade.note(kind, at, { by: 'you', to: m.i, name: m.n, ...trade.residents.soul(m), why: because(m.e), ...more }); // prettier-ignore
  }
  // What it was to them. The traveller is somebody they will know again.
  #felt(id, did, o) {
    this.trade.lives.happened({ who: [id], thing: 'you', living: 1, did, ...o });
  }
  asks(p, said, does) {
    const { trade } = this;
    if (!this.room || !p || p.gone || p.years < GROWN) return null;
    const { node } = p,
      man = trade.man(1, { n: p.name }),
      born = floor(trade.day - p.years * YEAR);
    if (!trade.residents.lets(p, man.i, 'along')) return null;
    const m = this.takes({ i: man.i, n: man.n, born, from: node, how: 'asked', said, ...(does && { does }) });
    m.e = this.#note('went along with them', m, trade.node[node], { node, how: said, w: 1 })?.id;
    return m;
  }
  // A name in a place. Whoever ran is looked for there (serfs.js).
  enters(m, node, why, o) {
    const { trade } = this,
      q = trade.residents.enters(m.i, node, { name: m.n, age: this.age(m), why, e: m.e, ...o });
    this.#parts(m);
    const own = m.of && trade.sworn.of(m.of);
    if (own?.seat) trade.sworn.serfs.hides(own, m, node, q?.id ?? null, m.e);
    return q;
  }
  home(m) {
    const { trade } = this,
      to = trade.s.nodes[m.from]?.folk > 0 ? m.from : trade.nearNode(trade.node[m.from], () => true).id,
      q = this.enters(m, to, 'set free');
    if (q && m.how !== 'asked') this.#felt(q.id, 'let go by', { good: 0.7, relief: 0.7, place: trade.node[to].name }); // prettier-ignore
    return to;
  }
  // more: what the place itself wants to know, such as which house
  settles(m, node, how, more = {}) {
    const { trade } = this,
      n = trade.node[node];
    if (how !== 'place' && !this.grown(m)) return null;
    const q = this.enters(m, node, how === 'place' ? 'work' : 'alone', more),
      e = this.#note({ place: 'found them a place', street: 'left them standing there', sold: 'sold them at a door' }[how], m, n, { node, w: how === 'street' ? 1 : 2, ...(q && { to: q.id, soul: q.id }) }); // prettier-ignore
    if (q) {
      if (how === 'place') this.#felt(q.id, 'found a place by', { good: 0.9, relief: 0.8, place: n.name });
      else if (how === 'sold') this.#felt(q.id, 'sold by', { wrong: 1, loss: 0.7, alone: 1, place: n.name });
      else this.#felt(q.id, 'left behind by', { wrong: m.said === 'bound' ? 0.3 : 0.6, loss: 0.6, alone: 1, place: n.name }); // prettier-ignore
    }
    return { q, e };
  }
  // Somebody belongs to others from now on, and had it from the traveller. Who knew what it was is not the worst off; who was told something else does not forget it.
  sold(id, knew, name, node) {
    const { trade } = this,
      place = trade.node[node].name;
    this.#felt(id, knew ? 'brought here by' : 'sold by', { loss: knew ? 0.3 : 0.8, ...(knew ? { relief: 0.4 } : { wrong: 0.9 }), place }); // prettier-ignore
    const near = knew ? [] : trade.residents.whose(id).filter(k => k.p && k.is !== 'house').map(k => k.id); // prettier-ignore
    if (near.length) trade.lives.happened({ who: near, thing: 'you', living: 1, did: 'had somebody sold by', loss: 0.6, wrong: 0.7, facts: { name } }); // prettier-ignore
  }
  sells(m, o, n) {
    const { trade } = this,
      h = trade.sworn.serfs.house(o);
    if (!this.grown(m) || !o.seat || !h || h.coin < n) return null;
    h.coin -= n;
    this.#parts(m);
    return trade.sworn.serfs.buys(o, m, n);
  }
  // Whoever they ran from has them again, and has paid nothing.
  caught(m) {
    const { sworn } = this.trade,
      o = m.of && sworn.of(m.of);
    if (!o?.seat) return;
    this.#parts(m);
    sworn.serfs.returns(o, m);
  }
  dies(m, by) {
    const { trade } = this;
    this.#parts(m);
    trade.s.dead++;
    if (trade.lives.past(m.i)) trade.residents.mourns(m.i, 'violence');
    return this.#note('died on the way with them', m, trade.node[m.from], { by, node: m.from, w: 2 });
  }
  dawn(day) {
    for (const m of [...this.list]) if (day - m.day > LONG) this.home(m);
  }
}
