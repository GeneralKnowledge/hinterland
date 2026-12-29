// A picture of a land and its numbers, without a browser: node grown/tools/look.mjs out.ppm [seed] ['{"rain":0.5}'] [years of people]
import '../tests/hooks.mjs';
import fs from 'node:fs';
const { Ground, STEPS } = await import('grown/js/ground.js'),
  { paint, rivers } = await import('grown/js/paint.js'),
  [, , file, seed = 1, dials = '{}'] = process.argv,
  t = performance.now(),
  g = new Ground(+seed, JSON.parse(dials));
for (let i = 0; i < STEPS; i++) g.grow();
g.settle();
const ms = performance.now() - t,
  S = 3,
  px = paint(g, S),
  W = g.n * S,
  dot = (x, y, r) => {
    for (let j = Math.floor(y - r); j <= y + r; j++)
      for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < W && j < W && Math.hypot(i - x, j - y) <= r) px.set([40, 104, 132], (j * W + i) * 4);
  },
  b = Buffer.alloc(W * W * 3);
for (const { q, line } of rivers(g))
  for (let k = 1; k < line.length; k++)
    for (let t = 0; t < 1; t += 0.12) dot((line[k - 1][0] * (1 - t) + line[k][0] * t) * S, (line[k - 1][1] * (1 - t) + line[k][1] * t) * S, Math.min(3, 0.45 + 1.3 * Math.sqrt(q)));
for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = px[i * 4 + c];
fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${W} 255\n`), b]));
const s = g.shares(),
  top = a => a.reduce((x, y) => Math.max(x, y));
console.log(Math.round(ms), 'ms, top', Math.round(top(g.h) - g.sea), 'm, rain', Math.round(g.mm.reduce((a, b) => Math.min(a, b))), 'to', Math.round(top(g.mm)), 'mm, river', top(g.q).toFixed(2), 'm³/s');
console.log(Object.entries(s).filter(e => e[1] > 0.002).map(([k, v]) => `${k} ${(v * 100).toFixed(1)}`).join(', '));
