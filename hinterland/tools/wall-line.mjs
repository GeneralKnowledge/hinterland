// Where the wall of each city would best run over the ground as it was before anybody levelled it, for `LAID` in js/wall.js:
//   node hinterland/tools/wall-line.mjs
// Straight stretches from corner to corner. Each metre costs something, each corner does, building on low ground does; a slope falling away outside
// saves, ground that rises outside costs. It never comes closer to the middle than 232 m, where the streets and houses end, and it crosses the
// four ways out at right angles there. To be run again, and its answer put into js/wall.js, if the land under a city is ever changed.
import { registerHooks } from 'node:module';
const root = new URL('../../', import.meta.url).href;
registerHooks({
  resolve: (s, c, next) =>
    /^(base|desert|ashlar|valley|weald)\//.test(s) ? { url: root + s, shortCircuit: true } : next(s, c),
});
const { CITIES } = await import('../js/lands.js'),
  { sample } = await import('../js/map.js'),
  { min, max, cos, sin, hypot, round, PI, floor } = Math,
  RAD = PI / 180,
  IN = 232,
  STEP = 3, // degrees between places where a corner may be
  DEEP = 21, // so many distances, 3 m apart
  cap = (v, a = 0, b = 1) => max(a, min(b, v));
for (const c of CITIES) {
  const y = c.y,
    { wide } = c;
  c.wide = 0; // the ground without the city
  const high = new Map(),
    H = (r, a) => {
      const i = (round(a / RAD / 2) + 180) % 180,
        j = round(r / 4),
        k = i * 1000 + j;
      let h = high.get(k);
      if (h === undefined)
        high.set(k, (h = sample(c.x + cos(i * 2 * RAD) * j * 4, c.z + sin(i * 2 * RAD) * j * 4, 0) - y));
      return h;
    },
    metre = (x, z) => {
      const r = hypot(x, z),
        a = Math.atan2(z, x) + 2 * PI,
        h = H(r, a);
      return max(
        0.25,
        1 + 0.05 * max(0, -h - 3) + 0.02 * max(0, h) - 1.1 * cap((h - H(r + 28, a)) / 5) + cap((H(r + 44, a) - h) / 8),
      ); // prettier-ignore
    },
    edge = (p, q) => {
      const dx = q[0] - p[0],
        dz = q[1] - p[1],
        l = hypot(dx, dz),
        u = cap(-(p[0] * dx + p[1] * dz) / (l * l));
      if (l < 34 || hypot(p[0] + dx * u, p[1] + dz * u) < IN - 0.01) return Infinity;
      let s = 0;
      const n = max(2, round(l / 12));
      for (let i = 0; i < n; i++) s += metre(p[0] + (dx * (i + 0.5)) / n, p[1] + (dz * (i + 0.5)) / n);
      return (s / n) * l + 13;
    },
    line = [];
  for (let g = 0; g < 4; g++) {
    const at = (r, d) => [cos((g * 90 + d) * RAD) * r, sin((g * 90 + d) * RAD) * r],
      N = [];
    // corners on the line through the gate come first and last, any others between
    for (let d = 6; d <= 84; d += STEP) {
      if (d <= 30) N.push({ d, p: at(IN / cos(d * RAD), d), from: at(IN, 0) });
      if (d >= 60) N.push({ d, p: at(IN / cos((90 - d) * RAD), d), to: at(IN, 90) });
      for (let j = 0; j < DEEP; j++) N.push({ d, p: at(IN + 1 + j * 3, d) });
    }
    let end = null;
    for (const [i, q] of N.entries()) {
      q.v = q.from ? edge(q.from, q.p) : Infinity;
      for (let k = 0; k < i; k++) {
        const o = N[k];
        if (o.d >= q.d || o.to || q.from || o.v === Infinity || q.d - o.d > 62) continue;
        const v = o.v + edge(o.p, q.p);
        if (v < q.v) [q.v, q.was] = [v, o];
      }
      if (q.to && q.v < Infinity) {
        const v = q.v + edge(q.p, q.to);
        if (!end || v < end.v) end = { v, q };
      }
    }
    const l = [];
    for (let q = end.q; q; q = q.was) l.unshift([round(q.p[0] * 10) / 10, round(q.p[1] * 10) / 10]);
    line.push(...l);
  }
  // how far the ground falls outside, every five degrees; below 0 it rises
  const fall = Array.from({ length: 72 }, (_, i) => {
    const a = i * 5 * RAD + 2 * PI;
    return round(-(H(284, a) + H(300, a) + H(316, a)) / 3);
  });
  c.wide = wide;
  console.log(
    `  ${c.id}: {\n    corners: ${JSON.stringify(line)},\n    fall: ${JSON.stringify(fall)},\n  },`,
  );
  console.error(line.map(p => `${floor((Math.atan2(p[1], p[0]) / RAD + 360) % 360)}°/${round(hypot(...p))}`).join(' ')); // prettier-ignore
}
