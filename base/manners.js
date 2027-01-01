// What a court does as it is done in a far land, because somebody from there has come to it, and how far down that goes. Nobody is ever made king for being a
// stranger: they come with a calling and no family, serve a great house, marry, get a post or not, and whoever rules next is decided by court.js as always. Some
// look askance at them for it (strange). What they do differently (faraway.js) goes on in two steps, and these are two different things:
//   up there   whoever hopes for something, is fond of them or afraid does as whoever is looked at does (fashion.js minds), one thing at a time; whoever cannot
//              stand them stops doing it. So a ruling class may come to have ways of its own.
//   down here  the city takes up what it sees up there as far as it thinks well of whoever rules, or is made to. Under a ruler nobody loves it stays as it was, and
//              laughs at them or hates them for it; under one it loves it becomes what one does there, and stays when they are long dead.
//
// One Manners for each Court, plain data in c.ways, made when it is first asked for:
//   next  the day somebody may come      of  { person: { from: key of the land, has: { way: 0..1 }, root: who of their blood came from there, gen: how far back } }
//   came  [{ id, name, land, call, day }]                 high, low  { way: 0..1 }, what part of the great houses and of everybody else does it
//   ours  [{ way, from, day, by: who ruled }]             law  { way, by, name, since }, an order      apart  { since, told }, those up there do much that nobody else does
// Chance comes from the stream 'manners', so that nothing else in the world falls differently for asking.
import { YEAR } from './world.js';
import { sexOf } from './clothes.js';
import { hues } from './hues.js';
import { ASKS, CALLS, GONE, WAYS, bent, kept, land, mixed, named } from './faraway.js';

const WEEK = 6,
  QUARTER = 24,
  DONE = 0.6, // a place does it
  LOST = 0.3,
  KNOWN = 0.25, // somebody does it so that one sees it
  clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  tidy = v => Math.round(v * 1000) / 1000,
  step = (v, to, by) => tidy(v + clamp(to - v, -by, by)),
  num = id => +String(id).slice(1),
  LEAN = { dutiful: 'just', kind: 'just', bold: 'bold', '-greedy': 'greed' },
  CLEAN = ['hottub', 'sweat', 'handswater', 'oil'];

export class Manners {
  constructor(court) {
    this.court = court;
  }
  get s() {
    const { c } = this.court;
    return (c.ways ??= { next: Math.round(this.court.trade.day + YEAR * (1 + 20 * this.r())), of: {}, came: [], high: {}, low: {}, ours: [], law: null, apart: null }); // prettier-ignore
  }
  r() {
    return this.court.trade.r('manners');
  }
  get day() {
    return Math.floor(this.court.trade.day);
  }
  #note(kind, o) {
    const { court } = this;
    return this.quiet ? null : court.trade.note(kind, court.trade.node[court.seat], { to: court.side, ...o });
  }

  // ---------------------------------------------------------------- asking
  of(p) {
    return (p && this.s.of[p.id]) ?? null;
  }
  much(p, way) {
    return this.of(p)?.has[way] ?? 0;
  }
  // Whether somebody, or one of their blood, came from far away: { said, gen: 0 themselves, 1 their mother or father ... }, or null.
  root(p) {
    const o = this.of(p);
    return o?.root ? { said: land(o.from).said, gen: o.gen, name: this.s.came.find(x => x.id === o.root)?.name } : null; // prettier-ignore
  }
  // How strange they look to those here, 0..1. What is done here by now is not strange.
  strange(p) {
    const o = this.of(p);
    if (!o) return 0;
    const { high, low } = this.s;
    return clamp((Object.entries(o.has).reduce((n, [w, v]) => n + v * WAYS[w].odd * (1 - Math.max(low[w] ?? 0, 0.6 * (high[w] ?? 0))), 0) / 2.2) * (o.root ? 1 : 0.4)); // prettier-ignore
  }
  // What is done up there and down here, the most usual first: [[way, part]].
  list(where) {
    return Object.entries(this.s[where]).filter(x => x[1] >= KNOWN).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)); // prettier-ignore
  }
  // What only the great houses do.
  get only() {
    return this.list('high').filter(([w, v]) => v > 0.45 && !WAYS[w].shy && (this.s.low[w] ?? 0) < 0.25).map(x => x[0]); // prettier-ignore
  }
  // Whether somebody does it of whom only their means (0..1) and a number that is always theirs (0..1) are known: the houses and people of a street.
  does(way, means, u) {
    const { high, low } = this.s;
    return u < (means > 0.72 ? 0.85 * (high[way] ?? 0) + 0.15 * (low[way] ?? 0) : (low[way] ?? 0) + (means > 0.5 ? 0.15 * (high[way] ?? 0) : 0)); // prettier-ignore
  }
  // For clothes.js, in `mode`: { high: [[what, part]], low }, or undefined.
  get wear() {
    const of = k => this.list(k).filter(([w]) => WAYS[w].wear).map(([w, v]) => [WAYS[w].wear, v]), // prettier-ignore
      o = { high: of('high'), low: of('low') };
    return o.high.length || o.low.length ? o : undefined;
  }
  // What one of the court has on because of it.
  wears(p) {
    const w = kept(this.of(p)?.has, KNOWN).find(w => WAYS[w].wear);
    return w ? WAYS[w].wear : undefined;
  }
  // What a house of a street has standing about for it (habits.js). u(way): a number that is always that house's.
  rooms(means, u) {
    const l = new Set([...this.list('high'), ...this.list('low')].map(x => x[0]));
    return [...l].filter(w => WAYS[w].room.length && this.does(w, means, u(w))).flatMap(w => WAYS[w].room);
  }
  // The rooms of whoever rules.
  get seat() {
    return kept(this.of(this.court.lord)?.has, KNOWN).flatMap(w => WAYS[w].room);
  }
  // What it is good for: soldiers who practise every morning, and a city that washes.
  get drill() {
    return Object.keys(WAYS).filter(w => WAYS[w].art && w !== 'sitstill').reduce((n, w) => Math.max(n, 0.5 * (this.s.high[w] ?? 0) + 0.5 * (this.s.low[w] ?? 0)), 0); // prettier-ignore
  }
  get clean() {
    return CLEAN.reduce((n, w) => Math.max(n, this.s.low[w] ?? 0), 0);
  }

  // ---------------------------------------------------------------- once a day
  // The world has only just begun: in some cities a great house goes back to somebody who came long ago.
  begin() {
    const { court, s } = this;
    if (this.r() > 0.1) return; // most worlds never see it, and that is as it should be
    const h =
        (this.r() < 0.25 && court.house(court.lord)) ||
        court.houses[Math.floor(this.r() * court.houses.length)],
      p = h && court.members(h).sort((a, b) => a.born - b.born)[0];
    if (!p || p.you) return;
    const key = this.#land(),
      l = land(key),
      call = l.call[Math.floor(2 * this.r())],
      // nobody at court has known them: it was the mother or the father of the oldest, or of theirs
      root = 'a' + Math.floor(1e5 * this.r()),
      gen = 1 + +(this.r() < 0.4);
    this.quiet = true;
    s.came.push({ id: root, name: named(key, 0, this.r(), () => false), land: key, call, day: Math.round(this.day - (court.age(p) + 24 * gen - 20) * YEAR) }); // prettier-ignore
    s.of[p.id] = { from: key, root, gen, has: {} };
    for (const w of l.ways)
      this.#has(p, w, Math.min(0.9, (gen > 1 ? 1 : 1.25) * bent(num(p.id), num(root), w)), key);
    for (const q of court.members(h).sort((a, b) => a.born - b.born)) {
      this.#born(q);
      for (let i = 0; i < 24; i++) this.#learns(q, true);
    }
    for (let i = 0; i < (1.5 * YEAR) / WEEK; i++) {
      this.#above();
      this.#below();
    }
    this.quiet = false;
    s.next += 2 * YEAR;
  }
  dawn() {
    const { s, court } = this;
    for (const id in s.of) if (!court.who(id)) delete s.of[id];
    for (const p of court.folk) this.#born(p);
    if (this.day >= s.next) this.#comes();
    if (this.day % QUARTER === 11) for (const p of court.folk) this.#learns(p);
    if (this.day % WEEK === 2) {
      this.#above();
      this.#below();
      this.#order();
    }
    // those up there live as in another country
    if (s.apart) court.c.trust = tidy(clamp(court.c.trust - 0.0012));
  }

  // ---------------------------------------------------------------- how they come
  #land() {
    return `far ${1 + Math.floor(1e5 * this.r())}`;
  }
  #is(p, key, call) {
    const { court, s } = this,
      l = land(key),
      { is } = CALLS[call],
      t = l.traits;
    p.name = named(key, sexOf(p), this.r(), n => court.folk.some(q => q !== p && q.name === n));
    p.hues = hues(num(p.id) + 7e4, [], { folk: key, pools: l.pools, salt: 5 });
    // what a land is like, and what they were there, is what they are like, and so how they judge, spend and fight if they ever come to rule
    const of = (v, k) => tidy(clamp(0.6 * v + 0.4 * k + 0.2 * (this.r() - 0.5)));
    p.just = of(0.3 + 0.5 * t.order, is.dutiful ?? is.kind ?? 0.5);
    p.bold = of(0.25 + 0.6 * t.war, is.bold ?? 0.45);
    p.greed = of(0.25 + 0.4 * t.crowd, is.greedy ?? 0.35);
    p.skill = tidy(clamp(0.6 + 0.35 * this.r())); // whoever gets this far alone can do something
    s.of[p.id] = { from: key, has: Object.fromEntries(l.ways.map(w => [w, tidy(0.82 + 0.18 * this.r())])), root: p.id, gen: 0 }; // prettier-ignore
    s.came.push({ id: p.id, name: p.name, land: key, call, day: this.day });
    if (s.came.length > 12) s.came.shift();
  }
  #comes() {
    const { court, s } = this,
      key = this.#land(),
      call = land(key).call[Math.floor(2.5 * this.r() ** 1.3)],
      body = CALLS[call].body,
      room = court.houses.filter(h => court.members(h).length < 8);
    s.next = Math.round(this.day + YEAR * (10 + 20 * this.r()));
    if (!room.length || !court.lord) return;
    // whoever can fight is taken on by whoever rules; the others by the house that can use them, which is the one with money and few people
    const h = (body && room.find(h => h.id === court.lord.house)) || room.reduce((a, b) => (b.coin / (1 + court.members(b).length) > a.coin / (1 + court.members(a).length) ? b : a)), // prettier-ignore
      p = court.person(h, 24 + 12 * this.r(), {});
    this.#is(p, key, call);
    p.sex = this.r() < (call === 'loom' ? 0.8 : 0.35) ? 1 : 0;
    p.name = named(key, p.sex, this.r(), n => court.folk.some(q => q !== p && q.name === n));
    s.came.at(-1).name = p.name;
    this.#note('came to court', { name: p.name, by: h.name, from: land(key).said, what: call, w: 2 });
  }

  // ---------------------------------------------------------------- what goes from one to the next
  // A child of theirs is theirs, and may be called so.
  #born(p) {
    const { s, court } = this;
    if (s.of[p.id]?.root || !p.of.length) return;
    const up = p.of
      .map(i => s.of[i])
      .filter(o => o?.root)
      .sort((a, b) => a.gen - b.gen)[0];
    if (!up) return;
    const has = s.of[p.id]?.has ?? {};
    s.of[p.id] = { from: up.from, has, root: up.root, gen: up.gen + 1 };
    if (!this.quiet && court.age(p) > 0.5) return;
    const u = this.r(),
      she = sexOf(p) ?? 0,
      free = n => !court.folk.some(q => q !== p && q.name === n);
    if (u > (up.gen ? 0.5 : 0.8)) return;
    const n = named(up.from, she, this.r()),
      name = u < (up.gen ? 0.2 : 0.45) ? n : mixed(n, p.name);
    if (!free(name)) return;
    p.sex ??= she; // it can no longer be told from the name
    p.name = name;
  }
  #learns(p, fast) {
    const { s, court } = this,
      age = court.age(p),
      o = s.of[p.id];
    if (p.you || (age < 3 && !fast) || (o?.gen === 0 && o.root === p.id)) return;
    const root = o?.root ? num(o.root) : null,
      young = age < 15 || fast,
      got = {};
    let from = o?.from;
    for (const q of court.members(court.house(p) ?? {})) {
      if (q === p || !(q.id === p.mate || court.age(q) > age + 13)) continue;
      const theirs = s.of[q.id];
      for (const w in theirs?.has ?? {}) {
        const n = theirs.has[w] * bent(num(p.id), root, w) * (young ? 1 - 0.3 * WAYS[w].odd : 0.5);
        if (n > Math.max(0.16, got[w] ?? 0)) ((got[w] = Math.min(n, 0.95)), (from ??= theirs.from));
      }
    }
    for (const w in got) if (got[w] > this.much(p, w)) this.#has(p, w, this.much(p, w) + Math.max(0.13, (got[w] - this.much(p, w)) * (young ? 0.2 : 0.08)), from); // prettier-ignore
    for (const w in s.of[p.id]?.has ?? {}) if (age > 15 && !(got[w] > this.much(p, w)) && !((s.low[w] ?? 0) > DONE)) this.#has(p, w, this.much(p, w) * (root ? 0.994 : 0.985), from); // prettier-ignore
    // what they were praised for as children shows in how they rule
    if (!fast && age >= 14 && age < 14 + QUARTER / YEAR)
      for (const w of kept(s.of[p.id]?.has)) {
        const k = LEAN[WAYS[w].lean];
        if (k) p[k] = tidy(clamp(p[k] + (k === 'greed' ? -0.3 : 0.3) * this.much(p, w)));
      }
  }
  #has(p, w, v, from) {
    const { s } = this,
      o = (s.of[p.id] ??= { from, has: {} });
    if (v >= GONE) o.has[w] = tidy(Math.min(v, 1));
    else delete o.has[w];
    if (!o.root && !Object.keys(o.has).length) delete s.of[p.id];
  }

  // ---------------------------------------------------------------- up there
  // Those who have a place at court, and the heads of the great houses.
  get upper() {
    const { court } = this;
    return [...new Set([...court.fashion.seen, ...court.houses.map(h => court.head(h))])].filter(p => p && !p.you && court.age(p) >= 12); // prettier-ignore
  }
  #above() {
    const { s, court } = this,
      { fashion } = court,
      l = this.upper,
      leads = [...new Set([court.lord, court.who(fashion.s.lead?.id)])].filter(p => p && !p.you);
    for (const p of l)
      for (const A of leads) {
        if (p === A) continue;
        const { v } = fashion.minds(p, A),
          theirs = kept(this.of(A)?.has, 0.35),
          w = theirs[Math.floor(this.r() * theirs.length)];
        if (!w) continue;
        const has = this.much(p, w),
          most = 0.25 + 0.5 * v;
        if (v > 0.12 + 0.5 * WAYS[w].odd && !WAYS[w].shy && has < most && this.r() < 0.35) {
          this.#has(p, w, Math.max(0.3, has + 0.12), this.of(A).from);
          // the first of them is noticed
          if (!has && A === court.lord && !(this.day - s.told < 2 * YEAR)) {
            s.told = this.day;
            this.#note('does as they do', { by: p.name, name: A.name, what: w, w: 1 });
          }
        } else if (v < -0.1 && has && !this.of(p).root) this.#has(p, w, has * 0.6, this.of(p).from);
      }
    // without anybody to please by it, it is soon too much trouble
    for (const p of l) {
      const o = this.of(p);
      if (!o || o.root) continue;
      for (const w in o.has) if (!((s.low[w] ?? 0) > DONE) && !leads.some(A => this.much(A, w) >= KNOWN)) this.#has(p, w, o.has[w] * 0.96, o.from); // prettier-ignore
    }
    for (const w of this.#ways(l)) {
      // and whoever comes up from a city that does it has always done it
      const part = l.length ? l.filter(p => this.much(p, w) >= KNOWN || ((s.low[w] ?? 0) > DONE && !WAYS[w].shy)).length / l.length : 0; // prettier-ignore
      s.high[w] = step(s.high[w] ?? 0, part, 0.05);
      if (!s.high[w]) delete s.high[w];
    }
  }
  #ways(l) {
    return new Set([...Object.keys(this.s.high), ...l.flatMap(p => Object.keys(this.of(p)?.has ?? {}))]);
  }

  // ---------------------------------------------------------------- down here
  #below() {
    const { s, court } = this,
      { c } = court,
      R = court.lord,
      mine = this.of(R)?.has ?? {},
      love = R ? clamp((c.trust - 0.42) * 2.8) : 0;
    for (const w of new Set([...Object.keys(s.high), ...Object.keys(s.low)])) {
      if (WAYS[w].shy) continue;
      const done = s.ours.find(o => o.way === w),
        // they look at whoever rules, and at the rest of those up there only a little
        seen = mine[w] >= KNOWN ? 1 : 0.25,
        to = Math.max(
          (s.high[w] ?? 0) * seen * love * (1 - 0.6 * WAYS[w].odd) * 1.15,
          s.law?.way === w ? 0.35 + 0.35 * (c.dread ?? 0) + 0.2 * (R?.bold ?? 0.5) : 0,
          // nobody sits both on mats and on a stool of their own: what came later is what stays
          done && !s.ours.some(o => o !== done && o.day > done.day && WAYS[o.way].ask === WAYS[w].ask)
            ? 0.7
            : 0,
        ),
        v = step(s.low[w] ?? 0, clamp(to), 0.012);
      if (v) s.low[w] = v;
      else delete s.low[w];
      if (!done && v >= DONE) {
        s.ours.push({ way: w, from: this.of(R)?.from ?? null, day: this.day, by: R?.name });
        this.#note('done here now', { name: R?.name ?? 'somebody', what: w, w: 2 });
      } else if (done && v < LOST) s.ours.splice(s.ours.indexOf(done), 1);
    }
    // A ruling class: much is done up there that nobody else does
    const n = this.only.length;
    if (n >= 3) {
      s.apart ??= { since: this.day };
      if (!s.apart.told && this.day - s.apart.since > YEAR / 2) {
        s.apart.told = true;
        this.#note('live apart', { name: R?.name ?? 'somebody', what: this.only[0], of: this.only[1], w: 2 });
      }
    } else if (s.apart && n < 2) s.apart = null;
  }
  // Somebody who is used to being obeyed does not see why the city should go on as it did.
  #order() {
    const { s, court } = this,
      { c } = court,
      R = court.ruler;
    if (s.law && (!R || (R.id !== s.law.by && !(this.much(R, s.law.way) >= KNOWN)))) {
      if (R) this.#note('need not any more', { name: R.name, what: s.law.way, w: 1 });
      s.law = null;
    }
    if (!R || R.you || court.regent || s.law || !this.of(R)?.root) return;
    const force = (R.bold + 1 - R.just) / 2,
      w = this.only.find(w => this.much(R, w) >= 0.5);
    if (!w || force < 0.42 || this.r() > 0.02 * force) return;
    s.law = { way: w, by: R.id, name: R.name, since: this.day };
    c.trust = tidy(clamp(c.trust - 0.05));
    court.S.uproar = Math.min(1, court.S.uproar + 0.1);
    this.#note('all are to', { by: R.name, name: R.name, what: w, w: 2 });
  }
}
