// Looks for stories worth watching: lets worlds live by themselves, without anybody playing, and reads what happened in them.
//   node hinterland/tools/seek-stories.mjs [seeds: 1-20 or 3,7] [days: 100] [people | land] [how many of each world: 2]
//       prints each story with its events, ready to be copied into js/watch/found.js
//   node hinterland/tools/seek-stories.mjs check [from the n-th]
//       lives through every story of js/watch/found.js again and says which are no longer so; run it after any change to the rules
//   node hinterland/tools/seek-stories.mjs carts
//       writes into js/watch/found.js what the carts brought in each story that does not have it yet; run it once after adding one, before anything else changes
// Nothing is made up here or later: a story is a choice of events out of the world's own record, and the words are that record's (js/watch/tales.js).
// A story counts for more the more different things happen to one person, the rarer they are, and if they happen while one could be looking on.
import fs from 'node:fs';
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [a = '1-20', days = '100', kind = 'people', most = '2'] = process.argv.slice(2),
  [from, to] = a.split('-').map(Number),
  seeds = to ? Array.from({ length: to - from + 1 }, (_, i) => from + i) : a.split(',').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser();

// Everything from here to the next line runs in the page.
const load = async () => {
  const { BOOKS } = await import('/hinterland/js/watch/tales.js'),
    { FOUND } = await import('/hinterland/js/watch/found.js'),
    RARE = {
      lives: { undone: 8, tookblame: 8, cameout: 6, letblame: 6, pretended: 6, owned: 5, left: 5, letstand: 5, keptit: 5, round: 4, notme: 4, fell: 3, sentword: 3, sat: 3, together: 2, keptlate: 2, banished: 9, refusedhome: 6, pardoned: 7, killed: 10, struck: 4, died: 4, founded: 6, wentwild: 8, cameback: 5, foretold: 3, cametrue: 6, notcome: 3, bribed: 6, ousted: 7, split: 5, raised: 5, tookover: 7, fellempty: 5, ruled: 10, unruled: 9, stood: 5, leader: 6, appointed: 3, dismissed: 4, slighted: 3, hushed: 5, spared: 5, lookedaway: 4, keptkey: 4, tookback: 5, theft: 3, punished: 3, cleared: 1.5, wed: 4, takenin: 5, lostone: 4, shunned: 4, blamed: 3, camebegging: 5, defaulted: 3, turnedaway: 2, madeup: 1.5, squeezed: 1.5, waived: 0.7, quarrel: 1, envies: 2, healed: 0.7, ill: 0.7, helped: 1, lent: 0.7, claimed: 2, dreamt: 2, hunted: 2, emptyhanded: 2, stinted: 4, swore: 5, keptword: 5, brokeword: 7 }, // prettier-ignore
      land: { war: 8, peace: 6, taken: 4, overthrown: 9, crowned: 4, slain: 8, died: 4, sacked: 7, burnt: 3, settled: 2, 'left empty': 5, 'went over': 7, 'opened its gate': 7, dismissed: 5, embezzled: 6, bribed: 6 }, // prettier-ignore
    },
    g = window.game,
    w = g.watch;
  g.stage.draw = () => {};
  const live = (seed, day) => {
      g.afresh(seed);
      w.day = 0;
      w.hour(0.02);
      g.village.who();
      w.until(day);
    },
    line = (book, e) => ({ tell: [book.day(g, e), e.kind, e.by ?? null, e.to ?? null], says: book.says(g, e, false) }); // prettier-ignore
  window.seek = (seed, days, kind, most) => {
    live(seed, days);
    const id = kind === 'land' ? 'land' : 'lives',
      book = BOOKS[id],
      rare = RARE[id],
      all = book.all(g).filter(e => rare[e.kind] && (id === 'land' ? book.day(g, e) > -30 : e.day > 0)),
      about = new Map();
    for (const e of all)
      for (const p of id === 'land' ? ['land'] : [e.by, e.to])
        if (p === 'land' || p?.[0] === 'p') about.set(p, [...(about.get(p) ?? []), e]);
    return [...about]
      .map(([p, l]) => {
        const n = {};
        let score = 0;
        for (const e of l) {
          n[e.kind] = (n[e.kind] ?? 0) + 1;
          score += (rare[e.kind] / n[e.kind] ** 1.5) * (book.day(g, e) < 0 ? 0.5 : 1) * (p === 'land' || e.by === p || 'banished pardoned dismissed punished slighted appointed leader'.includes(e.kind) ? 1 : 0.6); // prettier-ignore
        }
        return { p, score, l };
      })
      .sort((x, y) => y.score - x.score)
      .slice(0, most)
      .map(({ p, score, l }) => {
        const r = p === 'land' ? null : g.village.b.get(p);
        return { seed, who: r && p, name: r?.name, years: r && Math.floor((g.village.b.day - r.born) / 96), score: Math.round(score), l: l.filter(e => rare[e.kind] >= 0.7).map(e => line(book, e)) }; // prettier-ignore
      });
  };
  window.check = i => {
    const [s] = FOUND.slice(i, i + 1);
    if (!s) return null;
    g.afresh(s.seed);
    w.day = 0;
    w.it = {};
    const carts = new Map();
    g.village.onCart = (day, town, n) => {
      if (!n) return;
      if (!carts.has(day)) carts.set(day, [0, 0]);
      carts.get(day)[+!town] = n;
    };
    if (s.set(g, w) === null) return { id: s.id, wrong: 'nobody of that name' };
    const said = [];
    for (const b of s.beats) {
      w.until(b.day);
      b.set(g, w);
      if (w.it.wrong)
        return { id: s.id, wrong: `not so on day ${b.day}, after ${said.length} of ${s.beats.length}` };
      said.push(`${b.day}: ${typeof b.say === 'function' ? b.say(g, w) : b.say}`);
    }
    return {
      id: s.id,
      title: s.title,
      said,
      carts: [...carts].map(([d, n]) => [d, ...n].join(':')).join(' '),
    };
  };
};
// ----------------------------------------------------------------
const open = async () => {
  const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
  p.on('pageerror', e => console.log('FAULT', e.stack.slice(0, 400)));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    window.BASE_DETAIL = 32;
  });
  await p.goto(s.url + 'hinterland/index.html');
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 120000,
  });
  await p.evaluate(load);
  return p;
};
if (a === 'carts') {
  const p = await open(),
    file = path.resolve(import.meta.dirname, '../js/watch/found.js');
  for (let i = 0, r; (r = await p.evaluate(i => window.check(i), i)); i++) {
    const t = fs.readFileSync(file, 'utf8'),
      at = t.indexOf(`id: '${r.id}'`),
      end = t.indexOf('    tells: [', at);
    if (r.wrong || t.slice(at, end).includes('carts:'))
      console.log(r.wrong ? `GONE  ${r.id}` : `had   ${r.id}`);
    else {
      fs.writeFileSync(
        file,
        `${t.slice(0, end)}    carts: // prettier-ignore\n      '${r.carts}',\n${t.slice(end)}`,
      );
      console.log(`wrote ${r.id}: ${r.carts.length} letters`);
    }
  }
} else if (a === 'check') {
  const p = await open();
  for (let i = +(process.argv[3] ?? 0), r; (r = await p.evaluate(i => window.check(i), i)); i++) {
    console.log(
      r.wrong ? `GONE  ${r.id}: ${r.wrong}` : `fine  ${r.id}: ${r.title}\n      ${r.said.join('\n      ')}`,
    );
    if (r.wrong) process.exitCode = 1;
  }
} else {
  // Two worlds at a time, each in a page of its own.
  const next = seeds.values();
  await Promise.all(
    [0, 1].map(async () => {
      const p = await open();
      for (const seed of next)
        for (const r of await p.evaluate(q => window.seek(...q), [seed, +days, kind, +most]))
          console.log(`\n## seed ${r.seed}  ${r.who ? `who: '${r.who}', name: '${r.name}', ${r.years} years old` : 'the land'}  (${r.score})\n${r.l.map(q => `  ${JSON.stringify(q.tell)}, // ${q.says}`).join('\n')}`); // prettier-ignore
    }),
  );
}
await b.close();
process.exit();
