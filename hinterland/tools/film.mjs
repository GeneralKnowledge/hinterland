// Takes a film in the game, one frame at a time, and cuts it: node hinterland/tools/film.mjs lads out=/tmp/lads
//   only=lake,fire   these shots; look=3   three stills of each instead of all its frames, and one sheet of them all
//   px=1.5 draws finer than the size asked for and shrinks it, for smoother edges; raw=1 leaves the lens out
//   live=1   as the game shows it on a screen of that size: look=3 live=1 size=390x844 is a telephone held upright
//   size=1280x720 fps=24 at=2 (how many browsers at once) cut=1 (only cut what is there) sound=mix.wav
// For looking at stills, and for a video where one is really needed: in the game a film plays live (js/cinema.js, which says what `cut` may hold).
// The film is hinterland/film/<name>.js: `shots` as js/director.js wants them, and `cut`.
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawnSync } from 'child_process';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(import.meta.dirname, '../..'),
  film = process.argv[2],
  o = Object.fromEntries(process.argv.slice(3).map(a => a.split(/=(.*)/s).slice(0, 2))),
  out = path.resolve(o.out ?? `/tmp/${film}`),
  [w, h] = (o.size ?? '1280x720').split('x').map(Number),
  fps = +(o.fps ?? 24),
  look = +(o.look ?? 0),
  px = +(o.px ?? 1),
  types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
fs.mkdirSync(out, { recursive: true });
const srv = http
  .createServer((q, r) => {
    const f = path.join(root, decodeURI(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
    if (!f.startsWith(root)) return r.writeHead(403).end();
    fs.readFile(f, (e, d) => {
      r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' });
      r.end(d);
    });
  })
  .listen(0);
const b = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
async function page() {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => console.log('PAGE', e.stack));
  p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text()));
  await p.addInitScript(() => {
    window.BASE_TEST = true;
    let a = 12345; // chance falls the same way each time, so that a shot can be taken again
    Math.random = () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  });
  await p.goto(`http://localhost:${srv.address().port}/hinterland/index.html`, { timeout: 240000 });
  await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, {
    timeout: 240000,
  });
  await p.evaluate(
    async ([film, w, h, px, raw, live]) => {
      document.getElementById('title').hidden = true;
      const { Director } = await import('/hinterland/js/director.js');
      window.film = await import(`/hinterland/film/${film}.js`);
      game.stage.fixed = { w, h, px };
      window.director = new Director(game, { lens: !raw, live });
      window.still = q => document.getElementById('view').toDataURL('image/jpeg', q).split(',')[1];
    },
    [film, w, h, px, !!o.raw, !!o.live],
  );
  return p;
}
const first = await page(),
  all = await first.evaluate(() => film.shots.map(s => ({ name: s.name, seconds: s.seconds }))),
  only = o.only?.split(','),
  todo = all.filter(s => !only || only.includes(s.name)),
  frames = s => Math.round(s.seconds * fps),
  dir = s => path.join(out, s.name);
async function take(p, s) {
  const t0 = Date.now(),
    n = frames(s),
    put = (i, d) =>
      fs.writeFileSync(path.join(dir(s), String(i).padStart(4, '0') + '.jpg'), Buffer.from(d, 'base64'));
  fs.rmSync(dir(s), { recursive: true, force: true });
  fs.mkdirSync(dir(s));
  const bad = await p.evaluate(name => {
    director.begin(film.shots.find(s => s.name === name));
    return director.blocked;
  }, s.name);
  if (bad > 1) console.log(`${s.name}: something stands in the way (${bad.toFixed(1)})`);
  if (look) {
    for (let k = 0; k < look; k++) {
      const to = Math.round((n - 1) * (look > 1 ? k / (look - 1) : 0));
      put(
        k,
        await p.evaluate(
          ([to, fps]) => {
            while (Math.round(director.t * fps) < to) director.step(1 / fps);
            director.draw(true);
            return still(0.88);
          },
          [to, fps],
        ),
      );
    }
  } else
    for (let i = 0; i < n; i++)
      put(
        i,
        await p.evaluate(
          ([i, fps]) => {
            if (i) director.step(1 / fps);
            director.draw(false);
            return still(0.93);
          },
          [i, fps],
        ),
      );
  await p.evaluate(() => director.finish());
  console.log(s.name, look || n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + ' s');
}
if (!o.cut) {
  const queue = [...todo].sort((a, b) => b.seconds - a.seconds),
    hands = Math.min(+(o.at ?? 2), queue.length);
  await Promise.all(
    Array.from({ length: hands }, async (_, i) => {
      const p = i ? await page() : first;
      while (queue.length) await take(p, queue.shift());
    }),
  );
}
const cut = await first.evaluate(() => film.cut ?? {});
await b.close();
srv.close();
const ff = (...a) => {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...a], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
};
if (look) {
  const l = todo.flatMap(s => Array.from({ length: look }, (_, k) => path.join(dir(s), `000${k}.jpg`)));
  fs.writeFileSync(path.join(out, 'sheet.txt'), l.map(f => `file '${f}'`).join('\n'));
  ff('-f', 'concat', '-safe', '0', '-i', path.join(out, 'sheet.txt'), '-vf',
    `scale=${o.wide ?? 640}:-1,tile=${look}x${todo.length}`, '-frames:v', '1', path.join(out, 'sheet.jpg')); // prettier-ignore
} else if (!only || o.cut) {
  // One after another, each fading out of the last where the film says so.
  const list = all.filter(s => fs.existsSync(dir(s))),
    inputs = list.flatMap(s => ['-framerate', String(fps), '-i', path.join(dir(s), '%04d.jpg')]);
  // As many whole frames as there are: a fade that starts after the last of them ends the film there.
  const length = s => fs.readdirSync(dir(s)).filter(f => /^\d+\.jpg$/.test(f)).length / fps;
  let chain = '',
    last = '[0:v]',
    at = length(list[0]);
  list.slice(1).forEach((s, i) => {
    const d = Math.round((cut.fade?.[s.name] ?? 1 / fps) * fps) / fps;
    chain += `${last}[${i + 1}:v]xfade=transition=${cut.how?.[s.name] ?? 'fade'}:duration=${d}:offset=${(at - d).toFixed(4)}[v${i}];`;
    last = `[v${i}]`;
    at += length(s) - d;
  });
  const words = (cut.words ?? []).map(
    q =>
      `drawtext=font='Liberation Serif':text='${q.text.toUpperCase().split('').join(' ')}':fontsize=h*${q.size}:fontcolor=0xf4ead2:x=(w-tw)/2:y=h*${q.y}:` +
      `alpha='min(clip((t-${q.from})/${q.in ?? 1.2},0,1),clip((${q.to}-t)/${q.out ?? 0.9},0,1))'`,
  );
  const more = (px !== 1 ? `,scale=${w}:${h}:flags=lanczos` : '') + words.map(q => ',' + q).join('');
  chain += `${last}format=yuv420p,fade=t=in:d=${cut.in ?? 1},fade=t=out:st=${(at - (cut.out ?? 1.5)).toFixed(3)}:d=${cut.out ?? 1.5}${more}[v]`;
  const file = path.join(out, film + '.mp4');
  ff(...inputs, ...(o.sound ? ['-i', o.sound] : []), '-filter_complex', chain, '-map', '[v]',
    ...(o.sound ? ['-map', `${list.length}:a`, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []),
    '-c:v', 'libx264', '-crf', '18', '-preset', 'medium', '-movflags', '+faststart', file); // prettier-ignore
  console.log(file, at.toFixed(2) + ' s');
}
