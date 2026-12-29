// Hands a grown land to the years of history/ (years.js), which let families look for a living on it, and says where towns and roads came about.
// Nothing here says where a town goes: it only tells what the ground is like, in the numbers history/land.js uses.
import { hash, noise } from 'base/random.js';
import { finish, LAND, STREAM, RIVER, LAKE, SEA } from 'history/land.js';
import { Years, crossings, STEAD, SOLO, SPAN } from 'history/years.js';
import { COVER } from './cover.js';
export { SPAN };

const { min, max, round } = Math,
  clamp = (v, a, b) => max(a, min(b, v)),
  // on paper everything is kept to so many steps, so that a kept world goes on exactly as it was
  neat = (a, k, top) => Float32Array.from(a, v => min(top, round(v * k) / k));

// What a boat is worth against walking 100 m on level ground: a loaded one with a landing at both ends costs a fifth of it (history/years.js).
export const BOATS = { row: 0.3, worn: 0.2, launch: 4.5, landing: 1 };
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
  land.boats = BOATS;
  // which lake of a square kilometre or more lies within 400 m
  const large = new Uint32Array(g.lakes.length + 1);
  land.lake = new Uint16Array(N);
  for (let i = 0; i < N; i++) if (pool[i] === 1 || pool[i] === 3) large[g.pool_[i]]++;
  for (let i = 0; i < N; i++) {
    if (!((pool[i] === 1 || pool[i] === 3) && large[g.pool_[i]] * (g.size / 1000) ** 2 >= 1)) continue;
    const x = i % n,
      y = (i / n) | 0;
    for (let b = max(0, y - 4); b <= min(n - 1, y + 4); b++) for (let a = max(0, x - 4); a <= min(n - 1, x + 4); a++) land.lake[b * n + a] ||= g.pool_[i];
  }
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
// Who goes by boat: { landings: the squares where boats lie, ways: [{ way, vol }] over water, share: how much of all trade crosses open water, of(id): the places one trades with that way,
// the most first, each { name, vol, water: how many squares of it are water, from, to: the squares of land where one gets in and out } }.
export function boats(y) {
  const l = [];
  let all = 0,
    over = 0;
  for (const k of y.links.values()) {
    all += k.vol;
    if (!k.vol) continue;
    const c = crossings(y.land, k.way);
    if (!c.length) continue;
    over += k.vol;
    const [[a], [b]] = c.reduce((p, q) => (q[0][1] > p[0][1] ? q : p)),
      A = k.way.indexOf(a),
      B = k.way.indexOf(b);
    if (A < 1 || B > k.way.length - 2) continue;
    let water = 0;
    for (let i = A; i <= B + 1; i++) water += Math.abs(k.way[i] - k.way[i - 1]) === 1 || Math.abs(k.way[i] - k.way[i - 1]) === y.land.n ? 1 : 1.414;
    l.push({ a: k.a, b: k.b, vol: k.vol, way: k.way, water, from: k.way[A - 1], to: k.way[B + 1] });
  }
  l.sort((p, q) => q.vol - p.vol);
  // two places share most of their way with others: each stretch is given once, with all that goes over it
  const ways = new Map();
  for (const k of l) {
    const way = k.way.slice(k.way.indexOf(k.from), k.way.lastIndexOf(k.to) + 1),
      id = Math.min(k.from, k.to) * 1e6 + Math.max(k.from, k.to);
    if (ways.has(id)) ways.get(id).vol += k.vol;
    else ways.set(id, { way, vol: k.vol });
  }
  return {
    landings: y.s.things.filter(t => t?.kind === 'landing' && t.end === null).map(t => t.cell),
    ways: [...ways.values()].filter(k => k.vol > 3),
    share: over / (all || 1),
    of: id => l.filter(k => k.a === id || k.b === id).map(k => ({ ...k, name: y.s.places[k.a === id ? k.b : k.a].name })),
  };
}
// How long the way on foot is, in squares, without getting into a boat. null: there is none, or it is very long.
export function onFoot(land, from, to, most = 90000) {
  const { n, kind } = land,
    d = new Map([[from, 0]]),
    pails = [[from]];
  for (let k = 0; k < pails.length && d.size < most; k++)
    for (const i of pails[k] ?? []) {
      const at = d.get(i);
      if (Math.floor(at) !== k) continue; // a shorter way was found since
      if (i === to) return at;
      const x = i % n;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { // prettier-ignore
        const j = i + a + b * n;
        if (x + a < 0 || x + a >= n || j < 0 || j >= n * n || kind[j] >= LAKE) continue;
        const v = at + (a && b ? 1.4143 : 1);
        if (v < (d.get(j) ?? 1e9) - 1e-9) {
          d.set(j, v);
          (pails[Math.floor(v)] ??= []).push(j);
        }
      }
    }
  return null;
}
