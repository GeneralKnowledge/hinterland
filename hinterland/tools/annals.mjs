// The book of every place (base/annals.js), from whole games with nobody playing, and what there is to read in it.
//   node hinterland/tools/annals.mjs run <folder> [worlds: 1-4 or 3,7] [years=4] [at once=3]
//       writes <folder>/<world>.json every year: the book as it is kept, what the places are called, how large the save is, and whether everything in it adds up.
//       SAME=1 plays each world a second time without the book and says whether the rest of the save is the same to the last coin.
//   node hinterland/tools/annals.mjs tell <folder>/<world>.json [place or part of its name | h<number of a household> | n<number of a line> | journeys]
//       the life of that place, of that household wherever it went, or all that line came of, in words. Without anything: what there is, place by place.
import fs from 'node:fs';
import path from 'node:path';
import { tells, wrongs } from './annals-tell.mjs';
const [how, at, ...rest] = process.argv.slice(2);
if (how === 'run') {
  const { serve, browser } = await import('../../base/tools/browser.mjs'),
    [a = '1', years = '4', once = '3'] = rest,
    seeds = a.split(',').flatMap(w => {
      const [x, y = x] = w.split('-').map(Number);
      return Array.from({ length: y - x + 1 }, (_, i) => x + i);
    }),
    s = await serve(path.resolve(import.meta.dirname, '../..')),
    next = seeds.values();
  fs.mkdirSync(at, { recursive: true });
  const begins = ([seed, off]) => {
    const g = window.game;
    document.getElementById('title').hidden = true;
    if (off) g.living.parts = g.living.parts.filter(p => p.name !== 'annals');
    window.spent = 0;
    for (const p of g.living.parts)
      if (p.name === 'annals') {
        const { day } = p;
        p.day = d => {
          const t = performance.now();
          day(d);
          window.spent += performance.now() - t;
        };
      }
    g.afresh(seed);
    g.living.settle();
    g.shell.play();
    const T = () => g.roads.trade;
    T().near = () => false;
    window.goes = days => {
      for (let i = 0; i < days; i++) {
        g.st.T = Math.floor(g.st.T) + 1;
        g.st.hp = 1;
        g.living.advance(g.date());
      }
      return g.date();
    };
    window.gives = async () => {
      const all = structuredClone({ book: g.ledger.s, ...g.worlds() }),
        book = T().s.annals;
      const strip = o => {
        if (!o || typeof o !== 'object') return;
        delete o.annals;
        for (const k in o) strip(o[k]);
      };
      const size = JSON.stringify(all).length;
      strip(all);
      const text = JSON.stringify(all),
        d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
      return { day: T().day, size, spent: window.spent, own: JSON.stringify(book ?? null).length, hash: [...new Uint8Array(d)].join(), book, names: Object.fromEntries(T().set.nodes.map(n => [n.id, [n.name ?? g.roads.name1?.(n.id) ?? n.id, n.kind, n.to ?? null]])) }; // prettier-ignore
    };
  };
  const plays = async (seed, off) => {
    const b = await browser(),
      p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
    p.on('pageerror', e => console.error('world', seed, e.stack));
    await p.addInitScript(seed => {
      window.BASE_TEST = true;
      window.BASE_DETAIL = 64;
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced'])
        WebGL2RenderingContext.prototype[k] = () => {}; // nobody looks
      let q = 4711 + seed;
      Math.random = () => (q = (q * 16807) % 2147483647) / 2147483647;
    }, seed);
    await p.goto(s.url + 'hinterland/index.html', { timeout: 240000 });
    await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
      timeout: 240000,
    });
    await p.evaluate(begins, [seed, off]);
    const hashes = [];
    for (let y = 1; y <= Math.ceil(+years); y++) {
      const days = Math.round(Math.min(1, +years - y + 1) * 96);
      for (let d = 0; d < days; d += 8) await p.evaluate(n => window.goes(n), Math.min(8, days - d));
      const o = await p.evaluate(() => window.gives());
      hashes.push(o.hash);
      if (off) continue;
      const w = wrongs(o.book);
      fs.writeFileSync(path.join(at, seed + '.json'), JSON.stringify({ seed, ...o, wrongs: w }));
      console.log(`world ${seed}, year ${y}: ${o.book.next - 1} lines, ${Math.round(o.own / 1000)} of ${Math.round(o.size / 1000)} thousand characters, ${(o.spent / y / 96).toFixed(1)} ms a day; ${w.length ? w.length + ' wrong, as ' + w[0] : 'everything adds up'}`); // prettier-ignore
    }
    await b.close();
    return hashes;
  };
  await Promise.all(
    Array.from({ length: +once }, async () => {
      for (const seed of next) {
        const x = await plays(seed, false);
        if (!process.env.SAME) continue;
        const y = await plays(seed, true),
          i = x.findIndex((h, i) => h !== y[i]);
        console.log(`world ${seed}: ${i < 0 ? 'the same world without the book' : `not the same world without the book, from year ${i + 1}`}`); // prettier-ignore
      }
    }),
  );
  s.close();
} else if (how === 'tell') {
  console.log(tells(JSON.parse(fs.readFileSync(at, 'utf8')), rest[0]));
} else
  console.log(
    fs
      .readFileSync(import.meta.filename, 'utf8')
      .split('\n')
      .slice(0, 7)
      .join('\n'),
  );
