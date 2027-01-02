// The seat of sworn brothers (sworn.js): one fortified place, by itself, a few farms round it, and those who work them. It is no town and no village, it is under nobody's crown, and the
// people there did not found it: they came when they had nothing left to eat, or when their farm was burnt, and what they gave for bread and a wall was themselves. They may not leave.
//   What they grow is divided, and the larger part is the order's: it eats of it, and sells the rest where it is wanted. How large that part is, and what happens to whoever runs away,
//   follows from who is at the head of the place. Some run. Some of those are fetched back before everybody, some get through, and whoever has been gone for a year and a day is free.
//   Where it gets too much for too many at once, and most of the brothers are out on the road, they rise. That can end either way.
// Kept in the order (trade.s.sworn): seat: { x, z, node: the town it is nearest to, since, walls: 0 to 1, hard: 0 to 1, word, faith: what they are called, and how many of them hold with it (bonds.js), grain: what they have of their own, serfs: [serf], e },
//   runs: [{ i, n, born, from, day, to, now, free }]  those who have got away: to: the place they live in, now: who they are there
//   want: { what: 'strong' | 'land' | 'craft', day, e } or null: whom they are looking for just now, by what the place lacks
//   serf: { does: what they are good at, where that is known; i: their number in the book, n: name, born: a day, from: a node, since, woe: 0 to 1, why: 'hungry' | 'burnt' | 'nothing' | 'born' there | 'sold', back: how often they were fetched }
// The men of the order's house in that town are those at the seat.
import { YEAR } from './world.js';
import { because } from './ledger.js';
import { hash } from './random.js';
import { WORDS, believes, restless } from './bonds.js';

const { floor, min, max, round, hypot } = Math,
  D = (a, b) => hypot(a.x - b.x, a.z - b.z);
export const SEAT = {
  men: 5, // so many there have to be before they build
  coin: 30,
  most: 24, // who work there
  to: 4, // so many share a farm
  grows: 0.3, // of food, by one of them, in a day of an ordinary year
  eats: 0.11,
  part: [0.35, 0.68], // what of it is the order's, by how hard it is
  free: YEAR + 1, // days after which nobody can fetch them any more
  price: 26, // coin, for one of them
  pays: [10, 20], // and what they give for somebody who is brought to them; for one they are looking for
};
export class Serfs {
  constructor(sworn) {
    this.sworn = sworn;
  }
  get trade() {
    return this.sworn.trade;
  }
  r() {
    return this.sworn.r();
  }
  get seats() {
    return this.sworn.list.filter(o => o.seat);
  }
  // Nobody else hides or settles here.
  near(x, z, r) {
    return this.seats.some(o => hypot(o.seat.x - x, o.seat.z - z) < r);
  }
  house(o) {
    return o.seat && o.houses.find(h => h.node === o.seat.node);
  }
  farms({ serfs }) {
    return serfs.length ? 1 + floor((serfs.length - 1) / SEAT.to) : 0;
  }
  // Where one could be: level ground off the road, by a town rather than a city, and where nobody has a fire. from: a node, as near to that as can be.
  site(from) {
    const { set, s, node } = this.trade,
      towns = set.nodes.filter(
        n => n.kind === 'town' && !this.sworn.at(n.id) && this.trade.route(from, n.id),
      ),
      l = (set.seats ?? set.lairs)
        .filter(([x, z]) => !this.near(x, z, 600) && s.gangs.every(g => hypot(g.x - x, g.z - z) > 320))
        .map(([x, z]) => {
          const at = { x, z },
            n = towns.reduce((a, b) => (!a || D(b, at) < D(a, at) ? b : a), null);
          return n && D(n, at) < 1500 ? [D(node[from], at) + D(n, at), x, z, n] : null;
        })
        .filter(Boolean)
        .sort((a, b) => a[0] - b[0]);
    return l[0] ? { x: l[0][1], z: l[0][2], node: l[0][3].id } : null;
  }
  // h: their house in the town beside it.
  founds(o, { x, z, node }, more = {}) {
    const hard = round(100 * (0.15 + 0.8 * this.r())) / 100;
    o.seat = {
      x,
      z,
      node,
      since: floor(this.trade.day),
      walls: 0.08,
      hard,
      word: WORDS[+(hard > 0.5)],
      faith: 0.2,
      grain: 8,
      serfs: [],
      ...more,
    };
    if (more.since !== undefined)
      for (let i = 0; i < 400; i++) o.seat.faith = believes(o.seat.faith, { care: 1 - hard, years: 20 });
    return o.seat;
  }
  // One that has stood for years, with those who belong to it.
  past(o) {
    const at = this.site(o.houses[0].node);
    if (!at) return;
    this.founds(o, at, { since: o.since + YEAR, walls: 1, grain: 30 });
    const k = 7 + floor(6 * this.r());
    for (let i = 0; i < k; i++) {
      const m = this.trade.man(1),
        born = floor(this.trade.day - (18 + 26 * this.r()) * YEAR),
        came = o.since + YEAR * (1 + 12 * this.r()),
        why = came < born + 9 * YEAR ? 'born' : ['hungry', 'burnt', 'nothing'][floor(3 * this.r())];
      o.seat.serfs.push({ i: m.i, n: m.n, born, from: o.seat.node, since: floor(max(came, born)), woe: round(40 * this.r()) / 100, why, back: 0 }); // prettier-ignore
    }
    return at;
  }
  // ---------------------------------------------------------------- whom they are looking for
  // m: { does, born, from }: whoever comes from a village has worked the land.
  fits(what, m) {
    const age = (this.trade.day - m.born) / YEAR;
    return what === 'strong' ? age >= 20 && age < 36 : what === 'craft' ? m.does === 'craft' : m.does === 'land' || this.trade.node[m.from]?.kind !== 'city'; // prettier-ignore
  }
  pays(o, m) {
    return SEAT.pays[+!!(m.of !== o.id && o.seat?.want && this.fits(o.seat.want.what, m))];
  }
  #wants(o, h, day) {
    const { seat } = o,
      { want } = seat;
    if (want && (day - want.day > 40 || seat.serfs.length >= SEAT.most)) seat.want = null;
    if (seat.want || seat.serfs.length >= SEAT.most || h.coin < SEAT.pays[1] || this.r() > 0.03) return;
    const what = seat.walls < 0.9 ? 'strong' : seat.grain < 2 * seat.serfs.length ? 'land' : !seat.serfs.some(m => m.does === 'craft') ? 'craft' : this.r() < 0.5 ? 'strong' : 'land', // prettier-ignore
      e = this.#note('is looking for somebody', o, { by: o.id, name: o.name, what, n: SEAT.pays[1], w: 1, why: because(o.e) }); // prettier-ignore
    seat.want = { what, day, e: e?.id };
  }
  // One more belongs to them.
  #in(o, m) {
    const { want } = o.seat;
    if (want && this.fits(want.what, m)) {
      m.does = want.what;
      o.seat.want = null;
    }
    o.seat.serfs.push(m);
  }
  // Somebody was brought here and paid for. Who knew what it was is not the worst off; who was told something else does not forget it.
  buys(o, { i, n, born, from, back = 0, said, does, of, e }, pays) {
    const { trade } = this,
      { seat } = o,
      knew = said === 'bound';
    if (of === o.id) return this.returns(o, { i, n, born, from, back, e }, pays);
    const m = { i, n, born, from, since: floor(trade.day), woe: knew ? 0.12 : 0.55, why: knew ? 'nothing' : 'sold', back: 0, ...(does && { does }) }; // prettier-ignore
    this.#in(o, m);
    const d = this.#note('was sold to them', o, { by: 'you', to: i, name: n, ...trade.residents.soul(m), what: o.name, how: knew ? 'knew' : 'did not know', n: pays, w: knew ? 1 : 2, why: because(e) }); // prettier-ignore
    m.e = d?.id;
    trade.brought.sold(i, knew, n, seat.node);
    return d;
  }
  // One of their own, who had got away. n: what whoever brought them has for it.
  returns(o, { i, n, born, from, back = 0, why = 'nothing', e }, pays) {
    const { trade } = this;
    this.#back(o, { i, n, born, from, since: floor(trade.day), woe: 0.5, why, back }, o.seat, { id: e });
    if (pays) trade.lives.happened({ who: [i], thing: 'you', living: 1, did: 'sold by', loss: 0.8, wrong: 1, place: trade.node[o.seat.node].name }); // prettier-ignore
    return trade.ledger?.get(o.seat.serfs.at(-1).e) ?? true;
  }
  #note(kind, o, more) {
    const at = more.at ?? o.seat;
    delete more.at;
    return this.trade.note(kind, at, { node: more.node ?? o.seat?.node, ...more });
  }

  // ---------------------------------------------------------------- every morning
  dawn(o, day) {
    this.#runs(o, day);
    const { seat } = o,
      h = this.house(o);
    if (!seat) return;
    if (!h) return this.#falls(o, null);
    const { trade } = this,
      all = seat.serfs,
      woe = all.reduce((n, m) => n + m.woe, 0) / max(1, all.length),
      good = k => all.filter(m => m.does === k).length,
      made = (all.length + 0.3 * good('land')) * SEAT.grows * (trade.s.sky ?? 1) * (1 - 0.4 * woe),
      [a, b] = SEAT.part,
      theirs = made * (a + (b - a) * seat.hard);
    h.store.food = min(90, h.store.food + theirs);
    seat.grain = min(4 * all.length + 8, seat.grain + made - theirs - SEAT.eats * all.length);
    h.store.wares = min(30, h.store.wares + 0.06 * good('craft')); // shoes, pots, whatever it is they can make
    let hungry = false;
    if (seat.grain < 0) {
      // the order has it, and it is for the order to say
      const gives = seat.hard < 0.6 || this.r() < 0.3 ? min(-seat.grain, h.store.food) : 0;
      h.store.food -= gives;
      seat.grain += gives;
      hungry = seat.grain < -0.01;
      seat.grain = max(0, seat.grain);
    }
    // stone by stone, and it is they who carry it
    if (seat.walls < 1 && all.length) {
      const w = min(0.4, h.store.wood);
      h.store.wood -= w;
      seat.walls = min(1, seat.walls + (0.004 + 0.02 * w) * min(1, (all.length + 2 * good('strong')) / 6));
    }
    seat.faith = believes(seat.faith, { care: 1 - seat.hard, years: (day - seat.since) / YEAR, hungry: +hungry }); // prettier-ignore
    for (const m of all) m.woe = max(0, min(1, m.woe + 0.0045 * seat.hard + (hungry ? 0.02 : 0) + (seat.walls < 1 ? 0.001 : 0) - 0.0028)); // prettier-ignore
    this.#wants(o, h, day);
    this.#comes(o, day);
    // and whoever is born there belongs there: they are counted from the day on which they are sent out into the strips
    if (
      day - seat.since > 14 * YEAR &&
      all.length > 3 &&
      all.length < SEAT.most &&
      this.r() < 0.0006 * all.length
    ) {
      const m = trade.man(1);
      all.push({ i: m.i, n: m.n, born: floor(day - 14 * YEAR), from: seat.node, since: floor(day - 14 * YEAR), woe: 0.1, why: 'born', back: 0 }); // prettier-ignore
    }
    for (const m of [...all]) {
      const age = (day - m.born) / YEAR;
      if (this.r() < (age > 50 ? 0.0009 * (age - 49) : 0.00012) * (hungry ? 4 : 1))
        this.dies(o, m, hungry ? 'hunger' : 'work'); // prettier-ignore
      else if (this.r() < 0.007 * m.woe * m.woe * restless(seat.faith)) this.runs(o, m);
    }
    this.#rises(o, h, woe);
  }
  // Somebody stands at the gate who has nothing left.
  #comes(o, day) {
    const { trade } = this,
      { seat } = o;
    if (seat.serfs.length >= min(SEAT.most, 5 + 20 * seat.walls) || this.r() > 0.16) return;
    const burnt = (trade.ledger?.deeds({ kind: ['burnt', 'sacked', 'raided', 'left empty'], since: day - 20 }, 30) ?? []).find(e => hypot(e.x - seat.x, e.z - seat.z) < 4500), // prettier-ignore
      N = id => trade.s.nodes[id],
      need = n => N(n.id).stock.food / max(1, N(n.id).folk),
      l = trade.set.nodes.filter(n => n.kind === 'town' && N(n.id).folk > 9 && D(n, seat) < 4500).sort((p, q) => need(p) - need(q)), // prettier-ignore
      from = burnt ? trade.nearNode(burnt, n => n.kind === 'town' && N(n.id).folk > 6) : l[0];
    if (!from) return;
    const why = burnt ? 'burnt' : need(from) < 0.5 ? 'hungry' : 'nothing';
    if (why === 'nothing' && this.r() > 0.22) return;
    const e =
      burnt ??
      trade.ledger?.deeds({ kind: ['hungry', 'stores gone', 'bad harvest'], since: day - 40 }, 1)?.[0];
    // whoever has least, of those one can ask
    const some = [0, 1, 2, 3].map(() => trade.residents.any(from.id, this.r())).filter(p => p && p.id !== 'you' && !p.gone && p.adult && p.years < 55 && p.free && !p.tied && !p.post); // prettier-ignore
    const p = some.sort((a, b) => a.coin - b.coin)[0],
      man = trade.man(1, p ? { n: p.name } : {}),
      m = { i: man.i, n: man.n, born: floor(day - (p?.years ?? 20 + 20 * hash(man.i, 1, 2131)) * YEAR), from: from.id, since: day, woe: 0.1, why, back: 0 }; // prettier-ignore
    if (p) {
      if (!trade.residents.lets(p, m.i, 'bound')) return;
    } else {
      if (trade.residents.any(from.id, 0.5) || N(from.id).folk < 10) return;
      N(from.id).folk -= 1;
    }
    this.#in(o, m);
    const d = this.#note('went to them for bread', o, { by: from.id, node: from.id, to: o.id, name: m.n, ...trade.residents.soul(m), what: o.name, how: why, w: 1, why: because(e?.id, o.e) }); // prettier-ignore
    m.e = d?.id;
    trade.lives.happened({ who: [m.i], thing: o.name, did: 'belongs to', loss: 0.6, relief: why === 'nothing' ? 0 : 0.5, place: trade.node[seat.node].name }); // prettier-ignore
  }
  dies(o, m, how, by) {
    const { seat } = o,
      { trade } = this;
    seat.serfs = seat.serfs.filter(q => q !== m);
    trade.s.dead++;
    if (trade.lives.past(m.i)) trade.residents.mourns(m.i, how);
    return this.#note('died bound', o, { by: by ?? undefined, to: o.id, name: m.n, ...trade.residents.soul(m), what: o.name, how, w: 1, why: because(m.e) }); // prettier-ignore
  }

  // ---------------------------------------------------------------- those who run
  // helped: 'you', if somebody showed them the way.
  runs(o, m, helped) {
    const { trade } = this,
      { seat } = o,
      h = this.house(o),
      e = this.#note('ran from the order', o, { by: m.i, to: o.id, name: m.n, ...trade.residents.soul(m), what: o.name, how: m.why, ...(helped && { helped }), w: 1, why: because(m.e) }); // prettier-ignore
    seat.serfs = seat.serfs.filter(q => q !== m);
    // there are horses, and only one road
    if (!helped && h?.men.length > 1 && this.r() < 0.28 + 0.3 * seat.hard)
      return void this.#back(o, m, seat, e);
    // home, where they are known; or into a city, where nobody is
    const home = trade.s.nodes[m.from]?.folk > 4 && this.r() < 0.5 ? m.from : trade.nearNode(seat, n => n.kind === 'city').id, // prettier-ignore
      q = trade.residents.enters(m.i, home, { name: m.n, why: 'ran away', age: (trade.day - m.born) / YEAR });
    if (!q) trade.s.nodes[home].folk += 1;
    if (q && helped) trade.lives.happened({ who: [q.id], thing: helped, living: 1, did: 'led away by', good: 0.7, relief: 0.6, place: trade.node[home].name }); // prettier-ignore
    this.hides(o, m, home, q?.id ?? null, e?.id);
    return home;
  }
  // Whoever is playing has one of them by their side from here on (brought.js). how: 'ran': in the night, and the order would like to know where they are; 'bought': paid for.
  leads(o, m, how) {
    const { trade } = this,
      h = this.house(o),
      ran = how === 'ran',
      e = this.#note(ran ? 'ran from the order' : 'was bought free', o, ran ? { by: m.i, to: o.id, name: m.n, ...trade.residents.soul(m), what: o.name, how: m.why, helped: 'you', w: 1, why: because(m.e) } : { by: 'you', to: m.i, name: m.n, ...trade.residents.soul(m), of: o.name, n: SEAT.price, how: 'along', w: 2, why: because(m.e) }); // prettier-ignore
    o.seat.serfs = o.seat.serfs.filter(q => q !== m);
    if (!ran && h) h.coin += SEAT.price;
    trade.lives.happened({ who: [m.i], thing: 'you', living: 1, did: ran ? 'led away by' : 'bought free by', good: 0.7, relief: 0.6, place: trade.node[o.seat.node].name }); // prettier-ignore
    return trade.brought.takes({ i: m.i, n: m.n, born: m.born, from: m.from, how, ...(ran && { of: o.id }), back: m.back, why: m.why, ...(m.does && { does: m.does }), e: e?.id }); // prettier-ignore
  }
  // now: who they are in the place they have got to, if anybody there knows
  hides(o, m, to, now, e) {
    (o.runs ??= []).push({ i: m.i, n: m.n, born: m.born, from: m.from, day: floor(this.trade.day), to, now, back: m.back, why: m.why, e }); // prettier-ignore
  }
  #back(o, m, at, e) {
    const { trade } = this;
    m.back++;
    m.woe = 0.35 + 0.3 * o.seat.hard; // for a while nobody tries again, they least of all
    for (const q of o.seat.serfs) q.woe = max(0, q.woe - 0.06);
    o.seat.serfs.push(m);
    const d = this.#note('was fetched back', o, { at, node: at.id ?? o.seat.node, by: o.id, to: m.i, name: m.n, ...trade.residents.soul(m), what: o.name, hard: o.seat.hard > 0.5 || undefined, w: at.id ? 2 : 1, why: because(e?.id) }); // prettier-ignore
    m.e = d?.id ?? m.e;
    trade.lives.happened({ who: [m.i], to: o.name, thing: o.name, did: 'fetched back by', hurt: o.seat.hard > 0.5 ? 0.6 : 0.2, loss: 0.6, danger: 0.4, place: trade.node[o.seat.node].name }); // prettier-ignore
  }
  #runs(o, day) {
    for (const q of [...(o.runs ?? [])]) {
      if (q.now && !this.trade.residents.person(q.now)) o.runs.splice(o.runs.indexOf(q), 1);
      else if (day - q.day >= SEAT.free) {
        o.runs.splice(o.runs.indexOf(q), 1);
        this.#note('a year and a day', o, { at: this.trade.node[q.to], node: q.to, by: q.now ?? q.i, name: q.n, soul: q.now ?? q.i, of: o.name, w: 1, why: because(q.e) }); // prettier-ignore
      }
    }
  }
  // Brothers come to a place where one of those lives who belong to them.
  looks(o, node) {
    const { trade } = this,
      q = o.seat && o.runs?.find(q => q.to === node);
    if (!q || this.r() > 0.25 + 0.5 * o.seat.hard) return;
    const p = q.now && trade.residents.person(q.now),
      man = trade.man(1, { n: q.n });
    if (p) {
      if (p.gone || !trade.residents.lets(p, man.i, 'bound')) return;
    } else if (q.now || trade.s.nodes[node].folk < 5) return;
    else trade.s.nodes[node].folk -= 1;
    o.runs.splice(o.runs.indexOf(q), 1);
    this.#back(o, { i: man.i, n: q.n, born: q.born, from: q.from, since: floor(trade.day), woe: 0.5, why: q.why, back: q.back }, trade.node[node], { id: q.e }); // prettier-ignore
  }
  // Somebody pays for one of them. They go home.
  frees(o, m, by) {
    const { trade } = this,
      h = this.house(o),
      home = trade.s.nodes[m.from]?.folk > 0 ? m.from : o.seat.node;
    o.seat.serfs = o.seat.serfs.filter(q => q !== m);
    if (h) h.coin += SEAT.price;
    const q = trade.residents.enters(m.i, home, {
      name: m.n,
      why: 'set free',
      age: (trade.day - m.born) / YEAR,
    });
    if (!q) trade.s.nodes[home].folk += 1;
    else trade.lives.happened({ who: [q.id], thing: by, living: 1, did: 'bought free by', good: 0.8, relief: 0.8, place: trade.node[home].name }); // prettier-ignore
    return this.#note('was bought free', o, { by, to: m.i, name: m.n, ...trade.residents.soul(m), of: o.name, node: home, n: SEAT.price, w: 2, why: because(m.e) }); // prettier-ignore
  }

  // ---------------------------------------------------------------- and when it is too much
  #rises(o, h, woe) {
    const { seat } = o,
      n = seat.serfs.length,
      k = h.men.length;
    if (n < 7 || woe < 0.45 || n < 2.2 * k || this.r() > 0.05 * woe * restless(seat.faith)) return;
    const { trade } = this,
      us = n * (0.5 + this.r()),
      them = k * 2.6 * (1 + 0.5 * seat.walls) * (0.5 + this.r()),
      won = us > them,
      dead = max(1, round(n * (won ? 0.12 : 0.28) * (0.5 + this.r()))),
      fell = min(k, round(k * (won ? 0.6 : 0.12) * (0.5 + this.r()))),
      e = this.#note('rose against the order', o, { by: seat.node, to: o.id, name: o.name, n, dead, fell, won, how: seat.hard > 0.5 ? 'hard' : 'bread', w: 3, why: because(...seat.serfs.map(m => m.e).slice(-2), o.e) }); // prettier-ignore
    for (const m of seat.serfs.slice().sort((a, b) => hash(a.i, 3, 2131) - hash(b.i, 3, 2131)).slice(0, dead)) this.dies(o, m, 'the rising', o.id); // prettier-ignore
    for (const m of h.men.splice(0, fell)) (trade.s.dead++, this.sworn.falls(m));
    o.e = e?.id ?? o.e;
    if (won) return this.#falls(o, e);
    // it is quiet then. Whoever is at the head of it may have learned something, or the opposite
    seat.hard = round(100 * max(0.1, min(0.95, seat.hard + (this.r() < 0.5 ? -0.2 : 0.12)))) / 100;
    for (const m of seat.serfs) m.woe = min(m.woe, 0.25);
  }
  // Nobody holds it any more, and nobody is held there.
  #falls(o, e) {
    const { trade } = this,
      { seat } = o,
      h = this.house(o);
    for (const m of seat.serfs) {
      const home = trade.s.nodes[m.from]?.folk > 0 ? m.from : seat.node;
      if (!trade.residents.enters(m.i, home, { name: m.n, why: 'nobody holds them', age: (trade.day - m.born) / YEAR })) trade.s.nodes[home].folk += 1; // prettier-ignore
    }
    seat.serfs = [];
    if (e && h) this.sworn.loses(o, h);
    o.seat = null;
    o.runs = [];
  }
  // The order is no more.
  ends(o) {
    if (o.seat) this.#falls(o, null);
  }
  // Whom a number stands for, for whoever draws them: [order, serf].
  who(i) {
    for (const o of this.seats) for (const m of o.seat.serfs) if (m.i === i) return [o, m];
    return null;
  }
}
