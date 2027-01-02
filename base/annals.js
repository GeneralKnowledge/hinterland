// The book of each place: who came and who went, which households there were and what became of them, whose home and trade and land was whose. It never forgets, and every line
// says what it came of. It only looks: nothing that happens asks it anything, and it draws no chance, so a world goes the same way with it and without it.
// Nobody has to tell it that somebody has moved in. Every morning it looks at each household of a place as it stands, and what is different from the morning before is a line.
// So nothing can be missing in it, and what came and what went always add up to who is there.
//   add(place, at)       a place whose households are known: at:
//     homes() => [{ key, home, trade, folk: [[id, name, born]] }], or null while nobody knows yet. key: its name in that place, home: which house, or null; id: as in residents.js
//     went(id, key, m), came(id, key) => { c, src, why: [src], dead, born, from } | null   what the place's own book says of somebody who is not there any more, or is there now: c: in a word
//     news(m) => [{ src, id, to, c, what }]   what befell those of a household since (put out, lost the house, somebody else has the trade): who it was, and who did it or has it now
//     mark() => how far its own book goes now: this is the m it is given the next morning
//     event(src) => { c, why: [src] } | null   one thing in it
//     node: where it is, if that is not its name; book: its book has the same numbers as the others of that name; crowd: true: so many that whoever is born, dies or moves
//       next door is only counted, and nobody is kept by name: then who(id) => [id, name, born]
//   dawn()               every morning, when everybody has lived their day
//   left(folk, from, why, e), into(id, node, name, born, why)   residents.js says so as it happens: who is on the road and why, and who has come to a place that knows nobody by name
//   died(id, how, e, name, born)   the same for whoever keeps no book of who died of what
//   lines(place), line(n), back(line): all it came of, on(line): what came of it, house(h): one household, wherever it has lived
// A line: { n, day, k: one of KINDS, h: whose (a number for life, which goes with them), who: [[id, name, born]], from, to (a place, or a house: see KINDS), c: in a word why or how,
//   what, e: the deed in the ledger, src: in the place's own book, why: [lines], of: [what else it came of, in a word], after: a line that only went before it }
// Kept in trade.s.annals: { next, house: the next household's number, at: { place: { l: [line], now: { key: [h, home, trade, [[id, name, born]]] }, m, first: how many people there were when it began, y: { year: { born, died, .. } },
//   lies: { since, no: { reason: days } } } }, off: { id: [h, place, line, day] }: who is between two places, town: the same, of whoever is in a place that knows
//   nobody by name, was: { id: [id] }: who has another name since this morning,
//   gone: { id: [why, e, place, name, born, with whom, where to] }, in: { id: [place, name, born, why] }, dead: { id: [how, e, name, born] } }
import { YEAR } from './world.js';

const { floor, round } = Math,
  FAR = 12 * YEAR, // so long it is known of somebody who left where they belonged
  BABY = 10, // days: whoever is so young and has not been seen before was born there
  AFTER = new Set(['blow', 'house', 'trade', 'died']);
export const KINDS = {
  there: 'a household that was there when the book begins',
  born: '',
  died: '',
  came: 'from: a place, or null where nobody knows',
  went: 'to: a place, the road, a band, or null',
  began: 'a household; from: [households]',
  ended: 'to: the household in which whoever was left lives now; null: nobody was left',
  joined: 'somebody goes to live with others of the same place; from: a household',
  house: 'they have another home; from, to: houses, null: none',
  trade: 'from, to: trades, or null',
  blow: 'what befell them; c: in a word; to: the household that did it or has it now',
  land: 'what befell the place itself: burnt, left empty, settled again, taken',
  waits: 'nobody has come to live there; c: what stood in the way most of the time, what: days',
};
// What befalls a whole place, by the deed that says so.
const LAND = new Set(['burnt', 'foraged', 'left empty', 'settled', 'sacked', 'taken', 'many died', 'bad harvest', 'burnt down', 'new homestead', 'torn down', 'opened its gate', 'came among them', 'others live there']), // prettier-ignore
  COUNTED = { 'house built': 'built', 'house mended': 'mended', 'house given up': 'given up' }; // one of many houses, where nobody knows whose: so many a year

const BURNT = new Set(['burnt', 'sacked', 'left empty']);
// Deeds by which somebody goes, or dies, and that say who it was.
const TAKES = new Set(['gone wild', 'took somebody', 'levied', 'before the judge', 'thrown', 'clawed', 'pit death', 'school death', 'went to the sea', 'cheat caught', 'set out for home', 'struck down', 'killed', 'hanged']); // prettier-ignore

export class Annals {
  constructor(trade) {
    this.trade = trade;
    this.from = {};
    trade.ledger?.hears('annals', e => this.#deed(e));
  }
  get s() {
    return (this.trade.s.annals ??= {
      next: 1,
      house: 1,
      at: {},
      off: {},
      was: {},
      gone: {},
      in: {},
      dead: {},
      town: {},
    });
  }
  add(place, at) {
    this.from[place] = at;
  }
  get day() {
    return floor(this.trade.day);
  }
  place(id) {
    return (this.s.at[id] ??= { l: [], now: null, y: {} });
  }
  // ---- what it is told as it happens, because in the morning nobody could say it any more
  // Somebody has another name from now on, because they are somewhere else (owns.js passes it on).
  renamed(a, b) {
    const { s } = this;
    if (a === b) return;
    const first = s.was[a]?.[0] ?? a;
    delete s.was[a];
    s.was[b] = [first];
    for (const k of ['off', 'gone', 'in', 'town'])
      if (s[k][a]) {
        s[k][b] = s[k][a];
        delete s[k][a];
      }
  }
  left(folk, from, why, e, to) {
    const { s } = this;
    for (const [id, name, born] of folk) {
      const was = s.in[id] && s.gone[id];
      delete s.in[id];
      // they had only just come there, and go on: what they left home for is still the same
      if (was) was[6] = to ?? null;
      else s.gone[id] = [why ?? null, e ?? s.gone[id]?.[1] ?? null, from, name, round(born), folk[0][0], to ?? null]; // prettier-ignore
    }
  }
  into(id, node, name, born, why) {
    this.s.in[id] = [node, name ?? null, round(born ?? 0), why ?? null];
  }
  died(id, how, e, name, born) {
    this.s.dead[id] = [how ?? null, e ?? null, name, born === undefined ? undefined : round(born)];
  }

  // ---- writing
  #write(at, k, o) {
    const { s } = this,
      line = { n: s.next++, day: this.day, k };
    for (const [f, v] of Object.entries(o))
      if (v !== undefined && !(Array.isArray(v) && !v.length)) line[f] = v;
    void this.#index;
    this.place(at).l.push(line);
    this.#marks(at, line);
    return line;
  }
  // One of a crowd who is not there any more.
  #who(id, was) {
    const g = this.s.gone[id] ?? this.s.gone[was],
      d = this.s.dead[was] ?? this.s.dead[id];
    return g ? [was, g[3], g[4]] : d ? [was, d[2], d[3]] : [was];
  }
  #count(at, what, n = 1) {
    const y = (this.place(at).y[floor(this.day / YEAR)] ??= {});
    y[what] = (y[what] ?? 0) + n;
  }
  // What something came of, as lines, and where there is no line, as words: { why, of }. src and why are numbers in the place's own book, e is a deed.
  #back(at, { src, why, e }) {
    const A = this.from[at],
      l = new Set(),
      of = new Set(),
      goes = (q, deep) => {
        const n = this.#index.get(`${A?.book ?? at} ${q}`);
        if (n) return void l.add(n);
        const x = A?.event?.(q);
        if (!x) return;
        of.add(x.c);
        if (deep < 5) for (const r of x.why ?? []) goes(r, deep + 1);
      },
      told = (q, deep) => {
        const n = this.#index.get(q);
        if (n) return void l.add(n);
        const x = this.trade.ledger?.get(q);
        if (!x) return;
        of.add(x.kind);
        if (deep < 5) for (const r of [].concat(x.why ?? [])) told(r, deep + 1);
      };
    for (const q of why ?? (src != null ? (A?.event?.(src)?.why ?? []) : [])) goes(q, 0);
    if (e != null) told(e, 0);
    return { why: [...l].sort((a, b) => a - b), of: [...of] };
  }
  // The newest line that is about an event of a place's own book, by both, and about a deed of the ledger that befell a place, by its number. Worked out from the lines.
  get #index() {
    const { s } = this;
    if (this.seen !== s) {
      this.seen = s;
      this.map = new Map();
      for (const at in s.at) for (const o of s.at[at].l) this.#marks(at, o);
    }
    return this.map;
  }
  #marks(at, o) {
    if (o.src != null) this.map.set(`${this.from[at]?.book ?? at} ${o.src}`, o.n);
    if (o.k === 'land' && o.e != null) this.map.set(o.e, o.n);
  }
  #deed(e) {
    if (!LAND.has(e.kind) && !COUNTED[e.kind]) return;
    const at = [e.to, e.node].find(id => this.trade.node?.[id]);
    if (!at) return;
    if (COUNTED[e.kind]) return this.#count(at, COUNTED[e.kind]);
    const b = this.#back(at, { e: null }),
      why = [].concat(e.why ?? e.march ?? []).map(q => this.#back(at, { e: q }));
    for (const q of why) for (const k of ['why', 'of']) b[k].push(...q[k]);
    this.#write(at, 'land', { c: e.kind, what: e.n ?? e.what, by: e.by === at ? undefined : e.by, e: e.id, ...b }); // prettier-ignore
  }
  // Deeds since yesterday that say why somebody is not there any more, by whom they name.
  #deeds() {
    const l = this.trade.ledger?.s.deeds ?? [],
      of = new Map();
    for (let i = l.length; i-- && l[i].day >= this.day - 1.5;)
      if (TAKES.has(l[i].kind)) for (const v of Object.values(l[i])) if (typeof v === 'string' && /[:\d]/.test(v) && !of.has(v)) of.set(v, l[i].id); // prettier-ignore
    return of;
  }

  // ---- every morning
  dawn() {
    const { s } = this;
    if (s.day === this.day) return;
    s.day = this.day;
    const seen = {},
      lives = {}; // id: [place, key], of everybody who is anywhere this morning
    for (const at in this.from) {
      const l = this.from[at].homes();
      if (!l) continue;
      seen[at] = l;
      for (const h of l) for (const [id] of h.folk) lives[id] = [at, h.key];
    }
    const now = {}, // by what they were called yesterday: what they are called today
      named = this.#deeds();
    for (const [b, [a]] of Object.entries(s.was)) now[a] = b;
    // those who leave are written down everywhere before anybody arrives, so that an arrival can point to it
    const plan = Object.entries(seen).map(([at, l]) => this.#looks(at, l, now, lives)),
      here = new Set(plan.flatMap(p => Object.keys(p.had))),
      // no number is in two houses: of a household that came apart on the way, whoever has a home first has it
      taken = new Set(plan.flatMap(p => Object.keys(p.old).filter(k => p.next[k]).map(k => p.old[k][0]))); // prettier-ignore
    for (const p of plan) this.#goes(p, named);
    this.#others(here, lives);
    for (const p of plan) this.#comes(p, taken);
    for (const p of plan) this.#rests(p);
    this.#lies();
    for (const k of ['was', 'gone', 'in', 'dead']) s[k] = {};
    for (const l of [s.off, s.town]) for (const id in l) if (this.day - l[id][3] > FAR || lives[id]) delete l[id]; // prettier-ignore
  }
  #looks(at, l, now, lives) {
    const P = this.place(at),
      first = !P.now,
      old = P.now ?? {},
      next = {},
      had = {}; // id as of today: [key, [id, name, born]]
    for (const key in old) for (const q of old[key][3]) had[now[q[0]] ?? q[0]] = [key, q];
    for (const h of l) next[h.key] = h;
    return { at, P, first, old, next, had, lives, A: this.from[at], ends: [] };
  }
  #goes({ at, A, P, first, old, next, had, lives, ends }, named) {
    if (first) return;
    const { s } = this,
      lost = {},
      stays = {};
    for (const [id, [key, q]] of Object.entries(had)) {
      if (lives[id]?.[0] === at) stays[key] ??= id;
      else (lost[key] ??= []).push([id, q]);
    }
    for (const key of Object.keys(old)) {
      if (!lost[key] && next[key]) continue;
      const [h, , , folk] = old[key],
        off = lost[key] ?? [],
        groups = {};
      for (const [id, q] of off) {
        const gone = s.gone[id],
          r = A.went?.(q[0], key, P.m) ?? null,
          fell = s.dead[id] ?? s.dead[q[0]],
          to = lives[id]?.[0] ?? s.in[id]?.[0] ?? gone?.[6] ?? null,
          dead = !lives[id] && (!!fell || (r?.dead ?? (!gone && !r && !s.in[id]))),
          e = gone?.[1] ?? fell?.[1] ?? named.get(q[0]) ?? named.get(id) ?? null,
          c = (dead ? (r?.c ?? fell?.[0]) : (r?.c ?? gone?.[0])) ?? undefined,
          k = dead ? q[0] : `${to}|${c}`;
        (groups[k] ??= { dead, to, r, c, e, who: [] }).who.push([id, q]);
      }
      const lines = [],
        all = off.length === folk.length && !next[key] && Object.values(groups).every(g => !g.dead);
      for (const { dead, to, r, c, e, who } of Object.values(groups)) {
        this.#count(at, dead ? 'died' : 'went', who.length);
        if (A.crowd && dead && !old[key][2]) continue;
        const b = this.#back(at, { ...r, e }),
          fire = !dead && c === 'raid' && P.l.findLast(x => x.k === 'land' && BURNT.has(x.c) && this.day - x.day <= 1); // prettier-ignore
        if (fire && !b.why.includes(fire.n)) b.why.push(fire.n);
        const o = this.#write(at, dead ? 'died' : 'went', { h, who: who.map(([id, q]) => (q.length > 1 ? q : this.#who(id, q[0]))), to: dead ? undefined : to, c, src: r?.src, e: e ?? undefined, ...b, all: all || undefined }); // prettier-ignore
        this.#after(o, P, h);
        lines.push(o);
        if (!dead) for (const [id] of who) s.off[id] = [h, at, o.n, this.day, all ? 0 : 1];
      }
      if (next[key]) continue;
      // the household is no more. Whoever is left lives with others of the same place; and if they have all gone together, it goes on somewhere else, or may
      const into = stays[key];
      if (!all) {
        const o = this.#write(at, 'ended', { h, to: null, why: lines.map(o => o.n).slice(-1) });
        if (into) ends.push([o, lives[into][1]]);
      }
      this.#count(at, all ? 'moved on' : 'ended');
    }
  }
  // What befell them not long before, where nobody says that it was the reason: only that it went before it.
  #after(o, P, h) {
    if (o.why) return;
    for (let i = P.l.length; i-- && this.day - P.l[i].day <= YEAR;)
      if (P.l[i] !== o && P.l[i].h === h && AFTER.has(P.l[i].k)) return void (o.after = P.l[i].n);
  }
  // The places where nobody is known by name: whoever is somebody and goes from there or comes to live there is written down all the same.
  #others(here, lives) {
    const { s } = this,
      off = {},
      on = {};
    for (const [id, g] of Object.entries(s.gone))
      if (!here.has(id) && !here.has(s.was[id]?.[0]) && this.trade.node?.[g[2]] && !this.#kept(g[2])) (off[g[5]] ??= []).push([id, g]); // prettier-ignore
    for (const l of Object.values(off)) {
      const [, [c, e, at, , , , to]] = l[0],
        was = l.map(([id]) => s.off[id] ?? s.town[id]).find(Boolean),
        h = was?.[0] ?? s.house++,
        ids = new Set(l.map(([id]) => id)),
        // those of theirs who stay in the town are that household still, and whoever went from home alone never was all of it
        alone = !!was?.[4] || Object.entries(s.town).some(([id, t]) => t[0] === h && t[1] === at && !ids.has(id)), // prettier-ignore
        o = this.#write(at, 'went', { h, who: l.map(([id, g]) => [id, g[3], g[4]]), to, c: c ?? undefined, e: e ?? undefined, ...this.#back(at, { e }), all: !alone || undefined }); // prettier-ignore
      this.#count(at, 'went', l.length);
      if (s.town[l[0][0]] && !o.why) o.after = was[2];
      for (const [id] of l) {
        s.off[id] = [h, at, o.n, this.day, +alone];
        delete s.town[id];
      }
    }
    for (const [id, [at, name, born, why]] of Object.entries(s.in)) if (!lives[id] && !this.#kept(at)) (on[`${at}|${s.off[id]?.[2]}`] ??= []).push([id, name, born, why]); // prettier-ignore
    for (const [k, l] of Object.entries(on)) {
      const at = k.slice(0, k.lastIndexOf('|')),
        who = l.map(q => q.slice(0, 3)),
        [h = s.house++, from, n, , alone = 0] = s.off[who[0][0]] ?? [];
      const o = this.#write(at, 'came', {
        h,
        who,
        from: from ?? null,
        c: l[0][3] ?? undefined,
        why: n ? [n] : undefined,
      });
      this.#count(at, 'came', who.length);
      for (const [id] of who) {
        delete s.off[id];
        s.town[id] = [h, at, o.n, this.day, alone];
      }
    }
  }
  #kept(node) {
    return Object.entries(this.from).some(([at, A]) => (A.node ?? at) === node);
  }
  #comes({ at, P, A, first, old, next, had, lives, ends }, taken) {
    const { s } = this,
      on = {},
      names = {},
      lives0 = id => on[lives[id]?.[1]] ?? old[had[id]?.[0]]?.[0];
    for (const key in next) {
      const H = next[key],
        fresh = !old[key];
      let h = old[key]?.[0];
      const came = H.folk.filter(([id]) => !had[id]),
        moved = H.folk.filter(([id]) => had[id] && had[id][0] !== key);
      if (fresh) {
        // the same household, if all of it came from one that is no more where it was; else a new one, and it is written down what it came from
        const off = came.map(([id]) => s.off[id]).filter(Boolean),
          roots = new Set([...off.map(o => o[0]), ...moved.map(([id]) => old[had[id][0]][0])]),
          [r] = roots,
          same = roots.size === 1 && !taken.has(r) && (off.length ? this.line(off[0][2])?.all : !next[had[moved[0][0]][0]]); // prettier-ignore
        h = same ? r : s.house++;
        names[key] = same ? null : [...roots];
      }
      taken.add(h);
      on[key] = h;
    }
    for (const [o, key] of ends) o.to = on[key];
    for (const key in next) {
      const H = next[key],
        h = on[key],
        was = old[key],
        home = H.home ?? null,
        trade = H.trade ?? null;
      if (first) {
        if (!A.crowd) this.#write(at, 'there', { h, who: H.folk, to: home ?? undefined, what: trade ?? undefined }); // prettier-ignore
        continue;
      }
      const came = H.folk.filter(([id]) => !had[id]).map(q => A.who?.(q[0]) ?? q),
        moved = H.folk.filter(([id]) => had[id] && had[id][0] !== key),
        groups = {},
        lines = [];
      for (const q of came) {
        const [, from, n] = s.off[q[0]] ?? [],
          r = A.came?.(q[0], key) ?? null,
          born = !n && (r?.born ?? ((was || moved.length) && this.day - q[2] < BABY));
        (groups[born ? 'born' : `${n}|${r?.src}`] ??= { born, from: from ?? r?.from ?? null, n, r, who: [] }).who.push(q); // prettier-ignore
        delete s.off[q[0]];
      }
      for (const { born, from, n, r, who } of Object.values(groups)) {
        this.#count(at, born ? 'born' : 'came', who.length);
        if (born && A.crowd) continue;
        const b = born ? {} : this.#back(at, r ?? {});
        if (n) b.why = [...new Set([n, ...(b.why ?? [])])].sort((x, y) => x - y);
        lines.push(this.#write(at, born ? 'born' : 'came', { h, who, from: born ? undefined : from, c: born ? undefined : r?.c, src: r?.src, ...b })); // prettier-ignore
      }
      if (!was) {
        const roots = names[key];
        this.#write(at, roots ? 'began' : 'house', { h, from: roots ?? undefined, who: moved.length && !A.crowd ? moved : undefined, to: home ?? undefined, what: trade ?? undefined, why: lines.map(o => o.n) }); // prettier-ignore
        if (roots) this.#count(at, 'began');
        continue;
      }
      if (A.crowd) continue;
      const from = {};
      for (const q of moved) (from[had[q[0]][0]] ??= []).push(q);
      for (const k in from) this.#write(at, 'joined', { h, who: from[k], from: old[k][0] });
    }
    // and what befell those who are still there
    for (const o of first ? [] : (A.news?.(P.m) ?? [])) {
      const h = lives0(o.id),
        to = o.to != null ? lives0(o.to) : undefined;
      if (h === undefined) continue;
      this.#write(at, 'blow', { h, c: o.c, to: to === h ? undefined : to, what: o.what, src: o.src, ...this.#back(at, o) }); // prettier-ignore
    }
    for (const key in next) {
      const was = old[key],
        H = next[key],
        h = on[key];
      if (!was || first) continue;
      const moves = !A.crowd && was[1] !== (H.home ?? null),
        turns = was[2] !== (H.trade ?? null);
      if (!moves && !turns) continue;
      let near;
      for (let i = P.l.length; i-- && P.l[i].day === this.day && !near;)
        if (P.l[i].h === h && P.l[i].k === 'blow') near = P.l[i].n;
      const why = near ? [near] : undefined;
      if (moves) this.#after(this.#write(at, 'house', { h, from: was[1], to: H.home ?? null, why }), P, h);
      if (turns) this.#after(this.#write(at, 'trade', { h, from: was[2], to: H.trade ?? null, why }), P, h); // prettier-ignore
    }
    if (first) P.first = Object.values(next).reduce((n, h) => n + h.folk.length, 0);
    P.now = Object.fromEntries(Object.values(next).map(H => [H.key, [on[H.key], H.home ?? null, H.trade ?? null, H.folk.map(q => [...q])]])); // prettier-ignore
    P.m = A.mark?.() ?? null;
  }
  // How many there are, as the year begins, also where nobody is known by name.
  #rests({ at, next, first }) {
    if (!first && this.day % YEAR) return;
    const y = (this.place(at).y[floor(this.day / YEAR)] ??= {});
    y.homes = Object.keys(next).length;
    y.folk = Object.values(next).reduce((n, h) => n + h.folk.length, 0);
  }
  // Land that nobody lives on: what stood in the way, day by day. Said once a year, and when somebody has come.
  #lies() {
    for (const n of this.trade.set.nodes) {
      const N = this.trade.s.nodes[n.id];
      if (this.day % YEAR === 0 && N) (this.place(n.id).y[floor(this.day / YEAR)] ??= {}).all = round(N.folk);
      if (n.kind !== 'farm') continue;
      const P = this.place(n.id),
        why = this.trade.untaken(n);
      if (why) {
        const o = (P.lies ??= { since: this.day, no: {} });
        for (const w of why) o.no[w] = (o.no[w] ?? 0) + 1;
      }
      if (P.lies && (!why || (this.day - P.lies.since) % YEAR === YEAR - 1)) {
        const [top] = Object.entries(P.lies.no).sort((a, b) => b[1] - a[1]),
          e = P.l.findLast(x => x.k === 'land');
        if (why || this.day - P.lies.since > 30) this.#write(n.id, 'waits', { c: top?.[0], what: this.day - P.lies.since + 1, no: { ...P.lies.no }, why: e && e.c !== 'settled' ? [e.n] : undefined }); // prettier-ignore
        if (!why) delete P.lies;
      }
    }
  }

  // ---- reading
  lines(at) {
    return this.s.at[at]?.l ?? [];
  }
  line(n) {
    for (const at in this.s.at) {
      const { l } = this.s.at[at];
      if (!l.length || l[0].n > n || l.at(-1).n < n) continue;
      let a = 0,
        b = l.length - 1;
      while (a < b) {
        const m = (a + b) >> 1;
        if (l[m].n < n) a = m + 1;
        else b = m;
      }
      if (l[a].n === n) return l[a];
    }
    return null;
  }
  // Everything that line came of, the oldest first; what only went before it is not among it.
  back(o, all = new Map()) {
    for (const n of o.why ?? []) {
      const q = this.line(n);
      if (q && !all.has(n)) (all.set(n, q), this.back(q, all));
    }
    return [...all.values()].sort((a, b) => a.n - b.n);
  }
  on(o) {
    return Object.values(this.s.at).flatMap(P => P.l.filter(q => q.why?.includes(o.n))).sort((a, b) => a.n - b.n); // prettier-ignore
  }
  house(h) {
    return Object.values(this.s.at).flatMap(P => P.l.filter(q => q.h === h || q.to === h && q.k === 'blow' || (q.k === 'began' && q.from?.includes?.(h)))).sort((a, b) => a.n - b.n); // prettier-ignore
  }
}
