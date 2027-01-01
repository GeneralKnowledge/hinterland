// What becomes of the grown people of the two villages between their parents' house and children of their own, in the whole game with nobody playing:
// who is unmarried and what stands in the way, whose husband or wife lives elsewhere, where they came from, and who goes away.
//   node hinterland/tools/lifecycle.mjs [worlds: 1,2] [years=6] [at once=1]
// A line a year and world: everybody of 17 to 41 by what holds them, women / men. In the end all years together, and by where they came from.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [a = '1,2', years = '6', once = '1'] = process.argv.slice(2),
  s = await serve(path.resolve(import.meta.dirname, '../..'));

// Runs in the page.
const load = seed => {
  const g = window.game;
  document.getElementById('title').hidden = true;
  g.afresh(seed);
  g.living.settle();
  g.shell.play();
  g.roads.trade.near = () => false;
  const now = l => l?.find(x => x.until === null)?.who,
    from = p => {
      const { b } = g.village,
        r = b.get(p);
      if (r.mother || r.father) return 'grew up here';
      return b.w.events.find(e => e.id === r.came)?.kind ?? 'here from the start';
    };
  const look = () => {
    const { L, b } = g.village,
      G = L.grown(),
      age = p => L.age(p),
      wed = p => now(b.get(p).wed),
      of = p => b.get(b.place(p))?.name ?? '?',
      out = [];
    for (const p of G) {
      if (age(p) < 17 || age(p) >= 42) continue;
      const r = b.get(p),
        w = wed(p),
        suits = L.rest.suits?.l.filter(x => (x.q === p || x.p === p) && b.day - x.last < 48) ?? [],
        other = G.filter(x => b.get(x).sex !== r.sex && Math.abs(age(x) - age(p)) < 12 && age(x) >= 17),
        fits = G.filter(x => (L.fits(p, x) || L.fits(x, p)) && !L.poor.is(x)),
        why = w
          ? L.home(w) === L.home(p) ? 'lives with them' : b.is(w) ? 'married, living apart' : 'married to somebody gone' // prettier-ignore
          : L.apart(p)
            ? 'lives in the wood'
            : L.poor.is(p)
              ? 'begs'
              : !fits.length
                ? other.some(x => !wed(x)) ? 'only kin, outcasts or beggars free' : other.length ? 'all of their age are married' : 'nobody of their age' // prettier-ignore
                : !suits.length
                  ? 'somebody there, no courting'
                  : suits.some(x => x.no) ? 'forbidden at home' : suits.every(x => x.off != null) ? 'refused' : 'courting'; // prettier-ignore
      out.push([p, r.sex, Math.round(age(p)), why, from(p), b.get(L.home(p))?.trade ?? '?', of(p), fits.length, (r.wed ?? []).length]);
    }
    const E = b.w.events.filter(e => e.day > b.day - 96),
      n = {};
    for (const e of E) if (['wed', 'born', 'died', 'wentoff', 'wentaway', 'arrived', 'camebegging', 'sentoff', 'takenin', 'backagain', 'refusedhand', 'forbadematch', 'eloped', 'relented', 'newhearth'].includes(e.kind)) n[e.kind] = (n[e.kind] ?? 0) + 1; // prettier-ignore
    const off = E.filter(e => e.kind === 'wentoff').map(e => [b.get(e.by)?.sex, Math.round((e.day - b.get(e.by).born) / 96), e.what, from(e.by)]); // prettier-ignore
    return { out, n, off, all: L.people().length };
  };
  window.year = async d => {
    for (let i = 0; i < d * 24; i++) {
      g.st.T += 1 / 24;
      g.st.hp = 1;
      g.living.advance(g.date());
      if (i % 48 === 0) await new Promise(r => setTimeout(r));
    }
    return look();
  };
};
const todo = (/-/.test(a) ? Array.from({ length: +a.split('-')[1] - +a.split('-')[0] + 1 }, (_, i) => +a.split('-')[0] + i) : a.split(',').map(Number)).values(), // prettier-ignore
  sum = {},
  came = {},
  away = {};
await Promise.all(
  Array.from({ length: +once }, async () => {
    for (const seed of todo) {
      const b = await browser(),
        p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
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
      await p.evaluate(load, seed);
      for (let y = 0; y <= +years; y++) {
        let o = null;
        for (let d = 0; d < (y ? 4 : 1); d++) o = await p.evaluate(d => window.year(d), y ? 24 : 0);
        const by = {};
        for (const [, sex, , why, from, trade] of o.out) {
          ((by[why] ??= [0, 0])[sex ? 0 : 1]++, (sum[why] ??= [0, 0])[sex ? 0 : 1]++);
          const c = (came[from] ??= {});
          c[why] = (c[why] ?? 0) + 1;
          if (/wood|begs/.test(why)) c[trade] = (c[trade] ?? 0) + 1;
        }
        for (const [sex, age, what, from] of o.off) {
          const k = `${what}, ${sex ? 'woman' : 'man'}, ${age < 17 ? 'child' : age < 30 ? '17-29' : age < 42 ? '30-41' : '42+'}, ${from}`;
          away[k] = (away[k] ?? 0) + 1;
        }
        console.log(`world ${seed} year ${y}: ${o.all} people; ${Object.entries(by).map(([k, v]) => `${k} ${v.join('/')}`).join('; ')} | ${JSON.stringify(o.n)}`); // prettier-ignore
      }
      await b.close();
    }
  }),
);
const list = o => Object.entries(o).sort((x, y) => y[1] - x[1]).map(([k, v]) => `  ${v}  ${k}`).join('\n'); // prettier-ignore
console.log('\nAll years together, women / men of 17 to 41:');
for (const [k, v] of Object.entries(sum).sort((x, y) => y[1][0] + y[1][1] - x[1][0] - x[1][1])) console.log(`  ${v.join(' / ')}  ${k}`); // prettier-ignore
console.log('\nBy where they came from:');
for (const k in came) console.log(`${k}\n${list(came[k])}`);
console.log('\nWho went away:\n' + list(away));
s.close();
