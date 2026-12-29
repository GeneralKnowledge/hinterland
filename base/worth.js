// What a spot is worth to somebody who looks for a place to stay: a household, an inn, a village, the first people of a city. Nobody is told where to
// settle. A spot near fresh water, on dry and fairly level ground, where ways meet, and with a neighbour who has something to sell, is simply better
// than another, and whoever comes takes the best they can find. The same rule for all; what each cares for is in `cares`.
// No drawing and no state here: land = {
//   height(x, z), wet(x, z): how much of a marsh it is there, 0 to 1 (both needed)
//   water(x, z): metres to fresh water, road(x, z): metres to the nearest way, or Infinity,
//   forks: [{ x, z, n }] where ways meet, n of them,
//   near: [{ x, z, gives }] who lives thereabouts already, gives: 'fish', 'game', 'grain', ... or nothing }
const CARES = { water: 1, dry: 1, level: 0.8, road: 0.6, fork: 0.8, food: 0.6, alone: 0 };
const bump = (d, from, to, end) =>
  d < from ? d / from : d < to ? 1 : Math.max(0, 1 - (d - to) / (end - to));

// { v, why }: how good it is, and what for: { water, dry, level, road, fork, food, alone }, each 0 to 1 as far as it speaks for the place, and
// `from`, the neighbours it would live off. r: how much room it takes. A spot in the water or in a bog is worth nothing: v is -Infinity.
export function worth(x, z, land, { r = 30, cares = {}, apart = 0 } = {}) {
  const c = { ...CARES, ...cares },
    y = land.height(x, z),
    ring = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [x + r * Math.cos(i * 0.7854), z + r * Math.sin(i * 0.7854)]),
    drink = land.water?.(x, z) ?? Infinity,
    way = land.road?.(x, z) ?? Infinity,
    bog = Math.max(land.wet(x, z), ...ring.map(q => land.wet(...q)));
  if (land.wet(x, z) > 0.5 || drink < r * 0.35) return { v: -Infinity, why: {}, from: [] };
  const far = o => Math.hypot(o.x - x, o.z - z),
    near = (land.near ?? []).map(o => ({ o, d: far(o) })).sort((a, b) => a.d - b.d);
  if (near.length && near[0].d < apart) return { v: -Infinity, why: {}, from: [] };
  const kinds = new Set(),
    from = near.filter(({ o, d }) => o.gives && d < 900 && !kinds.has(o.gives) && kinds.add(o.gives)); // of each the nearest
  const why = {
    water: bump(drink, r * 0.8, r + 90, 600),
    dry: 1 - bog,
    level: Math.max(0, 1 - Math.max(...ring.map(q => Math.abs(land.height(...q) - y))) / (0.16 * r)),
    road: bump(way, r * 0.3, r + 25, 400),
    fork: Math.max(0, ...(land.forks ?? []).map(o => Math.exp(-((far(o) / (r + 110)) ** 2)) * Math.min(1, ((o.n ?? 3) - 1) / 3))), // prettier-ignore
    food: 1 - from.reduce((n, { d }) => n * (1 - 0.65 * Math.exp(-d / 350)), 1),
    alone: near.length ? Math.min(1, near[0].d / 900) : 1,
  };
  return { v: Object.keys(why).reduce((n, k) => n + c[k] * why[k], 0), why, from: from.map(q => q.o) };
}
// The best of many spots, tried one after another: { x, z, v, why, from }, or null where nobody could live. at(i): the spot to look at next, [x, z].
export function choose(n, at, land, how) {
  let best = null;
  for (let i = 0; i < n; i++) {
    const [x, z] = at(i),
      w = worth(x, z, land, how);
    if (w.v > (best?.v ?? -1e9)) best = { x, z, ...w };
  }
  return best;
}
// The places of a stretch of land, one after another, each where it is best to live once the earlier ones are there. spots: [[x, z, luck]], where
// they may stand; luck: what no rule knows, added to the worth. land.ways: [[[x, z], ...], ...], the ways people walked before anybody stayed:
// where two of them meet is a fork, and whoever comes first takes the best of it. Nobody settles nearer than
// `apart` to somebody else. good: what is not worth that much stays empty.
export function settle(want, spots, land, { r = 45, apart = 640, cares = {}, good = -Infinity } = {}) {
  const list = [],
    path = (land.ways ?? []).flat(),
    forks = [...(land.forks ?? [])];
  (land.ways ?? []).forEach((a, i) => {
    for (const b of land.ways.slice(i + 1)) {
      let e = 60;
      let hit = null;
      for (const p of a)
        for (const q of b) {
          const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (d < e) [e, hit] = [d, p];
        }
      if (hit) forks.push({ x: hit[0], z: hit[1], n: 4 });
    }
  });
  const road = (x, z) => path.reduce((m, q) => Math.min(m, Math.hypot(q[0] - x, q[1] - z)), Infinity),
    seen = spots.map(([x, z, luck]) => {
      const w = worth(x, z, { ...land, forks, road }, { r, cares });
      return { x, z, ...w, v: w.v + luck };
    });
  while (list.length < want) {
    let best = null;
    for (const q of seen)
      if (
        q.v > good &&
        q.v > (best?.v ?? -Infinity) &&
        list.every(p => Math.hypot(p.x - q.x, p.z - q.z) > apart)
      )
        best = q;
    if (!best) break;
    list.push({ ...best });
  }
  return list;
}
// What a place lives by, strongest first, for whoever asks why it is here at all.
export const reasons = why =>
  Object.entries(why).filter(([k, v]) => v > 0.45 && !['dry', 'level', 'alone'].includes(k)).sort((a, b) => b[1] - a[1]).map(([k]) => k); // prettier-ignore

// How many households such a place feeds, from few to many: each reason to be there brings some, and it is seldom quite what one would think.
export const households = (why, few, many, luck) => {
  const v =
    0.3 * (why.water ?? 0) +
    0.3 * (why.fork ?? 0) +
    0.2 * (why.road ?? 0) +
    0.2 * (why.food ?? 0) +
    0.3 * (luck - 0.5);
  return Math.round(few + (many - few) * Math.max(0, Math.min(1, 1.15 * v)));
};
