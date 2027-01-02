// What befalls people who live in the wild (bands.js) and cannot be put right round their own fire: somebody has not come back, there is nothing left to
// eat but what stands in somebody's barn, the skins they cured are gone, a village wants to be rid of them, or somebody from there wants to live as they do.
//
// It happens, goes on and ends with nobody there. What is behind it is decided by how things stand on that day, and most of it is nothing much:
// the one who is missing is late, the village gets used to the noise. Whoever plays may come across it from either side, and may be too late.
//
// Part of base/trade.js, kept with the bands in trade.s.bands.troubles, plain data. A trouble:
//   { id, kind, band, day, until, over: the day it ended, how: which way, by: 'you' or who else, ask: the id of who asks for help over it (needs.js),
//     cause: the deed it began from, where one is known, e: its own first deed. The first deed names the cause, every later one the first (why). }
//   'lost'   somebody is not back: name, i (their number), fact 'late' | 'hurt' | 'held' | 'home', node (who holds them, or where home is), way, far (hurt: from the fire)
//   'child'  one of their young is not where it sleeps: name, i, fact 'asleep' (under the skins) | 'wood' | 'kept' (node, where somebody has taken it in), way, far
//   'raid'   they mean to take food: node. warned: how likely it is that somebody sits up for them; with: whoever plays keeps watch for them
//   'hides'  n skins are gone: fact 'thief' | 'own', node, thief (folk.js) or name and i (one of their own)
//   'drive'  a place wants them gone: node, why 'grain' | 'noise'
//   'join'   somebody wants to live with them: node, who (folk.js), name, why 'hungry' | 'alone' | 'heard'
// Ends (how): lost: 'back', 'brought', 'dead', 'home', 'freed'   raid: 'fed', 'took', 'caught', 'given'   hides: 'back', 'sold', 'given', 'found out'
//   child: 'back', 'brought', 'returned', 'friends', 'kept', 'fetched'   drive: 'moved', 'stood', 'quiet', 'peace'   join: 'went', 'stayed'   any: 'gone', when there is no such band any more
// A band has friends: { node: person } where a child of theirs was looked after: they take nothing there, and nobody there wants them gone.
import { YEAR } from './world.js';
import { plan, number } from './campday.js';
import { because } from './ledger.js';

const KEPT = 6, // days one that is over is still talked about
  NEAR = 1900, // how far away a place has anything to do with them
  D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  best = l => l.reduce((a, b) => (b[1] > a[1] ? b : a))[0];

export class Troubles {
  constructor(trade) {
    this.trade = trade;
    this.onEnd = () => {}; // (trouble)
  }
  get bands() {
    return this.trade.bands;
  }
  get needs() {
    return this.trade.needs;
  }
  get list() {
    return (this.bands.s.troubles ??= []);
  }
  get day() {
    return this.trade.day;
  }
  r() {
    return this.trade.r('troubles');
  }
  one(l) {
    return l[Math.floor(this.r() * l.length)];
  }
  // What a band is in the middle of, or null.
  of(band) {
    return this.list.find(t => t.band === band.id && !t.over) ?? null;
  }
  band(t) {
    return this.bands.of(t.band);
  }
  man(t) {
    const b = this.band(t);
    return (t.kind === 'child' ? b?.young : b?.men)?.find(m => m.i === t.i) ?? null;
  }
  who(t) {
    return this.needs?.people.person(t.who ?? t.thief) ?? null;
  }
  ask(t) {
    return this.needs?.s.asks.find(a => a.id === t.ask) ?? null;
  }
  #note(t, kind, o = {}) {
    const b = this.band(t) ?? { x: 0, z: 0 },
      e = this.trade.ledger?.note(kind, Math.floor(this.day), b.x, b.z, { by: t.band, w: 1, ...o, why: because(t.e ?? t.cause) }); // prettier-ignore
    t.e ??= e?.id;
    return e;
  }
  // Places that have to do with them, the nearest first.
  places(b, kind, to = NEAR) {
    return this.trade.set.nodes
      .filter(
        n =>
          n.kind !== 'city' &&
          (!kind || n.kind === kind) &&
          D(n, b) < to &&
          this.trade.s.nodes[n.id].folk > 3,
      )
      .sort((p, q) => D(p, b) - D(q, b));
  }
  // The people one could talk to there. A farm has some as soon as it is asked for them.
  folk(node, n = 3) {
    const F = this.needs?.people;
    if (!F) return [];
    const l = F.at(node);
    if (l[0]?.real) return l;
    if (this.trade.residents.at(node)) return l;
    while (F.at(node).length < n) F.join(node);
    return F.at(node);
  }

  // ---------------------------------------------------------------- once a day, after the bands themselves
  dawn() {
    if (!this.needs) return;
    for (const t of this.list) if (!t.over) this.#goes(t);
    if (this.list.some(t => t.over && this.day - t.over >= KEPT))
      this.bands.s.troubles = this.list.filter(t => !t.over || this.day - t.over < KEPT);
    for (const b of [...this.bands.list])
      if (!this.of(b) && b.men.length > 2 && this.r() < 0.075) this.rise(b);
  }
  // Something comes up for this band, whatever is most likely as things are. kind: only that. Null if there is no reason for any.
  rise(b, kind) {
    const l = Object.entries(this.reasons(b)).filter(([k, v]) => v > 0 && (!kind || k === kind));
    if (!l.length) return null;
    const k = best(l.map(([k, v]) => [k, v * (0.4 + this.r())]));
    return this[k](b);
  }
  // How much there is to be said for each, from what is true today.
  reasons(b) {
    const { s } = this.trade,
      [town] = this.places(b, 'town'),
      robbed = this.places(b).some(n => b.shuns[n.id] > this.day),
      { ways } = b;
    return {
      lost: b.men.length > 3 ? 0.35 + (this.#winter() ? 0.3 : 0) + (robbed ? 0.3 : 0) : 0,
      raid: b.food < b.men.length * 1.5 && this.#barn(b) ? 1.3 : 0,
      hides: (b.hides ?? 0) >= 2 && town ? 0.25 + 0.25 * ways.skins : 0,
      child: b.young?.some(c => !c.out) ? 0.4 : 0,
      drive:
        town && !b.friends?.[town.id]
          ? (b.shuns[town.id] > this.day ? 1 : 0) + (ways.call > 0.25 && D(town, b) < 1300 ? 0.6 : 0)
          : 0,
      join: town && b.men.length < 13 ? 0.25 + 0.4 * b.sure + s.nodes[town.id].hunger : 0,
    };
  }
  #winter() {
    return (((this.day % YEAR) + YEAR) % YEAR) / (YEAR / 4) >= 3;
  }
  #barn(b) {
    return this.places(b, null, 2300).find(
      n => this.trade.s.nodes[n.id].stock.food > 6 && !b.friends?.[n.id],
    );
  }
  #new(b, kind, days, o) {
    const { s } = this.bands,
      t = {
        id: (s.nextTrouble = (s.nextTrouble ?? 0) + 1),
        kind,
        band: b.id,
        day: this.day,
        until: this.day + days,
        ...o,
      };
    this.list.push(t);
    return t;
  }
  // Somebody of a place asks strangers about it. who: which of them.
  #asks(t, role, who, o = {}) {
    const a =
      who &&
      this.needs.raise(t.node, 'wild', t.until - this.day + 1, { trouble: t.id, role, pay: 0, ...o }, who);
    if (a) t.ask = a.id;
    return a;
  }

  // ---- how each begins
  lost(b) {
    const first = b.men[0],
      free = b.men.filter(m => m !== first && !m.out),
      { job } = plan(b, Math.floor(this.day)),
      alone = free.filter(m => ['scout', 'water'].includes(job.get(number(m.i)))), // whoever goes out by themselves
      m = this.one(alone.length && this.r() < 0.8 ? alone : free),
      { nodes } = this.trade.s;
    if (!m) return null;
    const barn = this.places(b).find(n => b.shuns[n.id] > this.day),
      home = this.trade.node[m.from],
      full = home && nodes[m.from].hunger < 0.15 && nodes[m.from].folk > 5,
      fact = best([
        ['late', 0.55 + 0.5 * this.r()],
        ['hurt', 0.25 + 0.3 * (b.ways.fours ?? 0) + (this.#winter() ? 0.3 : 0) + 0.5 * this.r()],
        ['held', barn ? 0.7 + 0.5 * this.r() : 0],
        ['home', full && m.why !== 'empty' ? 0.6 * (1 - b.sure) + (b.food < b.men.length ? 0.2 : 0) + 0.4 * this.r() : 0], // prettier-ignore
      ]);
    return this.miss(b, m, fact, fact === 'held' ? barn.id : fact === 'home' ? m.from : null);
  }
  // cause: the id of the deed it comes of, where whoever calls knows it better (caught in the act)
  miss(b, m, fact, node = null, cause) {
    const t = this.#new(b, 'lost', { late: 1.5, hurt: 5, held: 6, home: 6 }[fact], { name: m.n, i: m.i, fact, node, way: Math.round(628 * this.r()) / 100, far: 170 + Math.floor(230 * this.r()) }); // prettier-ignore
    if (fact === 'held') t.cause = cause ?? this.bands.shunned(b, node); // what they did there, that made them keep away
    m.out = t.id;
    if (fact === 'held') {
      const p = this.one(this.folk(node));
      this.#asks(t, 'keeper', p, { owes: 4 + Math.floor(6 * this.r()) });
      this.#note(t, 'held', { by: node, to: b.id, name: m.n, soul: m.i });
    }
    return t;
  }
  child(b, fact) {
    const c = this.one((b.young ?? []).filter(c => !c.out)),
      [town] = this.places(b, 'town');
    if (!c || (fact === 'kept' && !town)) return null;
    fact ??= best([
      ['asleep', 0.6 + 0.4 * this.r()],
      ['wood', 0.4 + 0.5 * this.r()],
      ['kept', town && D(town, b) < 1500 ? 0.4 + 0.5 * this.r() : 0],
    ]);
    const node = fact === 'kept' ? town.id : null,
      t = this.#new(b, 'child', fact === 'asleep' ? 0.5 : 3, { name: c.n, i: c.i, fact, node, way: Math.round(628 * this.r()) / 100, far: 110 + Math.floor(120 * this.r()) }); // prettier-ignore
    c.out = t.id;
    if (node)
      this.#asks(
        t,
        'finder',
        this.folk(node).reduce((a, p) => (!a || p.care > a.care ? p : a), null),
      );
    return t;
  }
  raid(b) {
    const n = this.#barn(b);
    if (!n) return null;
    const wary = b.shuns[n.id] > this.day - 20,
      t = this.#new(b, 'raid', 1.6, { node: n.id, warned: wary ? 0.4 : 0.12 });
    this.#asks(t, 'watch', this.needs?.people.whose(this.folk(n.id), 'guard'));
    return t;
  }
  hides(b) {
    const [town] = this.places(b, 'town');
    if (!town) return null;
    const F = this.needs.people,
      n = Math.min(4, Math.max(2, Math.floor(b.hides ?? 0))),
      p = this.folk(town.id).find(p => F.sells(p)),
      own = this.one(b.men.slice(1).filter(m => !m.out)); // it was one of them, if there is nobody there who would
    if (!p && !own) return null;
    b.hides = Math.max(0, (b.hides ?? 0) - n);
    return this.#new(b, 'hides', 6, p ? { n, node: town.id, fact: 'thief', thief: p.id, name: p.name } : { n, node: town.id, fact: 'own', name: own.n, i: own.i }); // prettier-ignore
  }
  // node, cause: the place, and the deed it comes of, where something else has started it (follows.js); they are angry then
  drive(b, node, cause) {
    const town = node ? this.trade.node[node] : this.places(b, 'town')[0];
    if (!town) return null;
    const t = this.#new(b, 'drive', 7, {
      fire: [b.x, b.z], // where they sat when it began
      node: town.id,
      why: b.shuns[town.id] > this.day ? 'grain' : 'noise',
      cause: cause ?? this.bands.shunned(b, town.id),
      ...(cause && { angry: true }),
    });
    this.#asks(t, 'elder', this.needs.people.whose(this.folk(town.id), 'leader'), {
      pay: 10 + Math.floor(8 * this.r()),
    });
    return t;
  }
  join(b) {
    const [town] = this.places(b, 'town');
    if (!town) return null;
    const F = this.needs.people,
      l = this.folk(town.id),
      may = l.filter(p => !p.real || p.free);
    if (!may.length) return null;
    const p = may.reduce((a, q) => (F.poor(q) + F.hungry(q) + 0.3 * this.r() > F.poor(a) + F.hungry(a) ? q : a)),
      q = l.filter(q => q !== p).sort((a, b) => F.tie(p, b) - F.tie(p, a))[0],
      t = this.#new(b, 'join', 5, { node: town.id, who: p.id, name: p.name, why: F.hungry(p) > 0.3 || F.poor(p) > 0.6 ? 'hungry' : b.ways.call > 0.2 ? 'heard' : 'alone' }); // prettier-ignore
    if (t.why === 'hungry') t.cause = this.trade.s.nodes[town.id].hungry;
    this.#asks(t, 'kin', q, { pay: 4 });
    return t;
  }

  // ---- how it goes on, a day at a time
  #goes(t) {
    if (t.i !== undefined && !this.man(t)) {
      // they may have gone off with those who made a fire of their own
      const o = this.bands.list.find(o => o.men.some(m => m.i === t.i));
      if (o) t.band = o.id;
    }
    const b = this.band(t);
    if (!b) return this.end(t, 'gone');
    if ((['lost', 'child'].includes(t.kind) || t.fact === 'own') && !this.man(t)) return this.end(t, 'gone');
    if (t.led) return; // whoever plays has them by the arm
    ({
      lost: () => this.#isLost(t, b),
      child: () => this.#isSmall(t, b),
      raid: () => this.#isHungry(t, b),
      hides: () => this.#areGone(t, b),
      drive: () => this.#unwanted(t, b),
      join: () => this.#leaving(t, b),
    })[t.kind]();
  }
  #isLost(t, b) {
    const m = this.man(t),
      late = this.day > t.until;
    if (t.fact === 'late' && late) {
      b.food += 6; // it took so long because of what they are carrying
      return this.end(t, 'back');
    }
    if (t.fact === 'hurt') {
      // the others look as well
      if (this.day - t.day > 1 && this.r() < 0.16)
        return this.end(t, 'back', this.one(b.men.filter(o => o !== m)).n);
      if (late && !(t.fed > this.day)) return this.dies(t);
    }
    if (t.fact === 'held' && late) {
      this.#note(t, 'let go', { by: t.node, to: b.id, name: m.n, soul: m.i });
      this.bands.shun(b, t.node, this.day + 40, { id: t.cause ?? t.e }); // for what began it, not a new reason each time
      return this.end(t, 'freed', t.node);
    }
    if (t.fact === 'home' && late) return this.stays(t);
  }
  // A child is found, sooner or later. Where somebody has taken it in, it is for that one to say, and then for the band.
  #isSmall(t, b) {
    const late = this.day > t.until;
    if (t.fact !== 'kept') {
      if (late || (t.fact === 'wood' && this.day - t.day > 1 && this.r() < 0.5)) this.end(t, 'back');
      return;
    }
    if (!late) return;
    const p = this.who({ who: this.ask(t)?.who }),
      N = this.trade.s.nodes[t.node];
    if ((p?.care ?? 0.5) + 0.3 * b.ways.guests + (t.nudged ?? 0) - N.hunger * 0.4 > 0.5) {
      b.ways.guests = clamp(b.ways.guests + 0.15, -1, 1);
      this.#note(t, 'child returned', { by: t.node, to: b.id, name: t.name });
      this.end(t, 'returned', t.node);
    } else if (b.men.length > 5 && b.sure > 0.35) this.fetch(t);
    else this.keeps(t);
  }
  // They go and get it themselves, at night, all of them.
  fetch(t, by) {
    const b = this.band(t);
    b.ways.guests = clamp(b.ways.guests - 0.15, -1, 1);
    this.#note(t, 'child fetched', { by: b.id, to: t.node, name: t.name });
    this.end(t, 'fetched', by ?? b.id);
  }
  // It grows up in a house.
  keeps(t, by) {
    const b = this.band(t),
      c = this.man(t);
    b.young = b.young.filter(o => o !== c);
    this.trade.residents.enters(c.i, t.node, { name: c.n, why: 'taken in', from: b.from, age: c.age + (this.day - c.since) / YEAR }); // prettier-ignore
    b.sure = clamp(b.sure - 0.08);
    this.#note(t, 'child kept', { by: t.node, to: b.id, name: t.name });
    this.end(t, 'kept', by);
  }
  // Whoever took it in comes along to the fire, and sees where it lives.
  friends(t, by) {
    const b = this.band(t);
    (b.friends ??= {})[t.node] = this.ask(t)?.who ?? null;
    this.bands.unshun(b, t.node);
    b.ways.guests = clamp(b.ways.guests + 0.3, -1, 1);
    this.#note(t, 'friends', { by: t.node, to: b.id, name: this.ask(t)?.name, w: 2 });
    this.end(t, 'friends', by);
  }
  // They did not come back alive.
  dies(t) {
    const b = this.band(t);
    b.men = b.men.filter(m => m.i !== t.i);
    this.#note(t, 'died out there', { name: t.name, soul: t.i });
    this.end(t, 'dead');
    this.trade.residents.mourns(t.i, 'the wild');
  }
  // They live in a house again.
  stays(t, by) {
    const b = this.band(t),
      m = this.man(t);
    b.men = b.men.filter(o => o !== m);
    b.sure = clamp(b.sure - 0.05);
    this.#note(t, 'came in from the wild', { to: m.from, name: m.n, soul: m.i, what: 'homesick' });
    this.end(t, 'home', by);
    this.bands.back(m);
  }
  #isHungry(t, b) {
    if (b.food > b.men.length * 2.2) return this.end(t, 'fed', t.fedBy);
    if (this.day - t.day < 1) return;
    const N = this.trade.s.nodes[t.node];
    if (this.r() < t.warned && b.men.length > 3) {
      // somebody was sitting in the dark there, with a rope
      const m = this.one(b.men.slice(1).filter(m => !m.out));
      this.end(t, 'caught', t.warner);
      const held = m && this.miss(b, m, 'held', t.node);
      this.bands.shun(b, t.node, this.day + 30, held && { id: held.e });
      return;
    }
    const k = Math.min(Math.max(0, N.stock.food - 3), b.men.length * 1.6, 12);
    N.stock.food -= k;
    b.food += k;
    if (t.with) b.own = clamp(b.own + 0.2, -1, 1); // whoever plays stood by the road for them
    this.bands.shun(b, t.node, this.day + 9, this.#note(t, 'stole food', { to: t.node, n: Math.round(k) }));
    this.end(t, 'took');
  }
  #areGone(t, b) {
    if (this.day <= t.until) return;
    if (t.fact === 'own') {
      // sold for bread, and the bread went to somebody at home
      const m = this.man(t);
      b.food += 2;
      if (m) m.sold = true;
      return this.end(t, 'given');
    }
    const p = this.who(t);
    if (p) this.trade.purses.gives(t.node, p, 4 * t.n);
    b.ways.guests = clamp(b.ways.guests - 0.15, -1, 1);
    this.#note(t, 'hides stolen', { by: t.node, to: b.id, n: t.n });
    this.end(t, 'sold');
  }
  #unwanted(t, b) {
    const N = this.trade.s.nodes[t.node],
      n = this.trade.node[t.node];
    const [x, z] = t.fire ?? [b.x, b.z]; // one that began before VERSION 31 does not say
    if (x !== b.x || z !== b.z) return this.end(t, 'moved'); // b.moved says only that they tried
    if (this.day <= t.until) return;
    // nothing has been taken since, and one can get used to a noise
    if (t.why === 'noise' && !(b.shuns[t.node] > this.day) && !t.angry) return this.end(t, 'quiet');
    const men = Math.min(9, N.folk * 0.16) + (t.angry ? 3 : 0);
    if (men > b.men.length * (0.5 + 0.8 * b.sure) && this.away(t)) return;
    b.ways.guests = clamp(b.ways.guests - 0.2, -1, 1);
    this.#note(t, 'stood', { to: t.node });
    this.end(t, 'stood');
  }
  // They pack up. False if they cannot, because somebody is with them or there is nowhere to go.
  away(t, by) {
    const b = this.band(t);
    if (!this.bands.move(b)) return false;
    this.#note(t, 'driven off', { by: by ?? t.node, to: b.id });
    b.ways.guests = clamp(b.ways.guests - 0.1, -1, 1);
    this.end(t, 'moved', by ?? t.node);
    return true;
  }
  #leaving(t, b) {
    if (this.day <= t.until && this.r() > 0.2) return;
    if (this.wants(t) > 0) this.goes(t);
    else this.end(t, 'stayed');
  }
  // How much more they want to go than to stay.
  wants(t) {
    const p = this.who(t),
      b = this.band(t),
      F = this.needs.people;
    if (!p || p.gone || !b) return -1;
    return 0.6 * F.poor(p) + 0.8 * F.hungry(p) + 0.5 * b.sure + (t.why === 'alone' ? 0.25 : 0) + (t.urged ?? 0) - 0.4 * p.care - 0.25 - (this.#winter() ? 0.3 : 0); // prettier-ignore
  }
  // They go, if there is room for them there.
  goes(t, by) {
    const p = this.who(t),
      b = this.band(t),
      N = this.trade.s.nodes[t.node];
    const why = t.why === 'hungry' ? 'hungry' : 'followed',
      m = p.real ? this.bands.fetches(p, why) : { ...this.trade.man(1, { n: p.name }), from: t.node, why, since: Math.floor(this.day) }; // prettier-ignore
    if (!m) return this.end(t, 'stayed');
    if (!p.real) {
      p.gone = 'wild';
      N.folk = Math.max(0, N.folk - 1);
    }
    b.men.push(m);
    this.#note(t, 'gone wild', { by: t.node, to: b.id, name: p.name, ...this.trade.residents.soul(m), n: 1, what: t.why === 'hungry' ? 'hungry' : 'followed' }); // prettier-ignore
    this.end(t, 'went', by);
  }
  // A place and a band come to terms: so much grain put out, and nothing taken.
  peace(t, by) {
    const b = this.band(t),
      N = this.trade.s.nodes[t.node],
      k = Math.min(6, Math.max(0, N.stock.food - 6));
    N.stock.food -= k;
    b.food += k;
    this.bands.unshun(b, t.node);
    b.ways.guests = clamp(b.ways.guests + 0.25, -1, 1);
    this.#note(t, 'terms', { by: t.node, to: b.id, n: Math.round(k), w: 2 });
    this.end(t, t.kind === 'raid' ? 'given' : 'peace', by);
  }
  // Somebody who was away is back at the fire.
  back(t, by = 'you') {
    const b = this.band(t);
    if (by === 'you') {
      b.own = clamp(Math.max(b.own, 0) + 0.45, -1, 1);
      b.ways.guests = clamp(b.ways.guests + 0.15, -1, 1);
      this.#note(t, 'brought back', { by: 'you', to: b.id, name: t.name, w: 2 });
    }
    this.end(t, 'brought', by);
  }
  end(t, how, by) {
    if (t.over) return;
    t.over = this.day;
    t.how = how;
    delete t.led;
    if (by) t.by = by;
    const m = this.man(t),
      a = this.ask(t);
    if (m?.out === t.id) delete m.out;
    if (a && !a.over) this.needs.end(a, by === 'you' ? 'you' : 'other');
    this.onEnd(t);
  }
}
