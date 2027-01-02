// What becomes of every household of a city's full street with nobody playing: how each came, what it lived through, how it ended and by which deeds; and how its people come and go.
//   node hinterland/tools/streetlife.mjs alone [worlds: 1-12 or 3,7] [years=20] [told in full: how many households = 0]
//       one street without its city (js/street/rules.js), 24 doors: no trade of the land, no war, no city that builds over houses. Seconds.
//   node hinterland/tools/streetlife.mjs game [worlds] [years=8] [told in full=0] [at once=2]
//       both streets in the whole game. About a minute for a year. Put beside each other, the two say what comes from the street's own rules and what from the city round it.
// Writes what it finds as <OUT>/<city>-<world>.json too, if OUT is set: every household with all its deeds.
import fs from 'node:fs';
import path from 'node:path';
const [how = 'alone', a = '1-4', years = how === 'game' ? '8' : '20', follow = '0', once = '2'] = process.argv.slice(2), // prettier-ignore
  [from, to] = a.split('-').map(Number),
  seeds = to ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : a.split(',').map(Number),
  YEAR = 96;

// Keeps the book of one street. Goes into the page as it stands, so it knows nothing but what it is given.
function keeper(S, YEAR) {
  const book = {},
    who = {},
    fresh = [],
    years = [],
    out = {},
    ins = {},
    ends = {},
    doors = {},
    began = {},
    real = new Set(),
    add = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n),
    tell = S.tell.bind(S),
    GONE = ['went away', 'ran away', 'ran home', 'took the trade along'];
  let traveller = false;
  if (S.set.road) {
    const comes = S.set.road.comes.bind(S.set.road);
    S.set.road.comes = (...a) => {
      const q = comes(...a);
      traveller = !!q;
      return q;
    };
  }
  S.tell = (kind, o = {}) => {
    const id = tell(kind, o);
    if (kind === 'came') {
      if (traveller) real.add(id);
      traveller = false;
    }
    fresh.push({ ...S.s.log.at(-1) });
    return id;
  };
  const look = t => {
    for (const h of S.houses) {
      const b = (book[h.id] ??= { id: h.id, first: t, orig: t === 0, name: S.head(h)?.name, trades: [h.trade], most: 0, began: h.folk.length, grown: S.grown(h).length, how: t === 0 ? 'there from the start' : null, lines: [] }); // prettier-ignore
      b.most = Math.max(b.most, h.folk.length);
      b.now = { n: h.folk.length, kids: h.folk.filter(i => S.s.people[i] && S.age(S.s.people[i]) < 14).length, coin: Math.round(h.coin), late: h.late, hungry: h.hungry, own: S.s.doors[h.home] === h.id }; // prettier-ignore
      if (b.trades.at(-1) !== h.trade) b.trades.push(h.trade);
      for (const i of h.folk) {
        const p = S.s.people[i];
        if (!p) continue;
        if (t && !who[i]) {
          const how = S.age(p) < 0.5 ? 'born' : b.first === t ? 'with a household that begins' : p.learns ? 'to learn, from outside' : 'into a household that was there'; // prettier-ignore
          add(ins, how);
        }
        who[i] = { name: p.name, house: h.id, age: S.age(p), learns: !!p.learns };
      }
    }
  };
  look(0);
  return {
    book,
    years,
    step(t) {
      const l = fresh.splice(0),
        was = Object.entries(who),
        lived = Object.fromEntries(was.map(([i, p]) => [i, p.house])),
        of = i => lived[i] ?? who[i]?.house,
        name = i => who[i]?.name ?? S.s.people[i]?.name ?? i,
        now = new Set(S.houses.map(h => h.id));
      for (const e of l) {
        const line = { t, kind: e.kind, what: e.what, w: e.w, because: e.because, by: name(e.by), to: e.to && name(e.to), who: e.who && name(e.who) }; // prettier-ignore
        if (e.w > 0) for (const h of new Set([e.by, e.to, e.who].map(of).filter(Boolean))) book[h]?.lines.push(line); // prettier-ignore
        if (['born', 'came', 'wed', 'opened their own door', 'inherited', 'opened it again', 'taken in'].includes(e.kind)) add(out, `+ ${e.kind}`); // prettier-ignore
        if (e.kind === 'lost the house') add(doors, `lived in, ${e.what}`);
      }
      for (const id in book) {
        const b = book[id];
        if (b.last !== undefined || now.has(id)) continue;
        const mine = l.filter(e => [e.by, e.to, e.who].some(i => of(i) === id)),
          left = mine.find(e => e.kind === 'went away'),
          died = mine.find(e => e.kind === 'died');
        b.last = t;
        b.end = left ? `left: ${left.what ?? 'looked for something better'}` : died ? `died out: ${died.what}` : (mine.at(-1)?.kind ?? 'went to live with others'); // prettier-ignore
        b.fell = b.lines.findLast(q => ['put out', 'lost the house', 'sold their door', 'has a door again'].includes(q.kind)); // prettier-ignore
        b.fell = b.fell && b.fell.kind + (b.fell.kind === 'lost the house' ? ` (${b.fell.what})` : '');
        add(ends, b.end + (b.fell ? `, after: ${b.fell}` : ''));
      }
      for (const [i, p] of was) {
        if (S.s.people[i]) continue;
        const d = l.find(e => e.kind === 'died' && (+e.who === +i || +e.by === +i)),
          self = S.s.houses[p.house] && l.find(e => GONE.includes(e.kind) && +e.by === +i),
          w = self || l.find(e => e.kind === 'went away' && of(e.by) === p.house);
        add(out, d ? `died: ${d.what}, ${p.age < 14 ? 'child' : p.age < 60 ? 'grown' : 'old'}` : self ? `by themselves, ${w.kind}${w.what ? ': ' + w.what : ''}${p.learns ? ' (learned there)' : ''}` : w ? `with their whole household${w.what ? ': ' + w.what : ''}` : 'otherwise'); // prettier-ignore
        delete who[i];
      }
      look(t);
      for (const b of Object.values(book))
        if (!b.how) {
          // who begins one: a deed of that day, by somebody who lives there now
          const e = l.find(
            e => ['came', 'opened their own door'].includes(e.kind) && who[e.by]?.house === b.id,
          );
          b.how = e?.kind ?? 'otherwise';
          b.real = e?.kind === 'came' ? real.has(e.id) : undefined;
          const k = (began[b.how + (b.real ? ', really from the road' : e?.kind === 'came' ? ', made up' : '')] ??= [0, 0, 0]); // prettier-ignore
          (k[0]++, (k[1] += b.began), (k[2] += b.grown));
        }
      if (t && t % YEAR === 0) this.year(t / YEAR);
    },
    year(y) {
      const P = Object.values(S.s.people),
        H = S.houses,
        pairs = h => S.learn.family(h).filter(p => S.age(p) >= 17).length > 1;
      years.push({ y, people: P.length, doors: S.set.homes.length, houses: H.length, homeless: H.filter(h => h.home === null).length, empty: S.empty().length, first: H.filter(h => book[h.id]?.orig).length, kids: P.filter(p => S.age(p) < 14).length, old: P.filter(p => S.age(p) >= 60).length, alone: H.filter(h => h.folk.length === 1).length, pairs: H.filter(pairs).length, home17: P.filter(p => S.age(p) >= 17 && S.age(p) < 45 && !p.learns && S.of(p) && S.head(S.of(p)) !== p).length, hungry: H.filter(h => h.hungry > 0).length }); // prettier-ignore
    },
    gives: () => ({ book: Object.values(book), years, out, ins, ends, doors, began }),
  };
}

const found = [];
if (how === 'alone') {
  await import('../tests/hooks.mjs');
  const { Street } = await import('../js/street/rules.js'),
    N = 24,
    along = { long: 6 + 6 * N, half: 5, at: (s, x, way) => (way ? [x, s, 0, 1] : [x, s]) },
    homes = Array.from({ length: N }, (_, i) => ({ i, x: i % 2 ? 4.6 : -4.6, z: 6 + 6 * i, yaw: ((i % 2 ? -1 : 1) * Math.PI) / 2, s: 6 + 6 * i, side: i % 2 ? 4.6 : -4.6 })), // prettier-ignore
    names = [['Ser', 'Mar', 'Il', 'Tov', 'Ad', 'Ber', 'Cor', 'Hal'], ['ana', 'ek', 'is', 'a', 'un', 'ort']]; // prettier-ignore
  // ROAD=0.9: of a hundred households that come, ninety are one grown person, some with a child or two, as in the whole game; the others are made up by the street as ever.
  let begun = false;
  const road = seed => {
    let q = 99 + seed;
    const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    return {
      goes: () => {},
      child: () => null,
      comes: () => (begun && r() < +process.env.ROAD ? { coin: 10, why: 'work', from: 'the hills', folk: [20 + 22 * r(), ...Array.from({ length: Math.floor(1.9 * r() * 1.1) }, () => 1 + 11 * r())].map(age => ({ name: 'Wend', age, settles: () => {} })) } : null), // prettier-ignore
    };
  };
  for (const seed of seeds) {
    begun = false; // those who are there at the start are the same
    const S = new Street({ homes, along, gate: [0, along.long + 20, 0, 1], store: [0, 0, 1], secs: 2100, names, from: ['Birchholt'], ...(process.env.DEAR && { dear: () => (begun ? +process.env.DEAR : 0) }), ...(process.env.ROAD && { road: road(seed) }) }, { seed, day: 0, past: 0 }), // prettier-ignore
      K = keeper(S, YEAR);
    K.year(0);
    begun = true;
    let q = 7 + seed,
      next = 1000,
      now = [...homes];
    const draw = () => (q = (q * 16807) % 2147483647) / 2147483647,
      { TORN = 0, AWAY = 0 } = process.env;
    for (let d = S.s.d + 1, t = 1; t <= +years * YEAR; d++, t++) {
      S.advance(d + 0.5);
      // TORN=0.05: so many of a hundred houses a year are pulled down for a better one on the same ground, with whoever lives there. AWAY=0.04: so many of a hundred grown people
      // a year leave for something outside the street: sent away by the judge, gone to a band, homesick.
      for (const o of [...now])
        if (draw() < TORN / YEAR) {
          now = now.map(p => (p === o ? { ...o, i: next++ } : p));
          S.moved((S.set.homes = now), () => 'money');
        }
      for (const p of Object.values(S.s.people)) if (S.s.people[p.id] && S.age(p) >= 17 && draw() < AWAY / YEAR) S.goes(p.id, 'outside'); // prettier-ignore
      K.step(t);
    }
    found.push({ seed, city: 'alone', ...K.gives() });
  }
} else {
  const { serve, browser } = await import('../../base/tools/browser.mjs'),
    s = await serve(path.resolve(import.meta.dirname, '../..')),
    todo = seeds.values();
  await Promise.all(
    Array.from({ length: +once }, async () => {
      for (const seed of todo) {
        const b = await browser(),
          p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
        p.on('pageerror', e => console.error(seed, e.stack));
        await p.addInitScript(seed => {
          window.BASE_TEST = true;
          window.BASE_DETAIL = 32;
          for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
            WebGL2RenderingContext.prototype[k] = () => {}; // nobody looks
          let q = 4711 + seed;
          Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
        }, seed);
        await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
        await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 240000 }); // prettier-ignore
        await p.evaluate(
          ([seed, code, YEAR]) => {
            const g = window.game,
              make = new Function(`return ${code}`)();
            document.getElementById('title').hidden = true;
            g.afresh(seed);
            g.living.settle();
            g.shell.play();
            g.roads.trade.near = () => false;
            window.K = g.cities.map(c => {
              const k = make(c.street.street, YEAR);
              k.year(0);
              return k;
            });
            let t = 0;
            window.days = async n => {
              for (let d = 0; d < n; d++) {
                for (let i = 0; i < 24; i++) {
                  g.st.T += 1 / 24;
                  g.st.hp = 1;
                  g.living.advance(g.date());
                }
                t++;
                for (const k of window.K) k.step(t);
                await new Promise(r => setTimeout(r));
              }
            };
          },
          [seed, keeper.toString(), YEAR],
        );
        for (let y = 1; y <= +years; y++) {
          for (let i = 0; i < 8; i++) await p.evaluate(() => window.days(12));
          const l = await p.evaluate(() => window.K.map(k => k.years.at(-1)));
          console.error(`world ${seed} year ${y}: ${l.map(o => `${o.people} people, ${o.doors} doors, ${o.houses} households`).join(' | ')}`); // prettier-ignore
        }
        for (const o of await p.evaluate(() => window.K.map((k, i) => ({ city: window.game.cities[i].name, ...k.gives() })))) found.push({ seed, ...o }); // prettier-ignore
        await b.close();
      }
    }),
  );
  s.close();
}
if (process.env.OUT) {
  fs.mkdirSync(process.env.OUT, { recursive: true });
  for (const o of found) fs.writeFileSync(path.join(process.env.OUT, `${o.city}-${o.seed}.json`), JSON.stringify(o)); // prettier-ignore
}
const mid = l => l.sort((x, y) => x - y)[l.length >> 1];
for (const city of new Set(found.map(o => o.city))) {
  const all = found.filter(o => o.city === city),
    per = all.length * +years,
    sum = k => {
      const n = {};
      for (const o of all) for (const [q, v] of Object.entries(o[k])) n[q] = (n[q] ?? 0) + v;
      return Object.entries(n).sort((x, y) => y[1] - x[1]).map(([q, v]) => `  ${(v / per).toFixed(2).padStart(6)}  ${q}`).join('\n') || '  none'; // prettier-ignore
    },
    keys = Object.keys(all[0].years[0]),
    books = all.flatMap(o => o.book.map(b => ({ seed: o.seed, ...b }))),
    over = books.filter(b => b.last !== undefined);
  console.log(`\n== ${city}: ${all.length} worlds, ${years} years. The middle one at the end of each year:`);
  console.log(keys.map(k => k.padStart(9)).join(''));
  for (const { y } of all[0].years.filter(({ y }) => y < 3 || y % 4 === 0 || y === +years))
    console.log(keys.map(k => String(mid(all.map(o => o.years.find(r => r.y === y)[k]))).padStart(9)).join('')); // prettier-ignore
  console.log(`Every one at the end, people: ${all.map(o => o.years.at(-1).people).join(' ')}`);
  console.log(
    `A street and year:\n households that end\n${sum('ends')}\n deeds of coming (+), and people who go\n${sum('out')}\n people who come\n${sum('ins')}\n doors lost\n${sum('doors')}`,
  );
  const b0 = {};
  for (const o of all)
    for (const [k, v] of Object.entries(o.began)) (b0[k] ??= [0, 0, 0]).forEach((_, i, l) => (l[i] += v[i]));
  console.log(` households that begin: ${Object.entries(b0).map(([k, v]) => `${k} ${(v[0] / per).toFixed(2)} (${(v[1] / v[0]).toFixed(1)} people, ${(v[2] / v[0]).toFixed(1)} grown)`).join('; ')}`); // prettier-ignore
  console.log(`${books.length} households, ${over.length} ended, the middle one after ${mid(over.map(b => (b.last - b.first) / YEAR))?.toFixed(1)} years. Of the first ones ${books.filter(b => b.orig && b.last === undefined).length} of ${books.filter(b => b.orig).length} are still there.`); // prettier-ignore
  for (const b of books.filter(b => b.orig).slice(0, +follow)) {
    console.log(`\n${b.name}'s household (world ${b.seed}), ${b.trades.join(', then ')}: ${b.end ?? 'still there'}${b.last ? ` in year ${(b.last / YEAR).toFixed(1)}` : ''}`); // prettier-ignore
    for (const q of b.lines.filter(q => q.w > 1)) console.log(`  ${(q.t / YEAR).toFixed(1).padStart(5)}  ${q.kind}: ${[q.by, q.to, q.who].filter(Boolean).join(' / ')}${q.what ? ` (${q.what})` : ''}`); // prettier-ignore
  }
}
