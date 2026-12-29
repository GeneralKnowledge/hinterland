// Where roads meet far from any town, and somebody could live off that: the houses beside the road (base/inns.js). Only where, and how the ground is
// there; roads.js asks once, when the net is known, and the ground asks here ever after (map.js). wayside.js builds what stands there.
import { noise, smooth, lerp, hash } from 'base/random.js';

const LONELY = 480, // so far from any village or farm
  APART = 1500, // and from each other
  REACH = 34,
  FLAT = 25,
  SHUN = 27, // the middle of the yard is at least so far from any road
  NAMES = ['The Halfway House', 'The Last Candle', 'The Dry Boot', 'The Third Road', 'The Loud Goose'];
// The ground each house of the plan covers (YARD in base/innyard.js; a test holds the two together): its middle, and half of its width and depth.
export const FLOORS = { tavern: [1.5, 13.2, 7, 4.5], stable: [-16.6, -1.5, 4.2, 8], rooms: [17.2, 0.5, 3.1, 7.75], barn: [-14.6, 14.6, 6.75, 4.1] }; // prettier-ignore
export const inns = []; // { id, at, name, first, x, z, y, yaw, gate: [x, z] by the road }
const D = (a, b, x, z) => Math.hypot(a - x, b - z);

// How many of the ways between a place and a city lead through each fork: [{ id, at: [x, z], use }], the busiest first.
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
    .filter(id => new Set(ends[id].map(e => e[0])).size > 2 && !nodes.some(n => n.id === id))
    .map(id => ({ id, at: at[id], use: use[id] }))
    .sort((a, b) => b.use - a.use);
}
// ask: { ground, water, free(x, z): whether nothing else has the place }
export function settle(nodes, roads, ask) {
  inns.length = 0;
  for (const f of forks(nodes, roads)) {
    const [fx, fz] = f.at;
    if (nodes.some(n => D(n.x, n.z, fx, fz) < LONELY) || inns.some(o => D(o.x, o.z, fx, fz) < APART))
      continue;
    const near = roads.flatMap(r => r.way.slice(1).map((q, i) => [...r.way[i], ...q])).filter(s => D(s[0], s[1], fx, fz) < 260 || D(s[2], s[3], fx, fz) < 260), // prettier-ignore
      off = (x, z) =>
        Math.min(
          ...near.map(([a, b, c, d]) => {
            const u = c - a,
              v = d - b,
              t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
            return D(a + u * t, b + v * t, x, z);
          }),
        );
    let best = null,
      least = 9;
    for (let i = 0; i < 160; i++) {
      const a = 2.4 * i,
        d = 30 + 0.33 * i,
        x = fx + Math.cos(a) * d,
        z = fz + Math.sin(a) * d,
        way = off(x, z);
      if (way < SHUN || !ask.free(x, z)) continue;
      const y = ask.ground(x, z);
      let v = 0;
      for (let k = 0; k < 16; k++) {
        const r = k % 2 ? 13 : 25,
          X = x + r * Math.cos(k * 0.393),
          Z = z + r * Math.sin(k * 0.393),
          h = ask.ground(X, Z);
        v = Math.max(v, Math.abs(h - y), ask.water(X, Z) > h - 0.5 ? 99 : 0);
      }
      v += 0.03 * d;
      if (v < least) {
        least = v;
        best = { x, z, y };
      }
    }
    if (!best) continue;
    inns.push({
      id: 'inn ' + f.id,
      at: f.id,
      name: NAMES[inns.length % NAMES.length],
      first: !inns.length,
      ...best,
      hand: inns.length % 2 ? -1 : 1, // no two of them are built the same way round
      yaw: Math.atan2(best.x - fx, best.z - fz), // its open side towards the fork
      gate: [fx, fz],
      k: hash(Math.round(best.x), Math.round(best.z), 1981),
    });
  }
  return inns;
}
const near = (o, x, z, by) => Math.abs(o.x - x) < by && Math.abs(o.z - z) < by;
// Nothing grows wild or is left lying in the yard, nor on the way to it.
export const swept = (x, z, by = 0) => inns.some(o => near(o, x, z, 90) && Math.min(D(o.x, o.z, x, z) - FLAT, lane(o, x, z) - 2) < by); // prettier-ignore
// How far off the way from the fork to the yard.
function lane({ x: X, z: Z, gate: [a, b] }, x, z) {
  const u = X - a,
    v = Z - b,
    t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
  return D(a + u * t, b + v * t, x, z);
}
// The height with a yard levelled there. G: { clear, worn }, as steading.js has it: how far the trees are gone, how bare it is trodden.
export function lodged(x, z, h, G) {
  for (const o of inns) {
    if (!near(o, x, z, 90)) continue;
    const d = D(o.x, o.z, x, z),
      n = noise(x / 5, z / 5, 1982),
      l = lane(o, x, z);
    h = lerp(h, o.y, 0.97 * (1 - smooth(FLAT, FLAT + 16, d)));
    G.clear = Math.max(G.clear, 1 - smooth(REACH, REACH + 12, d + 5 * n), 1 - smooth(3, 7, l));
    G.worn = Math.max(G.worn, 0.95 * (1 - smooth(11, 17, d + 4 * n)), 0.9 * smooth(2.6, 1.2, l + 0.8 * n));
    // nothing grows through a floor
    if (d < 34) {
      const c = Math.cos(o.yaw),
        e = Math.sin(o.yaw),
        u = o.hand * ((x - o.x) * c - (z - o.z) * e),
        v = (x - o.x) * e + (z - o.z) * c;
      for (const k in FLOORS) {
        const [a, b, w, q] = FLOORS[k];
        G.worn = Math.max(G.worn, 1 - smooth(0.4, 1.4, Math.max(Math.abs(u - a) - w, Math.abs(v - b) - q)));
      }
    }
  }
  return h;
}
