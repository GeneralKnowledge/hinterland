// Many lands with the same dials, one line each: node grown/tools/many.mjs from to ['{"rain":0.5}'] [km across]
import '../tests/hooks.mjs';
const { whole } = await import('grown/js/ground.js'),
  [, , from = 1, to = 6, dials = '{}', km = 25] = process.argv,
  pc = v => (v * 100).toFixed(0).padStart(3);
for (let seed = +from; seed <= +to; seed++) {
  const g = whole(seed, JSON.parse(dials), +km),
    s = g.shares(),
    acre = (g.size / 1000) ** 2,
    of = f => g.lakes.filter(f).map(l => l.all.filter(c => g.pool[c] === 1 || g.pool[c] === 3).length * acre).filter(a => a >= 1).sort((a, b) => b - a),
    lake = of(l => l.runs),
    salt = of(l => !l.runs);
  console.log(String(seed).padStart(3), `forest ${pc(s.leaf + s.pine)}  grass ${pc(s.grass)}  steppe ${pc(s.steppe)}  desert ${pc(s.sand + s.stone + s.salt)}  marsh ${pc(s.marsh)}  high ${pc(s.rock + s.snow + s.heath)}  sea ${pc(s.sea)}  lakes over 1 km² ${lake.length}, largest ${(lake[0] ?? 0).toFixed(0)}; salt ${salt.length}, largest ${(salt[0] ?? 0).toFixed(0)}  river ${g.q.reduce((a, b) => Math.max(a, b)).toFixed(1)} m³/s  top ${Math.round(g.h.reduce((a, b) => Math.max(a, b)))} m`);
}
