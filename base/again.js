// Places that empty, lie there for years, and are lived in again by others. It is seldom, and never without a reason: a blow that a place which had been growing smaller
// could not take any more. Then nobody comes for a long time. Who does come is a handful, from somewhere: a family too many in the next town, people from before the gates
// of a city, a band that has had enough of the wood, some of those who once left. They take a few houses side by side and mend them the way houses are built where
// they come from. Others come later, from elsewhere, and keep to themselves at first; so a place that was one town once becomes a town of several parts.
// Part of base/trade.js, which asks it every morning for each town whose people it counts itself. Kept in trade.s.nodes[id].again, plain data:
//   { last: the day it emptied, or null if it only grew too large for its people, why: [deeds], since: the day somebody came back, or null,
//     old: how many houses there were, lots: [[ward, day], ...] one for each house that is lived in, in the order in which they were taken,
//     fell: [day, ...] since when each of the others has stood empty, next,
//     wards: [{ id, from: a node, or the key of a land far away, name: how people call them, head, why, n: how many, since, build: { fill, roof, dye, mark },
//       ways: { from, has }, what they keep of home (faraway.js) }] }
// Which house on the ground is whose is worked out from this, always the same way, by plotted() below.
import { YEAR } from './world.js';
import { hash } from './random.js';
import { because } from './ledger.js';
import { land as far, named } from './faraway.js';

const { floor, min, max, round, hypot } = Math,
  SMALL = 0.62, // of the most who ever lived there: below that a place may give up
  REST = 9 * YEAR, // days until a place that was settled again can be given up again, whatever happens
  LIE = 150, // days nobody would think of it: what happened there is too near
  SELDOM = 3 * YEAR, // after one has been given up in this land, people elsewhere hold on for so long
  CLING = 3, // as few as that stay, where they have only just begun
  LIVE = 3.6, // how many to a house before another is mended
  MOST = 5, // parts in one place
  RUIN = 2.1, // fewer than so many to a house, and one is given up
  num = id => [...String(id)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 999983, 7);

// How people build, by the land they come from. fill: what they close a wall with; roof: what they lay where a roof has gone; mark: what they put up before their own houses.
const BUILD = {
  wood: { fill: ['logs', 'boards'], roof: ['turf', 'boards'], mark: ['post', 'rags'] },
  vale: { fill: ['daub', 'stone'], roof: ['slate', 'straw'], mark: ['cairn', 'shrine'] },
  sand: { fill: ['brick', 'daub'], roof: ['cloth', 'tiles'], mark: ['jars', 'rags'] },
  sea: { fill: ['boards', 'boards'], roof: ['hull', 'turf'], mark: ['oars', 'shrine'] },
  city: { fill: ['stone', 'daub'], roof: ['tiles', 'slate'], mark: ['shrine', 'cairn'] },
  wild: { fill: ['logs', 'hides'], roof: ['hides', 'turf'], mark: ['skull', 'post'] },
  far: { fill: ['boards', 'brick'], roof: ['boards', 'cloth'], mark: ['post', 'shrine'] },
};
// Everybody from one place builds alike, wherever they go.
export function builds(land, from) {
  const B = BUILD[land] ?? BUILD.vale,
    h = k => hash(num(from), k, 2503);
  return { fill: B.fill[floor(2 * h(1))], roof: B.roof[floor(2 * h(2))], mark: B.mark[floor(2 * h(3))], dye: [3, 4, 0, 7, 9, 13, 6, 11, 5, 2][floor(10 * h(4))] }; // prettier-ignore
}

// Which of the old houses is which. plots: where they stand, [{ x, z }]; gives their numbers, those lived in first, as `lots` has them, then those nobody has taken.
// The first of a part looks for a place away from the others, and everybody after them lives beside their own.
export function plotted(A, plots) {
  const n = min(A.old, plots.length), // whatever has been built since stands where it would have stood anyway
    free = new Set(Array.from({ length: n }, (_, i) => i)),
    own = {},
    all = [],
    D = (a, b) => hypot(plots[a].x - plots[b].x, plots[a].z - plots[b].z);
  A.lots.forEach(([w], k) => {
    let i = k;
    if (k < n && free.size) {
      const mine = own[w],
        // those who never left are where they always were
        cost = o =>
          w === 0
            ? o
            : mine
              ? min(...mine.map(m => D(o, m)))
              : -min(60, ...all.filter(j => j < n).map(j => D(o, j))) + 9 * hash(o, w, 2507);
      i = [...free].reduce((a, o) => (cost(o) < cost(a) ? o : a));
      free.delete(i);
    }
    (own[w] ??= []).push(i);
    all.push(i);
  });
  const l = [...all, ...[...free].sort((a, b) => hash(a, A.old, 2509) - hash(b, A.old, 2509))].filter(i => i < plots.length), // prettier-ignore
    has = new Set(l);
  for (let i = 0; i < plots.length; i++) if (!has.has(i)) l.push(i);
  return l;
}
// The plots of a place, h, in that order, so that everybody who counts its houses from the first finds those somebody lives in, then `fell` that stand empty.
export function ordered(h, A) {
  const sig = A ? A.old + ':' + A.lots.map(o => o[0]).join() : '';
  if ((h.parts ?? '') === sig) return;
  h.parts = sig;
  const l = (h.first ??= h.plots);
  h.plots = A ? plotted(A, l).map(i => l[i]) : l;
}
// How house i of a place is lived in: { w: the part it belongs to, first: its first house, mended: whether it had stood empty, since }, or null where nobody ever left.
export function lodging(A, i) {
  const o = A?.lots[i],
    w = o && A.wards.find(w => w.id === o[0]);
  return w?.build ? { w, first: A.lots.findIndex(q => q[0] === w.id) === i, mended: i < A.old, since: o[1] } : null; // prettier-ignore
}

export class Again {
  constructor(trade) {
    this.trade = trade;
  }
  r() {
    return this.trade.r('again');
  }
  one(l) {
    return l[floor(this.r() * l.length)];
  }
  // Whether this looks after it at all. Not the villages whose people have a book of their own, not the harbour, and not the two or three old ones who live apart.
  keeps(n) {
    return n.kind === 'town' && !n.own && !n.port && !n.lone;
  }
  // Nobody lives there, and nobody has come back yet.
  bare(N) {
    return N.folk <= 0 || (N.again && N.again.last !== null && N.again.since === null);
  }
  get towns() {
    return this.trade.set.nodes.filter(n => this.keeps(n));
  }
  land(id) {
    const n = this.trade.node[id];
    return !n ? 'far' : n.port ? 'sea' : n.kind === 'city' ? 'city' : (n.land ?? 'vale');
  }
  // How much sun those from there are used to: base/hues.js
  sun(id) {
    const { node } = this.trade,
      n = node[id];
    if (!n) return round(100 * far(id).traits.sun) / 100;
    return (n.kind === 'city' ? this.trade.nearNode(n, q => q.land) : n)?.land === 'sand' ? 0.9 : 0;
  }

  // ---- how it is given up
  // Every morning, for a place that is lived in. True if it is empty now.
  dwindles(n, N) {
    const { trade } = this,
      { day } = trade,
      A = N.again;
    const all = N.folk + this.#away(n);
    N.most = max(all, (N.most ?? all) * 0.9996);
    if (all < (A?.since ? (day - A.since < REST ? 0 : 2) : 6)) return (this.#empties(n, N), true);
    // those who have begun with nothing do not run from nothing
    if (A?.since && day - A.since < REST && N.folk < CLING) N.folk = CLING;
    // a blow, to a place that has had others before
    const blow = this.#blow(N),
      late = A?.since && day - A.since < REST;
    if (blow && !late && all < SMALL * N.most && !this.#many && this.r() < 0.02 * blow.k) return (this.#empties(n, N, blow), true); // prettier-ignore
    this.#tally(N);
    if (N.houses > 3 && all < RUIN * N.houses && this.r() < 0.02) {
      const B = (N.again ??= this.#begin(N, null));
      // the last to be taken is the first to be left
      B.lots.pop();
      B.fell.push(floor(day));
      N.houses--;
      trade.note('house given up', n, { to: n.id, w: 0 });
    }
    return false;
  }
  // Those who were called to the army, and may come home.
  #away(n) {
    return this.trade.s.parties.reduce((k, p) => k + (p.took?.[n.id] ? this.trade.alive(p).filter(m => m.levy === n.id).length : 0), 0); // prettier-ignore
  }
  // One in the whole land is enough for one time.
  get #many() {
    const { s, day } = this.trade;
    return this.towns.some(
      n => this.bare(s.nodes[n.id]) || day - (s.nodes[n.id].again?.last ?? -1e9) < SELDOM,
    );
  }
  #blow(N) {
    const { day } = this.trade,
      { hush } = N;
    if (N.hunger > 0.7) return { why: 'hunger', k: 1, e: N.hungry };
    if (N.burnt > 0.5 * N.houses) return { why: 'fire', k: 0.4 };
    if (hush && hush.day > day && hush.k > 0.5) return { why: hush.why, k: hush.k };
    if (N.cold > 0.5) return { why: 'cold', k: 0.6 };
    return null;
  }
  #begin(N, last) {
    const d = last ?? floor(this.trade.day);
    return {
      last,
      since: null,
      old: N.houses,
      lots: last === null ? Array.from({ length: N.houses }, () => [0, d]) : [],
      fell: last === null ? [] : Array.from({ length: N.houses }, () => last),
      wards: last === null ? [{ id: 0, n: N.folk, since: null }] : [],
      next: 1,
    };
  }
  #empties(n, N, blow) {
    const { trade } = this,
      day = floor(trade.day),
      { lots, fell = [] } = N.again ?? {},
      k = N.folk,
      // why they went, as far as the last weeks say
      e = trade.ledger.deeds({ to: n.id, since: day - 30 }, 40).filter(e => e.w > 0 || e.id === blow?.e).sort((a, b) => b.w - a.w)[0]; // prettier-ignore
    // all of it stands empty now, and some of it has for longer
    N.houses = fell.length + (lots?.length ?? N.houses);
    N.again = this.#begin(N, day);
    N.again.fell.splice(0, fell.length, ...fell);
    N.huts = 0;
    N.most = 0;
    N.folk = 0;
    N.left = day;
    // what can be carried goes with them
    const went = trade.seeks(n, N, k);
    this.#beside(went, n, day, k);
    if (N.trader && !N.out) N.trader = null;
    const to = trade.node[trade.set.sides[N.side].seat];
    if (to) trade.purses.pay(n.id, to.id, 0.8 * trade.purses.of(n.id));
    N.stock.food = min(2, N.stock.food);
    N.hunger = 0;
    delete N.hungry;
    delete N.hush;
    const d = trade.note('left empty', n, { to: n.id, n: round(k), ...(blow && { what: blow.why }), ...(went && { at: went.id }), why: because(blow?.e, e?.id), w: 3 }); // prettier-ignore
    N.again.why = d && [d.id];
  }
  // In a city they take a few houses next to each other (hinterland/js/parts.js): nodes[city].came, [{ from, day, n }], the last three.
  #beside(city, n, day, k) {
    if (city?.kind !== 'city' || k < 8) return;
    const C = this.trade.s.nodes[city.id];
    C.came = [...(C.came ?? []), { from: n.id, day, n: round(k) }].slice(-3);
  }
  // As many lots as houses, whoever has burnt or built one since yesterday.
  #tally(N) {
    const A = N.again;
    if (!A) return;
    const day = floor(this.trade.day),
      l = A.wards.filter(w => w.n > 0);
    while (A.lots.length > N.houses) A.lots.pop();
    while (A.lots.length < N.houses) A.lots.push([this.#crowded(A)?.id ?? 0, day]);
    // everybody belongs to some part: who is born there, and who comes alone
    const sum = l.reduce((v, w) => v + w.n, 0);
    if (sum > 0) for (const w of l) w.n *= N.folk / sum;
    A.wards = A.wards.filter(w => w.n > 0.5 || A.lots.some(o => o[0] === w.id));
  }
  // Who has least room.
  #crowded(A) {
    const of = w => A.lots.reduce((n, o) => n + (o[0] === w.id), 0);
    return A.wards.reduce((a, w) => (!a || w.n / (0.5 + of(w)) > a.n / (0.5 + of(a)) ? w : a), null);
  }

  // ---- and how it is lived in again
  // Every morning, for a place where nobody lives.
  waits(n, N) {
    const { trade } = this,
      A = (N.again ??= this.#begin(N, N.left ?? floor(trade.day)));
    N.left ??= A.last;
    this.#finds(n, N);
    if (A.since !== null) return;
    if (trade.day - A.last < LIE || trade.s.war?.of.includes(N.side)) return;
    const all = this.#who(n, N),
      need = min(
        1.5,
        all.reduce((v, o) => v + o.w, 0),
      );
    if (this.r() > 0.003 + 0.004 * need) return;
    this.#come(n, N, this.#pick(all));
  }
  // Somebody comes home, from the army, out of the wood or from a farm that burnt, and there is nobody. One or two do not stay, and nobody does who saw it happen.
  #finds(n, N) {
    const { trade } = this,
      k = N.folk;
    if (!k) return;
    N.folk = 0;
    if (k < 0) return;
    if (k < 3 || trade.day - N.again.last < LIE) trade.seeks(n, N, k);
    else this.#come(n, N, { from: n.id, back: true, why: 'home', n: () => round(k), goes: () => ({}) });
  }
  // And some who have set out on purpose. Nobody stays so soon after.
  found(n, N, k, from) {
    if (from === null || !this.trade.node[from] || k < 2 || this.trade.day - N.again.last < LIE)
      return this.#finds(n, N);
    N.folk = 0;
    this.#come(n, N, { from, why: 'room', n: () => k, goes: () => ({}) });
  }
  // The same at any hour, so that nobody is ever counted in a place where nobody lives.
  sends() {
    const { nodes } = this.trade.s;
    for (const n of (this.all ??= this.towns)) {
      const N = nodes[n.id];
      if (N.again && N.folk && this.bare(N)) this.#finds(n, N);
    }
  }
  // And for one where somebody does, as long as houses stand there that nobody has.
  fills(n, N) {
    const { trade } = this,
      A = N.again;
    if (!A || N.hunger > 0.2 || N.stock.food < 12) return;
    if (!A.fell.length) return;
    // those who are there need more room, and there are walls: it is less work than a new house
    const w = this.#crowded(A);
    if (w && N.folk > LIVE * N.houses && this.r() < 0.06) {
      this.#mends(A, N, w);
      trade.note('house mended', n, { to: n.id, by: w.from ?? n.id, w: 0 });
    }
    if (
      (A.since === null ? A.fell.length < 2 : trade.day - A.since < 40) ||
      A.wards.length >= MOST ||
      this.r() > (A.since === null ? 0.0015 : 0.007)
    )
      return;
    // those who follow are mostly from where the first were from, and people of another sort are the exception
    const all = this.#who(n, N),
      kin = all.filter(o => A.wards.some(w => w.from === o.from)),
      own = A.since !== null && this.r() < 0.75;
    if (own) return void this.#come(n, N, this.#pick(kin));
    if (A.since !== null && this.r() < 0.6) return;
    this.#come(n, N, this.#pick(all.filter(o => !kin.includes(o))));
  }
  #mends(A, N, w) {
    A.lots.push([w.id, floor(this.trade.day)]);
    A.fell.shift();
    N.houses = A.lots.length;
  }
  #pick(l) {
    let v = this.r() * l.reduce((n, o) => n + o.w, 0);
    return l.find(o => (v -= o.w) < 0) ?? l.at(-1) ?? null;
  }
  // Who might come, and how much they want to: [{ from, why, w, n, goes() }]. goes: they really leave there; gives { coin, head, ways }.
  #who(n, N) {
    const { trade } = this,
      { s } = trade,
      near = q => 1 / (1 + hypot(q.x - n.x, q.z - n.z) / 2500),
      l = [];
    for (const q of trade.set.nodes) {
      const Q = s.nodes[q.id];
      if (q === n || q.own || q.lone || trade.atWar(Q.side, N.side)) continue;
      if (q.kind === 'town' && Q.folk > 16) {
        const full = max(0, Q.folk / (Q.houses * 6 + Q.huts * 4) - 0.7),
          w = (2.2 * full + 1.2 * Q.hunger) * near(q);
        if (w > 0.05) l.push({ from: q.id, why: Q.hunger > 0.3 ? 'hunger' : 'room', w, n: () => 3 + floor(5 * this.r()), goes: k => ((Q.folk -= k), (Q.moved = (Q.moved ?? 0) + k), {}) }); // prettier-ignore
      } else if (q.kind === 'city' && Q.edge.folk > 25) l.push({ from: q.id, why: 'no place', w: 0.5 * min(2, Q.edge.folk / 80) * near(q), n: () => 4 + floor(6 * this.r()), goes: k => this.#gate(q, Q, n, k) }); // prettier-ignore
    }
    const A = N.again,
      ago = A.last === null ? 99 : (trade.day - A.last) / YEAR;
    if (ago < 7 && !A.wards.some(w => w.back)) l.push({ from: n.id, back: true, why: 'home', w: 0.35 - 0.04 * ago, n: () => 2 + floor(4 * this.r()), goes: k => this.#from(n, N, k) }); // prettier-ignore
    for (const b of (s.bands && trade.bands?.list) ?? []) {
      const m = b.men.length;
      if (b.old || b.holds || b.in || b.raid || b.horde || b.away || m < 3 || b.folk?.kept?.length || trade.bands.held(b) || [...b.men, ...(b.young ?? [])].some(o => o.out)) continue; // prettier-ignore
      l.push({ from: b.men[0].from, band: b, why: 'wild', w: 0.5 * near(b) * (b.food < 2 ? 1.5 : 0.7), n: () => m + (b.young?.length ?? 0), goes: () => this.#band(b, n) }); // prettier-ignore
    }
    // and once in a while somebody from so far away that nobody knows the place
    l.push({ from: 'far ' + (1 + floor(40 * hash(floor(trade.day / YEAR), num(n.id), 2511))), why: 'far', w: 0.12, n: () => 3 + floor(4 * this.r()), goes: () => ({ coin: 0 }) }); // prettier-ignore
    return l;
  }
  // Out of the nearest place where those who left went to.
  #from(n, N, k) {
    const { trade } = this,
      q = trade.nearNode(n, q => q !== n && !q.own && !q.lone && trade.s.nodes[q.id].side === N.side && (trade.s.nodes[q.id].edge ?? trade.s.nodes[q.id]).folk > k + 14) ?? trade.node[trade.set.sides[N.side].seat], // prettier-ignore
      Q = trade.s.nodes[q.id];
    (Q.edge ?? Q).folk = max(0, (Q.edge ?? Q).folk - k);
    return {};
  }
  // Households from before the gates, by name where they have one; they know where they are going.
  #gate(q, Q, n, k) {
    const G = this.trade.gates[q.id],
      l = (G?.homes ?? []).slice(0, 2),
      head = l.length ? G.grown(l[0])[0]?.name : undefined;
    let known = 0;
    for (const h of l) {
      known += h.folk.length;
      G.leaves(h, 'a house', n.id);
    }
    Q.edge.folk = max(0, Q.edge.folk - max(0, k - known));
    return { head };
  }
  // A band comes down out of the wood, all of them, with what they have made of themselves out there.
  #band(b, n) {
    const { trade } = this,
      head = b.men[0].n,
      name = b.name;
    for (const m of [...b.men, ...(b.young ?? [])]) trade.residents.leaves({ from: m.from ?? b.from, to: n.id, why: 'a house', coin: 0, folk: [{ name: m.n, age: m.born !== undefined ? max(1, (trade.day - m.born) / YEAR) : m.age !== undefined ? m.age + (trade.day - m.since) / YEAR : 19 + 20 * hash(num(m.i), 1, 2513), hues: m.hues, mind: m.i }] }); // prettier-ignore
    b.men = []; // they have not died: whoever they were goes with them
    b.young = [];
    trade.bands.ends(b, n.id, null, true);
    return { head, name };
  }
  #come(n, N, o) {
    if (!o) return;
    const { trade } = this,
      A = N.again,
      first = this.bare(N),
      day = floor(trade.day),
      k = o.n(),
      got = o.goes(k) ?? {},
      w = this.#joins(n, N, o, k, day, got);
    if (!o.back) trade.purses.pay(o.from, n.id, 1.5 * k);
    N.folk += k;
    N.hunger = first ? 0 : N.hunger;
    N.stock.food += 4 + 0.6 * k;
    const said = { by: w.from, to: n.id, name: w.head, n: k, what: w.why, ...(w.name && { of: w.name }), why: because(...(first ? (A.why ?? []) : [])), w: first ? 3 : 2 }; // prettier-ignore
    if (!first) return void trade.note('came among them', n, said);
    A.since = day;
    N.left = null;
    N.loyal = 0.7;
    const home = trade.s.nodes[w.from];
    if (home) N.side = home.side;
    trade.note('settled', n, said);
  }
  #joins(n, N, o, k, day, got = {}) {
    const A = N.again,
      land = o.band ? 'wild' : this.land(o.from),
      kin = !o.band && A.wards.find(w => w.from === o.from && !w.name && !w.back === !o.back),
      w = kin || {
        id: A.next++,
        from: o.from,
        ...(got.name && { name: got.name }),
        ...(o.back && { back: true }),
        head:
          got.head ??
          (/^far /.test(o.from)
            ? named(o.from, floor(2 * hash(day, num(n.id), 2517)), hash(day, num(n.id), 2519))
            : this.trade.name('again')),
        why: o.why,
        n: k,
        since: day,
        build: builds(land, got.name ?? o.from),
        sun: this.sun(o.from),
        ways: { from: o.from, has: {} },
      };
    if (kin) w.n += k;
    else A.wards.push(w);
    for (let i = max(1, round(k / 4)); i > 0 && A.fell.length; i--) {
      A.lots.push([w.id, day]);
      A.fell.shift();
    }
    // those who stand there without a roof build one
    if (!A.lots.length) A.lots.push([w.id, day]);
    N.houses = A.lots.length;
    return w;
  }

  // ---- before the first day
  // No land is so new that this has not happened in it. In one world in four a town was given up once, in the time of those who are old now, and is lived in by
  // others; and in some there is one where nobody has gone back yet.
  past() {
    const { trade } = this,
      day = floor(trade.day),
      l = this.towns.filter(n => (n.plots ?? 9) > 5),
      take = () => l.splice(floor(this.r() * l.length), 1)[0];
    if (l.length > 4 && this.r() < 0.25) {
      const n = take(),
        N = trade.s.nodes[n.id],
        years = 3 + 15 * this.r(),
        lay = 2 + 7 * this.r();
      N.huts = N.more = 0;
      N.houses = min(N.houses, n.plots ?? 9);
      delete N.since;
      const A = (N.again = this.#begin(N, floor(day - (years + lay) * YEAR)));
      A.since = floor(day - years * YEAR);
      N.folk = 0;
      const parts = this.r() < 0.6 ? 1 : 2 + floor(1.4 * this.r());
      for (let i = 0; i < parts && A.fell.length; i++) {
        const all = this.#who(n, N).filter(o => !o.band && !A.wards.some(w => w.from === o.from)),
          // where everybody had room then, they came from wherever they came from
          o = this.r() < 0.5 && all.length ? this.#pick(all) : this.#anybody(n, A);
        if (!o) continue;
        const k = 3 + floor(5 * this.r());
        this.#joins(n, N, o, k, i ? floor(A.since + (day - A.since) * (0.15 + 0.75 * this.r())) : A.since);
        N.folk += k;
      }
      // the older ones have had children since
      for (const w of A.wards) {
        const more = floor(((day - w.since) / YEAR) * 0.35);
        w.n += more;
        N.folk += more;
        if (more > 3 && A.fell.length > 1) this.#mends(A, N, w);
      }
      A.lots.sort((a, b) => a[1] - b[1]);
    }
    if (l.length > 4 && this.r() < 0.35) {
      const n = take(),
        N = trade.s.nodes[n.id];
      N.huts = N.more = 0;
      N.houses = min(N.houses, n.plots ?? 9);
      delete N.since;
      N.again = this.#begin(N, floor(day - (0.4 + 4 * this.r()) * YEAR));
      N.left = N.again.last;
      // mostly they are spread all over the city by now
      const k = 8 + floor(14 * this.r());
      if (this.r() < 0.2) this.#beside(trade.node[trade.set.sides[N.side].seat], n, N.again.last, k);
      N.folk = 0;
      N.stock.food = 0;
    }
  }
  #anybody(n, A) {
    const q = this.one(this.trade.set.nodes.filter(q => q !== n && q.kind !== 'farm' && !q.lone && !A.wards.some(w => w.from === q.id))); // prettier-ignore
    return this.r() < 0.18 ? { from: 'far ' + (1 + floor(40 * this.r())), why: 'far' } : { from: q.id, why: this.one(['room', 'hunger', 'no place']) }; // prettier-ignore
  }
}
