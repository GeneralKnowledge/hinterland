// Does a game that is saved and opened again go on like the one that never was? Plays one world twice, side by side: once without a break, once read back every some days.
// Every day both are compared down to the last coin, and it stops at the first day they are not the same, and says where.
//   node hinterland/tools/reopened.mjs [worlds: 1-4 or 3,7] [years=2] [read back every n days=24] [at once=2]
//   PLAYER=1      in both of them the traveller steals from another house every five days and is seen
//   KEEP=file     writes down for every world how long it was the same, and else the first day and the first places where it was not
import fs from 'node:fs';
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
import { differs } from './differs.mjs';

const [which = '1,2', years = 2, every = 24, once = 2] = process.argv.slice(2),
  seeds = which.split(',').flatMap(w => {
    const [a, b = a] = w.split('-').map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }),
  s = await serve(path.resolve(import.meta.dirname, '../..'));
const begins = async ([seed, plays]) => {
  const g = window.game;
  document.getElementById('title').hidden = true;
  g.afresh(seed);
  g.living.settle();
  g.shell.play();
  // the battlefields are only looked over every some seconds while somebody plays
  const look = () => (g.fields.begin(), JSON.stringify({ book: g.ledger.s, ...g.worlds() }));
  const alone = () => (g.roads.trade.near = () => false);
  alone();
  window.state = () => JSON.parse(look());
  // a day, and with `again` the game is put away and read back after it
  g.ledger.hears('reopened', e => {
    const { id, why, ...o } = e; // the numbers shift once something is missing
    window.told.push(JSON.stringify(o) + ' ' + new Error().stack.split('\n').slice(3, 9).map(l => /([\w.#-]+) .*\/([\w-]+\.js:\d+)/.exec(l)?.slice(1).join('@')).join(' < ')); // prettier-ignore
  });
  let days = 0,
    stolen = 0;
  window.stolen = () => stolen;
  window.goes = async again => {
    window.told = [];
    if (plays && ++days % 5 === 0) {
      g.village.robs(''); // the villages are only opened when somebody asks for them
      const l = g.village.L.rest.homes.filter(h => g.village.b.is(h) && g.village.b.members(h).length);
      stolen += g.village.robs(l[days % l.length], { n: 2, seen: true });
    }
    for (let h = 0; h < 24; h++) {
      g.st.T += 1 / 24;
      g.st.hp = 1;
      g.living.advance(g.date());
    }
    if (again) {
      g.recall(JSON.parse(JSON.stringify(g.shell.state())));
      alone();
    }
    const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(look()));
    return [...new Uint8Array(d)].join();
  };
  return g.date();
};
let bad = 0;
const next = seeds.values();
await Promise.all(
  Array.from({ length: +once }, async () => {
    for (const seed of next) {
      const b = await browser(),
        page = async () => {
          const p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
          p.on('pageerror', e => console.error('world', seed, e.stack));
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
          await p.evaluate(begins, [seed, !!process.env.PLAYER]);
          return p;
        },
        [one, two] = await Promise.all([page(), page()]);
      let d = 1,
        out = [];
      for (; d <= +years * 96 && !out.length; d++) {
        const again = d % +every === 0,
          [x, y] = await Promise.all([
            one.evaluate(() => window.goes(false)),
            two.evaluate(a => window.goes(a), again),
          ]);
        if (x !== y)
          out = differs(...(await Promise.all([one, two].map(p => p.evaluate(() => window.state())))));
      }
      if (out.length) bad++;
      const stolen = await one.evaluate(() => window.stolen());
      if (process.env.PLAYER) console.log(`world ${seed}: the traveller stole ${stolen} coins`);
      if (process.env.KEEP) fs.appendFileSync(process.env.KEEP, JSON.stringify({ world: seed, days: d - 1, every: +every, stolen, same: !out.length, first: out.slice(0, 25) }) + '\n'); // prettier-ignore
      console.log(`world ${seed}: ${out.length ? `not the same after ${d - 1} days, in ${out.length} places` : `the same for ${d - 1} days, read back every ${every}`}`); // prettier-ignore
      for (const [at, a, c] of out.slice(0, 25)) console.log(`   ${at.join('.')}: ${JSON.stringify(a)?.slice(0, 160)} | ${JSON.stringify(c)?.slice(0, 160)}`); // prettier-ignore
      if (out.length) {
        // what was told in the one and not in the other on that day
        const [x, y] = await Promise.all([one, two].map(p => p.evaluate(() => window.told))); // prettier-ignore
        const more = (l, k) => (
          (k = [...k]),
          l.filter(e => !k.includes(e) || void k.splice(k.indexOf(e), 1))
        ); // the same thing told twice counts
        console.log(`   told that day: ${x.length} and ${y.length}`);
        for (const e of more(x, y).slice(0, 6))
          console.log('   only where it was never put away: ' + e.slice(0, 900));
        for (const e of more(y, x).slice(0, 6))
          console.log('   only where it was read back: ' + e.slice(0, 900));
      }
      await b.close();
    }
  }),
);
s.close();
process.exitCode = bad ? 1 : 0;
