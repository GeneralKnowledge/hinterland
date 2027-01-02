// How a city comes by an army and what it has to do with it afterwards. Nobody has one all at once. The garrison is together and armed, so it only has to be told,
// and to pack. Peasants are fetched: a sergeant goes from town to town, takes a share of the people there and brings them to a clearing before the city, where arms are
// handed out as long as there are any. That takes days, and whoever comes by may find them half ready.
// Once an army is on its way nobody can call it. Its orders are carried by somebody on the road, who may be late or never come; until then it goes by the last it heard,
// and that may be a war that is over. And it does not get up and go: there are people out for water, and a camp to be taken down.
//
// Part of trade.js, which calls dawn(), step(), arrives(), home() ... Kept in trade.s.musters, plain data, by side:
//   { ready: { to, on, n, e } the garrison packs, camp: the party in the clearing, levied: the day of the last levy,
//     knows: { host, at, to, day, e } the last that has been heard of the army, asked: the day it was last sent word }
// Parties it makes, beside `host`: 'levy' (who fetches people), 'muster' (the clearing), 'rider' (with p.order or p.word), 'fetchers' (out for water).
// On a host: levy: true if peasants are in it, took: { town: how many }, stands: the day since when it waits for orders, breaks: when it has packed,
//   next: the order it packs for, stale: { foe, day, e } what it has not been told yet. On a man: levy: the town he is from.
import { because } from './ledger.js';
import { YEAR } from './world.js';
import { hash } from './random.js';
import { num } from './residents.js';

const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  { min, max, floor, round, sin, cos, PI } = Math,
  EVER = 1e9,
  FEW = 2, // from a village that keeps a book of its own
  SHARE = 0.16, // of the people of a town
  AGAIN = YEAR * 0.75, // days until the towns can be asked again
  ARMS = 9, // handed out in a day
  WAITS = 8, // days that an army stands somewhere without a word from home
  LOST = 5, // days after which somebody else is sent
  OUT = 0.4; // of a day, that is waited for those who are out
export const KINDS = new Set(['levy', 'muster', 'rider', 'fetchers']);

export class Musters {
  constructor(trade) {
    this.trade = trade;
  }
  of(side) {
    return ((this.trade.s.musters ??= {})[side] ??= {});
  }
  hosts(side) {
    return this.trade.s.parties.filter(p => p.kind === 'host' && p.side === side);
  }
  get day() {
    return this.trade.day;
  }
  // Whether these soldiers take that side for the enemy, whatever has been settled since.
  believes(p, foe) {
    return this.trade.atWar(p.side, foe) || p.stale?.foe === foe;
  }

  // ---- once a day, as long as there is a war: x is one of the two, y the other
  dawn(x, y) {
    const { trade } = this,
      S = trade.s.sides[x],
      M = this.of(x),
      camp = M.camp && trade.party(M.camp),
      host = this.hosts(x).find(p => !p.homeward);
    if (!camp) M.camp = null;
    if (host) return this.#directs(x, y, host);
    if (M.ready) return this.day >= M.ready.on && this.#marches(x, y);
    if (camp) return this.#arms(x, y, camp);
    if (!S.commander || S.uproar > 0.4 || trade.r('rulers') > 0.35 || this.hosts(x).length) return;
    const to = this.#target(x, y, undefined, S.men * 0.4),
      foe = trade.s.sides[y];
    // people are fetched from their houses when the garrison will not do, or by a ruler who wants to be sure
    const few = S.men < 26 || S.men < foe.men * 0.75,
      bold = trade.courts[x].will()?.bold ?? 0.5;
    if (to && (few || trade.r('levy') < 0.25 * bold) && !(this.day - (M.levied ?? -EVER) < AGAIN) && this.#calls(x, y, to)) return; // prettier-ignore
    if (!to || S.men < 26 || S.arms < 14) return;
    const n = min(24, floor(S.men * 0.4)),
      seat = trade.node[trade.set.sides[x].seat],
      e = trade.note('made ready', seat, { by: x, to: y, node: to, n, why: because(trade.s.war?.e), w: 1 });
    M.ready = { to, on: this.day + 0.6 + n / 40, n, e: e?.id };
  }
  // Which place they are sent to: the nearest town that can be reached and is not about to open by itself, or the city.
  #target(x, y, from = this.trade.set.sides[x].seat, n = 0) {
    const { trade } = this,
      { s } = trade,
      foe = trade.set.sides[y].seat,
      at = trade.node[from],
      towns = trade.set.nodes
        .filter(
          n =>
            n.kind === 'town' &&
            s.nodes[n.id].side === y &&
            !(s.nodes[n.id].sat > this.day) &&
            trade.route(from, n.id),
        ) // prettier-ignore
        .sort((p, q) => D(p, at) - D(q, at));
    if (trade.route(from, foe) && trade.sieges.would(x, y, n)) return foe;
    return towns.length && (s.sides[y].men > s.sides[x].men * 0.35 || trade.r('rulers') < 0.7)
      ? towns[0].id
      : foe;
  }
  #marches(x, y) {
    const { trade } = this,
      M = this.of(x),
      { to, n, e } = M.ready,
      seat = trade.node[trade.set.sides[x].seat];
    M.ready = null;
    const p = trade.fitOut(x, n, 3, 'host', seat, { to });
    if (!p) return;
    p.why = trade.note('marched', seat, { by: x, to: y, n: p.men.length, node: to, why: because(e ?? trade.s.war?.e), w: 1 })?.id; // prettier-ignore
    M.knows = { host: p.id, to, day: this.day, e: p.why };
  }

  // ---- a levy
  #calls(x, y, to) {
    const { trade } = this,
      { s } = trade,
      S = s.sides[x],
      M = this.of(x),
      seat = trade.node[trade.set.sides[x].seat],
      towns = trade.set.nodes
        .filter(
          n =>
            n.kind === 'town' &&
            !n.own &&
            s.nodes[n.id].side === x &&
            s.nodes[n.id].folk > 14 &&
            !(s.nodes[n.id].sat > this.day) &&
            trade.route(seat.id, n.id),
        ) // prettier-ignore
        .sort((p, q) => D(p, seat) - D(q, seat))
        .slice(0, 5)
        .map(n => n.id),
      way = trade.route(seat.id, to);
    if (!towns.length || !way || S.men < 14 || S.arms < 12) return false;
    // the clearing: beside the road they will take, out of sight of the walls
    const [i, on] = way[0],
      w = trade.ways[i],
      far = min(w.long * 0.4, 420),
      a = trade.on(i, on ? far : w.long - far),
      b = trade.on(i, on ? far + 4 : w.long - far - 4),
      l = Math.hypot(b.x - a.x, b.z - a.z) || 1,
      aside = trade.r('levy') < 0.5 ? 46 : -46,
      at = { x: a.x + ((b.z - a.z) / l) * aside, z: a.z - ((b.x - a.x) / l) * aside };
    const e = trade.note('called the towns', seat, {
      by: x,
      to: y,
      n: towns.length,
      why: because(s.war?.e),
      w: 2,
    });
    const guards = n => {
      const men = Array.from({ length: n }, () => trade.man(S.arms > n ? 3 : 1));
      S.men -= n;
      S.arms = max(0, S.arms - n);
      return men;
    };
    const camp = trade.out('muster', x, { id: seat.id, ...at }, { men: guards(4), stop: EVER, camp: true, since: this.day, for: to, why: e?.id }); // prettier-ignore
    camp.men[0].boss = true;
    camp.took = {};
    // two go round, each with half of the towns
    for (const half of [0, 1]) {
      const l = towns.filter((_, i) => i % 2 === half);
      if (l.length) trade.out('levy', x, seat, { men: guards(2), to: l[0], asks: l.slice(1), muster: camp.id, why: e?.id, dark: true }); // prettier-ignore
    }
    M.camp = camp.id;
    M.levied = this.day;
    return true;
  }
  // A sergeant in a town. Who has to go is not asked twice; the place does not forget it.
  #takes(p) {
    const { trade } = this,
      n = trade.node[p.to],
      N = trade.s.nodes[p.to],
      camp = trade.party(p.muster);
    if (camp && N.side === p.side && N.folk > 14 && N.hunger < 0.6) {
      const want = min(8, round(N.folk * SHARE * (0.7 + 0.6 * trade.r('levy')))),
        who = this.#fit(p.to),
        // where everybody has a life of their own, and a family that lives by their work, they bargain it down to a few
        own = trade.residents.own(p.to),
        men = [];
      // each of them is somebody, as far as anybody is known there; the others only go out of its number
      for (let i = own ? min(want, FEW) : want; i > 0; i--) {
        const m = trade.man(1, { levy: p.to }),
          q = who.shift();
        if (q && trade.residents.lets(q, m.i, 'levy')) m.n = q.name;
        else if (own) continue;
        else N.folk -= 1;
        men.push(m);
      }
      const k = men.length;
      p.men.push(...men);
      p.count = p.men.length;
      (p.took ??= {})[p.to] = k;
      if (k) trade.note('taken for the army', n, { by: p.side, to: p.to, n: k, name: p.men.at(-1).n, ...trade.residents.soul(p.men.at(-1)), why: because(p.why), w: 1 }); // prettier-ignore
      p.wait = 6; // they say goodbye
    }
    const next = p.asks.shift(),
      l = next && trade.route(p.to, next);
    p.leg = p.gone = 0;
    if (l) Object.assign(p, { from: p.to, to: next, legs: l, goal: null });
    else if (camp) this.#goes(p, camp);
    else this.scatters(p);
  }
  // To a place where somebody is, by the roads as far as they go there.
  #goes(p, at) {
    const { trade } = this,
      seat = at.from,
      here = trade.node[p.to] ? p.to : p.from,
      l = here !== seat && trade.route(here, seat);
    Object.assign(p, {
      leg: 0,
      gone: 0,
      legs: l || null,
      goal: l ? null : [at.x, at.z],
      to: seat,
      from: here,
    });
  }
  // In the clearing, day by day: so many get something to fight with. When all are there and have it, or there is no more to be had, they go.
  #arms(x, y, camp) {
    const { trade } = this,
      { s } = trade,
      S = s.sides[x],
      out = s.parties.some(p => p.kind === 'levy' && p.muster === camp.id && !p.homeward),
      bare = trade.alive(camp).filter(m => m.tier < 2),
      k = min(ARMS, bare.length, floor(max(0, S.arms - 14) / 0.5));
    if (camp.fight) return;
    for (const m of bare.slice(0, k)) {
      m.hp = max(0.1, m.hp + 0.3);
      m.tier = 2;
      S.arms -= 0.5;
    }
    const days = this.day - camp.since,
      ready = !out && (bare.length <= k || k === 0);
    if (!ready && days < 11) return;
    if (camp.men.length < 9) return this.disbands(camp);
    const l = trade.route(trade.set.sides[x].seat, camp.for);
    if (!l) return this.disbands(camp);
    this.of(x).camp = null;
    Object.assign(camp, { kind: 'host', levy: true, to: camp.for, legs: l, leg: 0, gone: 0, stop: undefined, camp: false, goal: null }); // prettier-ignore
    delete camp.stop;
    // from where they are, not from the gate
    camp.gone = min(trade.ways[l[0][0]].long * 0.4, 420);
    camp.breaks = this.day + 0.15 + camp.men.length / 200;
    camp.next = { what: 'march', to: camp.for };
    trade.honours.leads(camp);
    camp.why = trade.note('marched', camp, { by: x, to: y, n: camp.men.length, node: camp.for, what: 'levy', bare: bare.length - k || undefined, why: because(camp.why), w: 2 })?.id; // prettier-ignore
    this.of(x).knows = { host: camp.id, to: camp.for, day: this.day, e: camp.why };
  }
  // It is over, or it came to nothing: everybody goes home.
  disbands(p) {
    const { trade } = this,
      S = trade.s.sides[p.side],
      own = this.home(p, trade.nearNode(p).id);
    if (own.length && D(p, trade.node[trade.set.sides[p.side].seat]) > 600) {
      // the soldiers have a way to go
      for (const k of ['muster', 'asks', 'stop', 'camp', 'breaks', 'next', 'stands']) delete p[k];
      Object.assign(p, { kind: 'patrol', count: own.length });
      return trade.back(p);
    }
    S.men += own.length;
    for (const m of own) S.arms += [0, 0, 0.5, 1, 2][m.tier];
    p.men = own;
    if (this.of(p.side).camp === p.id) this.of(p.side).camp = null;
    trade.drop(p);
  }
  // Those of the towns leave the others and walk home, each lot to its own place. Gives back who is left: the soldiers.
  home(p, at) {
    const { trade } = this,
      own = trade.alive(p).filter(m => !m.levy && !m.of);
    for (const town in p.took ?? {}) {
      const men = trade.alive(p).filter(m => m.levy === town),
        gone = p.took[town] - men.length;
      if (gone > 0) this.#missed(p, town, gone, men.length);
      if (!men.length) continue;
      for (const m of men) {
        if (m.tier > 1) trade.s.sides[p.side].arms += 0.5; // they hand it back
        m.tier = 1;
      }
      if (at === town || !trade.out('levy', p.side, trade.node[at], { men, to: town, homeward: true, took: { [town]: men.length }, why: p.why })) for (const m of men) this.#returns(m, town); // prettier-ignore
    }
    p.men = p.men.filter(m => !m.levy);
    p.count = max(0, p.count - Object.values(p.took ?? {}).reduce((a, b) => a + b, 0));
    p.took = undefined;
    delete p.took;
    return own;
  }
  // Who in a town could be taken: grown, not too old, with no small child alone at home. In an order that is the same for everybody who asks.
  #fit(town) {
    const day = floor(this.day);
    return (this.trade.residents.at(town) ?? [])
      .filter(q => q.adult && q.free && q.years < 50)
      .map(q => [hash(num(q.id), day, 2411), q])
      .sort((a, b) => a[0] - b[0])
      .map(([, q]) => q);
  }
  #returns(m, town) {
    const { trade } = this;
    if (trade.lives.past(m.i)) trade.residents.enters(m.i, town, { name: m.n, why: 'the war' });
    else trade.s.nodes[town].folk += 1;
  }
  // They went out of the number of the place when they were taken, so nobody is taken out of it again; but those at home hear who it was.
  #missed(p, town, n, back) {
    const { trade } = this,
      { lives, residents } = trade,
      there = new Set(trade.s.parties.filter(q => q !== p || back > 0).flatMap(q => trade.alive(q)).map(m => String(m.i))), // prettier-ignore
      lost = Object.entries(lives.s.past ?? {}).filter(([i, o]) => o.why === 'levy' && o.home === town && !o.at && !there.has(i)).slice(0, n); // prettier-ignore
    for (const [i] of lost) residents.mourns(i, 'war');
    trade.s.nodes[town].how = 'war';
    trade.note('did not come home', trade.node[town], { by: p.side, to: town, n, k: back, name: lost[0]?.[1].name, soul: lost[0]?.[1].was, why: because(p.why), w: n > 3 ? 3 : 2 }); // prettier-ignore
  }
  // Nobody of them is left, or they have run from a camp that is no more.
  lost(p) {
    for (const town in p.took ?? {}) this.#missed(p, town, p.took[town], 0);
    delete p.took;
  }
  scatters(p) {
    this.disbands(p);
  }

  // ---- orders
  // What whoever rules does about an army that is somewhere out there. They know no more of it than they have been told.
  #directs(x, y, host) {
    const { trade } = this,
      { s } = trade,
      S = s.sides[x],
      M = this.of(x),
      K = M.knows;
    if (!K?.at || K.host !== host.id) return; // it is on its way, as far as they know
    if (s.parties.some(p => p.kind === 'rider' && p.host === host.id && p.order) || (M.asked && this.day - M.asked < LOST)) return; // prettier-ignore
    const to = S.weary > 0.75 || S.uproar > 0.4 || (K.n ?? 9) < 10 ? null : this.#target(x, y, K.at, K.n);
    if (this.sends(x, host, to ? { what: 'march', to } : { what: 'home' }, K.at, K.e)) M.asked = this.day;
  }
  // Somebody sets out for them from the city. at: the place where they are thought to be, or be going.
  sends(x, host, order, at, why) {
    const { trade } = this,
      S = trade.s.sides[x],
      seat = trade.node[trade.set.sides[x].seat];
    if (S.men < 2) return null;
    const p = trade.out('rider', x, seat, { men: [trade.man(2)], to: at, host: host.id, order, dark: true });
    if (!p) return null;
    S.men--;
    p.why = trade.note('sent word', seat, { by: x, to: at, what: order.what, node: order.to, name: p.men[0].n, soul: p.men[0].i, why: because(why ?? trade.s.war?.e), w: 1 })?.id; // prettier-ignore
    return p;
  }
  // An army has come to the end of what it was told. It stands there, and one of them goes home to say so.
  holds(p, what, e) {
    const at = p.at ?? p.to;
    Object.assign(p, { stands: this.day, stop: EVER, camp: true, legs: null, goal: null, to: at });
    delete p.again;
    if (!this.word(p, what, e)) this.#leaves(p, { what: 'home' });
  }
  word(p, what, e) {
    const { trade } = this,
      seat = trade.set.sides[p.side].seat,
      at = p.to,
      m = trade.borne.able(p).findLast(m => !m.boss && !m.levy && !m.of);
    if (!m || p.men.length < 4) return false;
    const r = trade.out('rider', p.side, trade.node[at], { men: [m], to: seat, dark: true, word: { host: p.id, at, what, n: p.men.length - 1, e }, why: e }); // prettier-ignore
    if (!r) return false;
    p.men = p.men.filter(q => q !== m);
    p.count = max(0, p.count - 1);
    return true;
  }
  // They have been told. Now everybody has to come back, and the camp has to come down.
  #leaves(p, order, why) {
    p.next = { ...order, why };
    p.breaks = this.day + 0.06 + p.men.length / 220 + (p.levy ? 0.08 : 0);
    p.stop = EVER;
    p.camp = true;
  }
  #delivers(r, p) {
    const { trade } = this;
    r.men.forEach(m => p.men.push(m)); // he stays with them
    p.count += r.men.length;
    r.men = [];
    trade.drop(r);
    if (r.order.what === 'peace') {
      delete p.stale;
      trade.note('heard of the peace', p, { by: p.side, n: p.men.length, days: round(this.day - r.order.day), why: because(r.why), w: 1 }); // prettier-ignore
    }
    this.#leaves(p, r.order.what === 'march' ? r.order : { what: 'home' }, r.why);
  }
  // It is over. Those who sit in the city have it at once; whoever is out there has to be told. knows: the army that ended it.
  peace(a, b, e, knows) {
    const { trade } = this;
    for (const [x, y] of [[a, b], [b, a]]) {
      const M = this.of(x),
        camp = M.camp && trade.party(M.camp);
      M.ready = null;
      if (camp && !camp.fight) this.disbands(camp);
      for (const p of trade.s.parties.filter(p => p.kind === 'levy' && p.side === x && p.muster && !p.fight)) this.scatters(p); // prettier-ignore
      for (const p of this.hosts(x)) {
        if (p.homeward) continue;
        if (p === knows || p.id === knows) {
          if (!p.fight) trade.back(p);
          continue;
        }
        p.stale = { foe: y, day: this.day, e };
        this.sends(x, p, { what: 'peace', day: this.day }, p.stands !== undefined ? p.at ?? p.to : p.to, e);
      }
    }
  } // prettier-ignore

  // ---- every quarter of an hour
  step() {
    const { trade } = this,
      { day } = this;
    for (const p of [...trade.s.parties]) {
      if (p.fight) continue;
      if (p.kind === 'rider' && p.order) {
        const h = trade.party(p.host);
        if (h && !h.fight && !h.homeward && D(h, p) < 95) this.#delivers(p, h);
      } else if (p.kind === 'host') this.#army(p, day);
      else if (p.kind === 'muster') this.#thirsts(p);
      else if (p.kind === 'fetchers' && p.homeward) {
        const h = trade.party(p.host);
        // the others are not where they left them
        if (!h || h.side !== p.side) {
          p.kind = 'patrol';
          p.goal = null;
          p.dark = false;
          trade.back(p);
        } else if (D(h, p) < 40) {
          h.men.push(...p.men);
          h.count += p.men.length;
          p.men = [];
          trade.drop(p);
        } else p.goal = [h.x, h.z];
      }
    }
  }
  #army(p, day) {
    const { trade } = this;
    if (trade.sieges.step(p)) return void (p.fight || this.#thirsts(p));
    if (p.homeward) return;
    if (p.stale && day - p.stale.day > 9) {
      delete p.stale; // somebody on the road has told them by now
      return this.#leaves(p, { what: 'home' });
    }
    if (p.breaks !== undefined) {
      const out = trade.s.parties.filter(q => q.kind === 'fetchers' && q.host === p.id);
      if (day < p.breaks || (out.length && day < p.breaks + OUT)) return;
      if (out.length) trade.note('left behind', p, { by: p.side, n: out.reduce((a, q) => a + q.men.length, 0), name: out[0].men[0]?.n, why: because(p.next.why ?? p.why), w: 1 }); // prettier-ignore
      const { next } = p,
        at = p.at ?? p.from,
        l = next.what === 'march' && (p.stands === undefined ? p.legs : trade.route(at, next.to));
      for (const k of ['breaks', 'next', 'stands', 'stop', 'camp', 'again']) delete p[k];
      if (!l) return trade.back(p);
      if (p.legs === l) return;
      Object.assign(p, { legs: l, leg: 0, gone: 0, goal: null, to: next.to });
      p.why = trade.note('marched on', p, { by: p.side, n: p.men.length, node: next.to, why: because(next.why ?? p.why), w: 1 })?.id ?? p.why; // prettier-ignore
      const M = this.of(p.side);
      M.knows = { host: p.id, to: next.to, day, e: p.why };
      M.asked = null;
      return;
    }
    if (p.stands === undefined) return;
    this.#thirsts(p);
    // nobody has come: perhaps the one they sent never got there
    if (day - p.stands > WAITS / 2 && !p.again) {
      p.again = true;
      this.word(p, 'waits', p.why);
    }
    if (day - p.stands > WAITS) {
      trade.note('went home unasked', p, { by: p.side, n: p.men.length, why: because(p.why), w: 1 });
      this.#leaves(p, { what: 'home' });
    }
  }
  // Water has to be fetched, wherever they stand.
  #thirsts(p) {
    const { trade } = this;
    if (p.men.length < 9 || !(trade.s.t % 16 === p.id % 16) || trade.r('levy') > 0.5) return;
    if (trade.s.parties.some(q => q.kind === 'fetchers' && q.host === p.id)) return;
    const men = trade.borne.able(p).filter(m => !m.boss && !m.of && !m.levy === !p.took).slice(-2); // prettier-ignore
    if (men.length < 2) return;
    const a = trade.r('levy') * 2 * PI,
      far = 160 + 240 * trade.r('levy');
    const q = trade.out('fetchers', p.side, { id: p.from, x: p.x, z: p.z }, { men, host: p.id, goal: [p.x + cos(a) * far, p.z + sin(a) * far], dark: true }); // prettier-ignore
    if (!q) return;
    p.men = p.men.filter(m => !men.includes(m));
    p.count -= men.length;
  }

  // ---- somebody has come to where they were going. True if that has been dealt with here.
  arrives(p) {
    const { trade } = this,
      { s } = trade;
    if (p.kind === 'fetchers') {
      if (!p.homeward) {
        p.wait = 5;
        p.homeward = true;
        const h = trade.party(p.host);
        p.goal = h ? [h.x, h.z] : null;
      }
      return true;
    }
    if (p.kind === 'levy') {
      if (p.homeward && !p.muster) {
        const N = s.nodes[p.to];
        for (const m of trade.alive(p)) if (m.levy === p.to) this.#returns(m, p.to);
        const gone = (p.took?.[p.to] ?? 0) - trade.alive(p).length;
        if (gone > 0) this.#missed(p, p.to, gone, trade.alive(p).length);
        trade.drop(p);
        return true;
      }
      const camp = trade.party(p.muster);
      if (p.homeward || (!camp && !p.asks.length && p.to === trade.set.sides[p.side].seat)) return this.scatters(p), true; // prettier-ignore
      if (camp && D(p, camp) < 30) {
        // the count of who came from where: it is asked for in the end
        for (const t in p.took) camp.took[t] = (camp.took[t] ?? 0) + p.took[t];
        camp.men.push(...p.men);
        camp.count = camp.men.length;
        p.men = [];
        trade.drop(p);
      } else if (camp && p.to === camp.from) ((p.legs = null), (p.goal = [camp.x, camp.z]));
      else this.#takes(p);
      return true;
    }
    if (p.kind === 'rider') {
      const seat = trade.set.sides[p.side]?.seat;
      if (p.word && p.to === seat) {
        const M = this.of(p.side);
        M.knows = { ...p.word, day: this.day };
        M.asked = null;
        s.sides[p.side].men += trade.alive(p).length;
        trade.drop(p);
      } else if (p.order && !p.homeward) {
        const h = trade.party(p.host);
        if (h && !h.homeward && D(h, p) < 260) {
          // they are here. While they are fighting nobody listens
          if (h.fight) p.wait = 1;
          else this.#delivers(p, h);
          return true;
        }
        // nobody there. They ask about for a while, and then ride back with it
        p.order = null;
        p.wait = 20;
        p.homeward = true;
        const l = trade.route(p.to, seat);
        Object.assign(p, { from: p.to, to: seat, legs: l || null, leg: 0, gone: 0, goal: l ? null : [trade.node[seat].x, trade.node[seat].z] }); // prettier-ignore
      } else {
        this.of(p.side).asked = null;
        s.sides[p.side].men += trade.alive(p).length;
        trade.drop(p);
      }
      return true;
    }
    return p.kind === 'muster';
  }
}
