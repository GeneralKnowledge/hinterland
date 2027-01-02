// Whatever the traveller pays has somebody, and whatever they are given is somebody's. Most of those who sell to them or thank them do not say so: a stall, a
// porter's hire, a reward. So every hour all the coin of the land is counted (base/purses.js: none is made and none is lost). What is missing since they spent
// something is with those who live where they are, and what is too much came out of the purse of that place.
//   till.all   every coin there is, in coin
//   till.goes()   by the clock (living.js)
import { PENCE } from './street/rules.js';

const { abs, hypot, min, sign } = Math,
  sum = l => l.reduce((n, o) => n + (o?.coin ?? 0), 0);
export class Till {
  constructor(g) {
    this.g = g;
    this.was = null; // { all, bag } the last time
  }
  get all() {
    const { g } = this;
    let n = g.roads.trade.purses.all + (g.st.bag.coin ?? 0);
    for (const o of Object.values(g.ledger.s.made)) for (const p of o.has ?? []) n += p.holds?.coin ?? 0; // in their chest (ownroom.js)
    for (const A of Object.values(g.farms.life.s?.at ?? {})) n += (A.purse ?? 0) + sum(A.homes);
    for (const { street } of g.cities) {
      const s = street?.street?.s;
      if (s) n += (sum(Object.values(s.houses)) + (s.chest ?? 0) + (s.guild?.box ?? 0) + sum(s.sealed ?? []) + Object.values(s.people).reduce((n, p) => n + (p?.learns?.saves ?? 0), 0)) / PENCE; // prettier-ignore
    }
    // the wagons of the valley and the desert, and the places there that no cart of the map comes to
    for (const { s, books } of g.countryfolk.towns)
      n += sum(s.parties) + sum(Object.keys(s.places).filter(id => !books[id]).map(id => s.places[id])); // prettier-ignore
    return n + (g.village?.L?.coin() ?? 0);
  }
  goes() {
    const { g, was } = this,
      bag = g.st.bag.coin ?? 0,
      { all } = this;
    if (was?.of === g.roads.trade.s && was.bag !== bag) {
      const spent = was.bag - bag,
        lost = was.all - all,
        n = sign(lost) === sign(spent) ? min(abs(lost), abs(spent)) : 0,
        at = n >= 0.5 && this.#near();
      if (at) lost > 0 ? g.roads.trade.purses.put(at, n) : g.roads.trade.purses.take(at, n);
    }
    this.was = { of: g.roads.trade.s, all, bag }; // what has just been put right is counted already
  }
  #near() {
    const { st, roads } = this.g;
    let best = null,
      d = 1e9;
    for (const n of roads.trade.set.nodes) {
      const e = hypot(n.x - st.x, n.z - st.z);
      if (e < d) ((d = e), (best = n.id));
    }
    return best;
  }
}
