// Pictures and films of the animals of bodies.js, for looking at after a change to how they are made or how they move:
//   node base/tools/beasts.mjs [only=deer,deer+1,wolf] [views=side,front,half,face,mug,quarter,back] [pic=360x300] [cols=1] [out=/tmp/beasts]     one sheet; deer+1 is the second head
//   node base/tools/beasts.mjs only=deer do=walk [look=8] [cols=4] [long=3 from=0 seconds] [side=90] [v=2 metres a second] [slope=0.3] [pool=1] [herd=7 of them, each its own way] [gear=saddle, or gear=pack load=0.4 for the second of three ways] [film=30, needs ffmpeg]
//   node base/tools/beasts.mjs only=deer,nanny do=suckles young=0.5 long=20      a mother and her young one
//   do is a name from DO in beasts.html or from DOINGS in base/doings.js
//   node base/tools/beasts.mjs ring=cocks (or dogs) seed=7 [from=0 to=8 look=12 cols=4 side=90 size=1.4] [act=flies: from when one of them does that]      two in the pit (beastfight.js)
//   node base/tools/beasts.mjs kin=horse [kins=3] [mate=wolf] [many=8 cols=4] [breed=greyhound by=mastiff] [mix=steps or second] [side=270] [wide=2.9]      a mother, a father and their young ones (strain.js)
//   node base/tools/beasts.mjs cost=1      how long each takes to make and to move
import path from 'path';
import fs from 'fs';
import { execFileSync } from 'child_process';
import { serve, browser } from './browser.mjs';
const o = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2))),
  out = path.resolve(o.out ?? '/tmp/beasts'),
  [w, h] = (o.pic ?? '360x300').split('x').map(Number),
  n = k => (o[k] === undefined ? undefined : +o[k]),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
fs.mkdirSync(out, { recursive: true });
p.on('pageerror', e => {
  console.log('FAULT', e.message, e.stack);
  process.exitCode = 1;
});
p.on('console', m => ['error', 'log'].includes(m.type()) && !/Failed to load/.test(m.text()) && console.log(m.text())); // prettier-ignore
await p.goto(s.url + 'base/tools/beasts.html');
await Promise.race([
  p.waitForFunction(() => window.bench, null, { timeout: 60000 }),
  new Promise((_, no) => p.once('pageerror', no)),
]);
const names = await p.evaluate(() => bench.names),
  only = o.only ? o.only.split(',') : names;
if (o.cost) console.log(await p.evaluate(l => bench.cost(l), only));
else if (o.kin) {
  for (const k of o.kin.split(',')) {
    const [jpg, said] = await p.evaluate(([k, q]) => bench.kin(k, q), [k, { w, h, cols: n('cols'), many: n('many'), kin: o.kins, mate: o.mate, breed: o.breed, by: o.by, mix: o.mix, view: n('side'), wide: n('wide') }]); // prettier-ignore
    fs.writeFileSync(path.join(out, `kin-${k}.jpg`), Buffer.from(jpg, 'base64'));
    console.log(k, said);
  }
} else if (o.ring) {
  const [jpg, said] = await p.evaluate(([k, s, q]) => bench.ring(k, s, q), [o.ring, n('seed') ?? 7, { w, h, act: o.act, ...Object.fromEntries(['from', 'to', 'look', 'cols', 'side', 'size', 'high'].map(k => [k, n(k)])) }]); // prettier-ignore
  fs.writeFileSync(path.join(out, (o.name ?? o.ring) + '.jpg'), Buffer.from(jpg, 'base64'));
  console.log(said);
} else if (o.do)
  for (const kind of only)
    for (const what of o.do.split(',')) {
      const how = { w, h, ...Object.fromEntries(['look', 'film', 'long', 'from', 'side', 'size', 'slope', 'pool', 'cols', 'v', 'herd', 'young', 'load'].map(k => [k, n(k)])), gear: o.gear, breed: o.breed }, // prettier-ignore
        jpg = await p.evaluate(([k, d, q]) => bench.show(k, d, q), [kind, what, how]),
        name = path.join(out, o.name ?? `${kind}-${what}`);
      if (o.film)
        execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', o.film, '-i', '-', '-pix_fmt', 'yuv420p', '-crf', '20', name + '.mp4'], { input: Buffer.concat(jpg.map(j => Buffer.from(j, 'base64'))) }); // prettier-ignore
      else fs.writeFileSync(name + '.jpg', Buffer.from(jpg, 'base64'));
      console.log(name);
    }
else {
  const jpg = await p.evaluate(([l, v, q]) => bench.sheet(l, v, q), [only, (o.views ?? 'side,front,face,mug').split(','), { w, h, cols: n('cols') ?? 1, pose: JSON.parse(o.pose ?? '{}') }]); // prettier-ignore
  fs.writeFileSync(path.join(out, (o.name ?? 'sheet') + '.jpg'), Buffer.from(jpg, 'base64'));
  console.log(path.join(out, (o.name ?? 'sheet') + '.jpg'));
}
await b.close();
s.close();
