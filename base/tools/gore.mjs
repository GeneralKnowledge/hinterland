// Pictures of what gore.js and glsl-gore.js draw, each from a few sides, for looking at after a change to them:
//   node base/tools/gore.mjs [only=shoulder,skull] [look=2 sides] [after=4 seconds] [size=1.9 metres in the picture] [high=1.1] [side=20] [act=idle-a] [pic=400x520] [out=/tmp/gore]
import path from 'path';
import fs from 'fs';
import { serve, browser } from './browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2))),
  out = path.resolve(o.out ?? '/tmp/gore'),
  [w, h] = (o.pic ?? '400x520').split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: w, height: h } }),
  n = k => (o[k] === undefined ? undefined : +o[k]);
fs.mkdirSync(out, { recursive: true });
p.on('pageerror', e => {
  console.log('FAULT', e.message, e.stack);
  process.exitCode = 1;
});
p.on(
  'console',
  m =>
    /error|warn/.test(m.type()) &&
    !/Failed to load|GPU stall/.test(m.text()) &&
    console.log(m.text().slice(0, 3000)),
);
await p.goto(s.url + 'base/tools/gore.html');
await p.waitForFunction(() => window.bench, null, { timeout: 60000 });
for (const name of (await p.evaluate(() => bench.names)).filter(
  k => !o.only || o.only.split(',').includes(k),
)) {
  const how = {
      look: n('look'),
      after: n('after'),
      side: n('side'),
      size: n('size'),
      high: n('high'),
      act: o.act,
      w,
      h,
    },
    jpg = await p.evaluate(([k, how]) => bench.show(k, how), [name, how]);
  fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(jpg, 'base64'));
  console.log(name);
}
await b.close();
s.close();
