// Pictures of people using things, from close by, for looking at after a change to held.js, uses.js, grips.js or atwork.js:
//   node base/tools/hands.mjs [out=/tmp/hands] [only=sweep,hoe] [look=4] [side=38] [close=3 at=doer|crowd|me] [bare=1: no cloak]
// One row for each use, one picture for each of `look` moments of it: on the left one of the few (doer.js), on the right one of a crowd.
// Weapons: calm-, wary- and blow- before sword, axe, dagger, spear, longsword, mace, bow, crossbow, javelin; on the left whoever plays (at=me: at their fist).
// It also measures, over a whole round, how far each hand is from the handle it should be on, and says so if that is ever more than 2 cm.
import path from 'path';
import fs from 'fs';
import { serve, browser } from './browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2))),
  out = path.resolve(o.out ?? '/tmp/hands'),
  look = +(o.look ?? 4),
  [w, h] = (o.size ?? '420x330').split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: w, height: h } });
fs.mkdirSync(out, { recursive: true });
p.on('pageerror', e => {
  console.log('FAULT', e.message, e.stack);
  process.exitCode = 1;
});
p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text()));
await p.goto(s.url + 'base/tools/hands.html');
await Promise.race([
  p.waitForFunction(() => window.bench, null, { timeout: 60000 }),
  new Promise((_, no) => p.once('pageerror', no)),
]);
const names = (await p.evaluate(() => bench.names)).filter(n => !o.only || o.only.split(',').includes(n)),
  rows = [];
for (const n of names) {
  const r = await p.evaluate(
    ([n, look, side, w, h, close, at, bare]) => bench.show(n, look, { side, w, h, close, at, bare }),
    [n, look, o.side && +o.side, w, h, o.close && +o.close, o.at, !!o.bare],
  );
  const f = path.join(out, n + '.jpg');
  fs.writeFileSync(f, Buffer.from(r.jpg, 'base64'));
  rows.push(f);
  if (r.all.n)
    console.log(n.padEnd(12), ['doer', 'crowd'].map(k => `${k} left hand on it ${Math.round((100 * r.all[k]) / r.all.n)}% of the time (furthest ${(100 * r.all.far[k]).toFixed(0)} cm)`).join('  ')); // prettier-ignore
  const bad = Object.entries(r.miss).filter(([, v]) => v > 0.02);
  console.log(n.padEnd(12), Object.entries(r.miss).map(([k, v]) => `${k} ${(v * 100).toFixed(1)} cm`).join('  '), bad.length ? '  <-- a hand is off its handle' : ''); // prettier-ignore
}
await b.close();
s.close();
