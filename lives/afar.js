// Somebody from a far land who has come all this way alone: what becomes of them here, and what is left of it in their family long after. There is no story of them
// anywhere. What they were and how they do things comes from base/faraway.js, and from then on they live like everybody else in the book: work, quarrels, courting,
// children. This file keeps only what they do differently, and how it goes from one to the next:
//   at home    a child learns what is done at home, more of it from whoever it loves, less of what the others laugh at; each has a bent of their own. Whoever marries in
//              takes up some of it. What nobody at home does any more fades, and what has become weak is done without anybody knowing why.
//   outside    a friend takes up one thing or another; what is done in many houses belongs to the place in the end, and nobody remembers from whom it came.
//   taught     what one does with the body can be taught to whoever wants it, and a school may outlive its master.
// Whether they are taken in is up to the others: some ask, some mock. Who has nobody here after a time goes on, or is made to.
//   rest.afar = { next: the day somebody may come, came: [{ p, h, land, call, day, e, taken, end, how }], of: { p: { from, has } }, schools: [...], ours: [{ place, way, day }] }
// Only after begin() (more.js). In words: words.js, and lines() below for somebody who talks.
import { now } from '../record/form.js';
import { hash } from '../base/random.js';
import { hues } from '../base/hues.js';
import { ASKS, CALLS, GONE, WAYS, WHOLE, bent, kept, land, mixed, named, says } from '../base/faraway.js';
import { DEEDS, DAILY, YEAR } from './days.js';

const QUARTER = 24,
  ASKED = Object.keys(ASKS).length,
  LONG = 0.2, // in so many new worlds: most are to have none, so that it is something to come upon one
  PROVE = YEAR, // so long they are looked at
  num = x => +x.slice(1),
  id = (x, y) => num(x) - num(y),
  cap = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)),
  part = v => Math.round(v * 1000) / 1000,
  letter = s => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
Object.assign(DEEDS, { askedabout: 0.12, mocked: -0.2, tookup: 0.05 });
DAILY.push('askedabout', 'mocked');

export class Afar {
  #roots = new Map();
  constructor(L) {
    this.L = L;
    this.b = L.b;
  }
  get r() {
    return this.L.rest?.afar ?? null;
  }
  c() {
    return this.L.chance('afar');
  }
  // past: this world has just begun (true, or how likely it is, for a test), so that somebody may have come long ago, and one of the families goes back to them.
  begin({ past = false } = {}) {
    const { L, b } = this;
    L.rest.afar = { next: 0, came: [], of: {}, schools: [], ours: [] };
    const long = past && this.c() < (past === true ? LONG : past) && this.#long();
    this.r.next = Math.round(b.day + YEAR * (1 + 14 * this.c()));
  }
  #tell(kind, o, all = false) {
    const { L, b } = this,
      e = b.tell(kind, { place: b.place(o.by ?? o.to), w: 1, ...o }),
      near = new Set([o.by, o.to, ...(o.who ?? [])].filter(Boolean).map(p => L.home(p)));
    for (const p of L.people()) if (L.age(p) > 5 && (near.has(L.home(p)) || (all && b.place(p) === b.get(e).place))) L.hear(p, e); // prettier-ignore
    return e;
  }

  // ---- asking
  // What somebody keeps of it: { from, has }, or null.
  of(p) {
    return this.r?.of[p] ?? null;
  }
  much(p, way) {
    return this.of(p)?.has[way] ?? 0;
  }
  // The one who came, if somebody is them or goes back to them by blood: { o: of `came`, way: [the forebears between, nearest first] }. The nearest, if there are several.
  root(p) {
    if (!this.r) return null;
    if (this.#roots.has(p)) return this.#roots.get(p);
    const o = this.r.came.find(x => x.p === p);
    let r = o ? { o, way: [] } : null;
    if (!r) {
      for (const q of this.L.kin.parents(p)) {
        const s = this.root(q);
        if (s && (!r || s.way.length + 1 < r.way.length)) r = { o: s.o, way: [q, ...s.way] };
      }
    }
    this.#roots.set(p, r);
    return r;
  }
  // The colours they brought along (base/hues.js); null for whoever was born to people of here.
  hues(p) {
    const o = this.r?.came.find(x => x.p === p);
    return o ? hues(num(p), [], { folk: o.land, salt: 3, pools: land(o.land).pools }) : null;
  }
  // How strange somebody is to the others, 0 to 1. lives/faith.js asks it when blame is looked for.
  strange(p) {
    const has = this.of(p)?.has;
    if (!has) return 0;
    return cap(0.35 * kept(has).reduce((n, w) => n + has[w] * WAYS[w].odd, 0) * (this.root(p)?.way.length === 0 ? 1 : 0.5)); // prettier-ignore
  }
  // What the others of the place think of somebody, in the middle.
  standing(p) {
    const { L, b } = this,
      l = L.grown().filter(q => q !== p && b.place(q) === b.place(p) && L.home(q) !== L.home(p));
    return l.length ? l.reduce((n, q) => n + L.feel(q, p), 0) / l.length : 0;
  }

  // ---- a day
  step() {
    const { r, b } = this;
    if (!r) return;
    if (b.day >= r.next) this.#comes();
    for (const o of r.came) {
      // home again after all that time (days.js, comesHome): they are looked at anew
      if (o.end !== null && b.is(o.p) && this.L.home(o.p))
        Object.assign(o, { end: null, how: null, back: b.day });
      if (o.end === null) this.#lives(o);
    }
    for (const s of r.schools)
      if (s.end === null && !(b.is(s.by) && b.place(s.by) === s.place)) this.#after(s);
    if (b.day % QUARTER === 7) this.#quarter();
  }

  // ---- how they come
  #comes() {
    const { L, b, r } = this;
    // one at a time, and no more while the last is still news: two strangers are no stranger
    r.next = Math.round(b.day + YEAR * (8 + 17 * this.c()));
    if (L.people().length > 110) return;
    const key = `far ${1 + Math.floor(1e5 * this.c())}`,
      place = this.c() < 0.6 ? L.at.town : L.at.village,
      call = land(key).call[Math.floor(2.5 * this.c() ** 1.3)],
      C = CALLS[call],
      sex = call === 'loom' ? +(this.c() < 0.85) : +(this.c() < 0.35),
      name = named(key, sex, this.c(), n => b.w.people.some(q => q.name === n && b.is(q.id))),
      here = L.rest.homes.filter(h => b.is(h) && b.place(h) === place),
      // they turn their hand to what is done least there
      trade = [...C.trades].sort((x, y) => this.#count(here, x) - this.#count(here, y) || C.trades.indexOf(x) - C.trades.indexOf(y))[0], // prettier-ignore
      h = b.household({ trade, folk: b.get(place).folk, line: name }, place, null, 'road'),
      p = b.person({ name, line: name, sex, born: Math.round(b.day - (24 + 14 * this.c()) * YEAR), folk: b.get(place).folk }, h, null), // prettier-ignore
      t = L.temper(p);
    for (const k in t) t[k] = part(cap((C.is[k] ?? 0.5) + 0.3 * (this.c() - 0.5), 0.05, 0.95));
    L.rest.homes.push(h);
    L.brings(h, 'coin', 30 + Math.floor(50 * this.c()));
    L.brings(h, 'bread', 6);
    const e = b.tell('camefar', { by: p, place, what: call, w: 3, more: { said: land(key).said } });
    b.get(p).came = e;
    L.house(h, e);
    this.#settled({ p, h, land: key, call, day: b.day, e, taken: null, end: null, how: null });
    const th = b.add('things', { kind: 'heirloom', name: C.thing, place, by: p });
    b.pass(th.id, 'own', p, e);
    for (const q of L.people()) {
      if (q === p || b.place(q) !== place || L.age(q) < 5) continue;
      L.hear(q, e);
      const u = L.temper(q);
      L.shift(q, p, 0.22 * (u.open - 0.5) + 0.16 * (u.kind - 0.5) - 0.02 + 0.16 * (this.c() - 0.5), e);
    }
  }
  #count(l, trade) {
    return l.filter(h => this.b.get(h).trade === trade).length;
  }
  #settled(o) {
    const { r } = this;
    r.came.push(o);
    this.#roots.clear();
    r.of[o.p] = {
      from: o.land,
      has: Object.fromEntries(
        land(o.land).ways.map(w => [w, part(0.82 + 0.18 * hash(num(o.p), letter(w), 3307))]),
      ),
    };
  }
  // Long ago: one of the old who have no parents here came from far away, and the family has grown up with it since.
  #long() {
    const { L, b, r } = this,
      heirs = p => L.kin.children(p).flatMap(q => [q, ...heirs(q)]),
      l = b.w.people
        .filter(p => p.born < -55 * YEAR && !L.kin.parents(p.id).length && L.kin.children(p.id).length)
        .map(p => [p.id, heirs(p.id).filter(q => b.is(q) && L.home(q)).length])
        .filter(x => x[1] > 2)
        .sort((x, y) => id(x[0], y[0])),
      p = l[Math.floor(this.c() * l.length)]?.[0];
    if (!p) return false;
    const o = b.get(p),
      key = `far ${1 + Math.floor(1e5 * this.c())}`,
      call = land(key).call[Math.floor(2 * this.c())];
    o.name = named(key, o.sex, this.c());
    this.#settled({ p, h: L.home(p), land: key, call, day: Math.round(o.born + 24 * YEAR), e: null, taken: Math.round(o.born + 27 * YEAR), end: o.dead, how: o.dead === null ? null : 'died' }); // prettier-ignore
    const line = heirs(p).sort((x, y) => b.get(x).born - b.get(y).born || id(x, y));
    for (const q of new Set(line)) {
      const old = L.kin.parents(q),
        R = b.get(q),
        name = this.names(old.find(x => R.mother === x), old.find(x => R.father === x), R.sex, R.name); // prettier-ignore
      if (name) R.name = name;
      for (const [w, v] of this.#learns(q, old, true)) this.#has(q, w, v, key);
      this.#leans(q);
    }
    for (const q of Object.keys(r.of)) if (!b.is(q)) delete r.of[q];
    const keeper = [p, ...new Set(line)].find(q => b.is(q) && L.home(q)),
      th = b.add('things', { kind: 'heirloom', name: CALLS[call].thing, place: b.place(keeper), by: p });
    b.pass(th.id, 'own', keeper, null);
    return true;
  }

  // ---- how it goes with them
  #lives(o) {
    const { L, b } = this,
      { p } = o;
    if (!b.is(p) || !L.home(p)) {
      // whoever is sent away by the leader lives in the wood now, and has a home there
      Object.assign(o, { end: b.day, how: o.how ?? (b.is(p) ? 'went on' : 'died') });
      return;
    }
    if (o.taken !== null || b.day % 8 !== num(p) % 8) return;
    const old = b.day - (o.back ?? o.day);
    if (!b.get(p).ill) this.#looked(o);
    if (old < PROVE) return;
    const m = this.standing(p),
      wed = now(b.get(p).wed);
    if (m > 0.09 || (wed && m > -0.05)) {
      o.taken = b.day;
      this.#tell('oneofus', { by: p, place: b.place(p), w: 2 }, true);
    } else if (m < -0.07 || old > 3 * YEAR) {
      const how = m < -0.07 ? 'not welcome' : 'went on',
        e = L.goesOff(p, m < -0.07 ? 'nowelcome' : 'the road', this.#sore(p));
      if (e) Object.assign(o, { end: b.day, how });
    }
  }
  // What was done to them that they would name as a reason.
  #sore(p) {
    return this.L.known(p).filter(k => this.b.get(k.of).kind === 'mocked' && this.b.get(k.of).to === p).slice(-1).map(k => k.of); // prettier-ignore
  }
  // Somebody sees them do something in their own way, and makes of it what they will.
  #looked({ p }) {
    const { L, b } = this,
      l = L.grown().filter(
        q => q !== p && b.place(q) === b.place(p) && L.home(q) !== L.home(p) && !L.apart(q),
      ),
      q = l[Math.floor(this.c() * l.length)],
      ways = kept(this.of(p).has),
      w = ways[Math.floor(this.c() * ways.length)];
    if (!q || !w) return;
    const t = L.temper(q),
      v = 0.75 * (t.open - 0.5) + 0.5 * (t.kind - 0.5) - 0.5 * WAYS[w].odd + 0.6 * L.feel(q, p) + 0.02 + 0.55 * (this.c() - 0.5); // prettier-ignore
    if (v > 0.1) {
      const e = this.#tell('askedabout', { by: q, to: p, what: w });
      L.shift(q, p, 0.1, e, 0.03);
      L.shift(p, q, 0.05, e, 0.03);
      for (const x of b.members(L.home(q))) if (x !== q && L.age(x) > 7) L.shift(x, p, 0.04, e);
    } else if (v < -0.14) {
      const e = this.#tell('mocked', { by: q, to: p, what: w });
      L.shift(q, p, -0.07, e);
      // whoever sees it takes a side
      for (const x of l) if (x !== q && this.c() < 0.3) L.shift(x, p, L.feel(x, q) > L.feel(x, p) ? -0.04 : 0.03, e); // prettier-ignore
      L.sees(e, [q, p], 0.25);
    }
  }

  // ---- what goes from one to the next
  #has(p, w, v, from) {
    const o = (this.r.of[p] ??= { from, has: {} });
    if (v >= GONE) o.has[w] = part(v);
    else delete o.has[w];
    if (!Object.keys(o.has).length) delete this.r.of[p];
  }
  // How much somebody has a mind for one of these things (faraway.js).
  #bent(p, w) {
    const o = this.root(p)?.o;
    return bent(num(p), o ? num(o.p) : null, w);
  }
  // What they would come to do, living with those of `old` who do it: [[way, how much]].
  #learns(p, old, small) {
    const { L } = this,
      got = new Map();
    for (const q of old)
      for (const [w, v] of Object.entries(this.of(q)?.has ?? {})) {
        const fond = 0.8 + 0.3 * Math.max(0, L.feel(p, q)),
          // the young are laughed at for it in the lane; what everybody does there by now is laughed at no longer
          odd = this.#ours(L.b.place(p), w) ? 0 : WAYS[w].odd,
          n = v * this.#bent(p, w) * fond * (small ? 1 - 0.6 * odd : 0.5 * (0.5 + L.temper(p).open));
        if (n > Math.max(0.16, got.get(w) ?? 0)) got.set(w, Math.min(n, 0.95));
      }
    return got;
  }
  #quarter() {
    const { L, b, r } = this;
    for (const p of Object.keys(r.of)) if (!b.is(p)) delete r.of[p]; // whoever has gone off may come home again
    for (const p of L.people()) {
      const age = L.age(p),
        mate = now(b.get(p).wed),
        old = b.members(L.home(p)).filter(q => q !== p && (q === mate || L.age(q) > age + 13)),
        came = this.root(p)?.way.length === 0,
        mine = this.of(p);
      if (age < 3) continue;
      const got = came ? new Map() : this.#learns(p, old, age < 15);
      for (const [w, v] of got) {
        const has = this.much(p, w),
          from = this.of(old.find(q => this.much(q, w)))?.from;
        // below GONE nothing would be kept, so the first step is at least that
        if (v > has)
          this.#has(p, w, has + Math.max(0.13, (v - has) * (age < 15 ? 0.2 : 0.08)), mine?.from ?? from);
      }
      if (age > 15 && mine)
        for (const [w, v] of Object.entries(mine.has)) {
          if (got.get(w) > v || this.#ours(b.place(p), w)) continue;
          this.#has(p, w, Math.min(v * (came ? 0.9985 : this.root(p) ? 0.994 : 0.975), 1), mine.from);
        }
      if (age >= 14 && age < 14.25) this.#leans(p);
      if (age > 11 && !L.poor.is(p)) this.#friend(p);
    }
    for (const place of [L.at.town, L.at.village]) this.#led(place);
    this.#everybody();
    this.#school();
  }
  // Whoever leads a place is looked at. Who is fond of them, needs them or does as one is told comes to do as they do; who cannot stand them stops doing it.
  // So it may be all of them in the end, or only those who sit at their table.
  #led(place) {
    const { L, b } = this,
      post = L.posts().find(o => o.what === 'leader' && o.of === place),
      A = post && now(post.held),
      ways = A ? kept(this.of(A)?.has, 0.35).filter(w => !WAYS[w].shy) : [];
    if (!ways.length) return;
    for (const p of L.grown()) {
      if (p === A || p === L.rest.you || b.place(p) !== place || L.home(p) === L.home(A)) continue;
      const v =
          L.feel(p, A) + 0.6 * (L.rest.sway ? L.sway.leans(p, A) : 0) + 0.35 * (L.temper(p).dutiful - 0.5),
        w = ways[Math.floor(this.c() * ways.length)],
        has = this.much(p, w);
      if (
        v > 0.1 + 0.5 * (this.#ours(place, w) ? 0 : WAYS[w].odd) &&
        has < 0.25 + 0.5 * v &&
        this.c() < 0.16
      ) {
        this.#has(p, w, Math.max(0.3, has + 0.1), this.of(A).from);
        if (!has) this.#tell('tookup', { by: p, to: A, what: w });
      } else if (v < -0.12 && has && !this.root(p)) this.#has(p, w, has * 0.7, this.of(p).from);
    }
  }
  // What they were praised for as children shows in what they are like.
  #leans(p) {
    const t = this.L.temper(p),
      born = this.b.get(p).temper;
    for (const w of kept(this.of(p)?.has)) {
      const { lean } = WAYS[w];
      if (!lean) continue;
      const k = lean.replace('-', '');
      born[k] = part(cap((born[k] ?? t[k]) + (lean[0] === '-' ? -0.3 : 0.3) * this.much(p, w), 0.05, 0.95));
    }
  }
  // Somebody likes how a friend does a thing, and does it too.
  #friend(p) {
    const { L, b } = this;
    if (this.c() > 0.017 * (0.4 + L.temper(p).open)) return;
    const l = Object.keys(this.r.of).filter(q => b.place(q) === b.place(p) && L.home(q) !== L.home(p) && L.feel(p, q) > 0.35).sort(id), // prettier-ignore
      q = l[Math.floor(this.c() * l.length)],
      ways = q ? kept(this.of(q).has, 0.35).filter(w => !WAYS[w].shy && !this.much(p, w)) : [],
      w = ways[Math.floor(this.c() * ways.length)];
    if (!w || this.c() < WAYS[w].odd) return;
    this.#has(p, w, 0.34, this.of(q).from);
    this.#tell('tookup', { by: p, to: q, what: w });
  }
  #ours(place, w) {
    return this.r.ours.some(o => o.place === place && o.way === w);
  }
  // What many houses do is done here, and soon nobody could say since when.
  #everybody() {
    const { L, b, r } = this;
    for (const place of [L.at.town, L.at.village]) {
      const l = L.grown().filter(p => b.place(p) === place),
        n = {},
        others = {}, // who are no family of whoever it came with
        homes = {};
      for (const p of l)
        for (const w of kept(this.of(p)?.has, 0.2)) {
          n[w] = (n[w] ?? 0) + 1;
          (homes[w] ??= new Set()).add(L.home(p));
          if (!this.root(p)) others[w] = (others[w] ?? 0) + 1;
        }
      for (const w of Object.keys(n))
        if (
          !WAYS[w].shy &&
          !this.#ours(place, w) &&
          n[w] > 0.4 * l.length &&
          homes[w].size > 3 &&
          others[w] > 0.3 * l.length
        ) {
          r.ours.push({ place, way: w, day: b.day });
          const e = b.tell('oursnow', { place, what: w, w: 2, who: l.filter(p => this.much(p, w) > 0.2).slice(0, 5) }); // prettier-ignore
          for (const p of l) L.hear(p, e);
        }
    }
    r.ours = r.ours.filter(o => L.grown().some(p => b.place(p) === o.place && this.much(p, o.way) > 0.2));
  }
  // A child of theirs is given a name: one from there, one that has something of both, or null, and then it is called as others here are. name: what that would be.
  names(mother, father, sex, name) {
    const { b } = this,
      far = [mother, father].map(q => q && this.root(q)).filter(Boolean).sort((x, y) => x.way.length - y.way.length)[0]; // prettier-ignore
    if (!far) return null;
    const { o, way } = far,
      taken = n => b.w.people.some(q => q.name === n && b.is(q.id)),
      has = [mother, father].map(q => (q && this.of(q)?.has) || {}),
      much = Math.max(...has.map(l => Object.values(l).reduce((n, v) => n + v, 0) / ASKED)),
      u = this.c(),
      v = this.c();
    // a grandfather's name that comes back is from there already
    if (b.w.people.some(q => q.name === name && q.dead !== null && this.root(q.id)))
      return taken(name) ? null : name;
    if (u < (way.length ? 0.35 * much : 0.5)) {
      const n = named(o.land, sex, v, taken);
      return taken(n) ? null : n;
    }
    if (u < (way.length ? 0.2 + 1.1 * much : 0.85)) {
      const n = mixed(named(o.land, sex, v), name);
      return taken(n) ? null : n;
    }
    return null;
  }

  // ---- what can be taught
  // schools: { place, way, by: who teaches, first, l: those who come, since, end }
  school(place) {
    return this.r?.schools.find(s => s.place === place && s.end === null) ?? null;
  }
  // For somebody who is at it in the morning: { way, by, side: the how many-th of them, as a part of 1 }, or null.
  practice(p) {
    const s = this.r?.schools.find(s => s.end === null && (s.by === p || s.l.includes(p)));
    return s ? { way: s.way, by: s.by, side: Math.max(0, s.l.indexOf(p)) / s.l.length } : null;
  }
  // Those who would come to learn from p.
  #would(p) {
    const { L, b } = this;
    return L.people()
      .filter(
        q =>
          q !== p &&
          b.place(q) === b.place(p) &&
          L.age(q) > 11 &&
          L.age(q) < 38 &&
          !L.poor.is(q) &&
          q !== L.rest.you &&
          L.home(q) !== L.home(p) &&
          L.feel(q, p) > 0.14 + 0.25 * (0.6 - L.temper(q).open),
      ) // prettier-ignore
      .sort((x, y) => L.feel(y, p) - L.feel(x, p) || id(x, y));
  }
  #school() {
    const { L, b, r } = this;
    for (const p of Object.keys(r.of).sort(id)) {
      const w = kept(this.of(p).has, 0.6).find(x => WAYS[x].art),
        root = this.root(p);
      if (!w || !root || !L.home(p) || L.age(p) < 24 || L.age(p) > 66 || b.get(p).ill || L.apart(p) || this.school(b.place(p))) continue; // prettier-ignore
      const o = r.came.find(x => x.p === p);
      if (o ? o.taken === null : this.#bent(p, w) < 0.9) continue;
      const l = this.#would(p);
      if (l.length < 4 || this.c() > (o && CALLS[o.call].body ? 0.14 : 0.03)) continue;
      r.schools.push({
        place: b.place(p),
        way: w,
        by: p,
        first: p,
        l: l.slice(0, 7),
        since: b.day,
        end: null,
      });
      this.#tell('openedschool', { by: p, what: w, who: l.slice(0, 7), w: 3 }, true);
    }
    for (const s of r.schools) if (s.end === null) this.#taught(s);
  }
  #taught(s) {
    const { L, b } = this;
    s.l = s.l.filter(q => b.is(q) && b.place(q) === s.place && L.feel(q, s.by) > 0);
    for (const q of this.#would(s.by)) if (s.l.length < 9 && !s.l.includes(q) && this.c() < 0.12) s.l.push(q);
    for (const q of s.l) {
      const has = this.much(q, s.way);
      this.#has(q, s.way, Math.max(0.2, has + (0.85 - has) * 0.05 * (0.6 + 0.8 * hash(num(q), 3, 3319))), this.of(s.by)?.from); // prettier-ignore
      const t = b.get(q).temper;
      for (const k of ['dutiful', 'bold']) if (t[k] < 0.85) t[k] = part(t[k] + 0.004);
      L.shift(q, s.by, 0.02, null, 0.01);
      L.shift(s.by, q, 0.02);
      const h = L.home(q);
      if (L.has(h, 'coin') > 25 && h !== L.home(s.by)) b.take(h, L.home(s.by), 'coin', 1);
    }
    if (s.l.length < 2) this.#shuts(s);
  }
  // Whoever taught is dead, or gone. One of the family goes on with it, or the best of those who came; or nobody.
  #after(s) {
    const { L, b } = this,
      was = s.by,
      fit = q => this.much(q, s.way) + (this.root(q)?.o.p === this.root(was)?.o.p && this.root(q) ? 0.25 : 0),
      q = L.grown()
        .filter(x => b.place(x) === s.place && L.age(x) > 20 && L.age(x) < 66 && this.much(x, s.way) > 0.38)
        .sort((x, y) => fit(y) - fit(x) || id(x, y))[0];
    if (!q) return this.#shuts(s);
    s.by = q;
    s.l = s.l.filter(x => x !== q);
    this.#tell('tookschool', { by: q, to: was, what: s.way, w: 3 }, true);
  }
  #shuts(s) {
    s.end = this.b.day;
    const e = this.b.tell('schoolended', { place: s.place, what: s.way, w: 2 });
    for (const p of this.L.grown()) if (this.b.place(p) === s.place) this.L.hear(p, e);
  }

  // ---- in words
  // How somebody is related to the one who came: 'my father’s mother'.
  #whose(me, way) {
    const { b } = this;
    let s = 'my',
      p = me;
    for (const q of way) {
      s += ` ${b.get(p).mother === q ? 'mother' : 'father'}’s`;
      p = q;
    }
    return s.slice(0, -2);
  }
  // What somebody says of where they or their people come from, and of what they do because of it: [{ text, small }]. Nobody tells more than they know:
  // where little is left of it, little is known.
  lines(me) {
    const { L, b } = this,
      has = this.of(me)?.has,
      root = this.root(me),
      out = [];
    if (!this.r || L.age(me) < 7) return out;
    if (root) {
      const { o, way } = root,
        C = CALLS[o.call],
        from = land(o.land).said,
        he = ['He', 'She'][b.get(o.p).sex] ?? 'They',
        much = has ? Object.values(has).reduce((n, v) => n + v, 0) / ASKED : 0,
        th = b.w.things.find(t => t.kind === 'heirloom' && t.by === o.p && t.end === null && [me, L.home(me)].includes(now(t.own))); // prettier-ignore
      if (!way.length)
        out.push({ text: `I come from ${from}. I was ${C.was}, and ${C.why}. So I left.`, small: o.taken === null ? 'They still look when I go by.' : 'I have stopped counting how far it was.' }); // prettier-ignore
      else {
        const W = this.#whose(me, way),
          who = W[0].toUpperCase() + W.slice(1),
          name = b.get(o.p).name;
        if (way.length < 3 || much > 0.12) out.push({ text: `${who} ${name} came from ${from}, alone. ${he} ${C.they}.`, small: '' }); // prettier-ignore
        else out.push({ text: `One of us came from far away once, before my grandparents. They say ${he.toLowerCase()} ${C.some}.`, small: '' }); // prettier-ignore
      }
      if (th) out.push({ text: way.length ? `We still have ${th.name}. Nobody may sell it.` : `I still have ${th.name}. It is not for sale.`, small: '' }); // prettier-ignore
    }
    const s = this.r.schools.find(x => x.end === null && (x.by === me || x.l.includes(me)));
    if (s) out.push({ text: s.by === me ? `I teach ${WAYS[s.way].art}, at sunrise. There are ${s.l.length} who come.` : `I learn ${WAYS[s.way].art} from ${b.get(s.by).name}, at sunrise.`, small: '' }); // prettier-ignore
    if (has) {
      const l = kept(has).filter(w => WAYS[w].ask !== 'hello' && (root || !this.#ours(b.place(me), w)));
      for (const w of l.slice(0, root?.way.length === 0 ? 3 : 2))
        out.push({ text: says(w, has[w]), small: '' });
    }
    // one of them leads the place
    const lead = L.posts().find(x => x.what === 'leader' && x.of === b.place(me)),
      A = lead && now(lead.held),
      R = A && A !== me && L.home(A) !== L.home(me) ? this.root(A) : null,
      led = R ? kept(this.of(A)?.has, 0.35).filter(w => !WAYS[w].shy) : [];
    if (led.length) {
      const w = led[num(me) % led.length],
        name = b.get(A).name;
      out.push({ text: this.much(me, w) ? `Since ${name} leads here, we do some things as they are done in ${land(R.o.land).said}. One does not ask, one looks.` : `${name} leads here, and up at their table they ${WAYS[w].seen}. At ours it is as it was.`, small: '' }); // prettier-ignore
    }
    // and how others see it
    if (!root) {
      const o = this.r.came.filter(x => x.end === null && b.is(x.p) && b.place(x.p) === b.place(me) && L.home(x.p) !== L.home(me)).at(-1), // prettier-ignore
        l = o && this.of(o.p) ? kept(this.of(o.p).has) : [];
      if (l.length) {
        const w = WAYS[l[(num(me) + Math.floor(b.day / 30)) % l.length]],
          he = ['he', 'she'][b.get(o.p).sex],
          f = L.feel(me, o.p);
        out.push({ text: `${b.get(o.p).name}? People from there ${w.seen}. ${f > 0.15 ? `I have got used to it, and to ${he === 'he' ? 'him' : 'her'}.` : f < -0.1 ? 'It is not done here.' : 'I do not know what to make of it.'}`, small: '' }); // prettier-ignore
      }
    }
    return out;
  }
  // What they do before the first word, if they have a way of greeting; or null.
  greets(p) {
    const w = kept(this.of(p)?.has, 0.2).find(x => WAYS[x].how);
    return w ? WAYS[w].how : null;
  }
  // What their household puts into its rooms (habits.js) and what somebody wears (clothes.js).
  rooms(h) {
    const has = {};
    for (const p of this.b.members(h)) for (const [w, v] of Object.entries(this.of(p)?.has ?? {})) has[w] = Math.max(has[w] ?? 0, v); // prettier-ignore
    const l = kept(has, 0.25).flatMap(w => WAYS[w].room),
      th = this.b.w.things.find(t => t.kind === 'heirloom' && t.end === null && [h, ...this.b.members(h)].includes(now(t.own))); // prettier-ignore
    return [...new Set(th ? ['heirloom', ...l] : l)];
  }
  wears(p) {
    const w = kept(this.of(p)?.has, 0.25).find(x => WAYS[x].wear);
    return w ? WAYS[w].wear : null;
  }
}
export { WHOLE };
