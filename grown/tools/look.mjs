// A picture of a land and its numbers, without a browser: node grown/tools/look.mjs out.ppm [seed] ['{"rain":0.5}'] [km across]
import '../tests/hooks.mjs';
import fs from 'node:fs';
const { whole } = await import('grown/js/ground.js'),
  { paint, rivers, LEAST } = await import('grown/js/paint.js'),
  [, , file, seed = 1, dials = '{}', km = 25] = process.argv,
  t = performance.now(),
  g = whole(+seed, JSON.parse(dials), +km);
const ms = performance.now() - t,
  S = km < 50 ? 3 : 1,
  px = paint(g, S),
  W = g.n * S,
  dot = (x, y, r) => {
    for (let j = Math.floor(y - r); j <= y + r; j++)
      for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < W && j < W && Math.hypot(i - x, j - y) <= r) px.set([40, 104, 132], (j * W + i) * 4);
  },
  b = Buffer.alloc(W * W * 3);
for (const { q, line } of rivers(g))
  for (let k = 1; k < line.length; k++)
    for (let t = 0; t < 1; t += 0.12) dot((line[k - 1][0] * (1 - t) + line[k][0] * t) * S, (line[k - 1][1] * (1 - t) + line[k][1] * t) * S, Math.min(3, 0.45 + 0.22 * Math.sqrt(q / LEAST(g))));
for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = px[i * 4 + c];
fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${W} 255\n`), b]));
const s = g.shares(),
  top = a => a.reduce((x, y) => Math.max(x, y));
console.log(Math.round(ms), 'ms, top', Math.round(top(g.h) - g.sea), 'm, rain', Math.round(g.mm.reduce((a, b) => Math.min(a, b))), 'to', Math.round(top(g.mm)), 'mm, river', top(g.q).toFixed(2), 'm³/s');
console.log(Object.entries(s).filter(e => e[1] > 0.002).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}`).join(', '));
const lakes = g.lakes.map(l => [l.all.filter(c => g.pool[c] === 1 || g.pool[c] === 3).length * (g.size / 1000) ** 2, l]).filter(l => l[0] > 0).sort((a, b) => b[0] - a[0]); // prettier-ignore
console.log(lakes.length, 'lakes:', lakes.slice(0, 6).map(([a, l]) => `${a.toFixed(1)} km², ${Math.round(l.high - g.h[l.all[0]])} m deep${l.runs ? '' : ', salt'}`).join('; ')); // prettier-ignore
