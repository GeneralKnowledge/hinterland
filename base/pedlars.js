// Those who live on the road and belong nowhere: pedlars with a pack, tinkers, grinders, people with a cure for everything, and people who know what the
// sky is going to do. They go from village to village, stay a day or a few, sell what they have, and carry what they have heard to the next. No city sends
// them and nobody waits for them. A trade.js with set.pedlars has them, in s.pedlars:
//   list: [{ id, i (their number, in memory.js and as a body), name, sex, born, from, why, kind, side, coin, stock (wares), thin (days without enough),
//            at: the node where they are, came, goes (the day they leave, at dawn), or party: which one they are on the road,
//            been: { node: day }, shy: { node: until when they had better not show themselves there, and know it }, heard: [{ id of the deed, at }],
//            brew: what the cure is made of, word: what has been foretold: { day, by, rain, at }, right, wrong, robbed, driven }]
//   due:  what will come out about a cure, some days later: [{ day, at, by, name, brew }]
//   out:  { node: { id: day } } where they know by now that they were cheated, and by whom
//   told: { node: { day, by, name, ids } } what the last one of them brought in the way of news
// Nobody is born to one of these. What they are like and what has happened to them decides what they live by, and it can change.
import { YEAR } from './world.js';
import { hash } from './random.js';
import { dry, wet } from './climate.js';

const BREAD = 0.22, // what a day costs one of them
  COST = 1.9, // what a piece of ware costs in a city
  PRICE = 3, // and what is asked for it in a village
  PACK = 5, // as much as one can carry
  OLD = 61,
  RESTS = { day: 2 }, // in a city
  { max, min, floor } = Math;
// stay: how many days in one place, from and to; pay: what a village of 30 gives for a day of it, once
export const KINDS = {
  pedlar: { stay: [1, 2] },
  tinker: { stay: [2, 3], pay: 0.85 },
  grinder: { stay: [1, 2], pay: 0.75 },
  quack: { stay: [1, 2], pay: 2.2 },
  prophet: { stay: [2, 4], pay: 0.4 },
};
// What is in the bottle. out: how likely it is that they find out; sick: whether somebody is ill of it; and one or two of them really help.
export const BREWS = {
  chalk: { out: 0.55 },
  honey: { out: 0.3 },
  lead: { out: 0.95, sick: 0.5 },
  ditchwater: { out: 0.85, sick: 0.3 },
  willow: { out: 0, good: true },
};
const WHY = ['no land', 'hunger', 'debt', 'kin', 'fire', 'work'];

export class Pedlars {
  constructor(trade) {
    this.trade = trade;
  }
  get s() {
    return (this.trade.s.pedlars ??= { list: [], due: [], out: {}, told: {} });
  }
  get list() {
    return this.s.list;
  }
  r() {
    return this.trade.r('pedlars');
  }
  of(id) {
    return this.list.find(r => r.id === id);
  }
  get places() {
    return this.trade.set.nodes.filter(n => n.kind === 'town' && this.trade.s.nodes[n.id].folk > 4);
  }
  age(r) {
    return (this.trade.day - r.born) / YEAR;
  }
  // Who is at a place on a date with their things laid out: from the morning after they came until the day before they leave.
  at(node, date) {
    return this.list.filter(r => r.at === node && date > floor(r.came) && date < r.goes);
  }
  // The same, and also those who came only this afternoon.
  here(node, day) {
    return this.list.filter(r => r.at === node && day >= r.came && floor(day) < r.goes);
  }

  // Whoever plays has paid them, or has struck them.
  earns(r, n) {
    const p = this.trade.party(r.party);
    if (p) p.coin = (p.coin ?? 0) + n;
    else r.coin += n;
  }
  struck(r, dead) {
    if (dead) return this.gone(r);
    r.goes = floor(this.trade.day) + 1;
    r.shy[r.at] = r.goes + YEAR / 2;
  }
  // What they had stays where they died.
  gone(r) {
    this.s.list = this.list.filter(q => q !== r);
    if (!r.at) return;
    this.trade.purses.put(r.at, r.coin);
    const K = this.trade.s.nodes[r.at].stock;
    if (K) K.wares += r.stock;
  }

  // ---- who takes to the road
  // What somebody would live by out there, being how they are.
  #choose(i) {
    const { broods, bold, open } = this.trade.lives.temper(i),
      many = k => this.list.filter(r => r.kind === k).length,
      l = {
        pedlar: 0.75 + 0.3 * open,
        tinker: 0.8,
        grinder: 0.7,
        quack: 0.35 + 0.8 * bold - 0.35 * open,
        prophet: 0.2 + 0.8 * broods - 0.2 * bold,
      };
    return Object.keys(l).reduce((a, k) => (l[k] - 0.5 * many(k) > l[a] - 0.5 * many(a) ? k : a));
  }
  #comes(at, past = 0) {
    const { trade } = this,
      { s } = trade,
      N = s.nodes[at.id],
      m = trade.man(0, {}),
      id = s.next++;
    // Somebody from before a city's gates who has nobody left to stay for, or else one from a village.
    const alone = Object.values(trade.gates ?? {}).flatMap(G => G.homes.filter(h => h.folk.length === 1 && ['sell', 'cheat', 'carry'].includes(h.does) && G.age(h.folk[0]) > 17 && G.age(h.folk[0]) < 50).map(h => ({ G, h })))[0]; // prettier-ignore
    const r = {
      id,
      i: m.i,
      been: {},
      shy: {},
      heard: [],
      stock: 0,
      thin: 0,
      right: 0,
      wrong: 0,
      robbed: 0,
      driven: 0,
    };
    if (alone && !past && this.r() < 0.6) {
      const { G, h } = alone,
        [p] = h.folk;
      G.edge.homes = G.homes.filter(q => q !== h);
      G.edge.folk = max(0, G.edge.folk - 1);
      Object.assign(r, { name: p.name, sex: p.sex, born: p.born, coin: h.coin, from: h.from, why: h.why, at: G.id }); // prettier-ignore
      trade.lives.becomes(G.mind(p), r.i);
      if (h.does === 'cheat') r.kind = 'quack';
    } else {
      N.folk -= 1;
      const age = 19 + 26 * this.r();
      Object.assign(r, { name: m.n, sex: +(this.r() < 0.35), born: Math.round(trade.day - age * YEAR), from: at.name, at: at.id }); // prettier-ignore
      r.why = N.hunger > 0.2 ? 'hunger' : WHY[floor(this.r() * WHY.length)];
      r.coin = trade.purses.take(at.id, 4 + 6 * this.r());
      trade.lives.happened({ day: trade.day - past - 1, who: [r.i], thing: r.why === 'work' ? 'home' : r.why, did: 'left', loss: 0.4, hurt: r.why === 'hunger' ? 0.4 : 0, place: at.name, alone: 1 }); // prettier-ignore
    }
    r.side = trade.s.nodes[r.at].side;
    r.kind ??= this.#choose(r.i);
    if (r.kind === 'pedlar') r.stock = 2;
    this.#brews(r);
    r.came = trade.day;
    r.goes = floor(trade.day) + 1 + floor(2 * this.r());
    r.been[r.at] = floor(trade.day);
    this.list.push(r);
    return r;
  }
  #brews(r) {
    if (r.kind !== 'quack') return;
    const l = Object.keys(BREWS),
      { bold, open } = this.trade.lives.temper(r.i);
    r.brew = open > 0.75 && bold < 0.8 ? 'willow' : l[floor(this.r() * 4)];
  }
  // Nobody lies in bed of an evening and thinks: from tomorrow on I sell chalk. It comes of what has happened.
  #turns(r) {
    const { broods, bold, open } = this.trade.lives.temper(r.i),
      was = r.kind;
    if (r.kind !== 'prophet' && r.robbed > 0 && broods > 0.55 && this.r() < 0.02 * r.robbed)
      r.kind = 'prophet'; // whoever lived through that was meant to
    else if (
      ['pedlar', 'tinker', 'grinder'].includes(r.kind) &&
      r.thin > 5 &&
      bold - 0.4 * open > 0.3 &&
      this.r() < 0.12
    )
      r.kind = 'quack'; // prettier-ignore
    else if (r.kind === 'quack' && r.driven > 1 && this.r() < 0.06 * r.driven)
      r.kind = r.coin > 5 ? 'pedlar' : 'tinker';
    else if (r.kind === 'prophet' && r.wrong > r.right + 2 && this.r() < 0.1) r.kind = 'tinker';
    if (was === r.kind) return;
    Object.assign(r, { was, turned: floor(this.trade.day), driven: 0, robbed: 0 });
    delete r.word;
    this.#brews(r);
  }

  // ---- on the road
  // They have come to where they wanted to be, or to wherever they ran to.
  arrive(p) {
    const { trade } = this,
      r = this.of(p.rover),
      had = r?.had;
    if (!r) return false;
    if (p.stripped || (p.homeward && had && (p.coin ?? 0) < had - 1)) {
      // they were stopped on the way, and have only their life
      r.robbed++;
      trade.lives.happened({ who: [r.i], thing: 'robbers', living: 1, did: 'gave', danger: 0.8, loss: 0.6, alone: 1, place: 'on the road' }); // prettier-ignore
    }
    for (const c of p.news ?? []) trade.told(c); // and say so where they come
    p.news = null;
    r.coin = p.coin ?? 0;
    r.stock = p.load.wares ?? 0;
    p.coin = p.load.wares = 0;
    r.hp = p.men[0]?.hp;
    trade.drop(p);
    delete r.party;
    delete r.had;
    const node = trade.node[p.to] ? p.to : p.from,
      n = trade.node[node];
    r.at = node;
    r.came = trade.day;
    r.side = trade.s.nodes[node].side;
    r.been[node] = floor(trade.day);
    const next = floor(trade.day) + 1,
      [a, b] = (KINDS[r.kind] ?? RESTS).stay;
    if (n.kind === 'city') {
      r.goes = next + RESTS.day;
      if (r.kind === 'pedlar') this.#stocks(r);
    } else if (n.kind === 'farm') r.goes = next;
    else {
      r.goes = next + a + floor((b - a + 1) * this.r());
      this.#tells(r);
      if (this.s.out[node]?.[r.id] !== undefined) this.#driven(r, next);
      else if (r.kind === 'prophet') this.#foretells(r, next);
    }
    return true;
  }
  #stocks(r) {
    const { trade } = this,
      K = trade.s.nodes[r.at].stock,
      n = max(0, min(PACK - r.stock, (r.coin - 1.5) / COST, K.wares));
    K.wares -= n;
    r.stock += n;
    r.coin -= n * COST;
    trade.purses.put(r.at, n * COST);
  }
  // They have not forgotten that face. What is left of the coin goes back to those who paid it.
  #driven(r, next) {
    const { trade } = this,
      back = min(r.coin * 0.5, 4);
    r.coin -= back;
    trade.purses.put(r.at, back);
    r.goes = next;
    r.driven++;
    r.shy[r.at] = next + YEAR;
    r.chased = floor(trade.day);
    trade.lives.happened({ who: [r.i], thing: trade.node[r.at].name, did: 'ran', danger: 0.5, hurt: 0.4, loss: 0.3, place: trade.node[r.at].name, alone: 1 }); // prettier-ignore
    trade.note('chased out', trade.node[r.at], { to: r.at, name: r.name, soul: r.i, what: r.kind, w: 1 });
    delete this.s.out[r.at][r.id]; // it has been paid for
  }
  // Where to next: not far, not where they have just been, not where another of their kind is, and not where they had better not be seen.
  #next(r) {
    const { trade } = this,
      { day } = trade,
      far = n => trade.route(r.at, n.id)?.reduce((d, [i]) => d + trade.ways[i].long, 0) ?? 1e9;
    if (r.kind === 'pedlar' && r.stock < 0.8 && r.coin > 3) {
      const l = Object.values(trade.set.sides).map(o => trade.node[o.seat]).filter(n => n.id !== r.at); // prettier-ignore
      return l.reduce((a, n) => (far(n) < far(a) ? n : a), l[0]);
    }
    let best = null,
      most = -1e9;
    for (const n of this.places) {
      const d = far(n);
      if (n.id === r.at || d > 1e8 || (r.shy[n.id] ?? 0) > day) continue;
      const here = this.list.filter(q => q !== r && (q.at === n.id || trade.party(q.party)?.to === n.id)),
        v =
          1.6 * hash(r.id, floor(day), num(n.id), 2801) -
          d / 1500 +
          min(2.5, (day - (r.been[n.id] ?? day - 60)) / 16) -
          (here.length ? 0.8 : 0) -
          2 * here.filter(q => q.kind === r.kind).length +
          trade.s.nodes[n.id].folk / 60;
      if (v > most) ((most = v), (best = n));
    }
    return best;
  }
  #sets(r) {
    const { trade } = this,
      to = this.#next(r);
    if (!to) return void (r.goes = floor(trade.day) + 2);
    const p = trade.out('walker', r.side, trade.node[r.at], {
      to: to.id,
      rover: r.id,
      men: [trade.man(0, { i: r.i, n: r.name, ...(r.hp > 0 && { hp: min(1, r.hp + 0.3) }) })],
      load: { wares: r.stock },
      coin: r.coin,
    });
    if (!p) return void (r.goes = floor(trade.day) + 2);
    this.#hears(r);
    Object.assign(r, { party: p.id, left: r.at, had: r.coin, coin: 0, stock: 0 });
    delete r.at;
  }

  // ---- news
  // Whatever happened near a place in the last days is talked about there, and goes along with them.
  #hears(r) {
    const { trade } = this,
      n = trade.node[r.at],
      l = (trade.ledger?.deeds({ since: trade.day - 14, x: n.x, z: n.z, r: 1100 }, 12) ?? [])
        .filter(e => e.by !== 'you' || e.w > 1)
        .slice(0, 3);
    r.heard = [
      ...l.map(e => ({ id: e.id, at: r.at })),
      ...r.heard.filter(h => !l.some(e => e.id === h.id)),
    ].slice(0, 6);
  }
  #tells(r) {
    const ids = r.heard.filter(h => h.at !== r.at).map(h => h.id);
    if (ids.length) this.s.told[r.at] = { day: floor(this.trade.day), by: r.id, name: r.name, kind: r.kind, ids }; // prettier-ignore
  }
  // What somebody at that place has from one of them, lately: { name, kind, deeds }, or null.
  news(node) {
    const t = this.s.told[node],
      { trade } = this;
    if (!t || trade.day - t.day > 12) return null;
    const deeds = (trade.ledger?.s.deeds ?? []).filter(e => t.ids.includes(e.id));
    return deeds.length ? { ...t, deeds } : null;
  }

  // ---- foretelling
  // Nobody can do it. Whoever makes a living by it looks at the sky like everybody else, and says it louder.
  #foretells(r, day) {
    const { seed } = this.trade.s,
      now = dry(day - 1, seed),
      rain = this.r() < (now > 2 ? 0.75 : now ? 0.55 : 0.3);
    r.word = { at: r.at, day, by: day + (rain ? 2 : 1) + floor(2 * this.r()), rain };
  }
  #comesTrue(r) {
    const { trade } = this,
      { word: w } = r,
      { seed } = trade.s,
      name = trade.node[w.at].name;
    let any = false;
    for (let d = w.day; d <= w.by; d++) any ||= wet(d, seed).length > 0;
    const right = any === w.rain,
      who = (trade.residents.at(w.at) ?? []).filter(p => p.age === undefined || p.age > 12).slice(0, 5).map(p => p.id); // prettier-ignore
    delete r.word;
    r[right ? 'right' : 'wrong']++;
    r.said = { at: w.at, day: floor(trade.day), rain: w.rain, right };
    if (right && who.length)
      trade.lives.happened({ who, thing: r.name, living: 1, did: 'believed', wonder: 0.4, place: name, common: 0.3 }); // prettier-ignore
    if (!right) (this.s.out[w.at] ??= {})[r.id] = floor(trade.day);
    if (right && r.right % 3 === 0) trade.note('foretold', trade.node[w.at], { to: w.at, name: r.name, soul: r.i, what: w.rain ? 'rain' : 'dry', w: 1 }); // prettier-ignore
    if (!right && r.at === w.at) this.#driven(r, floor(trade.day) + 1);
  }

  // ---- every day
  #sells(r, date) {
    const { trade } = this,
      N = trade.s.nodes[r.at],
      n = trade.node[r.at],
      ease = min(1.5, trade.purses.ease(n)),
      many = N.folk / 30,
      day = date - floor(r.came); // the first day is the best one
    let got = 0;
    if (r.kind === 'pedlar') {
      const sold = min(r.stock, (0.75 * many * ease) / day);
      got = trade.purses.take(r.at, sold * PRICE);
      r.stock -= got / PRICE;
      N.stock.wares += got / PRICE;
    } else {
      const known = r.kind === 'prophet' ? min(3, 0.6 + 0.4 * r.right) : 1;
      got = trade.purses.take(r.at, (KINDS[r.kind].pay * many * ease * known) / day ** 0.5);
      if (r.kind === 'quack' && got > 0.2)
        this.s.due.push({ day: date + 3 + floor(6 * this.r()), at: r.at, by: r.id, i: r.i, name: r.name, brew: r.brew }); // prettier-ignore
    }
    r.coin += got;
    r.took = got;
  }
  // The days have passed after which it was supposed to work.
  #found(o) {
    const { trade } = this,
      B = BREWS[o.brew],
      name = trade.node[o.at]?.name,
      knows = id => !B.good && trade.lives.own(id).some(m => m.by === o.i && m.what === 'cheated'), // nobody buys chalk of the same one twice
      l = (trade.residents.at(o.at) ?? []).filter(p => (p.age === undefined || p.age > 12) && !knows(p.id)),
      who = l.length ? l[floor(this.r() * l.length)] : null,
      r = this.of(o.by);
    if (B.good) {
      if (who) trade.lives.happened({ who: [o.i], to: who.id, did: 'helped', living: 1, relief: 0.4, good: 0.4, place: name, facts: { name: o.name } }); // prettier-ignore
      return;
    }
    if (this.r() > B.out) return;
    if (who) trade.lives.happened({ who: [o.i], to: who.id, did: 'cheated', back: 'stood', living: 1, wrong: 0.45, loss: 0.3, hurt: B.sick ?? 0, place: name, facts: { name: o.name } }); // prettier-ignore
    if (!r || this.s.out[o.at]?.[r.id] !== undefined) return;
    (this.s.out[o.at] ??= {})[r.id] = floor(trade.day);
    trade.note('false cure', trade.node[o.at], {
      to: o.at,
      name: o.name,
      soul: o.i,
      what: B.sick ? 'sick' : 'chalk',
      w: 1,
    });
    if (r.at === o.at) this.#driven(r, floor(trade.day) + 1);
  }
  dawn() {
    const { trade, s } = this,
      day = floor(trade.day),
      { places } = this;
    if (places.length < 2) return;
    const own = places.filter(n => !n.own),
      leave = own.length ? own : places; // where somebody else writes down who lives there, nobody is taken away
    const want = max(2, Math.round(places.length / 2));
    // those who were on the road when somebody first looked, wherever they had got to
    if (!s.begun) {
      s.begun = day;
      while (this.list.length < want)
        this.#comes(leave[floor(this.r() * leave.length)], 20 + floor(90 * this.r()));
    } else if (this.list.length < want && this.r() < 0.1) {
      const sad = leave.filter(n => trade.s.nodes[n.id].hunger > 0.2 && trade.s.nodes[n.id].folk > 8),
        l = sad.length ? sad : leave.filter(n => trade.s.nodes[n.id].folk > 12);
      if (l.length) this.#comes(l[floor(this.r() * l.length)]);
    }
    s.due = s.due.filter(o => o.day > day || this.#found(o));
    for (const node in s.out)
      for (const id in s.out[node]) if (day - s.out[node][id] > 1.5 * YEAR || !this.of(+id)) delete s.out[node][id]; // prettier-ignore
    for (const r of [...this.list]) {
      if (r.word && day > r.word.by) this.#comesTrue(r);
      if (r.party) {
        // nobody has seen them since. The road keeps some of them
        if (!trade.party(r.party)) s.list = this.list.filter(q => q !== r);
        continue;
      }
      const n = trade.node[r.at];
      if (n.kind === 'town' && day - 1 > floor(r.came) && day - 1 < r.goes) this.#sells(r, day - 1);
      // bread, wherever they are; somebody gives them a bowl of soup when they cannot pay
      const eats = min(r.coin, BREAD);
      r.coin -= eats;
      trade.purses.put(r.at, eats);
      r.thin = eats < BREAD * 0.9 ? r.thin + 1 : max(0, r.thin - 2);
      if (r.hp !== undefined) r.hp = min(1, r.hp + 0.2);
      this.#turns(r);
      if (day < r.goes) continue;
      const age = this.age(r);
      // enough is enough: whoever is old, or has put enough by, or has starved long enough stays where people will have them
      if ((age > OLD || r.coin > 45 || r.thin > 25) && this.r() < 0.12) this.#stays(r);
      else this.#sets(r);
    }
    // two of them by one fire in a strange village have more to say to each other than to anybody else
    for (const r of this.list)
      for (const q of this.list)
        if (r.id < q.id && r.at && r.at === q.at && (r.met?.[q.id] ?? -99) < day - 20) {
          (r.met ??= {})[q.id] = day;
          trade.lives.happened({ who: [r.i], to: q.i, did: 'shared', back: 'shared', living: 1, relief: 0.2, good: 0.2, place: trade.node[r.at].name }); // prettier-ignore
        }
  }
  #stays(r) {
    const { trade } = this,
      wares = trade.s.nodes[r.at].stock;
    if (wares) wares.wares += r.stock;
    this.s.list = this.list.filter(q => q !== r);
    trade.residents.leaves({ from: r.at, why: this.age(r) > OLD ? 'age' : 'work', coin: r.coin, folk: [{ name: r.name, sex: r.sex, age: this.age(r), mind: r.i }] }); // prettier-ignore
  }
}
const num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);
