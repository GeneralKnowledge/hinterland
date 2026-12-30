// Keeps Hinterland's island as data, so that nobody has to grow it again: node grown/tools/keep.mjs [seed=2]
// Writes hinterland/isle/land.bin (the land in squares of 100 m, packed) and hinterland/isle/isle.json (its size, its towns after 150 years and the
// ways between them). hinterland/js/isle/kept.js reads them. About half a minute.
import '../tests/hooks.mjs';
import fs from 'node:fs';
import zlib from 'node:zlib';
const { whole } = await import('grown/js/ground.js'),
  { COVER } = await import('grown/js/cover.js'),
  { HINTERLAND } = await import('grown/js/presets.js'),
  { begin, places, roads, SPAN } = await import('grown/js/people.js'),
  { smooth } = await import('base/random.js'),
  seed = +(process.argv[2] ?? 2),
  g = whole(seed, HINTERLAND, 60),
  { n, size } = g,
  N = n * n,
  { min, max, round, log, hypot } = Math;

// How the layers are kept: `per` steps to one; each value as the difference from the one before it, which packs well.
const LAYERS = [],
  layer = (name, bytes, per, f) => {
    const a = bytes === 2 ? new Int16Array(N) : new Uint8Array(N);
    for (let i = 0, was = 0; i < N; i++) {
      const v = round(f(i) * per);
      a[i] = v - was;
      was = v;
    }
    LAYERS.push({ name, bytes, per, data: Buffer.from(a.buffer) });
  };
const wet = i => (g.ocean[i] ? 1 : g.pool[i] === 1 || g.pool[i] === 3 ? 2 : 0),
  blur = (A, r) => {
    // the mean of a square round about, twice, so that nothing has corners
    let a = Float32Array.from(A);
    for (let k = 0; k < 2; k++)
      for (const [step, line] of [
        [1, n],
        [n, 1],
      ]) {
        const b = new Float32Array(N);
        for (let l = 0; l < n; l++)
          for (let i = 0; i < n; i++) {
            let s = 0;
            for (let q = -r; q <= r; q++) s += a[l * line + max(0, min(n - 1, i + q)) * step];
            b[l * line + i * step] = s / (2 * r + 1);
          }
        a = b;
      }
    return a;
  };
const arid = blur(Float32Array.from({ length: N }, (_, i) => (g.ocean[i] ? 0 : g.cover[i] === COVER.sand || g.cover[i] === COVER.stone || g.cover[i] === COVER.salt ? 1 : g.cover[i] === COVER.steppe ? 0.8 : 0)), 5), // prettier-ignore
  land = blur(
    Float32Array.from({ length: N }, (_, i) => (g.ocean[i] ? 0 : 1)),
    5,
  ),
  high = blur(
    Float32Array.from(g.h, v => max(0, v)),
    6,
  ),
  rough = blur(Float32Array.from(g.steep), 5),
  sand = blur(
    Float32Array.from({ length: N }, (_, i) => +(g.cover[i] === COVER.sand)),
    7,
  );
// Metres to the edge of the sea, less than 0 in it.
const shore = new Float32Array(N).fill(1e9);
for (let j = 0; j < n; j++)
  for (let i = 0; i < n; i++) {
    const k = j * n + i,
      own = g.ocean[k];
    for (let b = -11; b <= 11; b++)
      for (let a = -11; a <= 11; a++) {
        const x = i + a,
          y = j + b;
        if (x < 0 || y < 0 || x >= n || y >= n || g.ocean[y * n + x] === own) continue;
        shore[k] = min(shore[k], hypot(a, b) * size - size / 2);
      }
    shore[k] = min(1000, shore[k]) * (own ? -1 : 1);
  }
layer('h', 2, 10, i => g.h[i] - g.sea);
layer('flat', 2, 10, i => (g.q[i] >= 0.015 || wet(i) === 2 ? g.flat[i] - g.h[i] : 0));
layer('q', 1, 14, i => max(0, log(max(1e-9, g.q[i]) / 0.015) + 1)); // m³/s: 0 none, 1 the least brook there is
layer('to', 1, 1, i => { const d = g.dirs.indexOf(g.to[i] - i); return g.to[i] < 0 ? 0 : d + 1; }); // prettier-ignore
layer('wet', 1, 1, wet);
layer('shore', 2, 0.25, i => shore[i]);
layer('trees', 1, 100, i => (wet(i) ? 0 : g.trees[i]));
layer('moist', 1, 100, i => min(2.5, g.moist[i]));
layer('stone', 1, 4, i => (g.cover[i] === COVER.stone ? 0.5 : g.cover[i] === COVER.rock ? 0.75 : 0));
layer('marsh', 1, 1, i => +(g.cover[i] === COVER.marsh));
// Which of the four sorts of country it is: dry where people live, the empty sand, high mountains. What is left is forest.
const dryness = i => smooth(0.3, 0.6, arid[i] / max(0.05, land[i])),
  mountain = i => smooth(230, 400, high[i]) * smooth(0.1, 0.2, rough[i]);
layer('dry', 1, 200, i => dryness(i) * (1 - mountain(i)));
layer('sand', 1, 200, i => smooth(0.6, 0.85, sand[i]) * dryness(i) * (1 - mountain(i)));
layer('high', 1, 200, mountain);

const y = begin(g);
for (let i = 0; i < SPAN; i++) y.step();
const step = [1, n, n + 1, n - 1],
  out = {
    seed,
    n,
    size,
    dirs: g.dirs,
    wind: g.dials.wind, // prettier-ignore
    layers: LAYERS.map(({ name, bytes, per }) => ({ name, bytes, per })),
    towns: places(y.s).map(p => [p.id, p.at, p.name, p.n, p.small ? 1 : 0, p.since]),
    ways: [...roads(y.film)].filter(([, v]) => v >= 1).map(([e, v]) => [e >> 2, (e >> 2) + step[e & 3], v]), // prettier-ignore
  };
fs.mkdirSync('hinterland/isle', { recursive: true });
const pack = zlib.gzipSync(Buffer.concat(LAYERS.map(l => l.data)), { level: 9 });
fs.writeFileSync('hinterland/isle/land.bin', pack);
fs.writeFileSync('hinterland/isle/isle.json', JSON.stringify(out));
console.log(
  `land ${Math.round(pack.length / 1024)} kB, towns and ways ${Math.round(JSON.stringify(out).length / 1024)} kB, ${out.towns.length} places, ${out.ways.length} pieces of way`,
);
const share = f => { let s = 0, a = 0; for (let i = 0; i < N; i++) if (!g.ocean[i]) (a++, (s += f(i))); return Math.round((100 * s) / a); }; // prettier-ignore
console.log(
  `dry ${share(i => dryness(i) * (1 - mountain(i)))}%, of it empty sand ${share(i => smooth(0.6, 0.85, sand[i]) * dryness(i) * (1 - mountain(i)))}%, high ${share(mountain)}%`,
);
// towns with the sea to their west, for the harbour
for (const p of places(y.s).filter(p => p.n > 60 && !p.small)) {
  const w = [...Array(14).keys()].find(a => g.ocean[p.at - a]);
  if (w === undefined) continue;
  let ok = 0;
  for (let b = -5; b <= 5; b++) ok += g.ocean[p.at - w - 3 + b * n] && !g.ocean[p.at + 4 + b * n];
  console.log(
    `west sea: ${p.name} ${p.n} at ${p.at % n},${(p.at / n) | 0}, ${w} squares, ${ok} of 11, up ${(g.h[p.at] - g.sea).toFixed(0)} m`,
  );
}
