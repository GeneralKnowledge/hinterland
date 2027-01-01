// A copy of a game for one's own address that can be put on the home screen of a phone and keeps its files there: node base/tools/home.mjs game out-folder
// Serve the folder over https as plain files, at any path. sw.js has to be asked for anew each time (Cache-Control: no-cache); everything else may be kept.
// The first visit fetches all of it. From then on it opens from the phone, also without a network. When the game has changed, the phone fetches what is new
// while the old one is being played, and the next opening is the new one. A game on a page of claude.ai cannot do this: such a page has no worker of its own.
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { pack } from './pack.mjs';
import { serve, browser } from './browser.mjs';
import { root } from './games.mjs';
const [, , game, out] = process.argv;
if (!game || !out || fs.existsSync(out)) throw Error('Give a game and a folder that does not exist yet');
const { title } = JSON.parse(fs.readFileSync(path.join(root, game, 'game.json')));
pack(game, out);
if (!fs.readFileSync(path.join(out, 'index.html'), 'utf8').includes('modulepreload'))
  throw Error('The files were not joined: a phone would have to fetch hundreds of them');

// ---- the icon: the picture from the title, and the first letter
const pic = ['title.webp', 'thumb.jpg'].find(f => fs.existsSync(path.join(out, f))),
  s = await serve(out),
  b = await browser(),
  p = await b.newPage({ viewport: { width: 512, height: 512 } });
await p.goto(s.url + 'base/licences.txt');
await p.setContent(
  `<body style="margin:0;background:#1b1210">${pic ? `<img src="${s.url}${pic}" style="position:fixed;width:100%;height:100%;object-fit:cover">` : ''}
<b style="position:fixed;inset:0;display:grid;place-items:center;font:400 400px 'Palatino Linotype',Palatino,'TeX Gyre Pagella',Georgia,serif;color:#f6ecd9;text-shadow:0 6px 40px #1b1210,0 0 12px #1b1210">${title[0]}</b>`,
  { waitUntil: 'load' },
);
for (const n of [512, 180]) {
  await p.setViewportSize({ width: n, height: n });
  await p.evaluate(n => (document.querySelector('b').style.fontSize = n * 0.78 + 'px'), n);
  await p.screenshot({ path: path.join(out, `icon-${n}.png`) });
}
await b.close();
s.close();

// ---- the page
fs.writeFileSync(
  path.join(out, 'app.webmanifest'),
  JSON.stringify({
    name: title,
    short_name: title,
    id: './',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: '#1b1210',
    theme_color: '#1b1210',
    icons: [512, 180].map(n => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
  }),
);
const i = path.join(out, 'index.html');
fs.writeFileSync(
  i,
  fs
    .readFileSync(i, 'utf8')
    // without the bars of a browser the page goes to the edges, behind the clock and the notch (shell.css and vellum.js keep buttons clear of them)
    .replace(/(<meta name="viewport" content="[^"]*)"/, '$1,viewport-fit=cover"')
    .replace(
      '</head>',
      () => `<link rel="manifest" href="app.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="${title}">
<script>if('serviceWorker'in navigator)addEventListener('load',()=>{navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{});navigator.storage?.persist?.().catch(()=>{})})</script>
</head>`,
    ),
);

// ---- the worker, with a list of all files and what is in them
const files = Object.fromEntries(
  fs
    .readdirSync(out, { recursive: true, withFileTypes: true })
    .filter(e => e.isFile())
    .map(e => path.join(e.parentPath, e.name))
    .sort()
    .map(f => [
      path.relative(out, f).split(path.sep).join('/'),
      crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex').slice(0, 12),
    ]),
);
fs.writeFileSync(
  path.join(out, 'sw.js'),
  `// Made by base/tools/home.mjs. Keeps the whole game on the phone.
const FILES = ${JSON.stringify(files)};
const KEEP = ${JSON.stringify(`${game}-files`)},
  FONTS = ${JSON.stringify(`${game}-fonts`)},
  key = f => new URL(f + '?kept=' + FILES[f], registration.scope).href;
addEventListener('install', e =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(KEEP),
        todo = Object.keys(FILES);
      // a few at a time; what is there already, from this version or the last, is not fetched again
      const one = async () => {
        for (let f; (f = todo.shift()); ) {
          if (await c.match(key(f))) continue;
          const r = await fetch(new URL(f === 'index.html' ? './' : f, registration.scope), { cache: 'no-cache' });
          if (!r.ok) throw Error(f + ' ' + r.status);
          await c.put(key(f), r);
        }
      };
      await Promise.all([one(), one(), one(), one()]);
    })(),
  ),
);
// The new worker only begins once the game is shut: then nobody needs the old files any more.
addEventListener('activate', e =>
  e.waitUntil(
    (async () => {
      const c = await caches.open(KEEP),
        all = new Set(Object.keys(FILES).map(key));
      for (const r of await c.keys()) if (!all.has(r.url)) await c.delete(r);
      await clients.claim();
    })(),
  ),
);
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname))
    return e.respondWith(
      caches.open(FONTS).then(async c => {
        const had = await c.match(e.request.url);
        if (had) return had;
        const r = await fetch(e.request);
        if (r.ok || r.type === 'opaque') await c.put(e.request.url, r.clone());
        return r;
      }),
    );
  if (!u.href.startsWith(registration.scope)) return;
  const f = decodeURIComponent(u.href.slice(registration.scope.length).replace(/[?#].*$/, '')) || 'index.html';
  if (!(f in FILES)) return;
  e.respondWith(caches.open(KEEP).then(async c => (await c.match(key(f))) ?? fetch(e.request)));
});
`,
);
const size = Object.keys(files).reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0);
console.log(`${Object.keys(files).length} files, ${Math.round(size / 1e6)} MB, in ${out}`);
