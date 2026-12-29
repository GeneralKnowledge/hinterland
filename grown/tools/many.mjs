// Many lands with the same dials, one line each: node grown/tools/many.mjs from to ['{"rain":0.5}']
import '../tests/hooks.mjs';
const { Ground, STEPS } = await import('grown/js/ground.js'),
  [, , from = 1, to = 6, dials = '{}'] = process.argv,
  pc = v => (v * 100).toFixed(0).padStart(3);
for (let seed = +from; seed <= +to; seed++) {
  const g = new Ground(seed, JSON.parse(dials));
  for (let i = 0; i < STEPS; i++) g.grow();
  const s = g.settle().shares(),
    lake = g.cover.reduce((a, c, i) => (c === 1 ? [...a, i] : a), []),
    at = lake.length ? lake[lake.length >> 1] : 0;
  console.log(String(seed).padStart(3), `forest ${pc(s.leaf + s.pine)}  grass ${pc(s.grass)}  steppe ${pc(s.steppe)}  desert ${pc(s.sand + s.stone + s.salt)}  marsh ${pc(s.marsh)}  high ${pc(s.rock + s.snow + s.heath)}  sea ${pc(s.sea)}  lakes ${lake.length} squares at ${at % g.n},${(at / g.n) | 0}  top ${Math.round(g.h.reduce((a, b) => Math.max(a, b)))} m`);
}
