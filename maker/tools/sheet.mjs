// A sheet of pictures of what it thinks up, for looking at: node maker/tools/sheet.mjs out.jpg [from=0] [n=12] [cols=4] [need='{"do":...}'] [who='{...}'] [yaw=0.6]
import fs from 'fs';
import path from 'path';
import { serve, browser } from '../../base/tools/browser.mjs';
const [out, ...a] = process.argv.slice(2),
  o = Object.fromEntries(a.map(v => v.split(/=(.*)/s).slice(0, 2))),
  n = +(o.n ?? 12),
  cols = +(o.cols ?? 4),
  from = +(o.from ?? 0),
  W = 460,
  H = 380, // prettier-ignore
  s = await serve(path.resolve(import.meta.dirname, '../..')),
  b = await browser(),
  p = await b.newPage({ viewport: { width: W, height: H } });
p.on('pageerror', e => (console.log('FAULT', e.message, e.stack), process.exit(1)));
p.on('console', m => m.type() === 'error' && !/Failed to load/.test(m.text()) && console.log(m.text()));
await p.goto(s.url + 'maker/tools/sheet.html');
await p.waitForFunction(() => window.ready, null, { timeout: 60000 });
const L = [];
for (let i = from; i < from + n; i++) {
  const r = await p.evaluate(
    ([s, q, w, y]) => shoot(s, q, w, y),
    [(i * 0.6180339 + 0.1234) % 1, o.need && JSON.parse(o.need), o.who && JSON.parse(o.who), +(o.yaw ?? 0.6)],
  );
  console.log(i, r.title, '|', r.say, '|', Math.round(r.tris), 'triangles');
  if (r.jpg) L.push({ ...r, i });
}
const q = await b.newPage({ viewport: { width: W * cols, height: 100 } });
await q.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},${W}px);font:15px sans-serif;background:#222;color:#fff">${L.map(l => `<div><img style="display:block" width=${W} src="data:image/jpeg;base64,${l.jpg}"><div style="padding:4px 8px 10px;height:58px;overflow:hidden"><b>${l.i}. ${l.title}</b><br>${l.say}</div></div>`).join('')}</body>`); // prettier-ignore
await q.screenshot({ path: out, fullPage: true, type: 'jpeg', quality: 85 });
await b.close();
s.close();
