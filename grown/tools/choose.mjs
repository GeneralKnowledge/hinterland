// Which island would make a good Hinterland: a line of numbers for each seed, and with a folder also a picture with its towns (binary ppm).
//   node grown/tools/choose.mjs from to [folder]      # about half a minute a seed at 60 km
// Wanted: a large town in the dry country and one in the forest, neither beside the other, a town by the sea, lakes, a high range, few empty regions.
import '../tests/hooks.mjs';
import fs from 'node:fs';
const { whole } = await import('grown/js/ground.js'),
  { paint, rivers, LEAST } = await import('grown/js/paint.js'),
  { COVER } = await import('grown/js/cover.js'),
  { begin, places, SPAN } = await import('grown/js/people.js'),
  [, , from = 1, to = 1, folder] = process.argv,
  { HINTERLAND } = await import('grown/js/presets.js'),
  S = 2,
  apart = (g, a, b) => (Math.hypot((a % g.n) - (b % g.n), ((a / g.n) | 0) - ((b / g.n) | 0)) * g.size) / 1000;
for (let seed = +from; seed <= +to; seed++) {
  const g = whole(seed, HINTERLAND, 60),
    { n } = g,
    y = begin(g);
  for (let i = 0; i < SPAN; i++) y.step();
  const all = places(y.s),
    towns = all.filter(p => !p.small),
    // the share of a kind of country within 3 km of a place
    round = (at, good) => {
      let v = 0,
        k = 0;
      for (let b = -30; b <= 30; b += 3)
        for (let a = -30; a <= 30; a += 3) {
          const c = (at % n) + a,
            d = ((at / n) | 0) + b;
          if (c < 0 || d < 0 || c >= n || d >= n) continue;
          k++;
          v += good(d * n + c);
        }
      return v / k;
    },
    dry = towns.filter(
      p =>
        round(
          p.at,
          i => g.cover[i] === COVER.sand || g.cover[i] === COVER.steppe || g.cover[i] === COVER.stone,
        ) > 0.45,
    ),
    wood = towns.filter(p => round(p.at, i => !g.ocean[i] && g.trees[i] > 0.4) > 0.35 && !dry.includes(p)),
    sea = towns.filter(p =>
      [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].some(a => g.ocean[p.at + a] || g.ocean[p.at + a * n]),
    ),
    sizes = l =>
      l
        .slice(0, 3)
        .map(p => p.n)
        .join(' '),
    lakes = g.lakes
      .map(l => l.all.filter(c => g.pool[c] === 1).length * (g.size / 1000) ** 2)
      .filter(a => a > 0.5)
      .sort((a, b) => b - a),
    s = g.shares();
  console.log(
    `${seed}: people ${all.reduce((a, p) => a + p.n, 0)}, dry ${sizes(dry)}, forest ${sizes(wood)}, ${dry[0] && wood[0] ? apart(g, dry[0].at, wood[0].at).toFixed(0) : '-'} km between, sea ${sizes(sea)}, ` +
      `lakes ${lakes.length} (${lakes.slice(0, 3).map(a => a.toFixed(0)).join(' ')} km²), top ${Math.round(g.h.reduce((a, b) => Math.max(a, b)) - g.sea)} m, ` +
      Object.entries(s).filter(e => e[1] > 0.03).map(([k, v]) => `${k} ${Math.round(v * 100)}`).join(' '), // prettier-ignore
  );
  if (!folder) continue;
  const px = paint(g, S),
    W = n * S,
    dot = (x, y, r, c) => {
      for (let j = Math.floor(y - r); j <= y + r; j++)
        for (let i = Math.floor(x - r); i <= x + r; i++)
          if (i >= 0 && j >= 0 && i < W && j < W && Math.hypot(i - x, j - y) <= r) px.set(c, (j * W + i) * 4);
    },
    b = Buffer.alloc(W * W * 3);
  for (const { q, line } of rivers(g))
    for (let k = 1; k < line.length; k++)
      for (let t = 0; t < 1; t += 0.12) dot((line[k - 1][0] * (1 - t) + line[k][0] * t) * S, (line[k - 1][1] * (1 - t) + line[k][1] * t) * S, Math.min(3, 0.45 + 0.22 * Math.sqrt(q / LEAST(g))), [40, 104, 132]); // prettier-ignore
  for (const p of towns) {
    const at = [((p.at % n) + 0.5) * S, (((p.at / n) | 0) + 0.5) * S],
      great = p === dry[0] || p === wood[0] || p === sea.find(q => q !== dry[0] && q !== wood[0]);
    dot(...at, (great ? 7 : 1.5) + Math.sqrt(p.n) / 9, [30, 22, 18]);
    dot(
      ...at,
      (great ? 5 : 0.6) + Math.sqrt(p.n) / 9,
      p === dry[0]
        ? [255, 196, 60]
        : p === wood[0]
          ? [255, 90, 60]
          : great
            ? [120, 220, 255]
            : [250, 244, 230],
    );
  }
  for (let i = 0; i < W * W; i++) for (let c = 0; c < 3; c++) b[i * 3 + c] = px[i * 4 + c];
  fs.writeFileSync(`${folder}/${seed}.ppm`, Buffer.concat([Buffer.from(`P6 ${W} ${W} 255\n`), b]));
}
