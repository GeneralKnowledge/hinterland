// A picture of the water from above, without a browser: node weir/tools/plan.mjs out.ppm [seconds] [weather]
import fs from 'fs';
import { register } from 'module';
register('data:text/javascript,' + encodeURIComponent(`export const resolve=(s,c,n)=>n(s.startsWith('base/')?new URL('../../base/'+s.slice(5),${JSON.stringify(import.meta.url)}).href:s,c)`));
const { valley, passing, feeds, WEATHER } = await import('../js/valley.js');
export function plan(f, file, zoom = 3) {
  const { nx, nz } = f,
    W = nx * zoom,
    d = Buffer.alloc(W * nz * zoom * 3);
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const c = j * nx + i,
        b = f.bed[c],
        s = i && j ? Math.max(-1, Math.min(1, (f.bed[c - 1] - b + (f.bed[c - nx] - b)) * 1.4)) : 0,
        e = (((b % 0.5) + 0.5) % 0.5 < 0.05 ? -25 : 0) + s * 60;
      let r = 110 + 5 * b + e,
        g = 125 + 4 * b + e,
        u = 80 + e;
      if (f.h[c] > 0.02) {
        const k = Math.min(1, 0.35 + f.h[c]),
          v = Math.min(1, Math.hypot(...f.speed(c)) / 2.5);
        r = r * (1 - k) + (20 + 200 * v) * k;
        g = g * (1 - k) + (70 + 160 * v) * k;
        u = u * (1 - k) + 200 * k;
      }
      for (let y = 0; y < zoom; y++)
        for (let x = 0; x < zoom; x++)
          [r, g, u].forEach((v, q) => (d[((j * zoom + y) * W + i * zoom + x) * 3 + q] = Math.max(0, Math.min(255, v))));
    }
  fs.writeFileSync(file, Buffer.concat([Buffer.from(`P6 ${W} ${nz * zoom} 255\n`), d]));
}
if (process.argv[1].endsWith('plan.mjs')) {
  const v = valley(),
    f = v.flow,
    [, , file, secs = 1500, w = 'fair'] = process.argv;
  WEATHER[w].forEach((q, i) => (f.sources[i].rate = q));
  const t = performance.now();
  f.run(+secs);
  console.log('ms for one second of water', ((performance.now() - t) / secs).toFixed(2));
  for (const z of [-100, -60, -20, 30, 45, 60, 80, 110]) console.log(z, 'flow', passing(f, z).toFixed(3));
  for (const x of [-40, 0, 30, 55]) {
    let q = 0,
      deep = 0;
    const i = Math.floor((x - f.x0) / f.size);
    for (let j = 330; j < 383; j++) (q += f.qx[j * f.nx + i] * f.size), (deep = Math.max(deep, f.h[j * f.nx + i]));
    console.log('river', x, q.toFixed(2), 'deep', deep.toFixed(2));
  }
  console.log('leat', (-f.qx[v.lip + 1] * f.size).toFixed(3), 'deep', f.h[v.lip + 3].toFixed(2), 'head', (f.bed[v.lip + 1] + f.h[v.lip + 1] - f.bed[v.tail] - f.h[v.tail]).toFixed(2));
  console.log(JSON.stringify([feeds(v).over(), feeds(v).river()]));
  plan(f, file);
}
