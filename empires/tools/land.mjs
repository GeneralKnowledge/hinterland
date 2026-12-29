// Keeps an island for the page: node empires/tools/land.mjs <folder with grown/ and weir/> <name> [seed] [dials] [km]
// The land itself is made by grown/ (branch claude/project-thread-gnr161), which is not on this branch, so say where a copy of it lies.
// Writes lands/<name>.json (what the years need, on squares of 200 m) and a picture beside it (needs Playwright, as the checks do).
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
const [, , from, name, seed = 9, dials = '{}', km = 60] = process.argv,
  here = path.resolve(import.meta.dirname, '..'),
  get = f => import(pathToFileURL(path.resolve(from, f)).href),
  saga = process.env.SAGA; // a folder with saga/: then it is the volcano of the film, "Film the world from birth to battle"
await get('grown/tests/hooks.mjs');
const { paint, rivers, LEAST } = await get('grown/js/paint.js'),
  { COVER } = await get('grown/js/cover.js'),
  { noise, hash, smooth } = await get('base/random.js'),
  g = saga ? await volcano() : (await get('grown/js/ground.js')).whole(+seed, { lie: 'ring', sea: 0.6, rain: 0.55, warm: 17, ...JSON.parse(dials) }, +km),
  { max, min, round, hypot } = Math,
  K = saga ? 1 : 2, // two squares by two become one
  n = g.n / K,
  N = n * n,
  h = new Int16Array(N),
  cover = new Uint8Array(N),
  soil = new Uint8Array(N),
  wood = new Uint8Array(N),
  river = new Uint8Array(N),
  wet = new Uint8Array(N);
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const i = y * n + x,
      a = (K === 1 ? [0] : [0, 1, g.n, g.n + 1]).map(d => (y * g.n + x) * K + d),
      mean = A => a.reduce((s, k) => s + A[k], 0) / a.length,
      sea = a.filter(k => g.ocean[k]).length;
    h[i] = round((mean(g.h) - g.sea) * 4); // quarter metres
    cover[i] = sea > (K === 1 ? 0 : 2) ? COVER.sea : g.cover[a.find(k => !g.ocean[k]) ?? a[0]];
    soil[i] = round(255 * mean(g.soil));
    wood[i] = round(255 * mean(g.trees));
    wet[i] = round(100 * min(2.5, mean(g.moist)));
    // litres a second, doubling for each 12: 0 is less than 15 l/s
    const q = max(...a.map(k => (g.ocean[k] ? 0 : g.q[k])));
    river[i] = q > 0.015 ? min(255, round(12 * Math.log2(q / 0.015)) + 1) : 0;
  }
// Ore where hard beds were lifted and cut open, building stone on dry slopes, salt on a dry shore, silver high up.
const s = g.seed * 7,
  slope = i => {
    const x = i % n;
    return x && x < n - 1 && i >= n && i < N - n ? hypot(h[i + 1] - h[i - 1], h[i + n] - h[i - n]) / 4 / (2 * K * g.size) : 0;
  },
  best = (score, many, apart) => {
    const l = [],
      o = [];
    for (let i = 0; i < N; i++) if (cover[i] > COVER.lake) l.push([score(i, i % n, (i / n) | 0), i]);
    l.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (const [v, i] of l) {
      if (o.length >= many || v <= 0) break;
      if (o.every(j => hypot((j % n) - (i % n), ((j / n) | 0) - ((i / n) | 0)) > apart)) o.push(i);
    }
    return o;
  },
  shore = i => [1, -1, n, -n].some(d => cover[i + d] === COVER.sea);
const ores = {
    iron: best((i, x, y) => (slope(i) > 0.05 && h[i] < 2600 ? noise(x / 9, y / 9, s + 31) + 0.2 * hash(x, y, s + 32) : 0), saga ? 4 : 9, 22),
    stone: best((i, x, y) => (slope(i) > 0.04 && h[i] < 1800 ? noise(x / 8, y / 8, s + 33) + 0.2 * hash(x, y, s + 34) : 0), saga ? 6 : 14, 18),
    salt: best((i, x, y) => (shore(i) || cover[i] === COVER.salt ? 1.4 - wet[i] / 100 + 0.3 * hash(x, y, s + 35) : 0), saga ? 3 : 7, 30),
    silver: best((i, x, y) => (slope(i) > 0.08 && h[i] > 900 && h[i] < 4400 ? noise(x / 7, y / 7, s + 36) + 0.2 * hash(x, y, s + 37) : 0), saga ? 2 : 5, 28),
  },
  pack = a => zlib.deflateSync(Buffer.from(a.buffer), { level: 9 }).toString('base64');
const o = { name, seed: +seed, n, size: g.size * K, h: pack(h), cover: pack(cover), soil: pack(soil), wood: pack(wood), wet: pack(wet), river: pack(river), ...ores };
fs.mkdirSync(here + '/lands', { recursive: true });
fs.writeFileSync(`${here}/lands/${name}.json`, JSON.stringify(o));
// the picture, three dots to 100 m, with its rivers
const S = saga ? 7 : 3,
  W = g.n * S,
  px = paint(g, S),
  dot = (x, y, r) => {
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < W && j < W && hypot(i - x, j - y) <= r) px.set([52, 116, 142], (j * W + i) * 4);
  };
for (const { q, line } of rivers(g, saga ? 0.12 : undefined))
  for (let k = 1; k < line.length; k++)
    for (let t = 0; t < 1; t += 0.12)
      dot((line[k - 1][0] * (1 - t) + line[k][0] * t) * S, (line[k - 1][1] * (1 - t) + line[k][1] * t) * S, min(3.2, 0.45 + 0.24 * Math.sqrt(q / LEAST(g))));
const rgb = Buffer.alloc(W * W * 3);
for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = px[i * 4 + c];
fs.writeFileSync(`/tmp/${name}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${W} 255\n`), rgb]));
console.log(name, n, 'squares of', o.size, 'm;', fs.statSync(`${here}/lands/${name}.json`).size >> 10, 'KB;', Object.entries(ores).map(([k, v]) => k + ' ' + v.length).join(', '), '; picture /tmp/' + name + '.ppm');

// The film's island as grown/ would have handed it over: what grows where, by its own height, slope, soil (green) and water that runs off (wet).
async function volcano() {
  const { Island } = await import(pathToFileURL(path.resolve(saga, 'saga/js/island.js')).href),
    g = new Island(+seed);
  for (const _ of g.run()) void _;
  const { n, h, sea, size, q, wet, green, brim, to } = g,
    N = n * n,
    F = () => new Float32Array(N);
  Object.assign(g, { ocean: new Uint8Array(N), cover: new Uint8Array(N), soil: F(), trees: F(), moist: F(), mm: F(), flat: F(), pool: new Uint8Array(N), dials: { wind: 270 } });
  const run = [0];
  g.ocean[0] = 1;
  while (run.length) {
    const i = run.pop();
    for (const d of [1, -1, n, -n]) if (i + d >= 0 && i + d < N && Math.abs(((i + d) % n) - (i % n)) < 2 && !g.ocean[i + d] && h[i + d] <= sea) ((g.ocean[i + d] = 1), run.push(i + d));
  }
  for (let i = 0; i < N; i++) {
    const x = i % n,
      y = (i / n) | 0,
      up = h[i] - sea,
      steep = x && y && x < n - 1 && y < n - 1 ? Math.hypot(h[i + 1] - h[i - 1], h[i + n] - h[i - n]) / 2 / size : 0,
      r = noise(x / 6, y / 6, 31) * 0.16 + noise(x / 2, y / 2, 32) * 0.08;
    g.flat[i] = brim[i];
    g.mm[i] = 1000 * wet[i];
    g.moist[i] = 0.35 + 0.5 * wet[i];
    if (g.ocean[i]) continue;
    if (brim[i] > h[i] + 1.5 && to[i] >= 0) {
      g.pool[i] = 1;
      g.cover[i] = COVER.lake;
      continue;
    }
    g.soil[i] = Math.min(1, green[i] * smooth(0.34, 0.08, steep) * smooth(900, 250, up) * (0.75 + 0.35 * smooth(0.02, 0.4, q[i])));
    const wood = (g.trees[i] = Math.max(0, green[i] * (0.35 + 1.1 * smooth(0.04, 0.3, steep) + 0.4 * smooth(0.5, 1.6, wet[i]) + 2 * r) * smooth(1300, 950, up)));
    g.cover[i] = steep > 0.95 || green[i] < 0.12 ? COVER.rock : up > 1080 + 500 * r ? COVER.heath : wood > 0.62 ? COVER.leaf : green[i] > 0.35 ? COVER.grass : COVER.steppe;
    g.trees[i] = Math.min(1, wood);
  }
  return g;
}
