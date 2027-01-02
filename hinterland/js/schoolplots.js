// Where the house that keeps fighters stands (base/school.js, base/schoolhouse.js): one for each great city, outside its walls and beside a road that leads to it, on ground
// made level for it. It stands there whoever lives in it. Only where, and how the ground is; roads.js asks once, when the net is known, and the ground asks here ever
// after (map.js). schoolyard.js builds it.
import { noise, smooth, lerp } from 'base/random.js';
import { SIZE } from 'base/schoolhouse.js';
import { along } from 'base/innplan.js';

const NEAR = 380, // from the middle of the city
  FAR = 760,
  MID = (SIZE.z1 + SIZE.z0) / 2,
  HALF = (SIZE.z1 - SIZE.z0) / 2;
// { id: the city's, x, z: the middle of the sand, y, yaw: the gate is to -z of that, road: [x, z] where the way to the gate leaves it, sand, k }
export const yards = [];
const local = (o, x, z) => {
  const c = (o.c ??= Math.cos(o.yaw)),
    s = (o.s ??= Math.sin(o.yaw));
  return [(x - o.x) * c - (z - o.z) * s, (x - o.x) * s + (z - o.z) * c];
};
export const world = (o, u, v) => {
  const c = Math.cos(o.yaw),
    s = Math.sin(o.yaw);
  return [o.x + u * c + v * s, o.z - u * s + v * c];
};
// ask: { ground, water, free(x, z) }, as crossings.js has it.
export function settle(nodes, roads, ask) {
  yards.length = 0;
  for (const city of nodes.filter(n => n.kind === 'city' && n.pit)) {
    let best = null;
    for (const r of roads)
      for (let i = 1; i < r.way.length; i++) {
        const [x0, z0] = r.way[i - 1],
          [x1, z1] = r.way[i],
          L = Math.hypot(x1 - x0, z1 - z0) || 1;
        for (let t = 0; t < L; t += 24) {
          const X = x0 + ((x1 - x0) * t) / L,
            Z = z0 + ((z1 - z0) * t) / L,
            d = Math.hypot(X - city.x, Z - city.z);
          if (d < NEAR || d > FAR) continue;
          for (const e of [-1, 1]) {
            // the gate looks at the road, and there is room before it
            const nx = (-(z1 - z0) / L) * e,
              nz = ((x1 - x0) / L) * e,
              o = { x: X + nx * 50, z: Z + nz * 50, yaw: Math.atan2(nx, nz) },
              v = worth(o, d, nodes, roads, ask);
            if (v !== null && (!best || v > best.v)) best = { v, o, road: [X, Z], d };
          }
        }
      }
    if (!best) continue;
    const { o, road } = best;
    let y = 0,
      n = 0;
    for (const [u, v] of grid(5)) ((y += ask.ground(...world(o, u, v))), n++);
    yards.push({ id: city.id, ...o, y: y / n + 0.15, road, sand: city.side === 'throne', k: city.side === 'throne' ? 0.37 : 0.71 }); // prettier-ignore
  }
  return yards;
}
// Points all over what it covers.
const grid = n =>
  Array.from({ length: n * n }, (_, i) => [
    ((i % n) / (n - 1) - 0.5) * 2 * SIZE.x,
    MID + (Math.floor(i / n) / (n - 1) - 0.5) * 2 * HALF,
  ]);
function worth(o, d, nodes, roads, ask) {
  const [cx, cz] = world(o, 0, MID);
  if (nodes.some(n => n.kind !== 'city' && Math.hypot(n.x - cx, n.z - cz) < (n.kind === 'farm' ? 110 : 190))) return null; // prettier-ignore
  let lo = 1e9,
    hi = -1e9;
  for (const [u, v] of grid(5)) {
    const [x, z] = world(o, u * 1.25, MID + (v - MID) * 1.2),
      y = ask.ground(x, z);
    if (!ask.free(x, z) || ask.water(x, z) > y - 0.5) return null;
    lo = Math.min(lo, y);
    hi = Math.max(hi, y);
  }
  for (const r of roads)
    for (let i = 1; i < r.way.length; i++) {
      const s = [...r.way[i - 1], ...r.way[i]];
      if (along(s, cx, cz) > 60) continue;
      for (const [u, v] of grid(5)) if (along(s, ...world(o, u, v)) < 9) return null;
    }
  return -(hi - lo) - Math.abs(d - 470) / 90;
}
// How far a place is from the walls of one (below 0 inside), and from the way to its gate.
function reach(o, x, z) {
  const [u, v] = local(o, x, z),
    a = Math.max(Math.abs(u) - SIZE.x, 0),
    b = Math.max(Math.abs(v - MID) - HALF, 0),
    inside = Math.max(Math.abs(u) - SIZE.x, Math.abs(v - MID) - HALF),
    [gx, gz] = (o.gate ??= world(o, 0, SIZE.z0));
  return { wall: a || b ? Math.hypot(a, b) : inside, way: along([gx, gz, ...o.road], x, z) };
}
const near = (o, x, z, by) => Math.abs(o.x - x) < by && Math.abs(o.z - z) < by;
export const within = (x, z, by = 0) => yards.find(o => near(o, x, z, 90 + by) && reach(o, x, z).wall < by);
// Nothing grows wild or lies about there, nor on the way to the gate.
export const swept = (x, z, by = 0) =>
  yards.some(o => {
    if (!near(o, x, z, 95)) return false;
    const { wall, way } = reach(o, x, z);
    return Math.min(wall - 3, way - 2.5) < by;
  });
// The height with the ground made level. G: as crossings.js has it.
export function levelled(x, z, h, G) {
  for (const o of yards) {
    if (!near(o, x, z, 110)) continue;
    const { wall, way } = reach(o, x, z),
      n = noise(x / 5, z / 5, 1983);
    h = lerp(h, o.y - 0.15, 1 - smooth(1.5, o.sand ? 30 : 20, wall));
    G.clear = Math.max(G.clear, 1 - smooth(8, 20, wall + 5 * n), 1 - smooth(3, 8, way));
    G.worn = Math.max(G.worn, 0.9 * (1 - smooth(2, 9, wall + 3 * n)), 0.9 * smooth(3.4, 1.6, way + 0.8 * n));
  }
  return h;
}
