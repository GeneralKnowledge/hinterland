// What every life that is lived by some work has in common (farmer.js and the others): the work itself takes time out of the day, teaches, and wears out a tool; what is
// sold is paid for with coin somebody has; the tools come out of the iron a town has; every season there is a reckoning; those at home say what they have heard; and one
// can give it up, and then it goes on without one or stands empty. The rules are base/livelihood.js, and no trade has others of its own. A life that works has
//   s.w      the livelihood, as base/livelihood.js has it
//   craft    what it is called in the book of what people have learned
//   market   the town (or city) where it buys and sells: a node of base/trade.js
//   over()   it has been given up: what becomes of the place. Gives [line] for the page that says so
import { TOOLS, earns, edge, good, reckoning, spends, step, STEPS, turns, worked } from 'base/livelihood.js';
import { price } from './goods.js';
import { D } from '../asking.js';

export const TIME = 0.0055, // of a day, for a piece of work
  n1 = (n, one, many = one + 's') => (n === 1 ? `one ${one}` : `${n} ${many}`),
  cap = s => s[0].toUpperCase() + s.slice(1),
  { floor, min, max, hypot, round, ceil } = Math;

export class Worker {
  constructor(g, s) {
    Object.assign(this, { g, s, kind: s.kind, wait: 0, quiet: 0 });
  }
  get name() {
    return this.s.name;
  }
  get trade() {
    return this.g.roads.trade;
  }
  get craft() {
    return this.s.w.craft;
  }
  // Where they stand with something to sell: any town and any city buys, at its own price. Null on the road.
  get here() {
    const { st } = this.g,
      n = this.trade.nearNode(st, n => n.kind !== 'farm');
    if (!n || D(n, st) > 400) return null;
    const at = this.store(n);
    return D(at, st) < at.r ? n : null;
  }
  get N() {
    return this.trade.s.nodes[this.market.id];
  }
  get side() {
    return this.N.side;
  }
  get day() {
    return floor(this.g.date());
  }
  get bag() {
    return this.g.st.bag;
  }
  // ---- the work
  good(tool) {
    return good(this.s.w, this.trade, tool) * (0.8 + 0.2 * (this.g.wants?.arms ?? 1));
  }
  // One piece of it: somebody bends down, the sun moves on, and they know a little more. False while they are still at the last one.
  works(move, tool, { rate = 1.4, time = TIME, arms = false } = {}) {
    const { g } = this;
    if (g.one.act) return false;
    g.one.play(move, { rate, arms });
    g.st.T += time;
    const o = worked(this.s.w, this.trade, tool);
    this.s.did = this.day;
    if (o.broke) g.hint(o.broke, 7);
    else if (o.better) g.hint(o.better, 7);
    return true;
  }
  // ---- coin
  earn(what, n) {
    this.bag.coin += n;
    earns(this.s.w, what, n);
    return n;
  }
  spend(what, n) {
    this.bag.coin -= n;
    spends(this.s.w, what, n);
    return n;
  }
  // Something to sell to a place. It pays no more than it has, and what it buys is there from then on. Gives [whole coins, f: do it].
  offers(k, n, what, worth = 1, market = this.here ?? this.market) {
    const N = this.trade.s.nodes[market.id];
    let v = 0;
    for (let i = 0; i < n; i++) v += price(market, N, k, i + 1);
    const coin = floor(min(0.92 * v * worth, N.coin ?? 0));
    return [coin, () => {
      const had = this.trade.purses.coins(market.id, coin);
      N.stock[k] = (N.stock[k] ?? 0) + n;
      return this.earn(what, had);
    }]; // prettier-ignore
  }
  buys(k, n, what, worth = 1, market = this.here ?? this.market) {
    const N = this.trade.s.nodes[market.id];
    let v = 0;
    for (let i = 0; i < n; i++) v += price(market, N, k, -i);
    const coin = max(1, ceil(1.08 * v * worth));
    return [coin, () => {
      this.trade.purses.put(market.id, this.spend(what, coin));
      N.stock[k] = max(0, N.stock[k] - n);
      return coin;
    }]; // prettier-ignore
  }
  // What a smith or a joiner there can do about the tools: [[label, f]].
  mending() {
    const { bag, trade } = this,
      market = this.here ?? this.market,
      N = trade.s.nodes[market.id],
      { tools } = this.s.w,
      l = [];
    for (const k in tools) {
      const T = TOOLS[k],
        broken = tools[k] <= 0,
        coin = broken ? T.coin : T.mend,
        iron = T.iron * (broken ? 1 : 0.3);
      if (tools[k] > 0.7 || bag.coin < coin) continue;
      if ((N.stock.iron ?? 0) < iron) {
        l.push([`Have ${T.one} ${broken ? 'made' : 'mended'}`, () => 'With what? There is no iron in the place. Ask again when a cart has been.']); // prettier-ignore
        continue;
      }
      l.push([broken ? `Buy ${T.one}, ${coin} coin` : `Have ${T.one.replace(/^an? /, 'your ')} put right, ${coin} coin`, () => {
        N.stock.iron -= iron;
        trade.purses.put(market.id, this.spend('tools', coin));
        tools[k] = 1;
        return broken ? 'That one is new. Do not leave it in the wet.' : 'There. You could shave with it, if you had the nerve.';
      }]); // prettier-ignore
    }
    return l;
  }
  tools() {
    return Object.entries(this.s.w.tools).map(([k, v]) => `${TOOLS[k].one.replace(/^an? /, 'your ')} is ${edge(v)}`);
  }
  // Where a town keeps its food, and buys: by the store, or in its middle when it can't be seen yet.
  store(market = this.market) {
    const { g } = this,
      h = g.woods.villages.find(q => hypot(q.x - market.x, q.z - market.z) < 30);
    if (market.kind === 'city') return { x: market.x, z: market.z, r: 262 }; // everywhere between its walls there is somebody who buys
    return h?.store ? { x: h.x + h.store.x, z: h.z + h.store.z, r: 9 } : { x: market.x, z: market.z, r: 14 };
  }
  // ---- what one hears
  tell(line) {
    (this.s.news ??= []).push(line);
    if (this.s.news.length > 6) this.s.news.shift();
  }
  // Who says it at home, and how near one has to be.
  teller() {
    return null;
  }
  #hear() {
    const { s, g } = this;
    if (!s.news?.length || (this.quiet -= 1) > 0 || g.crowd?.hunted) return;
    const home = D(this.home, g.st) < 30;
    if (!home) return;
    const who = this.teller(),
      line = s.news.shift();
    g.hint(who ? `${who}: “${line}”` : line, 8);
    this.quiet = 8;
  }
  // ---- the days
  daily() {}
  update(dt, how) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 1;
    const { s, day } = this;
    while ((s.day ??= day) < day) {
      s.day++;
      this.daily(s.day);
      const o = turns(s.w, s.day);
      if (o && (o.in || o.out)) this.tell(o.in >= o.out ? `The season is over. ${round(o.in - o.out)} coin more has come in than went out.` : `The season is over, and it has cost us ${round(o.out - o.in)} coin more than it brought.`); // prettier-ignore
    }
    if (how.playing) this.#hear();
  }
  // ---- giving it up
  gives() {
    const { g } = this,
      said = this.over();
    g.st.life = null;
    g.st.was = [...(g.st.was ?? []), { kind: this.s.kind, name: this.s.name, since: this.s.w.since, till: this.day }].slice(-6);
    return said;
  }
  // ---- the page about oneself
  ledger() {
    const { w } = this.s,
      v = this.trade.lives.knows(w.who)[w.craft] ?? 0,
      t = this.tools();
    return [
      ...reckoning(w),
      `At the work you are ${STEPS[step(v)][1]}.${t.length ? ` ${cap(t.join(', and '))}.` : ''}`,
      ...(w.owes >= 1 ? [`You owe ${ceil(w.owes)} coin.`] : []),
    ];
  }
  end() {}
}
