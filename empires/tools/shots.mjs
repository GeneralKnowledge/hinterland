// Pictures of the page and what goes wrong on it: node empires/tools/shots.mjs <out folder> [land] [seed] [years ...]   (SCALE=2 for pictures others will see)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire('/opt/')('playwright'),
  root = path.resolve(import.meta.dirname, '../..'),
  [, , out, land = 'volcano', seed = 4, ...years] = process.argv,
  type = { js: 'text/javascript', css: 'text/css', html: 'text/html', json: 'application/json', jpg: 'image/jpeg' },
  server = http.createServer((q, r) => {
    const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(root) || !fs.existsSync(f)) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': type[f.split('.').pop()] ?? 'text/plain' }).end(fs.readFileSync(f));
  });
await new Promise(ok => server.listen(0, ok));
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const [name, width, height] of [['wide', 1280, 800], ['phone', 390, 844]]) {
  if (process.env.ONLY && process.env.ONLY !== name) continue;
  const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: +(process.env.SCALE ?? 1) });
  p.on('pageerror', e => console.log(name, 'ERROR', e.message));
  p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && console.log(name, m.text()));
  await p.goto(`http://localhost:${server.address().port}/empires/index.html`);
  await p.waitForFunction(() => window.empires?.film?.year > 1, null, { timeout: 60000 });
  await p.evaluate(([l, s]) => window.empires.begin(l, s), [land, +seed]);
  for (const y of years.length ? years : [300, 700]) {
    await p.evaluate(async y => {
      const e = window.empires;
      while (e.film.year < y) (e.film.grow(y, 200), await new Promise(r => setTimeout(r)));
      e.play(false);
      e.go(y);
      Object.assign(e.eye, e.goal);
    }, +y);
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/${land}-${name}-${y}.png` });
  }
  if (process.env.THEN) {
    console.log(await p.evaluate(process.env.THEN));
    await p.waitForTimeout(1500);
    await p.screenshot({ path: `${out}/${land}-${name}-then.png` });
  }
  await p.close();
}
await b.close();
server.close();
