// Pictures of the movements in acts.js, for looking at after a change to them or to acting.js:
//   node base/tools/acts.mjs [film=30 frames a second: name.mp4 instead of a strip; needs ffmpeg] [pic=320x280] [out=/tmp/acts] [only=staggers,push] [look=6] [side=38] [size=2.6 how many metres are in a picture] [from=0.2 to=0.9 seconds]
// One strip for each: `look` moments of it, from the beginning to the end. hinterland/tests/acts.test.mjs measures the same movements.
import path from 'path';
import fs from 'fs';
import { execFileSync } from 'child_process';
import { serve, browser } from './browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2))),
  out = path.resolve(o.out ?? '/tmp/acts'),
  [w, h] = (o.pic ?? '320x280').split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +(o.scale ?? 1) });
fs.mkdirSync(out, { recursive: true });
p.on('pageerror', e => {
  console.log('FAULT', e.message, e.stack);
  process.exitCode = 1;
});
p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text()));
await p.goto(s.url + 'base/tools/acts.html');
await Promise.race([
  p.waitForFunction(() => window.bench, null, { timeout: 60000 }),
  new Promise((_, no) => p.once('pageerror', no)),
]);
const n = k => (o[k] === undefined ? undefined : +o[k]);
for (const name of (await p.evaluate(() => bench.names)).filter(
  n => !o.only || o.only.split(',').includes(n),
)) {
  const jpg = await p.evaluate(
    ([name, look, how]) => bench.show(name, look, how),
    [
      name,
      n('look') ?? 6,
      {
        w: w * (n('scale') ?? 1),
        h: h * (n('scale') ?? 1),
        side: n('side'),
        size: n('size'),
        from: n('from'),
        to: n('to'),
        film: n('film'),
      },
    ],
  );
  if (o.film)
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', o.film, '-i', '-', '-pix_fmt', 'yuv420p', '-crf', '20', path.join(out, name + '.mp4')], { input: Buffer.concat(jpg.map(j => Buffer.from(j, 'base64'))) }); // prettier-ignore
  else fs.writeFileSync(path.join(out, name + '.jpg'), Buffer.from(jpg, 'base64'));
  console.log(name);
}
await b.close();
s.close();
