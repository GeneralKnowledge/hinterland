// Many worlds for years with nobody playing, the whole game and not only its trade: what happens in them, what breaks, what dies out, what grows without end.
//   node hinterland/tools/longrun.mjs <folder> [worlds: 1-8 or 3,7] [years=4] [at once=3]
//       writes <folder>/<world>.jsonl, one thing a line: every deed, in words where there are any (`d`, with who wrote it and whom it names), who died in the villages and whom they leave (`t`), how things stand every 8 days (`s`), what threw (`x`),
//       the houses, ages and shops of the cities every year (`g`, tools/generations.mjs),
//       and whoever goes from one part of the game into another (`m`) or out of the book (`f`, with whose doing it was), or is in two places (`w`): tools/persons.mjs reads those
// Every year the game is saved, read back and gone on with, as when somebody comes back to it. hinterland/tools/longread.mjs says what came of it all.
//   Instead of numbers, names of worlds that were kept to begin in (js/worlds.js): then they go on from there, and only what is new is written down.
//   AT=<day> as well: that morning too, as <folder>/<world>-day<day>.json.gz, and the run ends there. Living on from the end of a year may come out otherwise than the run did, so this is the sure way
//   KEEP=<folder> puts the whole game away as well at the end of every year, as <folder>/<world>-<year>.json.gz: one can go on from there, or walk into it (tools/worlds.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { serve, browser } from '../../base/tools/browser.mjs';
const [dir, a = '1-8', years = '4', once = '3'] = process.argv.slice(2),
  [from, to] = a.split('-').map(Number),
  ids = Object.fromEntries(a.split(',').filter(id => /[a-z]/.test(id)).map(id => [JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../worlds', id + '.json'))).seed, id])), // prettier-ignore
  seeds = Object.keys(ids).length ? Object.keys(ids).map(Number) : to ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : a.split(',').map(Number), // prettier-ignore
  s = await serve(path.resolve(import.meta.dirname, '../..'));
if (Object.keys(ids).length && Object.keys(ids).length < a.split(',').length) throw new Error('two of these are the same world at different times, and would be written into one file'); // prettier-ignore
const { KEEP, AT } = process.env;
fs.mkdirSync(dir, { recursive: true });
if (KEEP) fs.mkdirSync(KEEP, { recursive: true });

// Everything from here to the next line runs in the page.
const load = async ([seed, id]) => {
  const { told } = await import('/hinterland/js/told.js'),
    { inVillage, inCity } = await import('/hinterland/tools/wrongs.mjs'),
    { Institutions } = await import('/hinterland/tools/institutions.mjs'),
    g = window.game,
    T = () => g.roads.trade;
  document.getElementById('title').hidden = true;
  let out = [];
  const put = (k, o) => out.push(JSON.stringify({ k, ...o })),
    words = f => {
      try {
        return f() ?? null;
      } catch (e) {
        return 'THREW ' + e.message;
      }
    };
  // Once a year: the houses of the cities, how old who is, and every shop with who works in it. hinterland/tools/generations.mjs reads it.
  const generations = () => ({
    cities: Object.fromEntries(
      g.cities.map(c => {
        const H = (c.thousand.hold, c.thousand.houses),
          ages = [0, 0, 0, 0, 0];
        for (const p of H.of.keys()) ages[[14, 30, 50, 65, 999].findIndex(n => H.age(p) < n)]++;
        const S = c.street?.street;
        return [
          c.name,
          {
            ages,
            homes: Object.keys(H.homes).filter(h => H.homes[h].f.length),
            shops: Object.fromEntries(Object.entries(c.thousand.shops.s).map(([i, o]) => [i, [o.shut === undefined ? o.c : null, c.thousand.who(+i), o.ap?.length ?? 0]])), // prettier-ignore
            doors: S ? Object.fromEntries(S.houses.filter(h => S.teaches(h)).map(h => [h.id, [h.trade, S.head(h).id]])) : {}, // prettier-ignore
          },
        ];
      }),
    ),
    village: Object.fromEntries(Object.entries(g.village.L?.learning.s?.shops ?? {}).map(([h, o]) => [h, [o.t, o.p]])), // prettier-ignore
  });
  const FIRST = 50000; // as in village.js
  const began = performance.now();
  if (id) g.recall(await (await import('/hinterland/js/worlds.js')).kept(id));
  else g.afresh(seed);
  g.living.settle();
  g.shell.play();
  T().near = () => false;
  put('b', { seed, from: id, day: g.date(), ms: performance.now() - began });
  const name = id => T().node[id]?.name ?? g.roads.name1(id);
  // which file wrote a deed, and everybody it names whom somebody can go and see, with the house they live in: for tools/breadth.mjs
  Error.stackTraceLimit = 16;
  const ROUTE = /ledger\.js|at Trade\.note |longrun|<anonymous>:/,
    writer = () => new Error().stack.split('\n').slice(1).filter(l => !ROUTE.test(l)).map(l => /([\w-]+)\.js/.exec(l)?.[1]).find(Boolean), // prettier-ignore
    named = e => {
      const l = {};
      for (const v of Object.values(e).flat())
        if (typeof v === 'string' && !(v in l)) {
          const p = T().residents.person(v);
          if (p) l[v] = p.house ?? 'self:' + v;
        }
      return l;
    };
  g.ledger.hears('longrun', e =>
    put('d', {
      at: 'land',
      e: structuredClone(e),
      file: writer(),
      named: named(e),
      says: words(() => told(e, name, '')),
    }),
  );
  // the other books are read once a day: whatever is newer than the last time
  const last = {},
    num = id => (typeof id === 'number' ? id : +String(id).replace(/\D/g, '')),
    newer = (at, l, says) => {
      let m = last[at] ?? -1;
      for (const e of l ?? [])
        if (num(e.id) > (last[at] ?? -1)) {
          m = Math.max(m, num(e.id));
          put('d', { at, e, says: says?.(e) ?? undefined });
        }
      last[at] = m;
    },
    books = () => {
      const V = g.village;
      newer('village', V.b?.w.events, e => words(() => V.said.what(null, e)));
      newer('valley', g.vale.world?.s.log);
      newer('forest', g.village.world?.s.log);
      if (trips.day != null) put('r', { ...trips });
      trips = { day: null, hours: 0, strangers: 0, out: {} };
      for (const c of g.cities) {
        const S = c.street?.street?.s,
          nm = id => S.people[id]?.name ?? id;
        newer(c.name, S?.log, e =>
          [e.by, e.to, e.who]
            .filter(x => x != null)
            .map(nm)
            .join(' / '),
        );
        newer(c.name + ' stories', S?.stories?.events);
      }
    };
  // Who is on the forest's roads, hour by hour: how many parties of strangers, and how many of the villages' own set out for what. tools/roads.mjs reads it.
  let trips = { day: null, hours: 0, strangers: 0, out: {} };
  const travels = () => {
    const w = g.village.world;
    if (!w || w.counted) return;
    w.counted = true;
    const { advance } = w,
      seen = new Set();
    w.advance = d => {
      const n = advance.call(w, d);
      trips.day = w.day;
      trips.hours++;
      for (const c of w.s.parties)
        if (c.out) trips.strangers++;
        else if (!seen.has(c.id)) {
          seen.add(c.id);
          trips.out[c.kind] = (trips.out[c.kind] ?? 0) + 1;
        }
      return n;
    };
  };
  // Everybody who dies in the two villages, with what only this moment knows: who was left of the family, where they were, and what called for it.
  const mourns = () => {
    const { L, b, world } = g.village;
    if (!L || L.mourned) return;
    L.mourned = true;
    const { die } = L,
      near = l =>
        l.filter(q => q && b.is(q)).map(q => ({ id: q, name: b.get(q).name, age: Math.round(L.age(q)) }));
    L.die = (p, what, why) => {
      const r = b.get(p),
        w = g.village.world ?? world,
        o = w?.s.people[FIRST + +p.slice(1)] ?? Object.values(w?.s.people ?? {}).find(q => q.dead && Math.abs(q.dead - w.day) < 1 && q.name === r.name), // prettier-ignore
        of = o && w.s.log.findLast(e => e.kind === 'died' && e.who?.[0] === o.id),
        chain = (e, n = 0) => e && { kind: e.kind, folk: e.folk, by: e.by, place: e.place ?? e.road, lost: e.lost, won: e.won, n: e.n, of: e.of, why: n < 4 ? (e.why ?? []).map(i => chain(w.event(i), n + 1)).filter(Boolean) : [] }, // prettier-ignore
        // with whom they were out, and against whom
        fray = of && w.event(of.why?.[0]),
        mine = fray?.sides?.[0].includes(o.id) ? 0 : 1,
        troop = l => l && (c => c && { kind: c.kind, folk: c.folk, from: c.from, to: c.to, n: c.who.length, home: !!c.homeward, lead: w.s.people[l[0]]?.name, job: w.s.people[l[0]]?.job })(w.s.parties.find(c => c.who.includes(l[0]) || (l.includes(o.id) && c.id === o.away))), // prettier-ignore
        fight = fray?.sides && { kind: fray.kind, began: !mine, won: fray.won, road: fray.road, ours: troop(fray.sides[mine]), theirs: troop(fray.sides[1 - mine]), foe: w.s.people[fray.sides[1 - mine][0]]?.name }, // prettier-ignore
        rec = words(() => ({
          id: p,
          name: r.name,
          age: Math.round(L.age(p)),
          sex: r.sex,
          what,
          why: (why ?? []).map(i => b.w.events.find(e => e.id === i)).filter(Boolean).map(e => ({ kind: e.kind, by: e.by && b.get(e.by)?.name, what: e.what })), // prettier-ignore
          place: b.get(b.place(p))?.name,
          post: b.w.posts.filter(x => x.end == null && x.held.some(h => h.until == null && h.who === p)).map(x => x.what), // prettier-ignore
          came: r.parents?.length || r.mother ? 'family' : 'alone',
          ill: !!r.ill,
          hungry: L.rest.hungry[L.home(p)] ?? 0,
          wed: near([L.kin.wed(p)]),
          kids: near(L.kin.children(p)),
          parents: near(L.kin.parents(p)),
          home: near(b.members(L.home(p)).filter(q => q !== p)),
          forest: o && { of: of?.of, job: o.job, away: o.away, health: o.health, fight, chain: chain(of) },
          from: new Error().stack.split('\n').slice(2, 9).map(l => l.trim().split(' ')[1]?.replace(/^.*\//, '') + ':' + (l.match(/:(\d+):\d+\)?$/)?.[1] ?? '')), // prettier-ignore
        })),
        e = die.call(L, p, what, why);
      put('t', { day: g.date(), e, who: rec });
      return e;
    };
  };
  // who is who: the same person under another name, and whoever nobody knows any more
  const P = Object.getPrototypeOf(T().lives),
    { becomes, forget } = P;
  P.becomes = function (a, b) {
    const o = this.past?.(a);
    put('m', { day: Math.round(g.date()), a, b, why: o?.why, kin: o && Object.keys(o.kin ?? {}).length });
    return becomes.call(this, a, b);
  };
  P.forget = function (a) {
    const by = new Error().stack.split('\n').slice(2, 5).map(l => /at (?:async )?(?:\w+\.)?(#?\w+).*\/([\w-]+)\.js/.exec(l)).filter(Boolean).map(m => `${m[2]}.${m[1]}`); // prettier-ignore
    put('f', { day: Math.round(g.date()), a, by });
    return forget.call(this, a);
  };
  // a farm with nobody left on it: whoever was there yesterday has gone somewhere
  let farms = {};
  const emptied = () => {
    const at = g.farms?.life?.s.at ?? {};
    for (const node in at) {
      const l = at[node].homes.flatMap(h => h.folk.map(p => 'farm:' + p.id));
      if (!l.length && farms[node]?.length) put('v', { day: Math.round(g.date()), node, who: farms[node] });
      farms[node] = l;
    }
    // somebody who is in the wild, under arms or on the road, and at home as well
    for (const [id, o] of Object.entries(T().lives.s.past ?? {}))
      if (!o.at && o.was && o.was !== id && /^(\d+$|road:)/.test(id) && T().residents.person(o.was)?.gone === undefined && T().residents.person(o.was)) put('w', { day: Math.round(g.date()), id, was: o.was, why: o.why }); // prettier-ignore
  };
  // Every thing with an owner, every debt and every promise, for tools/owned.mjs. lost: whose owner is neither a place nor anybody the game still knows
  const owned = () => {
    const { owns, residents, lives, bands } = T(),
      t = T().s,
      sides = T().set.sides,
      known = id => id === 'you' || /^(at|guards):/.test(id) || sides[id] || T().gang(id) || bands?.of(id) || residents.person(id) || lives.past?.(id) || /^[sh]\d+$/.test(id) || g.village.b?.w.people.some(p => p.id === id && p.dead == null), // prettier-ignore
      out = { things: {}, lost: [], twice: [], debts: [], words: [] };
    for (const kind in owns?.from ?? {})
      for (const [id, o, holder] of owns.from[kind].all()) {
        if (out.things[`${kind}:${id}`]) out.twice.push(`${kind}:${id}`);
        out.things[`${kind}:${id}`] = holder && holder !== o ? [o, holder] : [o];
        if (!o || !known(o)) out.lost.push([`${kind}:${id}`, o]);
      }
    for (const P of Object.values(t.ports ?? {}))
      for (const h of Object.values(P?.houses ?? {}))
        if (h.owes) out.debts.push([h.owes.e, h.owes.by, h.owes.to, Math.round(h.owes.n)]);
    for (const w of owns?.s.words ?? []) out.words.push([w.e, w.by, w.to, w.what, w.n]);
    return out;
  };
  // Every change in how many live somewhere, by the line that made it: { 'trade.js:1915': [added, taken] }, for tools/people.mjs
  let crowds = {};
  const counted = () => {
    for (const o of Object.values(T().s.nodes)) {
      let n = o.folk;
      if (Object.getOwnPropertyDescriptor(o, 'folk').set) continue;
      Object.defineProperty(o, 'folk', {
        enumerable: true,
        configurable: true,
        get: () => n,
        set(v) {
          const d = v - n;
          n = v;
          if (!d) return;
          const by = new Error().stack
              .split('\n')
              .slice(2)
              .find(l => !/ set | \[as folk\]|\.set \(/.test(l)), // a town whose book somebody else keeps
            at = /([\w-]+\.js:\d+):\d+\)?$/.exec(by)?.[1] ?? '?',
            c = (crowds[at] ??= [0, 0]);
          c[d > 0 ? 0 : 1] += Math.abs(d);
        },
      });
    }
  };
  // The same for wood and iron in every store: by the line that put it there or took it, for tools/measures.mjs
  let goods = {};
  const weighed = () => {
    for (const { stock } of Object.values(T().s.nodes))
      for (const k of ['wood', 'iron']) {
        let n = stock[k] ?? 0;
        if (Object.getOwnPropertyDescriptor(stock, k)?.set) continue;
        Object.defineProperty(stock, k, {
          enumerable: true,
          configurable: true,
          get: () => n,
          set(v) {
            const d = v - n;
            n = v;
            if (!d) return;
            const by = new Error().stack
                .split('\n')
                .slice(2)
                .find(l => !/ set |\[as \w+\]|\.set \(/.test(l)),
              c = ((goods[k] ??= {})[/([\w-]+\.js:\d+):\d+\)?$/.exec(by)?.[1] ?? '?'] ??= [0, 0]);
            c[d > 0 ? 0 : 1] += Math.abs(d);
          },
        });
      }
  };
  weighed();
  counted();
  let size = null;
  const stands = (ms, most) => {
    const t = T().s,
      V = g.village.b?.w,
      r = x => Math.round(x * 100) / 100,
      // who lives there: whoever went away for good is in the book as well, and not dead
      alive = V?.people.filter(p => p.dead == null && g.village.L?.home(p.id)) ?? [],
      K = g.village.L?.kin,
      old = p => g.village.L.age(p.id);
    put('s', {
      day: g.date(),
      ms: r(ms),
      most: r(most),
      heap: Math.round(performance.memory.usedJSHeapSize / 1e6),
      coin: r(g.till.all),
      bag: r(g.st.bag.coin ?? 0),
      war: t.war ? r(t.war.since) : null,
      nodes: Object.fromEntries(
        T().set.nodes.map(n => {
          const o = t.nodes[n.id];
          return [n.id, [Math.round(o.folk), r(o.hunger), r(o.coin), o.side, ...['food', 'wood', 'iron', 'wares'].map(k => Math.round(o.stock[k]))]]; // prettier-ignore
        }),
      ),
      sides: Object.fromEntries(
        Object.entries(t.sides).map(([k, o]) => [k, [Math.round(o.men), Math.round(o.arms), r(o.court?.chest ?? 0), o.ruler?.name, Math.round(o.ruler?.age ?? 0), r(o.fear), r(o.weary)]]), // prettier-ignore
      ),
      n: {
        parties: t.parties.length,
        gangs: t.gangs.length,
        robbers: t.gangs.reduce((n, q) => n + q.men.length, 0),
        abed: t.abed?.length,
        lies: t.lies?.length,
        road: t.road?.length,
        tales: Object.values(t.tales).reduce((n, l) => n + (l?.length ?? 1), 0),
        bands: t.bands?.list?.length,
        herds: t.horses?.herds?.length,
        deeds: g.ledger.s.deeds.length,
        sick: Object.values(t.sick ?? {}).length,
      },
      owned: owned(),
      roads: new Set(Object.values(t.nodes).flatMap(o => Object.keys(o.bad ?? {}))).size,
      word: Object.values(t.nodes).map(o => Object.keys(o.bad ?? {}).length),
      tally: { ...t.tally },
      village: {
        alive: Object.fromEntries(
          (V?.folks ?? []).map(f => [f.name, alive.filter(p => p.folk === f.id).length]),
        ),
        born: V?.people.length,
        // who could have children, and who has: women of 17 to 42, those of them who live with their husband, grown people without anybody, and how old all are
        women: (l => l && [l.length, l.filter(p => K.wed(p.id) && g.village.L.home(K.wed(p.id)) === g.village.L.home(p.id)).length])(K && alive.filter(p => p.sex === 1 && old(p) > 17 && old(p) < 42)), // prettier-ignore
        single: K && alive.filter(p => old(p) > 17 && old(p) < 50 && !K.wed(p.id)).length,
        ages:
          K && alive.reduce((l, p) => ((l[Math.min(8, Math.floor(old(p) / 10))] += 1), l), Array(9).fill(0)),
        houses: V?.households.filter(h => h.end == null).length,
        posts: V?.posts.filter(o => o.end == null).map(o => [o.what, o.held.some(h => h.until == null)]),
        ties: V?.ties.length,
        knows: V?.knows.length,
        events: V?.events.length,
        things: V?.things.length,
      },
      valley: Object.fromEntries(
        Object.entries(g.vale.world?.s.places ?? {}).map(([k]) => [k, Object.values(g.vale.world.s.people).filter(p => p.home === k).length]), // prettier-ignore
      ),
      streets: Object.fromEntries(
        g.cities.map(c => {
          const S = c.street?.street?.s,
            by = {};
          for (const h of Object.values(S?.houses ?? {})) by[h.trade] = (by[h.trade] ?? 0) + 1;
          return [c.name, { people: Object.keys(S?.people ?? {}).length, by, debts: S?.debts.length, log: S?.log.length, gutter: Math.round(S?.gutter ?? 0), coin: r(Object.values(S?.houses ?? {}).reduce((n, h) => n + h.coin, 0)), chest: r(S?.chest ?? 0) }]; // prettier-ignore
        }),
      ),
      // for tools/measures.mjs: every household of the two streets ([id, trade, house, how many, age of whoever is the head]) and of the two villages ([id, how many]),
      // how old the streets' people are, and every town that was given up or is lived in by others
      homes: Object.fromEntries(
        g.cities.map(c => {
          const S = c.street?.street;
          return [c.name, Object.values(S?.s.houses ?? {}).filter(h => h.folk.length).map(h => [h.id, h.trade, h.home, h.folk.length, Math.round(S.age(S.head(h)))])]; // prettier-ignore
        }),
      ),
      aged: g.cities.reduce((l, c) => (Object.values(c.street?.street?.s.people ?? {}).forEach(p => l[Math.max(0, Math.min(8, Math.floor(c.street.street.age(p) / 10)))]++), l), Array(9).fill(0)), // prettier-ignore
      hearths: V?.households
        .filter(h => h.end == null)
        .map(h => [h.id, alive.filter(p => g.village.L.home(p.id) === h.id).length]),
      again: Object.fromEntries(T().set.nodes.map(n => [n.id, t.nodes[n.id].again]).filter(([, q]) => q?.last || q?.wards?.length).map(([k, q]) => [k, [q.last, q.since, (q.wards ?? []).map(w => [w.from, w.n])]])), // prettier-ignore
      size,
      crowds,
      goods,
    });
    size = null;
    crowds = {};
    goods = {};
  };
  // what is no number any more, and where
  const odd = o => {
    const l = [],
      go = (v, at) => {
        if (l.length > 20) return;
        if (typeof v === 'number' && !Number.isFinite(v)) l.push(at + '=' + v);
        else if (v && typeof v === 'object') for (const k in v) go(v[k], at + '.' + k);
      };
    go(o, '');
    return l;
  };
  let seen = new Map();
  const fault = (day, where, e) => {
    const t = e.stack?.split('\n').slice(0, 5).join(' | ') ?? String(e),
      n = (seen.get(t) ?? 0) + 1;
    seen.set(t, n);
    if (n < 4 || n % 100 === 0) put('x', { day, where, n, stack: t });
  };
  // whoever was punished for what another did, and who knows better: tools/wrongs.mjs. Read every day, because a city keeps only its last dozen cases
  const wrongly = new Map();
  let wrongs = [];
  const judged = () => {
    wrongs = [
      ...(g.village.L ? inVillage(g.village) : []),
      ...Object.values(T().cases ?? {}).flatMap(C => inCity(C, wrongly)),
    ];
  };
  // what people in the forest know of a road that has killed somebody: who was there, who lost somebody, who was told (base/perils.js)
  const feared = () => {
    const w = g.village.world,
      l = w?.living().filter(p => w.age(p) > 15) ?? [],
      by = h => l.filter(p => Object.values(p.fears ?? {}).some(f => f[0] === h)).length;
    return w && { grown: l.length, there: by(0), lost: by(1), told: by(2), sure: l.filter(p => Object.values(p.walked ?? {}).some(n => n > 7)).length, of: Object.entries(w.s.fell ?? {}).filter(([, f]) => f.n && w.day - f.day < 48).map(([e, f]) => [+e, Math.round(w.day - f.day), w.at(f.of).filter(p => w.age(p) > 15).length, w.at(f.of).filter(p => w.age(p) > 15 && p.fears?.[e]).length]) }; // prettier-ignore
  };
  // what outlives the people it began with: tools/institutions.mjs
  const lasts = new Institutions(g);
  lasts.look();
  put('i', { day: g.date(), ...lasts.stands() });
  put('g', { day: g.date(), ...generations() });
  if (id) {
    const was = out;
    out = [];
    books();
    out = was; // what was in the books already
  }
  let day = 0;
  window.longrun = async days => {
    for (let d = 0, ms = 0, most = 0; d < days; d++) {
      const t0 = performance.now();
      for (let h = 0; h < 24; h++) {
        const t = performance.now();
        g.st.T += 1 / 24;
        g.st.hp = 1;
        try {
          g.living.advance(g.date());
        } catch (e) {
          fault(g.date(), 'hour', e);
        }
        mourns();
        travels();
        most = Math.max(most, performance.now() - t);
      }
      ms += performance.now() - t0;
      day++;
      try {
        books();
        emptied();
        judged();
      } catch (e) {
        fault(g.date(), 'books', e);
      }
      if (day % 8 === 0) {
        try {
          lasts.look();
          if (day % 96 === 0) put('i', { day: g.date(), ...lasts.stands() });
        } catch (e) {
          fault(g.date(), 'institutions', e);
        }
        if (day % 48 === 0) {
          const all = { book: g.ledger.s, ...g.worlds() },
            bad = odd(all);
          size = Object.fromEntries(Object.entries(all).map(([k, v]) => [k, JSON.stringify(v)?.length ?? 0]));
          if (bad.length) put('x', { day: g.date(), where: 'not a number', n: 1, stack: bad.join(' ') });
        }
        try {
          stands(ms / 8, most);
          put('c', { day: g.date(), wrongs, feared: feared() });
        } catch (e) {
          fault(g.date(), 'stands', e);
        }
        ms = most = 0;
      }
      if (day % 96 === 0)
        try {
          put('g', { day: g.date(), ...generations() });
        } catch (e) {
          fault(g.date(), 'generations', e);
        }
      if (day % 96 === 0)
        try {
          g.recall(JSON.parse(JSON.stringify(g.shell.state())));
          T().near = () => false;
          counted();
          weighed();
        } catch (e) {
          fault(g.date(), 'read back', e);
        }
      await new Promise(r => setTimeout(r));
    }
    // who of those alive knows by whose hand somebody died
    const V = g.village.b;
    if (V) put('z', { day: g.date(), knows: V.w.events.filter(e => e.kind === 'setupon').map(e => [e.to, e.more.name, e.who.length, V.w.knows.filter(k => k.of === e.id && V.is(k.who)).length]) }); // prettier-ignore
    const o = out;
    out = [];
    return o.join('\n') + '\n';
  };
};
// ----------------------------------------------------------------
const next = seeds.values();
await Promise.all(
  Array.from({ length: +once }, async () => {
    for (const seed of next) {
      // a browser for each world: what one leaves behind in memory is not the next one's
      const b = await browser(),
        file = path.join(dir, seed + '.jsonl'),
        t = Date.now();
      try {
        const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
        p.on('pageerror', e => fs.appendFileSync(file, JSON.stringify({ k: 'x', where: 'page', n: 1, stack: e.stack }) + '\n')); // prettier-ignore
        await p.addInitScript(seed => {
          window.BASE_TEST = true;
          window.BASE_DETAIL = 32;
          for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
            WebGL2RenderingContext.prototype[k] = () => {}; // nobody looks
          let q = 4711 + seed;
          Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
        }, seed);
        fs.writeFileSync(file, '');
        await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
        await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
        await p.evaluate(load, [seed, ids[seed]]);
        const put = async name =>
            fs.writeFileSync(path.join(KEEP, `${seed}-${name}.json.gz`), gzipSync(await p.evaluate(() => JSON.stringify(window.game.shell.state())))), // prettier-ignore
          lives = async n => fs.appendFileSync(file, await p.evaluate(n => window.longrun(n), n)),
          last = AT ? AT - Math.floor(await p.evaluate(() => window.game.date())) : years * 96;
        for (let d = 24; d <= last; d += 24) {
          await lives(24);
          if (KEEP && d % 96 === 0) await put(d / 96);
        }
        if (last % 24) await lives(last % 24);
        if (KEEP && AT) await put('day' + AT);
        console.log(`world ${seed}: ${years} years in ${Math.round((Date.now() - t) / 1000)} s`);
      } catch (e) {
        console.log(`world ${seed}: stopped after ${Math.round((Date.now() - t) / 1000)} s: ${e.message}`);
      }
      await b.close();
    }
  }),
);
s.close();
