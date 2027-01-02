// What every life that is lived by some work has in common (farmer.js and the others): the work itself takes time out of the day, teaches, and wears out a tool; what is
// sold is paid for with coin somebody has; the tools come out of the iron a town has; every season there is a reckoning; those at home say what they have heard; and one
// can give it up, and then it goes on without one or stands empty. The rules are base/livelihood.js, and no trade has others of its own. A life that works has
//   s.w      the livelihood, as base/livelihood.js has it
//   craft    what it is called in the book of what people have learned
//   market   the town (or city) where it buys and sells: a node of base/trade.js
//   over()   it has been given up: what becomes of the place. Gives [line] for the page that says so
import { follows } from 'base/succession.js';
import { Parley } from 'base/parley.js';
import { YEAR } from 'base/world.js';
import {
  TOOLS,
  dues,
  earns,
  eats,
  edge,
  good,
  reckoning,
  settles,
  spends,
  step,
  STEPS,
  turns,
  worked,
} from 'base/livelihood.js';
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
  // Whoever lives where they work carries nothing on their back.
  get light() {
    return D(this.home, this.g.st) < 300;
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
    if (move) g.one.play(move, { rate, arms });
    g.st.T += time;
    this.learned(1, tool);
    return true;
  }
  learned(n, tool) {
    const o = worked(this.s.w, this.trade, tool, n);
    this.s.did = this.day;
    if (o.broke ?? o.better) this.g.hint(o.broke ?? o.better, 7);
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
  // Something falls due to whoever rules there, and is paid in the town.
  falls(n) {
    dues(this.s.w, n);
  }
  pays(n, what) {
    const { trade } = this,
      paid = settles(this.s.w, n);
    trade.purses.put(trade.set.sides[this.side].seat, this.spend(what, ceil(paid)));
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
    return Object.entries(this.s.w.tools).map(
      ([k, v]) =>
        `${TOOLS[k].one.replace(/^an? /, 'your ')} ${/ and a |s$/.test(TOOLS[k].one) ? 'are' : 'is'} ${edge(v)}`,
    );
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
    g.st.was = [
      ...(g.st.was ?? []),
      { kind: this.s.kind, name: this.s.name, since: this.s.w.since, till: this.day },
    ].slice(-6);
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

// A life with a house of its own, where nobody else keeps the book of who lives there and what they eat (js/homesteads/life.js does for farms). Whoever lives there came off the
// road (base/residents.js): they are people of the world with a past, they eat what is brought home, learn what they see done, and go when there is nothing on the table for too long.
//   s.house   { larder: days of food for one, wood, cold, folk: [{ mind, name, sex, born, since }] }
//   homely()  what the place is called, 'the hut'
const EAT = 0.5, // of a loaf or a piece of meat, each of them, a day
  BURNS = 0.34,
  ROOM = 3, // who can live there besides
  KNOWS = 0.8; // from here on somebody wants a place of their own
export class Housed extends Worker {
  static house = () => ({ larder: 3, wood: 3, cold: 0, folk: [] });
  get house() {
    return (this.s.house ??= Housed.house());
  }
  get folk() {
    return this.house.folk;
  }
  age(p) {
    return (this.day - p.born) / YEAR;
  }
  knows(p) {
    return this.trade.lives.knows(p.mind)[this.craft] ?? 0;
  }
  teller() {
    return this.folk[0]?.name ?? null;
  }
  // Is there somebody on the road who would come? They are asked where the roads meet, so in the town.
  asks(from = 11, to = 34) {
    const { trade, market, day } = this,
      m = this.folk.length < ROOM && trade.residents.comes(market.id, { most: 1, fits: m => m.folk.every(p => (day - p.born) / YEAR >= from && (day - p.born) / YEAR <= to) }); // prettier-ignore
    if (!m) return null;
    const [q] = m.folk,
      p = { mind: q.mind, name: q.name, sex: q.sex, hues: q.hues, born: q.born, since: day, from: m.from };
    this.folk.push(p);
    this.house.larder += m.coin > 2 ? 1 : 0;
    trade.purses.put(market.id, m.coin);
    return p;
  }
  // One of them goes, with what they know: to whoever wants somebody like that.
  sends(p, why) {
    this.house.folk = this.folk.filter(q => q !== p);
    this.trade.residents.leaves({ from: this.market.id, why, coin: 0, folk: [{ name: p.name, sex: p.sex, hues: p.hues, age: this.age(p), mind: p.mind }] }); // prettier-ignore
  }
  daily(day) {
    const { house, trade, s } = this,
      n = house.folk.length * EAT,
      had = min(house.larder, n),
      u = (((day % YEAR) + YEAR) % YEAR) / YEAR;
    house.larder = round(1e3 * (house.larder - had)) / 1e3;
    const lean = eats(s.w, n, had);
    if (house.folk.length && lean === 2)
      this.tell('There is nothing in the larder. I have looked behind everything.');
    if (house.folk.length && lean > 5) {
      const p = house.folk.at(-1);
      this.sends(p, 'hunger');
      this.tell(`${p.name} has gone. Nobody can live on air, they said, and I had no answer to that.`);
      s.w.lean = 2;
    }
    if (u > 0.78 || u < 0.06) {
      if (house.wood > 0) ((house.wood = max(0, house.wood - BURNS)), (house.cold = 0));
      else if (++house.cold % 4 === 1 && house.folk.length) this.tell('There is no wood. One can see one’s breath at the table.'); // prettier-ignore
    } else house.cold = 0;
    if ((s.did ?? -9) >= day - 2)
      for (const p of house.folk) if (this.age(p) >= 11) trade.lives.learns(p.mind, this.craft, 0.006);
    const ready = house.folk.find(p => this.knows(p) >= KNOWS && this.age(p) > 18 && day - p.since > YEAR);
    if (ready && day % 24 === 5 && s.stays !== ready.mind) {
      // whoever has been asked to share it stays
      this.sends(ready, 'work');
      this.tell(`${ready.name} can do it as well as you now, and has gone to do it somewhere else. It was always going to be like that.`); // prettier-ignore
    }
  }
  // Who goes on with it, by the one rule for that; the rest take to the road.
  heir() {
    const v = this.trade,
      l = this.folk.map(p => ({ p, as: this.s.stays === p.mind ? 'partner' : 'apprentice', skill: this.knows(p), age: this.age(p) })), // prettier-ignore
      to = follows(l, { custom: 0.8, r: () => v.r('livelihoods') })?.p ?? null;
    for (const p of [...this.folk]) if (p !== to) this.sends(p, 'work');
    this.house.folk = [];
    return to;
  }
  eatsHere(quiet) {
    const { g, house } = this;
    if (house.larder < EAT)
      return quiet || g.hint('The larder is empty. Something will have to be put in it first.', 5);
    house.larder -= EAT;
    g.wants.eats(0.9, true);
    if (!quiet) g.hint('You eat at your own table. It does not take long, and it is warm.', 4);
  }
  // What is in reach at the door of it.
  atDoor(st, { d = 0.8, sleeps = true } = {}) {
    const { g, house } = this,
      l = [];
    l.push({ d: d + 0.4, label: `See to ${this.homely()}`, stay: true, act: () => this.opens() });
    if ((g.wants?.hungry ?? 0) > 0.14 && house.larder >= EAT) l.push({ d, label: 'Go in and eat', act: () => this.eatsHere() }); // prettier-ignore
    if (sleeps && g.date() % 1 > 0.5) l.push({ d: d - 0.1, label: 'Go in and sleep', act: () => (this.eatsHere(true), g.sleep(true, this.morning()), house.cold > 0 && (g.wants.w.chill = 0.5)) }); // prettier-ignore
    return l;
  }
  morning() {
    return 'Morning.';
  }
  opens() {
    const { g } = this;
    this.sheet ??= new Parley({
      title: () => cap(this.homely()),
      onShut: () => g.shell.play(),
      lines: () => this.page(),
    });
    this.said = null;
    this.sure = false;
    g.shell.aside(this.sheet);
  }
  // own: what the trade has to say and do, in the same lines
  own() {
    return [];
  }
  page() {
    const { g, house, bag, s } = this,
      l = [],
      say = (text, small) => l.push({ text, ...(small && { small }) }),
      does = (label, f) => l.push({ act: [label, () => ((this.said = f() ?? null), g.shell.sheet === this.sheet && this.sheet.start())] }); // prettier-ignore
    say(this.said ?? this.greets(), `Food in the larder for ${n1(floor(house.larder / (EAT * (1 + house.folk.length))), 'day')}, wood for ${n1(floor(house.wood / BURNS), 'night')}.`); // prettier-ignore
    this.said = null;
    this.own(l, say, does);
    l.push({ head: 'The house' });
    if (bag.food >= 1) {
      const n = min(floor(bag.food), 6);
      does(`Put ${n} of your food in the larder`, () => ((bag.food -= n), (house.larder += n), 'It looks like more, once it is on a shelf.')); // prettier-ignore
    }
    if (bag.wood >= 1) {
      const n = floor(bag.wood);
      does(`Stack your wood, ${n} of it`, () => ((bag.wood -= n), (house.wood += n), house.wood > 8 ? 'That is a winter.' : 'It is a beginning.')); // prettier-ignore
    }
    if (house.larder >= 1)
      does('Take food along, for a day', () => ((house.larder -= 1), (bag.food += 1), null));
    if (house.folk.length) {
      l.push({ head: 'Who lives here' });
      for (const p of house.folk) {
        const v = this.knows(p);
        say(`${p.name}, ${floor(this.age(p))} years old. ${p.from && this.trade.node[p.from] ? `From ${this.trade.node[p.from].name}. ` : ''}At the work ${STEPS[step(v)][1]}.`); // prettier-ignore
        if (v >= 0.55 && !s.stays) does(`Ask ${p.name} to share it with you, as an equal`, () => ((s.stays = p.mind), `${p.name} says nothing for a while, and then asks which half.`)); // prettier-ignore
      }
    }
    l.push({ head: 'Leaving' });
    say(house.folk.some(p => this.knows(p) >= 0.3 && this.age(p) > 15) ? `If you went, ${house.folk.length > 1 ? 'one of the others' : house.folk[0].name} could go on with it.` : 'If you went, there is nobody here who could go on with it.'); // prettier-ignore
    if (this.sure)
      does('Yes. Go, and leave it', () => {
      const said = this.gives();
      g.shell.play();
      for (const t of said) g.hint(t, 9);
    }); // prettier-ignore
    else does('Give it up', () => ((this.sure = true), 'You would only have to say it once more.'));
    return l;
  }
}
