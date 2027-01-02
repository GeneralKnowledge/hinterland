// The people before the gates of a city, one household at a time. How many there are in all, and when somebody has their huts torn down, trade.js works out
// (N.edge); here are those of them who have a name. They came for a reason, live off whatever they can, and what happens to them there decides what they
// do next: whoever was cheated keeps away, whoever was helped helps back, whoever was driven off comes back, or goes, or takes to the wood with a grudge.
// Plain data in N.edge: asked: how many hands are still wanted this morning; homes: [{ id, day (since when), coin, thin: days without enough, does, dared: when they last cheated, caught, known (how well the foremen know them),
// waits (days in a row that nobody took them), took (the day somebody last did), pits: [the day each was filled], from, why, folk: [{ id, name, sex, born }] }]
// In the book of what happened to whom (memory.js) they are `gate:<city>:<number>`.
import { heaven } from './climate.js';
import { YEAR } from './world.js';
import { hash } from './random.js';
import { KEPT } from './memory.js';

const MOST = 14, // households by name, of each city
  BREAD = 0.22, // what a day's bread costs one of them
  SAVED = 60, // with so much a household can rent something inside
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1e6, 7);
// What they can do: pay for a day of a grown one; needs: coin before one can begin; room: how many can live off it, by how many there are in all.
export const WORK = {
  carry: { pay: 0.62, room: n => 1 + n / 45 },
  wash: { pay: 0.5, needs: 2, room: n => 1 + n / 60 },
  sell: { pay: 0.7, needs: 6, room: n => 1 + n / 40 },
  brew: { pay: 0.9, needs: 14, room: n => n / 70 },
  wood: { pay: 0.34, room: () => 5 },
  tan: { pay: 0.86, needs: 10, room: n => (n < 24 ? 0 : 1 + n / 90) }, // out here, because nobody inside can bear the smell
  hire: { pay: 0.4, room: n => 1 + n / 30 }, // stands there at dawn, and somebody comes who needs a pair of hands, or nobody
  cheat: { pay: 0.95, needs: 1, room: n => 1 + n / 80 },
  beg: { pay: 0.2, room: () => 99 },
};
export const WHY = ['no land', 'hunger', 'debt', 'kin', 'fire', 'work'];

const PITS = 4, // of one house of tanners
  LAID = 0.75 * YEAR, // days a hide lies in bark and water before it is leather
  BARK = 3, // coin for a pitful of raw hides, and the bark
  LEATHER = 17,
  // how much there is to do in and round a city for whoever has no trade, by the season: most when the harvest comes in, hardly anything under snow
  ASKED = [1, 1.2, 1.9, 0.45];

export class GateFolk {
  constructor(trade, id) {
    Object.assign(this, { trade, id });
  }
  get edge() {
    return this.trade.s.nodes[this.id].edge;
  }
  get homes() {
    return (this.edge.homes ??= []);
  }
  r() {
    return this.trade.r('gates');
  }
  mind(p) {
    return `gate:${this.id}:${p.id}`;
  }
  age(p) {
    return (this.trade.day - p.born) / YEAR;
  }
  grown(h) {
    return h.folk.filter(p => this.age(p) >= 14);
  }
  find(id) {
    for (const h of this.homes) for (const p of h.folk) if (this.mind(p) === id) return { h, p };
    return null;
  }
  // Whom they answer to, as everybody knows it.
  get ruler() {
    const C = this.trade.courts[this.trade.s.nodes[this.id].side],
      R = C && (C.regent ?? C.S.ruler);
    return R?.id ? C.mind(R) : null;
  }
  #tell(e) {
    this.trade.lives.happened({ day: this.trade.day, place: 'before the gates', keep: 7, ...e }); // so many of them, and each has only so much that weighs
  }

  // ---- who comes
  #comes(day, past = 0) {
    const { trade, edge } = this,
      m = past ? null : trade.residents.comes(this.id, { most: 5, whole: 9, out: true }),
      person = (name, sex, age) => ({
        id: (edge.next = (edge.next ?? 0) + 1),
        name,
        sex,
        born: Math.round(day - age * YEAR),
      }),
      h = {
        id: (edge.next = (edge.next ?? 0) + 1),
        day: Math.floor(day - past),
        coin: 0,
        thin: 0,
        does: null,
        folk: [],
      };
    if (m) {
      h.coin = m.coin;
      h.from = trade.node[m.from]?.name;
      h.why = m.why ?? 'work';
      for (const q of m.folk) {
        const p = person(q.name, q.sex ?? +(this.r() < 0.5), q.age);
        if (q.hues !== undefined) p.hues = q.hues;
        h.folk.push(p);
        trade.residents.settles(q, this.mind(p));
      }
      edge.folk += h.folk.length;
    } else {
      const l = trade.set.nodes.filter(n => n.kind !== 'city'),
        a = 18 + 30 * this.r(),
        n = 1 + Math.floor(4 * this.r() ** 1.4),
        sex = +(this.r() < 0.5),
        at = l[Math.floor(this.r() * l.length)];
      h.coin = trade.purses.take(at.id, 2 + 7 * this.r()); // what they had at home
      h.from = at.name;
      h.why = WHY[Math.floor(this.r() * WHY.length)];
      for (let i = 0; i < n; i++) h.folk.push(person(trade.name('folk'), i === 0 ? sex : i === 1 ? 1 - sex : +(this.r() < 0.5), i < 2 ? a + 4 * (this.r() - 0.5) : Math.max(1, (a - 18) * this.r()))); // prettier-ignore
      if (h.why !== 'work' && h.why !== 'kin') this.#tell({ day: day - past - 1, who: this.grown(h).map(p => this.mind(p)), thing: h.why, did: 'left', loss: 0.5, hurt: h.why === 'hunger' ? 0.5 : 0.1, place: h.from }); // prettier-ignore
    }
    this.homes.push(h);
    return h;
  }
  // Somebody is brought here by whoever is playing, with what they were given: a hut is soon put up. Only then; for others there is the road.
  takes(q) {
    if (!q.street) return null;
    const { edge } = this,
      next = () => (edge.next = (edge.next ?? 0) + 1),
      day = Math.floor(this.trade.day),
      p = { id: next(), name: q.name, sex: q.sex ?? +(this.r() < 0.5), born: Math.round(this.trade.day - q.age * YEAR), ...(q.hues !== undefined && { hues: q.hues }) }; // prettier-ignore
    this.homes.push({ id: next(), day, coin: q.coin, thin: 0, does: null, from: this.trade.node[q.home]?.name, why: 'work', folk: [p] }); // prettier-ignore
    edge.folk += 1;
    return this.mind(p);
  }
  // They go, each house for its own reason. to: where somebody has room for them, a node; else wherever they are wanted.
  leaves(h, why, to) {
    const { trade, edge } = this;
    edge.homes = this.homes.filter(q => q !== h);
    edge.folk = Math.max(0, edge.folk - h.folk.length);
    trade.residents.leaves({ from: this.id, why, to, coin: h.coin, folk: h.folk.map(p => ({ name: p.name, sex: p.sex, age: this.age(p), hues: p.hues, mind: this.mind(p) })) }); // prettier-ignore
  }
  dies(id) {
    const o = this.find(id);
    if (!o) return;
    const left = this.grown(o.h).filter(q => q !== o.p);
    if (left.length)
      this.#tell({ who: left.map(q => this.mind(q)), thing: o.p.name, living: 1, did: 'wept', loss: 0.9 });
    this.#without(o);
  }
  // One of a hut has to go, and the others stay; but whoever is with the wild, with robbers or under arms is kept there, and not on the road as well.
  goes(id, why) {
    const o = this.find(id);
    if (!o) return;
    if (KEPT.has(why)) this.#without(o);
    else this.leaves(o.h, why);
  }
  #without({ h, p }) {
    h.folk = h.folk.filter(q => q !== p);
    this.edge.folk = Math.max(0, this.edge.folk - 1);
    if (!h.folk.length) {
      this.edge.homes = this.homes.filter(q => q !== h);
      this.trade.purses.put(this.id, h.coin); // whoever buries them has it
    } else if (!this.grown(h).length) this.leaves(h, 'alone');
  }

  // ---- every day
  dawn() {
    const { trade, edge } = this,
      { day } = trade;
    if (!edge.homes) {
      // those who were there when somebody first looked have been there for a while
      const years = edge.since === null ? 0 : day - edge.since;
      for (let i = Math.min(MOST, Math.floor(edge.huts)); i > 0; i--)
        this.#comes(day, 1 + Math.floor(years * this.r()));
      edge.homes.sort((a, b) => a.day - b.day);
    }
    const want = Math.min(MOST, Math.floor(edge.folk / 5));
    if (this.homes.length < want && this.r() < 0.25) this.#comes(day);
    const taken = {},
      wet = ['storm', 'rain'].includes(heaven(Math.floor(day) + 0.1, trade.s.seed));
    edge.asked = (edge.folk / 42) * ASKED[Math.floor((day % YEAR) / (YEAR / 4))] * (wet ? 0.5 : 1) * (0.7 + 0.6 * this.r()); // prettier-ignore
    for (const h of [...this.homes].sort((a, b) => a.day - b.day)) this.#day(h, taken);
    // when many have gone from there, nobody asks which of them had a name
    while (this.homes.length > want + 2) this.leaves(this.homes.reduce((a, h) => (h.thin > a.thin || (h.thin === a.thin && h.day > a.day) ? h : a)), 'work'); // prettier-ignore
  }
  // What pays best for this house, of what is left, and of what they can bring themselves to do.
  #choose(h, taken) {
    const head = this.grown(h)[0],
      me = head && this.mind(head),
      { bold, open } = this.trade.lives.temper(me);
    let best = null;
    for (const k in WORK) {
      const w = WORK[k];
      if (
        (w.needs ?? 0) > h.coin + (h.does === k ? w.needs : 0) ||
        (taken[k] ?? 0) >= Math.floor(w.room(this.edge.folk))
      )
        continue;
      let v = w.pay + (h.does === k ? 0.12 : 0) + 0.25 * hash(num(me), num(k), 2417);
      if (k === 'cheat') {
        // Nobody begins with that. They do it when they are poor and bold, and stop when it has cost them something
        if (h.coin > 9 && h.does !== k) continue;
        v += 0.7 * bold - 0.6 * open - 0.55 + 0.05 * Math.min(4, h.thin) - 0.5 * (h.caught ?? 0);
        if (this.trade.day - (h.cheated ?? -99) < 60) v -= 0.6; // they know now how that feels
      }
      if (k === 'beg') v -= 0.15 * bold;
      if (k === 'tan') v += 0.4 * (h.pits?.length ? 1 : 0) - 0.3 * open; // nobody walks away from hides that are not done
      if (k === 'hire') v += 0.3 * (h.known ?? 0) - 0.03 * Math.min(8, h.waits ?? 0);
      if (k === 'wood')
        v -= this.trade.lives.marks(me).some(m => m.fear > 0.4 && /wolf|wood/.test(String(m.about)))
          ? 0.4
          : 0;
      if (v > (best?.v ?? -9)) best = { k, v };
    }
    return best?.k ?? 'beg';
  }
  #day(h, taken) {
    const { trade } = this,
      { purses } = trade,
      hands = this.grown(h);
    if (!hands.length) return this.leaves(h, 'alone');
    const does = this.#choose(h, taken);
    if (does !== h.does) {
      h.did = h.does;
      h.does = does;
      h.since = Math.floor(trade.day);
    }
    taken[does] = (taken[does] ?? 0) + 1;
    if (h.pits?.length) this.#opens(h);
    if (does === 'cheat') this.#cheats(h);
    else if (does === 'tan') this.#tans(h);
    else if (does === 'hire') this.#waits(h, hands);
    else
      h.coin += purses.take(this.id, WORK[does].pay * Math.min(2.5, hands.length) * (0.7 + 0.6 * this.r()));
    if (!this.homes.includes(h)) return;
    const costs = BREAD * h.folk.length * (1 + 2 * trade.s.nodes[this.id].hunger),
      paid = Math.min(costs, h.coin);
    h.coin -= paid;
    purses.put(this.id, paid);
    if (paid < costs * 0.8) this.#short(h);
    else h.thin = Math.max(0, h.thin - 1);
    const more = Math.max(0, h.coin - 12) * 0.05, // a pot, a blanket, a cup of beer
      kept = Math.floor((h.coin - more) * 100) / 100; // nothing is made by rounding
    purses.put(this.id, h.coin - kept);
    h.coin = kept;
    if (h.thin > 7) return this.#enough(h);
    // Enough put by, and nobody to say no: they go and live inside.
    if (h.coin > SAVED && trade.day - h.day > 48 && this.r() < 0.03) {
      this.#tell({
        who: hands.map(p => this.mind(p)),
        thing: 'the city',
        did: 'followed',
        good: 0.7,
        relief: 0.6,
      });
      trade.note('moved inside', trade.node[this.id], {
        name: hands[0].name,
        soul: this.mind(hands[0]),
        to: this.id,
        w: 1,
      });
      this.leaves(h, 'moved in', this.id);
    }
  }
  // Too little today. Somebody who has it may help, and that is not forgotten; if nobody does they go without.
  #short(h) {
    const me = this.grown(h)[0],
      { lives } = this.trade,
      near = this.homes.filter(q => q !== h && q.coin > 7 && this.grown(q).length);
    let best = null;
    for (const q of near) {
      const w = this.mind(this.grown(q)[0]),
        v =
          0.6 * lives.temper(w).open +
          0.8 * lives.feels(w, this.mind(me)) +
          (lives.marks(w).some(m => m.about === 'hunger') ? 0.25 : 0); // whoever has been hungry knows
      if (v > (best?.v ?? 0.42)) best = { q, w, v };
    }
    if (best && this.r() < 0.5) {
      const n = Math.min(3, best.q.coin * 0.3);
      best.q.coin -= n;
      h.coin += n;
      if (this.trade.day - (h.helped ?? -99) > 6) this.#tell({ who: this.grown(h).map(p => this.mind(p)), thing: best.w, living: 1, did: 'shared', good: 0.7, relief: 0.6, facts: { name: this.grown(best.q)[0].name } }); // prettier-ignore
      h.helped = Math.floor(this.trade.day);
      return;
    }
    h.thin++;
    if (h.thin === 4)
      this.#tell({
        who: this.grown(h).map(p => this.mind(p)),
        thing: 'hunger',
        did: 'held',
        hurt: 0.6,
        danger: 0.4,
      });
  }
  // What is ready is taken out and sold, whatever they live off by now.
  #opens(h) {
    const { trade } = this,
      done = h.pits.filter(d => Math.floor(trade.day) - d >= LAID);
    if (!done.length) return;
    h.pits = h.pits.filter(d => !done.includes(d));
    h.coin += trade.purses.take(this.id, LEATHER * done.length);
    trade.s.nodes[this.id].stock.wares += 2 * done.length;
  }
  // One pit after another is filled, and a good part of a year later it is leather. In between there is little coin, and the washers complain.
  #tans(h) {
    const { trade } = this,
      { purses } = trade,
      day = Math.floor(trade.day);
    h.pits ??= [];
    // the pits are filled one by one, most when the beasts are killed before winter
    const killed = Math.floor((day % YEAR) / (YEAR / 4)) === 2;
    if (
      h.pits.length < PITS &&
      h.coin > BARK + 1 &&
      !h.pits.includes(day) &&
      this.r() < (killed ? 0.3 : 0.1)
    ) {
      h.coin -= BARK;
      purses.put(this.id, BARK);
      h.pits.push(day);
    }
    h.coin += purses.take(this.id, 0.35); // scraping what others bring
    const wash = this.homes.find(q => q.does === 'wash' && this.grown(q).length);
    if (wash && this.r() < 0.02)
      this.#tell({ who: [this.mind(this.grown(h)[0])], to: this.mind(this.grown(wash)[0]), did: 'fouled', living: 1, wrong: 0.2, loss: 0.25, facts: { name: this.grown(h)[0].name } }); // prettier-ignore
  }
  // At dawn, before the gate. Whoever needs somebody takes the faces they know, and then whoever looks strong.
  #waits(h, hands) {
    const { edge, trade } = this,
      day = Math.floor(trade.day),
      known = (h.known ??= 0);
    if (edge.asked >= 0.5 && this.r() < 0.45 + 0.55 * known) {
      edge.asked -= 1;
      h.coin += trade.purses.take(this.id, 0.95 * Math.min(2, hands.length) * (0.8 + 0.4 * this.r()));
      if (h.waits > 5) this.#tell({ who: hands.map(p => this.mind(p)), thing: 'work', did: 'stood', relief: 0.5, good: 0.3 }); // prettier-ignore
      h.known = Math.min(1, known + 0.05);
      h.waits = 0;
      h.took = day;
      return;
    }
    h.known = known * 0.985;
    h.waits = (h.waits ?? 0) + 1;
    if (h.waits === 5) this.#tell({ who: hands.map(p => this.mind(p)), thing: 'work', did: 'held', hurt: 0.3, loss: 0.3, common: 0.4 }); // prettier-ignore
  }
  // They sell somebody a cure for everything, or a sack that is mostly chaff. Whoever it was remembers, and now and then the watch is standing behind them.
  #cheats(h) {
    const { trade } = this,
      me = this.grown(h)[0],
      l = this.#passing(h);
    if (!l.length) return;
    const who = l[Math.floor(this.r() * l.length)],
      n = Math.min(Math.max(0, who.coin * 0.3), 0.6 + 1.6 * this.r());
    if (n < 0.2) return;
    who.pay(-n);
    h.coin += n;
    this.edge.sour = (this.edge.sour ?? 0) + 1;
    if (this.r() < 0.35) {
      // they find out at home
      this.#tell({
        who: [this.mind(me)],
        to: who.id,
        did: 'cheated',
        back: 'stood',
        living: 1,
        wrong: 0.45,
        loss: 0.3,
        facts: { name: me.name },
      });
      if (who.h) who.h.cheated = Math.floor(trade.day);
    }
    if (this.r() > 0.07) return;
    h.caught = (h.caught ?? 0) + 1;
    const fine = h.coin * 0.6;
    h.coin -= fine;
    trade.purses.put(this.id, fine);
    this.#tell({ who: this.grown(h).map(p => this.mind(p)), thing: 'the guards', living: 1, did: 'ran', danger: 0.5, loss: 0.5, seen: 0.7, well: -0.7 }); // prettier-ignore
    trade.note('cheat caught', trade.node[this.id], {
      to: this.id,
      name: me.name,
      soul: this.mind(me),
      n: h.caught,
      w: 1,
    });
    if (h.caught > 2) this.leaves(h, 'banished');
  }
  // Somebody who can be cheated: from the farms and villages that come to that city, or from the next hut, though not by whoever they are fond of.
  #passing(h) {
    const { trade } = this,
      { residents } = trade,
      me = this.mind(this.grown(h)[0]),
      from = trade.set.nodes.filter(
        n => n.kind !== 'city' && trade.s.nodes[n.id].side === trade.s.nodes[this.id].side,
      ),
      knows = id => trade.lives.own(id).some(m => m.by === me && m.what === 'cheated'), // nobody falls for the same one twice
      l = [];
    for (let i = 0; i < 3 && from.length; i++) {
      const p = residents.at(from[Math.floor(this.r() * from.length)].id);
      if (p?.length) {
        const q = p[Math.floor(this.r() * p.length)];
        if (!knows(q.id)) l.push({ id: q.id, coin: q.coin, pay: n => (q.coin += n) });
      }
    }
    for (const q of this.homes) {
      const p = q !== h && this.grown(q)[0];
      if (p && this.r() < 0.3 && trade.lives.feels(me, this.mind(p)) < 0.1 && !knows(this.mind(p))) l.push({ id: this.mind(p), h: q, coin: q.coin, pay: n => (q.coin += n) }); // prettier-ignore
    }
    return l;
  }
  // They can't go on as they are. Where they go is what is left to them.
  #enough(h) {
    const [p] = this.grown(h),
      { bold } = this.trade.lives.temper(this.mind(p));
    h.thin = 0;
    if (h.folk.length === 1 && bold > 0.6) return this.#wild([{ h, p }], 'hunger');
    this.leaves(h, 'hunger');
  }
  // The huts are torn down. share: how many of them it is. Each house answers for itself.
  torn(share) {
    const by = this.ruler,
      { trade } = this,
      wild = [];
    let left = 0;
    for (const h of [...this.homes]) {
      if (this.r() > share + 0.1) continue;
      const hands = this.grown(h),
        [p] = hands,
        me = p && this.mind(p),
        { bold } = trade.lives.temper(me),
        years = (trade.day - h.day) / YEAR;
      this.#tell({ who: hands.map(q => this.mind(q)), thing: by ?? 'the guards', living: 1, did: bold > 0.6 ? 'stood' : bold > 0.3 ? 'held' : 'ran', loss: 0.75, danger: 0.4, came: 1, common: 0.6 }); // prettier-ignore
      h.torn = Math.floor(trade.day);
      if (h.coin > 1) {
        trade.purses.put(this.id, 0.3 * h.coin); // what was lost under it, and found by whoever cleared it away
        h.coin *= 0.7;
      }
      if (h.pits?.length > 1) this.#tell({ who: hands.map(q => this.mind(q)), thing: by ?? 'the guards', living: 1, did: 'held', loss: 0.9, wrong: 0.2, facts: { pits: h.pits.length } }); // prettier-ignore
      h.pits = [];
      // whoever has lived there for long, or has nothing else, puts it up again the week after
      if (0.35 * Math.min(2, years) + 0.5 * bold + 0.3 * this.r() > 0.85) continue;
      if (hands.length === h.folk.length && bold > 0.55) wild.push({ h, p });
      else this.leaves(h, 'driven off');
      left++;
    }
    if (wild.length > 2) this.#wild(wild, 'driven off');
    else for (const { h } of wild) this.leaves(h, 'driven off');
    return left;
  }
  // Those who take to the wood together know each other already, and have the same thing to be angry about.
  #wild(l, why) {
    const { trade, edge } = this;
    if (l.length < 3) return l.forEach(({ h }) => this.leaves(h, why));
    const n = trade.node[this.id],
      free = trade.set.lairs.filter(q => trade.s.gangs.every(g => Math.hypot(g.x - q[0], g.z - q[1]) > 500));
    if (!free.length || trade.s.gangs.length > 6) return l.forEach(({ h }) => this.leaves(h, why));
    const at = free.reduce((a, q) =>
        Math.hypot(q[0] - n.x, q[1] - n.z) < Math.hypot(a[0] - n.x, a[1] - n.z) ? q : a,
      ),
      folk = l.flatMap(({ h }) => h.folk),
      lead = l.reduce((a, o) =>
        trade.lives.temper(this.mind(o.p)).bold > trade.lives.temper(this.mind(a.p)).bold ? o : a,
      ).p,
      g = trade.joinUp(
        { x: at[0], z: at[1] },
        lead.name,
        [lead, ...folk.filter(p => p !== lead && this.age(p) >= 14)].map(p => p.name),
      );
    Object.assign(g.men[0], { tier: 2, boss: true });
    g.from = this.id;
    g.coin = l.reduce((n, { h }) => n + h.coin, 0);
    // a gang keeps its names, and what they went through goes with them
    for (const m of g.men) {
      const p = folk.find(q => q.name === m.n);
      if (p && m.i !== undefined) trade.lives.becomes(this.mind(p), m.i);
    }
    edge.homes = this.homes.filter(h => !l.some(o => o.h === h));
    edge.folk = Math.max(0, edge.folk - folk.length);
  }
  // The city has taken them in: those who have been there longest have a street now, and rent to pay.
  taken(share) {
    const l = [...this.homes].sort((a, b) => a.day - b.day).slice(0, Math.round(this.homes.length * share));
    for (const h of l) {
      this.#tell({ who: this.grown(h).map(p => this.mind(p)), thing: this.ruler ?? 'the city', did: 'stood', good: 0.6, relief: 0.6, common: 0.5 }); // prettier-ignore
      const f = this.edge.folk;
      this.leaves(h, 'moved in', this.id);
      this.edge.folk = f; // counted already
    }
  }
}
