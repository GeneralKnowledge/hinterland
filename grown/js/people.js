// Hands a grown land to the years of history/ (years.js), which let families look for a living on it, and says where towns and roads came about.
// Nothing here says where a town goes: it only tells what the ground is like, in the numbers history/land.js uses.
import { hash, noise } from 'base/random.js';
import { finish, LAND, STREAM, RIVER, LAKE, SEA } from 'history/land.js';
import { Years, STEAD, SOLO, SPAN } from 'history/years.js';
import { COVER } from './cover.js';
export { SPAN };

const { min, max, round } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  // on paper everything is kept to so many steps, so that a kept world goes on exactly as it was
  neat = (a, k, top) => Float32Array.from(a, v => min(top, round(v * k) / k));

export function forYears(g) {
  const { n, sea, ocean, pool, cover, q, to, mm, moist, trees, soil, steep, seed } = g,
    N = n * n,
    s = seed * 7,
    h = Float32Array.from(g.h, v => v - sea),
    kind = Uint8Array.from(h, (v, i) => (ocean[i] || pool[i] === 3 ? SEA : pool[i] === 1 ? LAKE : q[i] > 0.15 ? RIVER : q[i] > 0.015 ? STREAM : LAND)),
    flow = Float32Array.from(q, v => v * 3500), // it counts squares that rain falls on
    rain = neat(moist.map((m, i) => clamp(min(m, mm[i] / 700) * 0.8, 0.03, 1.3)), 190, 1.3),
    ford = neat(q.map((v, i) => (kind[i] === RIVER ? clamp(4 - 6 * noise((i % n) / 3.1, i / n / 3.1, s + 30) + 2 * v, 1.2, 9) : 0)), 25, 9),
    land = { seed, n, sea: [0, 1], h: neat(h, 4, 1e9), kind, flow, to: Int32Array.from(to, (t, i) => (kind[i] === SEA ? -1 : t)), rain, soil: neat(soil, 250, 1), wood: neat(trees.map(t => (t < 0.12 ? 0 : t)), 250, 1), ford }; // prettier-ignore
  // What lies in the ground, by where such things are found: ore where hard beds were lifted and cut open, building stone on dry slopes, salt by a dry
  // shore or on the bed of a lake that dried out.
  const best = (score, many, apart) => {
      const l = [];
      for (let i = 0; i < N; i++) {
        const x = i % n,
          y = (i / n) | 0;
        if (x < 6 || y < 6 || x > n - 7 || y > n - 7 || kind[i] !== LAND) continue;
        const v = score(i, x, y);
        if (v > 0) l.push([v, i]);
      }
      l.sort((a, b) => b[0] - a[0] || a[1] - b[1]);
      const o = [];
      for (const [, i] of l) {
        if (o.length >= many) break;
        if (o.every(j => Math.hypot((j % n) - (i % n), ((j / n) | 0) - ((i / n) | 0)) > apart)) o.push(i);
      }
      return o;
    },
    slope = i => steep[i] > 0.03 && steep[i] < 0.16 && h[i] < 420,
    shore = i => g.dirs.some(d => kind[i + d] === SEA);
  land.iron = best((i, x, y) => (slope(i) && h[i] > 60 ? noise(x / 9, y / 9, s + 31) + 0.2 * hash(x, y, s + 32) - 0.35 : 0), 4, 25);
  land.stone = best((i, x, y) => (slope(i) && h[i] > 35 ? noise(x / 8, y / 8, s + 33) + 0.2 * hash(x, y, s + 34) - 0.2 : 0), 7, 22);
  land.salt = best((i, x, y) => ((shore(i) && moist[i] < 0.8) || cover[i] === COVER.salt ? 1.4 - moist[i] + 0.3 * hash(x, y, s + 35) : 0), 3, 40);
  return finish(land);
}
export const begin = (g, past = g.seed) => new Years({ seed: g.seed, past, land: forYears(g), size: g.n });

// The places that stand in a year, the largest first: { at, name, n, why, folk }. Farmhouses and houses alone in the wood have `small`.
export function places(s) {
  return s.places
    .filter(p => p && p.end === null)
    .map(p => ({ id: p.id, at: p.at, name: p.name, n: p.rows.at(-1)[0], small: STEAD(p) || SOLO(p), why: p.why, since: p.since }))
    .sort((a, b) => b.n - a.n || a.id - b.id);
}
// Roads as they are worn, 1 to 3, by the edge they run along (history/years.js, shot.roads).
export function roads(film, had = new Map()) {
  for (const f of film) for (let k = 0; k < f.roads.length; k += 2) f.roads[k + 1] ? had.set(f.roads[k], f.roads[k + 1]) : had.delete(f.roads[k]);
  return had;
}
