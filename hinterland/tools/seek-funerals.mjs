// Looks for worlds in which a city soon buries somebody it loved, for the two funerals in the Watch menu (js/watch/scenes.js, `carried`).
//   node hinterland/tools/seek-funerals.mjs check           whether both are still found, and on which day; run it after any change to the rules
//   node hinterland/tools/seek-funerals.mjs 1-40 [days: 70]  which seeds have one; put the best into the scene as its `seed`
// It has to run in the page: the trade by itself, without villages and farms, gives other worlds.
import path from 'node:path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [a = 'check', days = '70'] = process.argv.slice(2),
  [from, to = from] = a.split('-').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 320, height: 200 } })).newPage();
await p.addInitScript(() => Object.assign(window, { BASE_TEST: true, BASE_DETAIL: 32 }));
await p.goto(s.url + 'hinterland/index.html', { timeout: 120000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 200000 }); // prettier-ignore
await p.evaluate(() => {
  const g = window.game,
    w = g.watch,
    begin = seed => {
      g.afresh(seed);
      w.day = Math.floor(g.st.T);
      return g.date();
    };
  g.stage.draw = () => {};
  window.seek = (seed, days) => {
    const start = begin(seed);
    w.until(w.day + days);
    return g.cities.flatMap(c => (c.funerals.dear?.s.rites ?? []).filter(R => R.on >= start && (R.of === 'ruler' ? R.dear > 0.6 : R.of === 'preacher' && R.level > 1)).map(R => `${seed}: day ${R.on - Math.floor(start)}, ${c.name}, ${R.title} ${R.name}, ${R.how ?? 'in bed'}, dear ${R.dear}, ${R.kind}, ${R.at ?? 'nobody'} ${R.level}`)); // prettier-ignore
  };
  window.check = id => {
    const s = w.list.find(s => s.id === id),
      start = begin(s.seed),
      it = s.set(g, w);
    return it ? `${id}: day ${it.R.on - Math.floor(start)}, ${it.c.name}, ${it.R.name}, dear ${it.R.dear}` : `${id}: NOT FOUND, seek another seed`; // prettier-ignore
  };
});
if (a === 'check')
  for (const id of ['ruler-buried', 'preacher-burnt']) console.log(await p.evaluate(id => window.check(id), id)); // prettier-ignore
else
  for (let i = from; i <= to; i++)
    for (const l of await p.evaluate(([i, d]) => window.seek(i, d), [i, +days])) console.log(l);
await b.close();
s.close?.();
