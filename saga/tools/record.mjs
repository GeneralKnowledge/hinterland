// Takes the film one picture at a time, with its words: node saga/tools/record.mjs out=/tmp/saga   (look=3: so many stills of each shot instead, on one sheet)
//   What is done stays done if it is started again.  size=1280x720 fps=30 rays=48,10,10 (fewer is quicker) at=3 (how many browsers at once) only=rank,face px=1 cut=1 (only cut what is there) sound=mix.wav
// The island and the towns can be taken from anywhere; war and what comes after it are each one run, because there everything follows from what went before.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright'),
  root = path.resolve(import.meta.dirname, '../..'),
  o = Object.fromEntries(process.argv.slice(2).map(a => a.split(/=(.*)/s).slice(0, 2))),
  out = path.resolve(o.out ?? '/tmp/saga'),
  [w, h] = (o.size ?? '1280x720').split('x').map(Number),
  fps = +(o.fps ?? 30),
  look = +(o.look ?? 0),
  types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
fs.mkdirSync(out, { recursive: true });
const srv = http.createServer((q, r) => fs.readFile(path.join(root, decodeURI(q.url.split('?')[0])), (e, d) => (r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url.split('?')[0])] ?? 'application/octet-stream' }), r.end(d)))).listen(0); // prettier-ignore
const open = []; // a browser for each: the pages of one browser wait for each other to be drawn
async function page() {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); // prettier-ignore
  open.push(b);
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: +(o.px ?? 1), hasTouch: !!o.touch, isMobile: !!o.touch }); // prettier-ignore
  p.on('pageerror', e => console.log('PAGE', e.stack));
  p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text().slice(0, 900)));
  await p.addInitScript(() => {
    let a = 12345; // chance falls the same way each time
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await p.route(/^https:/, r => r.abort());
  await p.goto(`http://localhost:${srv.address().port}/saga/index.html?frames=${fps}${o.rays ? '&rays=' + o.rays : ''}`, { waitUntil: 'commit', timeout: 120000 });
  await p.waitForFunction(() => window.shoot, null, { timeout: 240000 });
  return p;
}
const one = await page(),
  shots = await one.evaluate(() => shoot.shots),
  only = o.only?.split(','),
  runs = [];
// for the video file they are shared out all the same: whoever begins in the middle first lets happen, unseen, what comes before
const ANEW = ['go', 'fight', 'begs', 'field'];
for (const s of shots)
  if ((s.part === 'war' || s.part === 'after') && runs.at(-1)?.[0].part === s.part && (look || !ANEW.includes(s.name))) runs.at(-1).push(s);
  else runs.push([s]);
const save = async (p, s, n, pic) => fs.writeFileSync(path.join(out, s, String(n).padStart(4, '0') + '.jpg'), pic ? Buffer.from(pic, 'base64') : await p.screenshot({ type: 'jpeg', quality: 94 })); // prettier-ignore
async function take(p, run) {
  const t0 = Date.now(),
    names = run.map(s => s.name),
    // a shot that grows out of the one before it needs the end of that
    i = shots.indexOf(run[0]),
    unseen = !look && ANEW.includes(run[0].name),
    from = unseen ? shots.find(s => s.part === run[0].part) : run[0].name === 'ashore' && !look ? shots[i - 1] : run[0],
    done = path.join(out, names[0] + '.done');
  if (!look && fs.existsSync(done)) return; // from an earlier try
  for (const s of run) (fs.rmSync(path.join(out, s.name), { recursive: true, force: true }), fs.mkdirSync(path.join(out, s.name)));
  await p.evaluate(n => shoot.begin(n), from.name);
  let first = null;
  if (unseen) first = await p.evaluate(([name, dt]) => { for (let q; (q = shoot.next(dt, true)); ) if (q[0] === name) return shoot.next(dt), [name, 0, shoot.photo()]; }, [run[0].name, 1 / fps]); // prettier-ignore
  else if (from !== run[0]) await p.evaluate(dt => { for (let q; (q = shoot.next(0.5, true)) && q[1] < 8.4; ); shoot.next(dt); }, 1 / fps); // prettier-ignore
  const n = {};
  for (;;) {
    const want = first ?? (look
      ? await p.evaluate(([dt, look, marks]) => { // on to the next moment one wants to look at
          for (;;) {
            const q = shoot.next(dt, true);
            if (!q) return null;
            const l = marks[q[0]];
            if (!l) return null;
            if (l.length && q[1] >= l[0]) { l.shift(); shoot.next(1 / 60); shoot.next(1 / 60); return [q, marks]; }
          }
        }, [1 / fps, look, (take.marks ??= new Map()).get(run) ?? Object.fromEntries(run.map(s => [s.name, Array.from({ length: look }, (_, k) => (s.seconds * (k + 0.5)) / look)]))]).then(r => r && (take.marks.set(run, r[1]), r[0])) // prettier-ignore
      : await p.evaluate(dt => { const q = shoot.next(dt); return q && [...q, shoot.photo()]; }, 1 / fps)); // prettier-ignore
    first = null;
    if (!want || (!names.includes(want[0]) && Object.keys(n).length)) break;
    if (!names.includes(want[0])) continue;
    if (!only || only.includes(want[0])) await save(p, want[0], (n[want[0]] = (n[want[0]] ?? -1) + 1), look ? null : want[2]);
    else n[want[0]] = 0;
  }
  if (!look) fs.writeFileSync(done, '');
  console.log(names.join(' '), Object.values(n).reduce((a, b) => a + b + 1, 0), 'pictures', ((Date.now() - t0) / 1000) | 0, 's');
}
if (!o.cut) {
  const queue = runs.filter(r => !only || r.some(s => only.includes(s.name))).sort((a, b) => b.reduce((s, q) => s + q.seconds, 0) - a.reduce((s, q) => s + q.seconds, 0)); // prettier-ignore
  await Promise.all(Array.from({ length: Math.min(+(o.at ?? 3), queue.length) }, async (_, i) => {
      const p = i ? await page() : one;
      while (queue.length) await take(p, queue.shift());
    })); // prettier-ignore
}
for (const b of open) await b.close();
srv.close();
const list = shots.filter(s => fs.existsSync(path.join(out, s.name)) && (!only || only.includes(s.name))),
  files = list.flatMap(s => fs.readdirSync(path.join(out, s.name)).sort().map(f => path.join(out, s.name, f))),
  ff = (...a) => spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
fs.writeFileSync(path.join(out, 'list.txt'), files.map(f => `file '${f}'\nduration ${1 / fps}`).join('\n'));
const input = ['-f', 'concat', '-safe', '0', '-i', path.join(out, 'list.txt')];
if (look) ff(...input, '-vf', `scale=${o.wide ?? 640}:-1,tile=${look}x${list.length}`, '-frames:v', '1', path.join(out, 'sheet.jpg'));
else if (!only || o.cut) ff(...input, ...(o.sound ? ['-i', o.sound, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-r', String(fps), '-c:v', 'libx264', '-crf', '19', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', path.join(out, 'film.mp4')); // prettier-ignore
