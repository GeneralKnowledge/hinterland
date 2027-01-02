// Where roads meet far from any town, or lead past fresh water and somebody with fish or deer to sell, and one could live off that: the houses beside the road
// (base/inns.js). Only where, and how the ground is there; roads.js asks once, when the net is known, and the ground asks here ever after (map.js).
// Which spot is good is base/worth.js, how the houses stand round the yard there is base/innplan.js, and wayside.js builds it all.
import { noise, smooth, lerp, hash } from 'base/random.js';
import { worth } from 'base/worth.js';
import { lay, from, along, WAYS, BARNS } from 'base/innplan.js';
import { meresNear, brook } from 'weald/js/shire.js';
import { LAKE, shares, ERG, ASHLAR } from './lands.js';
import { loneNear } from './lone.js';

const LONELY = 280, // so far from any village or farm
  APART = 700, // and from each other
  SHUN = 21, // the middle of the yard is at least so far from any road
  GIVES = { fish: 'fish', hunt: 'game' },
  CARES = { fork: 1.4, road: 0.5, water: 1.3, food: 1.6, level: 1 },
  // what people call it, from what they get there
  NAMES = {
    first: ['The Halfway House'],
    sand: ['The Last Candle', 'The Dry Boot'],
    fish: ['The Smoking Trout', 'The Wet Dog'],
    game: ['The Nine Antlers', 'The Hung Stag'],
    road: ['The Third Road', 'The Loud Goose', 'The Bent Nail'],
  };
// { id, at, name, first, x, z, y, yaw, gate: [x, z] by the road, k, sand, plan: innplan.js's, walls and floors:
// which of innyard.js's its taproom has, not what the others have, gives: { fish, game }: which of those who live by themselves
//   (lone.js) is near enough to sell her some, why: worth.js's }
export const inns = [];
const D = (a, b, x, z) => Math.hypot(a - x, b - z);
// Metres to the nearest fresh water.
export const fresh = (x, z) =>
  Math.min(
    D(LAKE.x, LAKE.z, x, z) - LAKE.r,
    brook(x, z)?.d ?? Infinity,
    ...meresNear(x, z, 700).map(m => D(m.x, m.z, x, z) - m.r),
  );

// How many of the ways between a place and a city lead through each point of the net: [{ id, at: [x, z], use, n: how many ways meet }], the busiest first.
function forks(nodes, roads) {
  const ends = {},
    at = {},
    use = {};
  for (const r of roads) {
    const l = r.way.reduce((v, q, i) => v + (i ? D(...q, ...r.way[i - 1]) : 0), 0);
    (ends[r.a] ??= []).push([r.b, l]);
    (ends[r.b] ??= []).push([r.a, l]);
    at[r.a] ??= r.way[0];
    at[r.b] ??= r.way.at(-1);
  }
  for (const c of nodes.filter(n => n.kind === 'city')) {
    const far = { [c.id]: 0 },
      by = {},
      todo = [c.id];
    while (todo.length) {
      todo.sort((a, b) => far[b] - far[a]);
      const n = todo.pop();
      for (const [o, l] of ends[n] ?? [])
        if (far[n] + l < (far[o] ?? 1e9)) {
          far[o] = far[n] + l;
          by[o] = n;
          if (!todo.includes(o)) todo.push(o);
        }
    }
    for (const n of nodes)
      for (let q = by[n.id]; q; q = by[q]) use[q] = (use[q] ?? 0) + (n.kind === 'farm' ? 1 : 4);
  }
  return Object.keys(use)
    .filter(id => new Set(ends[id].map(e => e[0])).size > 1 && !nodes.some(n => n.id === id))
    .map(id => ({ id, at: at[id], use: use[id], n: new Set(ends[id].map(e => e[0])).size }))
    .sort((a, b) => b.use - a.use);
}
// ask: { ground, water, free(x, z): whether nothing else has the place }
export function settle(nodes, roads, ask) {
  inns.length = 0;
  const wet = (x, z) => ask.water(x, z) > ask.ground(x, z) - 0.4,
    all = [];
  for (const f of forks(nodes, roads)) {
    const [fx, fz] = f.at;
    if (nodes.some(n => D(n.x, n.z, fx, fz) < LONELY)) continue;
    const near = roads.flatMap(r => r.way.slice(1).map((q, i) => [...r.way[i], ...q])).filter(s => along(s, fx, fz) < 260), // prettier-ignore
      off = (x, z) => near.reduce((d, s) => Math.min(d, along(s, x, z)), 999),
      land = {
        height: ask.ground,
        wet: (x, z) => (wet(x, z) ? 1 : 0),
        water: fresh,
        road: off,
        forks: [{ x: fx, z: fz, n: f.n }],
        near: loneNear(fx, fz, 1000).map(o => ({ x: o.x, z: o.z, gives: GIVES[o.kind], o })),
      },
      spots = [];
    for (let i = 0; i < 150; i++) {
      const a = 2.4 * i,
        d = 24 + 0.55 * i,
        x = fx + Math.cos(a) * d,
        z = fz + Math.sin(a) * d;
      if (off(x, z) < SHUN || !ask.free(x, z)) continue;
      const w = worth(x, z, land, { r: 17, cares: CARES, apart: 60 });
      if (!(w.v > 0)) continue;
      // a house on the ridge of a dune is no house for long
      const y = ask.ground(x, z);
      let fall = 0;
      for (let q = 0; q < 8; q++) fall = Math.max(fall, Math.abs(ask.ground(x + 34 * Math.cos(q * 0.785), z + 34 * Math.sin(q * 0.785)) - y)); // prettier-ignore
      spots.push({ x, z, ...w, v: w.v - 0.22 * Math.max(0, fall - 2) });
    }
    spots.sort((a, b) => b.v - a.v);
    if (spots.length) all.push({ f, off, near, spots, v: spots[0].v + 0.8 * Math.log(f.use) });
  }
  // the best place first; nobody opens one within sight of another's
  for (const { f, near, spots } of all.sort((a, b) => b.v - a.v)) {
    const [fx, fz] = f.at;
    if (inns.some(o => D(o.x, o.z, fx, fz) < APART)) continue;
    for (const { x, z, why, from: who } of spots.slice(0, 30)) {
      const y = ask.ground(x, z),
        yaw = Math.atan2(x - fx, z - fz), // the road is towards -z
        c = Math.cos(yaw),
        s = Math.sin(yaw),
        to = (u, v) => [x + u * c + v * s, z - u * s + v * c],
        back = (X, Z) => [(X - x) * c - (Z - z) * s, (X - x) * s + (Z - z) * c],
        k = hash(Math.round(x), Math.round(z), 1981),
        land = shares(x, z),
        dry = land[ERG] + land[ASHLAR] > 0.5,
        plan = lay({
          k,
          gate: back(fx, fz),
          roads: near.map(([a, b, p, q]) => [...back(a, b), ...back(p, q)]),
          rise: (u, v) => ask.ground(...to(u, v)) - y,
          wet: (u, v) => wet(...to(u, v)),
          free: (u, v) => ask.free(...to(u, v)),
          sand: dry,
          floors: inns.length % 2 ? 2 : 1,
          not: { way: inns.slice(-WAYS.length + 1).map(o => o.plan.way), barn: inns.slice(-BARNS.length + 1).map(o => o.plan.barn) }, // prettier-ignore
        });
      if (!plan) continue;
      const gives = who.map(o => o.gives),
        named = k => (NAMES[k].find(n => !inns.some(o => o.name === n)) ?? "The Road House"); // prettier-ignore
      inns.push({
        id: 'inn ' + f.id,
        at: f.id,
        name: named(!inns.length ? 'first' : dry ? 'sand' : (gives[0] ?? 'road')),
        first: !inns.length,
        old: 2 + Math.floor(9 * hash(Math.round(x), Math.round(z), 1989)), // years it has stood when the world begins
        x,
        z,
        y,
        yaw,
        gate: [fx, fz],
        k,
        sand: dry,
        plan,
        walls: [0, 1, 2, 3].map(i => [hash(i, Math.round(x), 1994) + inns.filter(o => o.sand === dry && o.walls === i).length, i]).sort((a, b) => a[0] - b[0])[0][1], // prettier-ignore
        floors: inns.length % 2 ? 2 : 1,
        gives: Object.fromEntries(who.map(({ o, gives }) => [gives, o])),
        why,
      });
      break;
    }
  }
  // the least of them is only a good place so far: somebody has to come and see that
  if (inns.length > 1) delete inns.at(-1).old;
  return inns;
}
const near = (o, x, z, by) => Math.abs(o.x - x) < by && Math.abs(o.z - z) < by;
const local = (o, x, z) => {
  const c = (o.c ??= Math.cos(o.yaw)),
    s = (o.s ??= Math.sin(o.yaw));
  return [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c];
};
// How far a place in the yard's own frame is from the middle, the houses and the ways between them; and from the nearest floor alone.
function reach({ plan: { houses, spokes } }, u, v) {
  let yard = Math.hypot(u, v) - 9,
    way = 99,
    over = 99,
    floor = 99;
  for (const k in houses) {
    const h = houses[k],
      d = from(h, u, v) - 1.4;
    floor = Math.min(floor, d);
    if (h.y) over = d;
    else yard = Math.min(yard, d);
  }
  for (const l of spokes)
    for (let i = 1; i < l.length; i++) way = Math.min(way, along([...l[i - 1], ...l[i]], u, v));
  return { yard, way, over, floor };
}
// Nothing grows wild or is left lying in the yard, nor on the way to it.
export const swept = (x, z, by = 0) =>
  inns.some(o => {
    if (!near(o, x, z, 90)) return false;
    const { yard, way, over } = reach(o, ...local(o, x, z));
    return Math.min(yard - 3, way - 2, over - 2) < by;
  });
// The height with a yard levelled there. G: { clear, worn }, as steading.js has it: how far the trees are gone, how bare it is trodden.
export function lodged(x, z, h, G) {
  for (const o of inns) {
    if (!near(o, x, z, 90)) continue;
    const [u, v] = local(o, x, z),
      { yard, way, over, floor } = reach(o, u, v),
      n = noise(x / 5, z / 5, 1982),
      { barn } = o.plan.houses;
    h = lerp(h, o.y, 0.97 * (1 - smooth(0.5, o.sand ? 26 : 13, yard)));
    if (over < 14) h = lerp(h, o.y + barn.y, 0.97 * (1 - smooth(0.3, o.sand ? 14 : 9, over)));
    G.clear = Math.max(G.clear, 1 - smooth(7, 17, Math.min(yard, over + 2) + 5 * n), 1 - smooth(3, 7, way));
    G.worn = Math.max(
      G.worn,
      0.95 * (1 - smooth(4, 11, Math.hypot(u, v) + 4 * n)),
      0.9 * smooth(2.8, 1.2, way + 0.8 * n),
      1 - smooth(-1, 0.6, floor), // nothing grows through it
    );
  }
  return h;
}
