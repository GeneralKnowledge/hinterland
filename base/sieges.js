// An army before a city with a wall. It cannot walk in. It camps where the road comes to the gate, fells trees and builds: ladders in a day, a ram in two, something that
// throws stones in three more, and a trebuchet only if it has men enough and its commander the patience. Nobody brings anything into the city meanwhile, and everybody in
// there eats. So both are waiting for something: those outside for what they build, those inside for hunger or help to come first. It ends in one of five ways: they
// storm, the city opens, those inside come out and drive them off, those outside give it up, or word comes that it is all over.
// What they have built is what the wall is worth less to those behind it, and whoever can see the storm sees just those things (hinterland/js/besieged.js).
//   would(x, y, n)      whether whoever rules x sends an army of n to the city of y, and not to one more town
//   step(p)             every quarter of an hour, for an army on its way to a city or before one. True: nothing else is to be done with it now
//   lets(p, node)       whether somebody with a cart gets in
//   wall(works, more)   how many times as hard whoever stands behind the wall is to get at
//   storms(p), lifts(p) they go for it, they leave it
// Kept on the army itself: p.works = { at: the city, since, built: { ladder, ram, puller, trebuchet }, on: what they are building, left: man-days until it is done,
//   gate: how much of the gate still holds, tries }, and trade.s.nodes[city].besieged = the army's id.
// Part of trade.js. Deeds: 'laid siege', 'built for the siege', 'stormed the city', 'opened to them', 'siege given up', 'came out at them', 'joined the siege'.
import { because } from './ledger.js';

const { min, max, floor, round, ceil } = Math,
  clamp = (v, a = 0, b = 1) => max(a, min(b, v)),
  BEFORE = 150, // metres from the gate, along the road
  // How many there have to be for each of those up there, for it to be as likely as not: with ladders and nothing else, with a ram as well, and when the gate has been
  // broken beforehand. Counted in storms with real people (hinterland/js/sieges.js, tools/storms.mjs).
  BARE = 3.4,
  LADDERS = 0.27, // less for each of them
  MOST = 4,
  RAM = 0.75,
  PULLER = 0.1,
  GATE = 1.6,
  HANDS = 0.5, // of a day's work, from somebody who has to cook, keep watch and sleep as well
  STEPS = 62, // quarters of an hour in which there is light to work by
  STARVES = 0.72, // how hungry a city has to be before somebody opens the gate
  PATIENCE = 20; // days

// What each takes, in days of one pair of hands, those who fell the trees with it.
export const COST = { ladder: 4, ram: 22, puller: 30, trebuchet: 58 };
export const WHAT = {
  ladder: 'ladders',
  ram: 'a ram',
  puller: 'something that throws stones',
  trebuchet: 'a trebuchet',
};

export class Sieges {
  constructor(trade) {
    this.trade = trade;
  }
  r() {
    return this.trade.r('sieges');
  }
  get day() {
    return this.trade.day;
  }
  #city(p) {
    const n = this.trade.node[p.to];
    return n?.kind === 'city' ? n : null;
  }
  #bold(p) {
    return p.men.find(m => m.boss)?.bold ?? this.trade.s.sides[p.side]?.commander?.bold ?? 0.5;
  }
  // So many of the garrison stand on the wall when it comes to it.
  #guards(side) {
    return min(28, floor(this.trade.s.sides[side].men * 0.7));
  }
  would(x, y, n) {
    const { trade } = this,
      X = trade.s.sides[x],
      Y = trade.s.sides[y],
      bold = X.commander?.bold ?? 0.5;
    if (n < 14 || X.weary > 0.7) return false;
    // whoever has the seat has all of it, and the war is over: the stronger they are beside those within, the sooner they think of that
    const risks = Y.men * 0.6 > n * 1.35 ? 0.5 : 1; // they might come out
    return this.r() < risks * clamp(0.5 * (n / max(6, this.#guards(y)) - 0.55) * (0.5 + bold) + 0.25 * (Y.weary > 0.5), 0, 0.7); // prettier-ignore
  }
  wall(works, { open = false, knows = 0 } = {}) {
    if (open) return 1;
    const has = k => works?.built[k] ?? 0,
      v = BARE - LADDERS * min(MOST, has('ladder')) - RAM * min(1, has('ram')) - PULLER * min(1, has('puller')) - 0.3 * knows; // prettier-ignore
    return max(1, min(v, GATE + (v - GATE) * (works?.gate ?? 1)));
  }
  // How it would go today, by what one sees from outside: 1 is even.
  odds(p) {
    const { trade } = this,
      side = trade.s.nodes[p.works.at].side;
    return trade.borne.able(p).length / max(3, this.#guards(side) * this.wall(p.works));
  }

  // ---- the army
  step(p) {
    const { trade } = this,
      n = this.#city(p);
    if (p.works) {
      if (p.homeward || p.works.at !== p.to) return (this.lifts(p), false);
      if (p.breaks !== undefined) return false; // they have been called away, and are packing
      return this.#lies(p, n);
    }
    if (!n || p.homeward || !p.legs || p.leg !== p.legs.length - 1) return false;
    const N = trade.s.nodes[n.id],
      w = trade.ways[p.legs[p.leg][0]];
    if (w.long - p.gone > BEFORE || N.side === p.side || !trade.musters.believes(p, N.side)) return false; // prettier-ignore
    const o = N.besieged !== undefined && trade.party(N.besieged);
    if (o && o.side !== p.side) return false;
    if (o?.works) return (this.#joins(p, o, n), true);
    this.#begins(p, n, N);
    return true;
  }
  // Some of them lie there already.
  #joins(p, o, n) {
    const { trade } = this;
    trade.note('joined the siege', o, { by: p.side, node: n.id, n: trade.alive(p).length, w: 1, why: because(p.why) }); // prettier-ignore
    for (const m of p.men) m.boss = undefined;
    o.men.push(...p.men);
    o.count += p.men.length;
    for (const k in p.load) o.load[k] = (o.load[k] ?? 0) + p.load[k];
    p.men = [];
    trade.drop(p);
  }
  #begins(p, n, N) {
    const { trade } = this;
    N.besieged = p.id;
    p.works = { at: n.id, since: this.day, built: {}, on: null, left: 0, gate: 1, tries: 0 };
    Object.assign(p, { stop: 1e9, camp: true, duel: false });
    p.why = trade.note('laid siege', p, { by: p.side, to: N.side, node: n.id, n: trade.alive(p).length, w: 3, why: because(p.why) })?.id ?? p.why; // prettier-ignore
    N.siege = p.why;
    trade.onSiege?.(p, n, true);
  }
  // What they build next, or null. Nobody builds what they have not the hands for when it is done.
  #next(p) {
    const { built } = p.works,
      n = trade => trade.borne.able(p).length,
      many = n(this.trade),
      has = k => built[k] ?? 0,
      waits = 1 - this.#bold(p);
    if (has('ladder') < clamp(ceil(many / 11), 1, 4)) return 'ladder';
    if (!has('ram') && many > 11) return 'ram';
    // whoever has time, and too few to go over that wall as it is, begins with the great one
    const great = !has('trebuchet') && many > 15 && waits > 0.38;
    if (great && this.odds(p) < 1.1) return 'trebuchet';
    if (has('puller') < (many > 34 ? 2 : 1) && many > 13 && waits > 0.2) return 'puller';
    if (great) return 'trebuchet';
    return null;
  }
  #lies(p, n) {
    const { trade } = this,
      { s } = trade,
      W = p.works,
      N = s.nodes[n.id],
      dawn = s.t % 96 === 1;
    if (N.side === p.side || !trade.musters.believes(p, N.side)) return (this.lifts(p), trade.back(p), true); // it is over, and they have been told
    if (p.fight) return true;
    p.camp = true; // (and again, after those inside have come out at them)
    if (trade.light()) {
      const k = (W.on ??= this.#next(p));
      if (k) {
        if (!(W.left > 0)) W.left = COST[k];
        W.left -= (trade.borne.able(p).length * HANDS) / STEPS;
        if (W.left <= 0) {
          W.built[k] = (W.built[k] ?? 0) + 1;
          W.on = null;
          W.left = 0;
          if (k !== 'ladder' || W.built.ladder === 1)
            trade.note('built for the siege', p, { by: p.side, to: N.side, node: n.id, what: k, w: k === 'trebuchet' ? 2 : 1, why: because(p.why) }); // prettier-ignore
        }
      }
      // it goes on at the gate all day, one stone after the other
      if (W.built.trebuchet) W.gate = max(0, W.gate - 0.3 / STEPS);
    }
    if (dawn) this.#dawn(p, n, N, W);
    return true;
  }
  #dawn(p, n, N, W) {
    const { trade } = this,
      { s } = trade,
      S = s.sides[N.side],
      days = this.day - W.since,
      many = trade.borne.able(p).length,
      bold = this.#bold(p),
      odds = this.odds(p);
    // there is nothing to buy on the market, and after some days nothing in the houses either
    N.hunger = min(1, N.hunger + 0.02 + 0.035 * clamp(days / 8));
    N.stock.food *= 0.9;
    if (days < 0.7) return;
    // help from inside: whoever has more people than stand out there does not wait for hunger
    const out = floor(S.men * 0.6);
    if (out > many * 1.35 && days > 1.5 && this.r() < 0.04 + 0.24 * (S.commander?.bold ?? 0.4))
      return this.#sally(p, n, N, out);
    if (days > 4 && N.hunger > STARVES && this.r() < 0.35 + (N.hunger - STARVES) * 1.5)
      return this.#opens(p, n, N);
    const done = !W.on && !this.#next(p),
      dares = 1.22 - 0.4 * bold - 0.02 * days;
    // what is half built is worth waiting for
    if (W.on === 'trebuchet' && odds < 1.5 && W.left < 0.7 * COST.trebuchet && many > 11) return;
    if (W.built.ladder && (odds > dares + (done ? 0 : 0.12) || (done && W.gate < 0.3 && odds > 0.7))) return this.storms(p); // prettier-ignore
    if (many < 9 || days > PATIENCE || (done && days > 7 && odds < 0.62 && N.hunger < 0.4))
      this.#gives(p, n, N);
  }
  #gives(p, n, N) {
    const { trade } = this;
    p.why = trade.note('siege given up', p, { by: p.side, to: N.side, node: n.id, n: trade.alive(p).length, days: round(this.day - p.works.since), w: 2, why: because(p.why) })?.id ?? p.why; // prettier-ignore
    this.lifts(p);
    trade.back(p);
  }
  #opens(p, n, N) {
    const { trade } = this;
    p.why = trade.note('opened to them', n, { by: N.side, to: p.side, node: n.id, days: round(this.day - p.works.since), w: 3, why: because(p.why) })?.id ?? p.why; // prettier-ignore
    p.siege = n.id;
    this.lifts(p);
    trade.taken(p, true);
  }
  // Those within come out, all at once, while it is still half dark.
  #sally(p, n, N, k) {
    const { trade } = this,
      d = trade.fitOut(N.side, k, 3, 'patrol', n, { to: n.id, goal: [p.x, p.z] });
    if (!d) return;
    d.why = trade.note('came out at them', p, { by: N.side, to: p.side, node: n.id, n: d.men.length, w: 2, why: because(p.why) })?.id; // prettier-ignore
    d.homeward = true;
    d.x = d.px = p.x;
    d.z = d.pz = p.z;
    trade.fight(d, p);
  }
  storms(p) {
    const { trade } = this,
      W = p.works,
      n = trade.node[W.at],
      N = trade.s.nodes[n.id];
    W.tries++;
    const e = trade.note('stormed the city', n, { by: p.side, to: N.side, node: n.id, n: trade.alive(p).length, ...this.says(W), w: 3, why: because(p.why) }); // prettier-ignore
    p.why = e?.id ?? p.why;
    p.siege = n.id;
    p.px = p.x;
    p.pz = p.z;
    const k = this.#guards(N.side),
      d = trade.garrison(N.side, n, max(1, k)),
      // at the gate, which is where the road ends
      g = this.gate(p);
    Object.assign(d, { homeward: true, x: g.x, z: g.z, px: g.x, pz: g.z });
    d.garrison = true;
    d.wall = this.wall(W);
    // twice as many are four times as strong in the open: that is how a number of people becomes a number of blows
    d.wall **= 2;
    for (const m of d.men) m.hp *= d.wall;
    return trade.fight(p, d);
  }
  // For trade.js, at the end of every fight.
  fought(won, lost) {
    const { trade } = this;
    if (lost.works) {
      this.lifts(lost);
      lost.siege = null;
    }
    // they have only to go down a stair
    if (won.garrison && lost.kind === 'host' && won.side && trade.s.sides[won.side]) {
      const S = trade.s.sides[won.side],
        n = trade.borne.able(won).length + round(0.7 * trade.borne.hurt(won).length);
      S.men += n;
      S.arms += n * 2;
      won.men = [];
      trade.drop(won);
    }
  }
  // Whether they are so close to the city they are going to that they would be seen from the wall.
  before(p) {
    const L = p.legs?.[p.leg];
    return !p.homeward && !!this.#city(p) && !!L && p.leg === p.legs.length - 1 && this.trade.ways[L[0]].long - p.gone <= BEFORE; // prettier-ignore
  }
  // Where the road that they came by reaches the wall.
  gate(p) {
    const { trade } = this,
      L = p.legs?.[p.leg],
      n = trade.node[p.siege ?? p.to];
    return L ? trade.on(L[0], L[1] ? trade.ways[L[0]].long : 0) : { x: n.x, z: n.z };
  }
  // What those have with them who do not camp first: people out of the wood who have been told what a ladder is (conquest.js).
  brings(p) {
    const b = p.wild && this.trade.bands?.of(p.wild),
      k = b ? this.trade.bands.learning.much(b, 'builder') : 0.5;
    return { ladder: k > 0.05 ? min(4, 1 + round(3 * k)) : 1, ...(k > 0.6 && { ram: 1 }) };
  }
  // What they have, for a deed.
  says({ built }) {
    return Object.fromEntries(Object.entries({ ladders: built.ladder, ram: built.ram, throws: built.puller, trebuchet: built.trebuchet }).filter(([, v]) => v)); // prettier-ignore
  }
  lifts(p) {
    const N = this.trade.s.nodes[p.works?.at];
    if (N?.besieged === p.id) {
      delete N.besieged;
      delete N.siege;
    }
    const was = p.works;
    delete p.works;
    delete p.stop;
    p.camp = false;
    if (was) this.trade.onSiege?.(p, this.trade.node[was.at], false);
  }
  // Once a day: an army that is no more, or has gone, no longer lies anywhere.
  dawn() {
    const { trade } = this;
    for (const n of trade.set.nodes) {
      const N = trade.s.nodes[n.id];
      if (N?.besieged === undefined) continue;
      const p = trade.party(N.besieged);
      if (!p?.works) {
        delete N.besieged;
        delete N.siege;
      }
    }
  }
  // Nobody gets past them with a cart. What is on it they eat.
  lets(p, node) {
    const { trade } = this,
      N = trade.s.nodes[node],
      a = N?.besieged !== undefined && trade.party(N.besieged);
    if (!a?.works || p.side === a.side) return true;
    a.load.food = min(80, (a.load.food ?? 0) + (p.load.food ?? 0));
    p.load.food = 0;
    return false;
  }
}
