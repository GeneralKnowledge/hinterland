// Looks at a fight that was planned with staging.js, on bare ground, from anywhere:
//   node base/tools/staged.mjs hinterland/film/duel_fight.js from=2.2 to=3.4 look=12 at=4,1.4,1 see=0,1,0.5 [on=hero: both are measured from him] [fov=30] [pic=360x300] [cols=6] [out=/tmp/staged.jpg]
//   ... film=30 out=/tmp/a.mp4 [slow=2]     a film of it instead of a sheet (needs ffmpeg)
// at, see: where the camera is and what it looks at, [to the right, up, forwards] as in the fight.
import path from 'path';
import fs from 'fs';
import { execFileSync } from 'child_process';
import { serve, browser } from './browser.mjs';
const [file, ...rest] = process.argv.slice(2),
  o = Object.fromEntries(rest.map(a => a.split(/=(.*)/s).slice(0, 2))),
  [w, h] = (o.pic ?? '360x300').split('x').map(Number),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: w, height: h } }),
  list = v => v?.split(',').map(Number);
p.on('pageerror', e => {
  console.log('FAULT', e.message, e.stack);
  process.exitCode = 1;
});
p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text()));
await p.goto(`${s.url}base/tools/staged.html?fight=/${file}`);
await Promise.race([p.waitForFunction(() => window.bench, null, { timeout: 60000 }), new Promise((_, no) => p.once('pageerror', no))]); // prettier-ignore
const from = +(o.from ?? 0),
  to = +(o.to ?? 1),
  n = o.film ? Math.round((to - from) * o.film * (o.slow ?? 1)) + 1 : +(o.look ?? 6),
  times = Array.from({ length: n }, (_, i) => from + ((to - from) * i) / Math.max(1, n - 1)),
  got = await p.evaluate(([t, how]) => bench.look(t, how), [times, { at: list(o.at ?? '4,1.3,0'), look: list(o.see ?? '0,1,0'), on: o.on, fov: +(o.fov ?? 30), w, h, cols: +(o.cols ?? 6), film: !!o.film }]), // prettier-ignore
  out = path.resolve(o.out ?? (o.film ? '/tmp/staged.mp4' : '/tmp/staged.jpg'));
if (o.film)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', o.film, '-i', '-', '-pix_fmt', 'yuv420p', '-crf', '20', out], { input: Buffer.concat(got.map(j => Buffer.from(j, 'base64'))) }); // prettier-ignore
else fs.writeFileSync(out, Buffer.from(got, 'base64'));
console.log(out);
await b.close();
s.close();
