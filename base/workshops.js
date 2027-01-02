// Houses of work in a city, and what they need brought to them: a brewhouse, a tavern, a smithy, a stable. Each has a store of its own that runs down as it
// is used and is filled again by loads, which really leave one place and reach another an hour later on somebody's back. When a load does not come, there is
// no beer, or the forge is cold. Everything comes out of what the city has (trade.js: food, wood, iron) and is part of what the city uses up anyway, so a
// city with a tavern eats no more than one without. The tavern's guests are in tavern.js.
// Plain data in N.works, made when it is first asked for; chance from the stream 'works'.
//   store   { brewhouse: { grain, wood, casks, brew: [day when a brew is ready, ...] }, tavern: { casks, beer (mugs in the open cask), food, wood, coin },
//             smithy: { iron, charcoal, coin, shelf: { name: how many }, doing: { what, left } }, stable: { hay, coin } }
//   loads   [{ id, what, n, from, to, by: which of the city's carriers, or a name for whoever else carries it, out: day, there: day, taken: whether it has left, you }]
//   got     { tavern: day of the last load, ... }
import { Tavern } from './tavern.js';
import { Pupils } from './pupils.js';
import { Pit } from './pit.js';
import { School } from './school.js';

// What a smith can make: how much iron it takes, what it costs, and who it is for. want: how many of them are on the shelf when nothing is lacking.
export const RECIPES = {
  sickle: { iron: 0.5, coin: 3, want: 3, folk: 1 },
  hoe: { iron: 0.6, coin: 4, want: 3, folk: 1 },
  axe: { iron: 1, coin: 6, want: 3, folk: 0.8 },
  pot: { iron: 1.2, coin: 7, want: 2, folk: 0.6 },
  dagger: { iron: 0.5, coin: 7, want: 3, folk: 0.25 },
  spear: { iron: 0.6, coin: 10, want: 3, folk: 0.12 },
  shield: { iron: 0.7, coin: 12, want: 2, folk: 0.08 },
  mace: { iron: 1.2, coin: 17, want: 2, folk: 0.03 },
  helmet: { iron: 1.4, coin: 14, want: 2, folk: 0.08 },
  sword: { iron: 1.4, coin: 20, want: 2, folk: 0.08 },
  long: { iron: 2.2, coin: 36, want: 1, folk: 0.02 },
  plates: { iron: 5, coin: 42, want: 1, folk: 0.02 },
};
// What a house or a field needs, and not a fight. Where a city keeps the books of its smiths, those who buy them come from there (hinterland/js/shops.js).
export const HOUSEHOLD = ['sickle', 'hoe', 'axe', 'pot'];
const tidy = v => Math.round(v * 100) / 100,
  PACE = 2.2, // how much iron a smith and a striker get through in a day's work
  // where things come from, how much is one load, when more is asked for, and how much there is room for
  NEEDS = [
    { to: 'brewhouse', what: 'grain', from: 'granary', load: 1.6, low: 2, full: 5 },
    { to: 'brewhouse', what: 'wood', from: 'gate', load: 0.5, low: 0.5, full: 1.5 },
    { to: 'tavern', what: 'casks', from: 'brewhouse', load: 1, low: 2, full: 4 },
    { to: 'tavern', what: 'food', from: 'granary', load: 0.6, low: 0.8, full: 2 },
    { to: 'tavern', what: 'wood', from: 'gate', load: 0.3, low: 0.4, full: 1.2 },
    { to: 'smithy', what: 'iron', from: 'gate', load: 4, low: 5, full: 14 },
    { to: 'smithy', what: 'charcoal', from: 'gate', load: 1, low: 1.5, full: 4 },
    { to: 'stable', what: 'hay', from: 'gate', load: 4, low: 6, full: 16 },
  ],
  STOCK = { grain: 'food', food: 'food', wood: 'wood', charcoal: 'wood', iron: 'iron' }; // what of the city's it is made from
export const NAMES = { grain: 'grain', wood: 'firewood', casks: 'a cask of beer', food: 'bread and meat', iron: 'iron', charcoal: 'charcoal', hay: 'hay' }; // prettier-ignore

export class Works {
  // Out of whose purse people drink and buy here, and into which goes what the house spends.
  get purse() {
    return this.node;
  }
  constructor(trade, node) {
    this.trade = trade;
    this.node = node;
    const N = trade.s.nodes[node];
    this.N = N;
    this.w = N.works ??= {
      since: trade.day,
      next: 1,
      store: {
        brewhouse: { grain: 3, wood: 1, casks: 2, brew: [] },
        tavern: { casks: 2, beer: 30, food: 1.4, wood: 0.8, coin: trade.purses.take(node, 40) },
        smithy: { iron: 9, charcoal: 2.5, coin: trade.purses.take(node, 60), shelf: { sickle: 2, hoe: 2, axe: 2, pot: 1, dagger: 2, spear: 2, shield: 1, mace: 1, helmet: 1, sword: 1 }, doing: null }, // prettier-ignore
        stable: { hay: 11, coin: trade.purses.take(node, 20) },
      },
      loads: [],
      got: {},
      used: { food: 0, wood: 0, iron: 0 }, // taken out of the city's stores since the last dawn
    };
    this.own = false; // true: somebody else sees to all the carrying (wants, send, arrive)
    this.tavern = new Tavern(this);
    this.pupils = new Pupils(this); // who learns there
    this.pit = trade.node?.[node]?.pit ? new Pit(this) : null; // two people with their fists, where the set of the places says there is one
    this.school = this.pit ? new School(this) : null; // and a house that keeps fighters, which may come of it
  }
  r() {
    return this.trade.r('works');
  }
  get store() {
    return this.w.store;
  }
  get K() {
    return this.N.stock;
  }
  // What is wanted and has not been sent for: [{ to, what, from, load, short: 0..1, how badly }]. Whoever carries things in a city can see what there is to do.
  wants() {
    return NEEDS.filter(
      q => this.store[q.to][q.what] < q.low && !this.w.loads.some(l => l.to === q.to && l.what === q.what),
    ).map(q => ({ ...q, short: 1 - this.store[q.to][q.what] / q.low }));
  }
  // Is there one of it to send?
  has(q) {
    if (q.from === 'brewhouse') return this.store.brewhouse[q.what] >= q.load;
    const k = STOCK[q.what];
    return !k || this.K[k] >= q.load;
  }
  // Somebody sets out with a load, now or at a time to come. by: which carrier, or 'you'.
  send(q, by, out = this.trade.day, long = 0.05) {
    const l = {
      id: this.w.next++,
      what: q.what,
      n: q.load,
      from: q.from,
      to: q.to,
      by,
      out,
      there: out + long,
    };
    this.w.loads.push(l);
    if (out <= this.trade.day) this.#leave(l);
    return l;
  }
  // Whoever else carries it takes it up. False if there is none of it.
  lift(l) {
    if (!l.taken && !this.has({ ...l, load: l.n })) return false;
    if (!l.taken) this.#leave(l);
    return true;
  }
  #leave(l) {
    if (l.from === 'brewhouse') this.store.brewhouse[l.what] -= l.n;
    else {
      const k = STOCK[l.what];
      if (k) {
        this.K[k] -= l.n;
        this.w.used[k] += l.n;
      }
    }
    l.taken = true;
  }
  // It is there, or (home: false) it never will be.
  arrive(l, good = true) {
    const { w } = this;
    w.loads = w.loads.filter(o => o !== l);
    if (!good) return;
    this.store[l.to][l.what] = tidy(this.store[l.to][l.what] + l.n);
    w.got[l.to] = this.trade.day;
    this.on?.('load', l);
  }
  // Something is simply put into a store.
  bring(to, what, n) {
    this.arrive({ to, what, n });
  }
  // Every step of the trade's clock.
  step() {
    const { trade, w } = this,
      { day } = trade;
    for (const l of [...w.loads]) {
      if (typeof l.by !== 'number') continue; // whoever that is says when it has arrived
      if (!l.taken && day >= l.out) {
        if (this.has({ ...l, load: l.n })) this.#leave(l);
        else w.loads = w.loads.filter(o => o !== l);
      } else if (l.taken && day >= l.there) this.arrive(l);
    }
    this.tavern.step();
    this.pit?.step();
    this.school?.step();
  }
  // What of the day's use of a thing has already gone to the houses of work.
  spent(k) {
    const n = this.w.used[k];
    this.w.used[k] = 0;
    return n;
  }
  dawn(season) {
    const { store: S, w } = this,
      { day } = this.trade;
    // the brewer: three days from grain to beer
    const B = S.brewhouse,
      done = B.brew.filter(d => d <= day);
    B.brew = B.brew.filter(d => d > day);
    B.casks += done.length;
    if (B.grain >= 0.8 && B.wood >= 0.2 && B.casks + B.brew.length < 6) {
      B.grain -= 0.8;
      B.wood -= 0.2;
      B.brew.push(Math.floor(day) + 3);
    }
    // the smith: what is most lacking on the shelf, one after another, for as long as there is iron, fire and day
    this.pupils.dawn();
    this.#forge(PACE * (1 + 0.3 * this.pupils.skill('smithy')));
    const M = S.smithy;
    for (const k in RECIPES) {
      const R = RECIPES[k];
      const by = this.r();
      if (this.N.smithed !== undefined && HOUSEHOLD.includes(k)) continue;
      if (M.shelf[k] > 0 && by < R.folk * 0.55) {
        M.shelf[k]--;
        this.trade.purses.gives(this.purse, M, R.coin);
      }
    }
    // Of what comes in, most goes out again: on iron, on wages, on bread. What is left is what there is to buy with.
    if (M.coin > 140) this.trade.purses.gives(this.purse, M, -0.4 * (M.coin - 140));
    // the stable: what stands there eats, more of it in winter, when nobody can be out at grass
    const H = S.stable;
    H.hay = Math.max(0, H.hay - [1.6, 1.3, 1.6, 2.2][season]);
    // and what each will have brought today, by one of those who carry
    w.loads = w.loads.filter(l => typeof l.by !== 'number' || l.there > day - 1);
    let k = 0;
    for (const q of this.own ? [] : this.wants()) {
      if (!this.has(q)) continue;
      if (q.what === 'hay' && season === 3 && this.r() < 0.35) continue; // hay is hard to come by in winter
      const out = tidy(Math.floor(day) + 0.06 + 0.07 * k + 0.05 * this.r());
      this.send(q, 420 + ((Math.floor(day) * 7 + k * 13) % 100), out, 0.05);
      if (++k > 5) break;
    }
    this.tavern.dawn();
    this.pit?.dawn();
    this.school?.dawn();
    for (const id in S)
      for (const k in S[id]) if (k !== 'coin' && typeof S[id][k] === 'number') S[id][k] = tidy(S[id][k]);
  }
  #forge(left) {
    const M = this.store.smithy;
    for (let i = 0; i < 12 && left > 0; i++) {
      if (!M.doing) {
        let best = null,
          least = 1;
        for (const k in RECIPES) {
          const v = (M.shelf[k] ?? 0) / RECIPES[k].want + 0.02 * RECIPES[k].iron;
          if (v < least && M.iron >= RECIPES[k].iron) {
            least = v;
            best = k;
          }
        }
        if (!best) return;
        M.iron -= RECIPES[best].iron;
        M.doing = { what: best, left: RECIPES[best].iron };
      }
      const n = Math.min(left, M.doing.left, M.charcoal / 0.35);
      if (n <= 1e-6) return; // no fire
      M.charcoal -= n * 0.35;
      M.doing.left = tidy(M.doing.left - n);
      left -= n;
      if (M.doing.left <= 1e-6) {
        M.shelf[M.doing.what] = (M.shelf[M.doing.what] ?? 0) + 1;
        M.doing = null;
      }
    }
  }
  // Is there a fire in the forge?
  get hot() {
    const M = this.store.smithy;
    return M.charcoal > 0.05 && (!!M.doing || M.iron >= 0.5);
  }
  // One thing over the smith's counter. Returns whether it could be.
  buy(k) {
    const M = this.store.smithy;
    if (!(M.shelf[k] > 0)) return false;
    M.shelf[k]--;
    M.coin += RECIPES[k].coin;
    return true;
  }
  sell(k, coin) {
    const M = this.store.smithy;
    if (M.coin < coin) return false;
    M.coin -= coin;
    M.shelf[k] = (M.shelf[k] ?? 0) + 1;
    return true;
  }
}
