// Pictures of the island through its ages, without a browser: node saga/tools/island.mjs out.ppm [seed]
import '../../hinterland/tests/hooks.mjs';
import fs from 'node:fs';
const { Island, N } = await import('../js/island.js'),
  t0 = performance.now(),
  g = new Island(+(process.argv[3] ?? 3));
for (const _ of g.run());
console.log('seconds', ((performance.now() - t0) / 1000).toFixed(1), 'kept', g.kept.length);
const ks = [6, 14, 24, 40, 47, 51, 57, 68, 80, g.kept.length - 1],
  S = 2,
  W = N * S * 5,
  H = N * S * 2,
  D = Buffer.alloc(W * H * 3);
ks.forEach((k, m) => {
  const { h, q, green, lava, sea, brim } = g.kept[k],
    X = (m % 5) * N * S,
    Y = ((m / 5) | 0) * N * S;
  let top = 0, land = 0, most = 0;
  for (let i = 0; i < N * N; i++) (top = Math.max(top, h[i])), (land += h[i] > sea), (most = Math.max(most, q[i]));
  console.log(k, 'age', g.kept[k].age / 1e6, 'top', top | 0, 'km2', (land * 0.0225) | 0, 'q', most.toFixed(1));
  for (let y = 0; y < N * S; y++)
    for (let x = 0; x < N * S; x++) {
      const i = ((y / S) | 0) * N + ((x / S) | 0),
        l = Math.max(0.2, Math.min(1.5, 0.8 + 2.2 * ((h[i + 1] ?? 0) - (h[i - 1] ?? 0) + (h[i + N] ?? 0) - (h[i - N] ?? 0)) / 600)),
        o = ((Y + y) * W + X + x) * 3;
      let c = h[i] <= sea ? [40, 80, 110] : [lerp(110, 80, green[i]) * l, lerp(95, 125, green[i]) * l, lerp(85, 55, green[i]) * l];
      if (h[i] > sea && (q[i] > 0.25 || brim[i] > h[i] + 0.5)) c = [60, 130, 200];
      if (lava[i] > 0.1) c = [255 * lava[i] + 60, 90 * lava[i], 20];
      c.forEach((v, j) => (D[o + j] = Math.max(0, Math.min(255, v))));
    }
});
function lerp(a, b, t) { return a + (b - a) * t; }
fs.writeFileSync(process.argv[2], Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), D]));

// Where along a river two towns could stand: some kilometres that run fairly straight, with little fall, not at the sea.
const l = [],
  { to, h, q } = g;
for (let i = 0; i < N * N; i++) {
  if (q[i] < 0.8 || h[i] <= g.sea + 4) continue;
  const w = [i];
  while (to[w.at(-1)] >= 0 && w.length < 17) w.push(to[w.at(-1)]);
  if (w.length < 17) continue;
  const [a, b] = [g.spot(i), g.spot(w[16])],
    far = Math.hypot(a[0] - b[0], a[1] - b[1]),
    m = g.spot(w[8]),
    ux = (b[0] - a[0]) / far, uz = (b[1] - a[1]) / far;
  // how flat it is to both sides
  let side = 0;
  for (const s of [-600, -300, 300, 600]) side += Math.max(0, g.height(m[0] - uz * s, m[1] + ux * s) - h[w[8]]) / 4;
  l.push({ i, m, far: far | 0, q: q[w[8]].toFixed(2), fall: (h[i] - h[w[16]]).toFixed(1), y: h[w[8]].toFixed(1), side: side.toFixed(0), way: Math.atan2(uz, ux).toFixed(2), v: q[w[8]] * 10 - side * 0.25 - (h[i] - h[w[16]]) * 0.2 });
}
console.table(l.sort((a, b) => b.v - a.v).slice(0, 12));
