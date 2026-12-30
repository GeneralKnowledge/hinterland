// Messenger birds. A pigeon flies to one place only, the loft it was hatched in, so nobody can send it anywhere: it is carried away in a basket, on a cart that is
// going there anyway, and let go. That is all of it. Whoever leads a cart out of a town has one along if the town has one to give, and when they are robbed and
// one of them lives, and has the time to open the basket, their city hears of it within the hour and not when they come home. A town that sees an army come
// by does the same, and then there are more people behind the fences; one that has nothing to eat asks for bread, and may get some. A bird may be lost on the way, to a hawk or in a storm, and then the news comes on foot
// as it always did. A keeper in each city breeds them, feeds them and knows each by name; what becomes of the birds stays with the keeper (memory.js).
// A few of them have learned more: carried to the same town again and again, and fed there and only there, a bird will fly to where it eats, and home to where it
// sleeps. With those whoever rules sends letters (letters.js), and the bird is back the next day.
// Plain data. In the city: N.loft = { birds: [those at home], air: [on their way], log: [the last few things], hungry }; in other places N.birds; on a cart p.birds.
//   a bird   { id, name, to: its city's node, born, trips, eats: the place it also flies to, learns: { to, day } while it is being taught }
//   in air   { bird, from: node or null, x, z, out: day, there: day, lost: how far it gets, 0..1, if it does not come, news: a crime as trade.js has it, host: { by, to, why: the march },
//              or bread: the node of a town that has none, and why: its 'hungry'; or letter: one of letters.js; away: the node it flies to, if that is not home }
//              out may lie ahead: then it sits where it was sent, and eats, and flies in the morning
// Only where a game asks for it (set.birds). Chance from the stream 'birds'.
import { heaven } from './climate.js';
import { Post } from './letters.js';
import { hash } from './random.js';

const YEAR = 96,
  FAST = 34000, // metres in a day, about fifteen times a cart
  ROOM = 18,
  LEARNS = 9, // days until one flies there and back
  GROWN = 20, // days until one can be carried off
  OLD = 7 * YEAR,
  AWAY = 3, // of one city's birds, how many wait in one town
  CORN = 0.004,
  { hypot, floor, min, max } = Math;
export const KEEPER = 641; // whose body the keeper has, among the city's thousand
const NAMES = 'Button Ash Soot Thimble Dusk Bramble Pepper Linen Barley Flint Plum Mouse Candle Rust Clover Needle Fennel Pebble Tansy Copper Hazel Minnow Sorrel Wick Acorn Nettle Slate Parsley Ember Teasel Oat Cobble'.split(' '); // prettier-ignore

export class Loft {
  constructor(trade, side) {
    this.trade = trade;
    this.side = side;
    this.node = trade.set.sides[side].seat;
    this.post = new Post(this);
  }
  get N() {
    return this.trade.s.nodes[this.node];
  }
  get s() {
    return (this.N.loft ??= this.#begin());
  }
  #begin() {
    const s = { birds: [], air: [], log: [], next: 1, hungry: 0 };
    for (let i = 0; i < 13; i++) s.birds.push(this.#hatch(s, this.trade.day - GROWN - i * 31));
    // there has been a loft here for longer than anybody can say
    for (const [i, to] of this.#places().slice(0, 5).entries()) s.birds[i * 2].eats = to;
    return s;
  }
  #hatch(s, born) {
    const id = s.next++,
      at = hash(this.trade.s.seed ?? 0, this.node.length, 2391) * NAMES.length;
    // the same name is given again only when the one before is long gone
    return {
      id,
      name: NAMES[floor(at + id * 5) % NAMES.length],
      to: this.node,
      born: Math.round(born),
      trips: 0,
    };
  }
  // Whoever has the work now: somebody else may have had it before them (js/thousand.js).
  get keeper() {
    const g = this.trade.s.thousand?.[this.node]?.gen?.[KEEPER];
    return `${this.node}:${KEEPER + 1}${g ? `.${g}` : ''}`;
  }
  get at0() {
    return this.trade.node[this.node];
  }
  // Where a letter may have to go: the other city first, then their own towns, the nearest first.
  #places() {
    const { trade, at0: a } = this,
      { set, s } = trade,
      far = n => hypot(n.x - a.x, n.z - a.z);
    return set.nodes
      .filter(
        n =>
          n.id !== this.node &&
          (Object.values(set.sides).some(o => o.seat === n.id) ||
            (n.kind === 'town' && s.nodes[n.id]?.side === this.side && s.nodes[n.id].folk > 5)),
      ) // prettier-ignore
      .sort((p, q) => (q.kind === 'city') - (p.kind === 'city') || far(p) - far(q))
      .map(n => n.id);
  }
  // The bird that flies there and back, if it is at home.
  courier(to) {
    return this.s.birds.find(b => b.eats === to) ?? null;
  }
  // It is let go with a letter. False if it is not going to come there.
  sends(bird, letter) {
    this.s.birds = this.s.birds.filter(b => b !== bird);
    this.#log('sent', bird, { to: letter.to });
    return this.let(bird, this.at0, { letter, away: letter.to });
  }
  // The keeper takes one along to a cart that goes there, and has it fed there, until it knows both.
  #teaches() {
    const { s, trade } = this;
    for (const b of s.birds)
      if (b.learns && trade.day - b.learns.day > LEARNS) {
        b.eats = b.learns.to;
        delete b.learns;
        this.#log('learned', b, { to: b.eats });
      }
    if (s.birds.filter(b => b.learns).length > 1 || s.birds.length < 6) return;
    const has = new Set([...s.birds.map(b => b.eats ?? b.learns?.to), ...s.air.map(e => e.bird.eats)]),
      l = this.#places().filter(id => !has.has(id)),
      to = l.find(id => trade.s.nodes[id].hunger > 0.2) ?? l[0],
      b = to && this.ready()[0];
    if (b) b.learns = { to, day: floor(trade.day) };
  }
  r() {
    return this.trade.r('birds');
  }
  #log(what, bird, o) {
    const { log } = this.s;
    log.push({ day: Math.round(this.trade.day * 100) / 100, what, bird: bird.name, ...o });
    if (log.length > 8) log.shift();
  }
  // Those that are old enough to be carried off, the best first.
  ready() {
    return this.s.birds
      .filter(b => !b.eats && !b.learns && this.trade.day - b.born > GROWN)
      .sort((a, b) => b.trips - a.trips);
  }
  // A cart of theirs is in the city and goes home: a basket goes along, if they have too few where it comes from.
  basket(p) {
    const N = this.trade.s.nodes[p.from];
    if (!N || p.from === this.node) return;
    const have = (N.birds ?? []).filter(b => b.to === this.node).length + (p.birds?.length ?? 0),
      l = this.ready().slice(0, min(2, AWAY - have));
    if (l.length < 1 || this.s.birds.length - l.length < 7) return;
    this.s.birds = this.s.birds.filter(b => !l.includes(b));
    (p.birds ??= []).push(...l);
  }
  // Soldiers who look after the roads have one along.
  rides(p) {
    const b = this.s.birds.length > 6 && this.ready()[0];
    if (!b) return;
    this.s.birds = this.s.birds.filter(o => o !== b);
    p.birds = [b];
  }
  // A town that has nothing to eat, and a bird, says so. Whether anybody sends bread is for whoever rules.
  asks(n, N) {
    if (N.hunger < 0.35 || this.trade.day - (N.wrote ?? -99) < 12) return;
    const i = N.birds?.findIndex(b => b.to === this.node) ?? -1;
    if (i < 0) return;
    N.wrote = this.trade.day;
    this.let(N.birds.splice(i, 1)[0], n, { bread: n.id, ...(N.hungry && { why: N.hungry }) });
  }
  // n: how badly they need it, by what they write. e: the deed it is for, which the answer names.
  bread(to, n = 14, e) {
    const { trade, side } = this,
      { stock } = this.N;
    if (trade.yours(side) || trade.s.nodes[to]?.side !== side) return 0; // whoever plays the ruler decides for themselves
    const kind = trade.s.sides[side].ruler?.just ?? 0.5;
    if (stock.food > 45 && this.r() < 0.35 + 0.6 * kind)
      return trade.relief(side, to, min(n, stock.food / 3), 3, e);
    return 0;
  }
  // Brought back in the basket: nothing had happened.
  back(l) {
    this.s.birds.push(...l);
  }
  // Somebody opens the basket. o: { news } or { host }. False if it is not going to come.
  let(bird, at, o) {
    const { trade } = this,
      n = trade.node[o.away ?? this.node],
      far = hypot(n.x - at.x, n.z - at.z),
      storm = { storm: 1, rain: 0.25 }[heaven(trade.day, trade.s.seed)] ?? 0,
      // one that knows the way both ways has met the hawk before, and is not let go in a storm
      lost =
        this.r() <
        (o.letter === undefined ? 0.05 + far / 60000 + 0.4 * storm : 0.012 + far / 400000 + 0.05 * storm),
      e = {
        bird,
        from: at.id ?? null,
        x: at.x,
        z: at.z,
        out: trade.day,
        there: trade.day + far / FAST,
        ...o,
      };
    if (o.out) e.there = o.out + far / FAST;
    if (lost) e.lost = 0.15 + 0.7 * this.r();
    this.s.air.push(e);
    trade.onBird?.(e, this);
    return !lost;
  }
  goal(e) {
    return this.trade.node[e.away ?? this.node];
  }
  // Where one is by now, for whoever draws it or has a bow.
  at(e, day) {
    const n = this.goal(e),
      u = min(1, max(0, day - e.out) / (e.there - e.out || 1));
    return { x: e.x + (n.x - e.x) * u, z: e.z + (n.z - e.z) * u, u };
  }
  // Somebody has shot it. Nobody hears of it now before they come and say so themselves.
  shot(e) {
    if (!this.s.air.includes(e)) return;
    e.lost = 0;
    e.there = min(e.there, this.trade.day);
    const p = e.news && !e.told && this.trade.party(e.of);
    if (p) (p.news ??= []).push(e.news);
  }
  step() {
    const { trade } = this,
      { s } = this;
    for (const p of trade.s.parties) if (p.kind === 'host') this.#marches(p);
    this.post.step();
    if (!s.air.length) return;
    for (const e of s.air.filter(e => e.there <= trade.day)) {
      s.air.splice(s.air.indexOf(e), 1);
      if (e.lost !== undefined) this.#missed(e);
      else this.#comes(e);
    }
  }
  #comes(e) {
    const { trade } = this,
      { bird } = e;
    if (e.away) {
      // it has come down where it eats. In the morning it goes home, with whatever they have to say
      const n = trade.node[e.away],
        says = this.post.arrives(e.letter),
        { day } = trade;
      return this.let(bird, n, { letter: says, out: day % 1 < 0.3 ? day + 0.25 : floor(day) + 1.04 });
    }
    bird.trips++;
    this.s.birds.push(bird);
    if (e.letter !== undefined) {
      trade.onHome?.(this, bird);
      if (e.letter) this.post.comes(e.letter.kind, e.from, e.letter.wrote);
      return this.#log('back', bird, { of: e.from ?? undefined });
    }
    // somebody has seen to it that nothing about the traveller comes in this way (js/letters.js)
    if (e.news && !(e.news.by === 'you' && this.N.post?.mute > trade.day)) trade.told(e.news);
    if (e.bread) this.post.comes('ask', e.bread, { n: 14 }, e.why);
    if (e.host) {
      const N = trade.s.nodes[e.host.to];
      // a bird goes on to those it concerns; where none has learned the way, somebody rides
      if (N && (e.host.to === this.node || !this.post.watch(e.host.to, e.host.by, e.host.why)))
        N.warned = trade.day;
      trade.lives.happened({ who: [this.keeper], good: 1, danger: 0.4, place: 'the loft', keep: 9, facts: { bird: bird.name } }); // prettier-ignore
    }
    this.#log(e.host ? 'host' : e.bread ? 'bread' : 'news', bird, { of: e.from ?? undefined, by: e.host?.by ?? e.news?.by, to: e.host?.to, long: e.there - e.out }); // prettier-ignore
  }
  #missed(e) {
    const { bird } = e;
    this.post.missed(e.letter);
    this.trade.lives.happened({ who: [this.keeper], loss: 0.35 + 0.1 * min(5, bird.trips), place: 'the loft', keep: 9, facts: { bird: bird.name } }); // prettier-ignore
    this.#log('lost', bird, { of: e.from ?? undefined });
  }
  // An army against one of theirs comes past a place where somebody has a bird of theirs.
  #marches(p) {
    const { trade } = this;
    if (p.homeward || p.side === this.side || p.seen || trade.s.nodes[p.to]?.side !== this.side) return;
    for (const n of trade.set.nodes) {
      const N = trade.s.nodes[n.id],
        i = N.birds?.findIndex(b => b.to === this.node) ?? -1;
      if (i < 0 || hypot(n.x - p.x, n.z - p.z) > 260) continue;
      const [bird] = N.birds.splice(i, 1);
      if (this.let(bird, n, { host: { by: p.side, to: p.to, ...(p.why && { why: p.why }) } })) p.seen = true;
      return;
    }
  }
  dawn() {
    const { s, N } = this,
      { trade } = this,
      { stock } = N;
    this.post.dawn();
    this.#teaches();
    // when there is no bread people look at the loft
    s.hungry = stock.food < 3 ? s.hungry + 1 : 0;
    if (s.hungry > 4 && s.birds.length) {
      const rest = s.birds.filter(b => !b.eats), // those that carry letters last
        b = rest.length ? rest[floor(this.r() * rest.length)] : s.birds[0];
      s.birds.splice(s.birds.indexOf(b), 1);
      trade.lives.happened({ who: [this.keeper], loss: 0.8, wrong: 0.3, place: 'the loft', keep: 9, facts: { bird: b.name } }); // prettier-ignore
      this.#log('eaten', b);
      return;
    }
    stock.food = Math.max(0, stock.food - CORN * s.birds.length);
    s.birds = s.birds.filter(
      b => trade.day - b.born < OLD || this.r() > 0.02 || (this.#log('old', b), false),
    );
    const warm = (trade.day % YEAR) / YEAR < 0.6,
      all = s.birds.length;
    if (warm && !s.hungry && all < ROOM && this.r() < (all > 1 ? (all < 10 ? 0.3 : 0.14) : 0.03)) {
      const b = this.#hatch(s, trade.day);
      s.birds.push(b);
      this.#log('hatched', b);
    }
  }
}

// A cart of a town's own sets out: one of the birds that wait there goes along.
export function along(p, N, lofts) {
  const i = N?.birds?.findIndex(b => lofts[p.side]?.node === b.to) ?? -1;
  if (i >= 0) p.birds = N.birds.splice(i, 1);
}
// A cart is home, and what is still in the basket stays there.
export function home(p, N, lofts) {
  if (!p.birds?.length || !N) return;
  for (const b of p.birds) {
    const own = Object.values(lofts).find(l => l.N === N && l.node === b.to);
    if (own) own.back([b]);
    else (N.birds ??= []).push(b);
  }
  delete p.birds;
}
// Something was done to the people of p, and they have a basket along. True if the news flies ahead of them; then they needn't bring it.
export function letGo(p, news, lofts) {
  const l = lofts[p.side],
    i = p.birds?.findIndex(b => b.to === l?.node) ?? -1;
  if (i < 0) return false;
  if (l.r() < 0.3) return ((p.birds = null), false); // the basket was the first thing they took
  const [b] = p.birds.splice(i, 1);
  return l.let(b, p, { news, of: p.id });
}
