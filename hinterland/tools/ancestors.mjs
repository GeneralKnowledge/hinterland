// Paints those of js/ancestors.js and their hangings, and draws every view and beast once, with the game's own painter, and keeps them in hinterland/drawings/.
//   node hinterland/tools/ancestors.mjs [how their files begin, such as sat3 wove drawn-]       some seconds each
import path from 'node:path';
import fs from 'node:fs';
import { serve, browser } from '../../base/tools/browser.mjs';

const only = process.argv.slice(2),
  to = path.resolve(import.meta.dirname, '../drawings'),
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await (await b.newContext({ viewport: { width: 1000, height: 1000 } })).newPage();
p.on('pageerror', e => console.log(e.stack));
await p.addInitScript(() => (window.BASE_TEST = true));
await p.goto(s.url + 'hinterland/index.html', { waitUntil: 'commit', timeout: 1800000 });
await p.waitForFunction(() => window.game && !document.getElementById('go').disabled, null, { timeout: 1800000 }); // prettier-ignore
const list = await p.evaluate(async () => {
  const { SITTERS, HANGINGS, sits } = await import('/hinterland/js/ancestors.js');
  window.old = {
    ...Object.fromEntries(SITTERS.map((s, i) => [s.file, sits(i)])),
    ...Object.fromEntries(HANGINGS.map(({ file, ...h }) => [file, { kind: 'woven', f: {}, ...h }])),
  };
  // and one sheet of every view and beast, for those who are not rich
  await game.gallery.look();
  await game.gallery.coming;
  const { VIEWS, BEASTS } = await import('/hinterland/js/views.js');
  for (const [i, view] of [
    ...Object.keys(VIEWS).filter(v => game.gallery.views[v]),
    ...Object.keys(BEASTS),
  ].entries())
    // prettier-ignore
    window.old[`drawn-${view}`] = { kind: 'view', view, k: 7000 + i, f: {} };
  return Object.keys(window.old);
});
let all = 0;
for (const f of list.filter(f => !only.length || only.some(o => f.startsWith(o)))) {
  const url = await p.evaluate(async f => {
    const n = window.old[f].k,
      from = await game.gallery.sheet(window.old[f], window.old[f].view ? `passing ${n}` : 'ancestors'),
      wide = window.old[f].view ? 512 : 820,
      c = Object.assign(document.createElement('canvas'), { width: wide, height: Math.round((wide * from.height) / from.width) }), // prettier-ignore
      q = c.getContext('2d');
    q.imageSmoothingQuality = 'high';
    q.drawImage(from, 0, 0, c.width, c.height);
    return c.toDataURL('image/webp', 0.78);
  }, f);
  const bytes = Buffer.from(url.split(',')[1], 'base64');
  fs.writeFileSync(path.join(to, f + '.webp'), bytes);
  all += bytes.length;
  console.log(f, Math.round(bytes.length / 1024) + ' KB');
}
console.log(Math.round(all / 1024) + ' KB in all');
await b.close();
s.close();
