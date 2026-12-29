// Pictures of a yard: node maker/tools/yard.mjs out-prefix seed=0.3 years=-60,-30,0 [look='{"yaw":1}'] [size=1400x900]
import fs from 'fs';
import path from 'path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [out, ...a] = process.argv.slice(2),
  o = Object.fromEntries(a.map(v => v.split(/=(.*)/s).slice(0, 2))),
  [width, height] = (o.size ?? '1400x900').split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width, height } });
p.on('pageerror', e => (console.log('FAULT', e.message, e.stack), process.exit(1)));
await p.goto(s.url + 'maker/tools/yard.html');
await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
await p.evaluate(s => live(s), +(o.seed ?? 0.3));
for (const y of (o.years ?? '0').split(',').map(Number)) {
  const r = await p.evaluate(([y, l]) => shoot(y, l), [y, o.look ? JSON.parse(o.look) : {}]);
  fs.writeFileSync(`${out}${y}.jpg`, Buffer.from(r.jpg, 'base64'));
  console.log(y, Math.round(r.tris), 'triangles', r.list.map(l => l.join(' ')).join(' | '));
}
await b.close();
s.close();
